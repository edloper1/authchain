"use strict";

const crypto = require("crypto");
const jwt = require("jsonwebtoken");
const { ethers } = require("ethers");
const { createClient } = require("redis");

const db = require("../../db");
const config = require("../config");

// ---------------------------------------------------------------------------
// In-memory fallback state (used when Redis is unavailable)
// ---------------------------------------------------------------------------

const challenges = new Map();
const revokedTokenIds = new Map();
const authAttemptsByIp = new Map();

const RATE_LIMIT_WINDOW_MS = 60 * 1000;
const RATE_LIMIT_MAX = 25;

let redisClient = null;
let contractHasBytecode = null;

// ---------------------------------------------------------------------------
// Rate limiting
// ---------------------------------------------------------------------------

function isRateLimited(ip) {
  const now = Date.now();
  const current = authAttemptsByIp.get(ip) || [];
  const filtered = current.filter((ts) => now - ts < RATE_LIMIT_WINDOW_MS);
  filtered.push(now);
  authAttemptsByIp.set(ip, filtered);
  return filtered.length > RATE_LIMIT_MAX;
}

// ---------------------------------------------------------------------------
// Memory cleanup (runs every minute, does not keep the process alive)
// ---------------------------------------------------------------------------

function cleanupMemoryState() {
  const now = Date.now();
  for (const [nonce, value] of challenges.entries()) {
    if (now > value.expiresAt) challenges.delete(nonce);
  }
  for (const [jti, expMs] of revokedTokenIds.entries()) {
    if (now > expMs) revokedTokenIds.delete(jti);
  }
  db.cleanupExpiredRefreshTokens();
}

const cleanupInterval = setInterval(cleanupMemoryState, 60 * 1000);
if (typeof cleanupInterval.unref === "function") cleanupInterval.unref();

// ---------------------------------------------------------------------------
// Redis initialization
// ---------------------------------------------------------------------------

async function initRedis() {
  if (!config.REDIS_URL) return;
  try {
    redisClient = createClient({ url: config.REDIS_URL });
    redisClient.on("error", (err) =>
      console.warn("[AuthBlock] Redis error:", err?.message || err)
    );
    await redisClient.connect();
    console.log("[AuthBlock] Redis conectado.");
  } catch (err) {
    redisClient = null;
    console.warn(
      "[AuthBlock] Redis no disponible, usando memoria:",
      err?.message || err
    );
  }
}

function isRedisConnected() {
  return Boolean(redisClient?.isOpen);
}

// ---------------------------------------------------------------------------
// Challenge storage (Redis or in-memory)
// ---------------------------------------------------------------------------

async function setChallenge(nonce, value) {
  const ttlMs = Math.max(1, value.expiresAt - Date.now());
  if (redisClient?.isOpen) {
    await redisClient.set(`auth:challenge:${nonce}`, JSON.stringify(value), {
      PX: ttlMs,
    });
    return;
  }
  challenges.set(nonce, value);
}

async function getChallenge(nonce) {
  if (redisClient?.isOpen) {
    const raw = await redisClient.get(`auth:challenge:${nonce}`);
    return raw ? JSON.parse(raw) : null;
  }
  return challenges.get(nonce) || null;
}

async function markChallengeAsUsed(nonce, challenge) {
  const updated = { ...challenge, used: true };
  const ttlMs = Math.max(1, updated.expiresAt - Date.now());
  if (redisClient?.isOpen) {
    await redisClient.set(
      `auth:challenge:${nonce}`,
      JSON.stringify(updated),
      { PX: ttlMs }
    );
    return;
  }
  challenges.set(nonce, updated);
}

async function deleteChallenge(nonce) {
  if (redisClient?.isOpen) {
    await redisClient.del(`auth:challenge:${nonce}`);
    return;
  }
  challenges.delete(nonce);
}

// ---------------------------------------------------------------------------
// Token revocation (Redis or in-memory)
// ---------------------------------------------------------------------------

async function revokeToken(jti, expUnixSeconds) {
  const ttlSeconds = Math.max(
    1,
    expUnixSeconds - Math.floor(Date.now() / 1000)
  );
  if (redisClient?.isOpen) {
    await redisClient.set(`auth:revoked:${jti}`, "1", { EX: ttlSeconds });
    return;
  }
  revokedTokenIds.set(jti, Date.now() + ttlSeconds * 1000);
}

async function isTokenRevoked(jti) {
  if (!jti) return false;
  if (redisClient?.isOpen) {
    const value = await redisClient.get(`auth:revoked:${jti}`);
    return value === "1";
  }
  const expMs = revokedTokenIds.get(jti);
  if (!expMs) return false;
  if (Date.now() > expMs) {
    revokedTokenIds.delete(jti);
    return false;
  }
  return true;
}

// ---------------------------------------------------------------------------
// Contract validation
// ---------------------------------------------------------------------------

async function assertContractDeployed() {
  if (!config.provider || !process.env.CONTRACT_ADDRESS) {
    contractHasBytecode = null;
    return;
  }
  const code = await config.provider.getCode(process.env.CONTRACT_ADDRESS);
  contractHasBytecode = code !== "0x";
  if (!contractHasBytecode) {
    console.warn(
      "[AuthBlock] CONTRACT_ADDRESS no tiene bytecode en esta red. Despliega IdentityAuth y actualiza .env."
    );
  }
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function createChallengeMessage(projectId, address, nonce, chainId) {
  const domain =
    config.FRONTEND_ORIGIN && config.FRONTEND_ORIGIN !== "*"
      ? config.FRONTEND_ORIGIN
      : "localhost";
  return [
    `${domain} quiere que inicies sesion con tu cuenta Ethereum:`,
    address.toLowerCase(),
    "",
    "AuthBlock - Login sin contrasena",
    `Proyecto: ${projectId}`,
    "",
    `Chain ID: ${chainId}`,
    `Nonce: ${nonce}`,
    `Issued At: ${new Date().toISOString()}`,
  ].join("\n");
}

async function fireWebhook(webhookUrl, event, data) {
  if (!webhookUrl) return;
  try {
    await fetch(webhookUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-authblock-event": event,
      },
      body: JSON.stringify({ event, ...data, ts: new Date().toISOString() }),
      signal: AbortSignal.timeout(5000),
    });
  } catch (err) {
    console.warn(`[AuthBlock] Webhook error (${event}):`, err.message);
  }
}

function projectAllowsOrigin(project, origin) {
  if (
    !origin ||
    !Array.isArray(project.allowedOrigins) ||
    project.allowedOrigins.length === 0
  )
    return true;
  if (project.allowedOrigins.includes("*")) return true;
  return project.allowedOrigins.includes(origin);
}

// ---------------------------------------------------------------------------
// Core auth handlers
// ---------------------------------------------------------------------------

async function handleChallenge(req, res, project) {
  if (isRateLimited(req.ip)) {
    return res
      .status(429)
      .json({ code: "RATE_LIMITED", message: "Demasiados intentos" });
  }
  const { address, chainId } = req.body || {};
  if (!address || !ethers.isAddress(address)) {
    db.addAuthAttempt(project.id, "error", "challenge", "INVALID_ADDRESS");
    return res
      .status(400)
      .json({ code: "INVALID_ADDRESS", message: "Direccion invalida" });
  }
  if (!projectAllowsOrigin(project, req.headers.origin)) {
    db.addAuthAttempt(project.id, "error", "challenge", "ORIGIN_NOT_ALLOWED");
    return res.status(403).json({
      code: "ORIGIN_NOT_ALLOWED",
      message: "Dominio no permitido para el proyecto",
    });
  }
  const numericChainId = Number(chainId);
  if (!chainId || !project.allowedChainIds.includes(numericChainId)) {
    db.addAuthAttempt(project.id, "error", "challenge", "INVALID_CHAIN");
    return res.status(400).json({
      code: "INVALID_CHAIN",
      message: `Debes conectarte a una red permitida: ${project.allowedChainIds.join(", ")}`,
    });
  }

  const nonce = crypto.randomBytes(16).toString("hex");
  const expiresAt = Date.now() + config.CHALLENGE_TTL_MS;
  const message = createChallengeMessage(
    project.id,
    address,
    nonce,
    numericChainId
  );

  await setChallenge(nonce, {
    projectId: project.id,
    address: address.toLowerCase(),
    chainId: numericChainId,
    message,
    expiresAt,
    used: false,
  });
  db.addAuthAttempt(project.id, "ok", "challenge", "challenge_emitido");
  return res.json({ nonce, message, expiresAt });
}

async function handleVerify(req, res, project) {
  if (isRateLimited(req.ip)) {
    return res
      .status(429)
      .json({ code: "RATE_LIMITED", message: "Demasiados intentos" });
  }

  const { address, chainId, nonce, signature } = req.body || {};
  if (!address || !ethers.isAddress(address)) {
    db.addAuthAttempt(project.id, "error", "verify", "INVALID_ADDRESS");
    return res
      .status(400)
      .json({ code: "INVALID_ADDRESS", message: "Direccion invalida" });
  }
  if (!signature || typeof signature !== "string") {
    db.addAuthAttempt(project.id, "error", "verify", "INVALID_SIGNATURE");
    return res
      .status(400)
      .json({ code: "INVALID_SIGNATURE", message: "Firma invalida" });
  }
  if (!nonce || typeof nonce !== "string") {
    db.addAuthAttempt(project.id, "error", "verify", "INVALID_NONCE");
    return res
      .status(400)
      .json({ code: "INVALID_NONCE", message: "Nonce invalido" });
  }
  if (!chainId || !project.allowedChainIds.includes(Number(chainId))) {
    db.addAuthAttempt(project.id, "error", "verify", "INVALID_CHAIN");
    return res
      .status(400)
      .json({ code: "INVALID_CHAIN", message: "Red invalida para este proyecto" });
  }

  const storedChallenge = await getChallenge(nonce);
  if (!storedChallenge || storedChallenge.projectId !== project.id) {
    db.addAuthAttempt(project.id, "error", "verify", "CHALLENGE_NOT_FOUND");
    return res
      .status(400)
      .json({ code: "CHALLENGE_NOT_FOUND", message: "Challenge no encontrado" });
  }
  if (storedChallenge.used) {
    db.addAuthAttempt(project.id, "error", "verify", "NONCE_USED");
    return res
      .status(400)
      .json({ code: "NONCE_USED", message: "Nonce ya utilizado" });
  }
  if (Date.now() > storedChallenge.expiresAt) {
    await deleteChallenge(nonce);
    db.addAuthAttempt(project.id, "error", "verify", "CHALLENGE_EXPIRED");
    return res
      .status(400)
      .json({ code: "CHALLENGE_EXPIRED", message: "Challenge expirado" });
  }
  if (storedChallenge.chainId !== Number(chainId)) {
    db.addAuthAttempt(project.id, "error", "verify", "CHAIN_MISMATCH");
    return res
      .status(400)
      .json({ code: "CHAIN_MISMATCH", message: "Chain ID no coincide" });
  }
  if (storedChallenge.address !== address.toLowerCase()) {
    db.addAuthAttempt(project.id, "error", "verify", "ADDRESS_MISMATCH");
    return res
      .status(400)
      .json({ code: "ADDRESS_MISMATCH", message: "Address no coincide" });
  }

  let recoveredAddress;
  try {
    recoveredAddress = ethers.verifyMessage(storedChallenge.message, signature);
  } catch {
    db.addAuthAttempt(project.id, "error", "verify", "SIGNATURE_ERROR");
    return res.status(400).json({
      code: "SIGNATURE_ERROR",
      message: "No se pudo verificar la firma",
    });
  }
  if (recoveredAddress.toLowerCase() !== address.toLowerCase()) {
    db.addAuthAttempt(project.id, "error", "verify", "UNAUTHORIZED");
    return res.status(401).json({
      code: "UNAUTHORIZED",
      message: "Firma no valida para la direccion",
    });
  }

  if (!config.SKIP_ONCHAIN_CHECK && !config.identityContract) {
    db.addAuthAttempt(
      project.id,
      "error",
      "verify",
      "CONTRACT_NOT_CONFIGURED"
    );
    return res.status(500).json({
      code: "CONTRACT_NOT_CONFIGURED",
      message:
        "Configura RPC_URL y CONTRACT_ADDRESS para verificar registro on-chain",
    });
  }
  if (!config.SKIP_ONCHAIN_CHECK && contractHasBytecode === false) {
    db.addAuthAttempt(project.id, "error", "verify", "CONTRACT_NOT_DEPLOYED");
    return res.status(500).json({
      code: "CONTRACT_NOT_DEPLOYED",
      message: "No hay contrato en CONTRACT_ADDRESS en esta red.",
    });
  }
  if (!config.SKIP_ONCHAIN_CHECK) {
    try {
      const registered = await config.identityContract.isRegistered(address);
      if (!registered) {
        db.addAuthAttempt(project.id, "error", "verify", "NOT_REGISTERED");
        return res.status(403).json({
          code: "NOT_REGISTERED",
          message: "Wallet no registrada en contrato",
        });
      }
    } catch {
      db.addAuthAttempt(
        project.id,
        "error",
        "verify",
        "CONTRACT_READ_ERROR"
      );
      return res.status(500).json({
        code: "CONTRACT_READ_ERROR",
        message: "No se pudo consultar el contrato",
      });
    }
  }

  await markChallengeAsUsed(nonce, storedChallenge);

  const tokenId = crypto.randomUUID();
  const token = jwt.sign(
    { address: address.toLowerCase(), projectId: project.id },
    config.JWT_SECRET,
    { expiresIn: config.TOKEN_TTL, jwtid: tokenId }
  );

  const refreshTokenId = crypto.randomUUID();
  const refreshTokenExpiresAt =
    Math.floor(Date.now() / 1000) + config.REFRESH_TOKEN_TTL_SECONDS;
  db.storeRefreshToken(
    refreshTokenId,
    project.id,
    address.toLowerCase(),
    refreshTokenExpiresAt
  );

  db.addAuthAttempt(project.id, "ok", "verify", "login_exitoso");

  fireWebhook(project.webhookUrl, "login", {
    address: address.toLowerCase(),
    projectId: project.id,
  });

  return res.json({
    token,
    refreshToken: refreshTokenId,
    user: { address: address.toLowerCase(), projectId: project.id },
  });
}

module.exports = {
  initRedis,
  isRedisConnected,
  assertContractDeployed,
  isTokenRevoked,
  revokeToken,
  handleChallenge,
  handleVerify,
};
