const path = require("path");
const fs = require("fs");
const crypto = require("crypto");

const cors = require("cors");
const dotenv = require("dotenv");
const express = require("express");
const jwt = require("jsonwebtoken");
const { ethers } = require("ethers");
const { createClient } = require("redis");
const db = require("./db");

dotenv.config();

// ---------------------------------------------------------------------------
// Env validation
// ---------------------------------------------------------------------------

function validateEnv() {
  const warnings = [];
  const errors = [];
  const isProd = process.env.NODE_ENV === "production";

  if (!process.env.JWT_SECRET || process.env.JWT_SECRET === "replace-with-strong-secret") {
    (isProd ? errors : warnings).push("JWT_SECRET no configurado o usa el valor de ejemplo");
  }
  if (!process.env.ADMIN_API_KEY || process.env.ADMIN_API_KEY === "change-me-admin-key") {
    (isProd ? errors : warnings).push("ADMIN_API_KEY no configurado o usa el valor de ejemplo");
  }
  if (!process.env.RPC_URL && process.env.SKIP_ONCHAIN_CHECK !== "true") {
    warnings.push("RPC_URL no configurado — verificacion on-chain desactivada. Agrega SKIP_ONCHAIN_CHECK=true para silenciar.");
  }
  if (!process.env.CONTRACT_ADDRESS && process.env.SKIP_ONCHAIN_CHECK !== "true") {
    warnings.push("CONTRACT_ADDRESS no configurado — verificacion on-chain desactivada.");
  }

  for (const w of warnings) console.warn(`[AuthBlock] ⚠  ${w}`);
  if (errors.length > 0) {
    for (const e of errors) console.error(`[AuthBlock] ✗  ${e}`);
    process.exit(1);
  }
}

validateEnv();

// ---------------------------------------------------------------------------
// Config
// ---------------------------------------------------------------------------

const app = express();
const PORT = process.env.PORT || 3000;
const JWT_SECRET = process.env.JWT_SECRET || "dev-only-secret";
const FRONTEND_ORIGIN = process.env.FRONTEND_ORIGIN || "*";
const CHALLENGE_TTL_MS = Number(process.env.CHALLENGE_TTL_MS || 5 * 60 * 1000);
const EXPECTED_CHAIN_ID = Number(process.env.CHAIN_ID || 11155111);
const TOKEN_TTL = process.env.TOKEN_TTL || "30m";
const REFRESH_TOKEN_TTL_SECONDS = Number(process.env.REFRESH_TOKEN_TTL_SECONDS || 7 * 24 * 60 * 60);
const SKIP_ONCHAIN_CHECK = process.env.SKIP_ONCHAIN_CHECK === "true";
const REDIS_URL = process.env.REDIS_URL || "";
const ADMIN_API_KEY = process.env.ADMIN_API_KEY || "admin-dev-key";
const DEFAULT_PROJECT_ID = process.env.DEFAULT_PROJECT_ID || "demo-app";
const PROJECTS_FILE_PATH = process.env.PROJECTS_FILE_PATH || path.join(__dirname, "data", "projects.json");

const IDENTITY_AUTH_ABI = [
  "function isRegistered(address user) external view returns (bool)",
];

const provider = process.env.RPC_URL
  ? new ethers.JsonRpcProvider(process.env.RPC_URL)
  : null;
const identityContract =
  provider && process.env.CONTRACT_ADDRESS
    ? new ethers.Contract(process.env.CONTRACT_ADDRESS, IDENTITY_AUTH_ABI, provider)
    : null;

let contractHasBytecode = null;
let redisClient = null;

const challenges = new Map();
const revokedTokenIds = new Map();
const authAttemptsByIp = new Map();

const RATE_LIMIT_WINDOW_MS = 60 * 1000;
const RATE_LIMIT_MAX = 25;

// ---------------------------------------------------------------------------
// Middleware
// ---------------------------------------------------------------------------

app.use(cors({ origin: FRONTEND_ORIGIN === "*" ? true : FRONTEND_ORIGIN }));
app.use(express.json());
app.use(express.static(path.join(__dirname, "legacy")));
app.disable("x-powered-by");
app.use((req, res, next) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "DENY");
  res.setHeader("Referrer-Policy", "no-referrer");
  next();
});

// ---------------------------------------------------------------------------
// Project initialization & migration from JSON
// ---------------------------------------------------------------------------

function randomSecret(prefix) {
  return `${prefix}_${crypto.randomBytes(16).toString("hex")}`;
}

function buildDefaultProject() {
  return {
    id: DEFAULT_PROJECT_ID,
    name: "Proyecto Demo",
    secret: process.env.DEFAULT_PROJECT_SECRET || randomSecret("abs"),
    allowedOrigins: ["*"],
    allowedChainIds: [EXPECTED_CHAIN_ID],
    webhookUrl: null,
    createdAt: new Date().toISOString(),
  };
}

function migrateFromJson() {
  if (!fs.existsSync(PROJECTS_FILE_PATH)) return;
  try {
    const raw = fs.readFileSync(PROJECTS_FILE_PATH, "utf8");
    const data = JSON.parse(raw || '{"projects":[]}');
    const list = Array.isArray(data.projects) ? data.projects : [];
    let migrated = 0;
    for (const project of list) {
      if (!db.projectExists(project.id)) {
        db.insertProject({ ...project, webhookUrl: null });
        migrated++;
      }
    }
    if (migrated > 0) {
      console.log(`[AuthBlock] Migrados ${migrated} proyectos desde JSON a SQLite.`);
    }
  } catch (err) {
    console.warn("[AuthBlock] Error migrando desde JSON:", err.message);
  }
}

function initializeProjects() {
  migrateFromJson();
  if (!db.projectExists(DEFAULT_PROJECT_ID)) {
    db.insertProject(buildDefaultProject());
  }
}

initializeProjects();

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
// Cleanup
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
// Challenge message (EIP-4361 inspired)
// ---------------------------------------------------------------------------

function createChallengeMessage(projectId, address, nonce, chainId) {
  const domain = FRONTEND_ORIGIN && FRONTEND_ORIGIN !== "*" ? FRONTEND_ORIGIN : "localhost";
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

// ---------------------------------------------------------------------------
// Webhook
// ---------------------------------------------------------------------------

async function fireWebhook(webhookUrl, event, data) {
  if (!webhookUrl) return;
  try {
    await fetch(webhookUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-authblock-event": event },
      body: JSON.stringify({ event, ...data, ts: new Date().toISOString() }),
      signal: AbortSignal.timeout(5000),
    });
  } catch (err) {
    console.warn(`[AuthBlock] Webhook error (${event}):`, err.message);
  }
}

// ---------------------------------------------------------------------------
// Origin check
// ---------------------------------------------------------------------------

function projectAllowsOrigin(project, origin) {
  if (!origin || !Array.isArray(project.allowedOrigins) || project.allowedOrigins.length === 0) return true;
  if (project.allowedOrigins.includes("*")) return true;
  return project.allowedOrigins.includes(origin);
}

// ---------------------------------------------------------------------------
// Redis / memory helpers for challenges & revoked tokens
// ---------------------------------------------------------------------------

async function initRedis() {
  if (!REDIS_URL) return;
  try {
    redisClient = createClient({ url: REDIS_URL });
    redisClient.on("error", (err) => console.warn("[AuthBlock] Redis error:", err?.message || err));
    await redisClient.connect();
    console.log("[AuthBlock] Redis conectado.");
  } catch (err) {
    redisClient = null;
    console.warn("[AuthBlock] Redis no disponible, usando memoria:", err?.message || err);
  }
}

async function setChallenge(nonce, value) {
  const ttlMs = Math.max(1, value.expiresAt - Date.now());
  if (redisClient?.isOpen) {
    await redisClient.set(`auth:challenge:${nonce}`, JSON.stringify(value), { PX: ttlMs });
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
    await redisClient.set(`auth:challenge:${nonce}`, JSON.stringify(updated), { PX: ttlMs });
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

async function revokeToken(jti, expUnixSeconds) {
  const ttlSeconds = Math.max(1, expUnixSeconds - Math.floor(Date.now() / 1000));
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
  if (!provider || !process.env.CONTRACT_ADDRESS) {
    contractHasBytecode = null;
    return;
  }
  const code = await provider.getCode(process.env.CONTRACT_ADDRESS);
  contractHasBytecode = code !== "0x";
  if (!contractHasBytecode) {
    console.warn("[AuthBlock] CONTRACT_ADDRESS no tiene bytecode en esta red. Despliega IdentityAuth y actualiza .env.");
  }
}

// ---------------------------------------------------------------------------
// Sanitize project for API responses
// ---------------------------------------------------------------------------

function sanitizeProject(project) {
  return {
    id: project.id,
    name: project.name,
    secret: project.secret,
    allowedOrigins: project.allowedOrigins,
    allowedChainIds: project.allowedChainIds,
    webhookUrl: project.webhookUrl || null,
    createdAt: project.createdAt,
  };
}

// ---------------------------------------------------------------------------
// Auth middleware
// ---------------------------------------------------------------------------

function requireAdmin(req, res, next) {
  if (!ADMIN_API_KEY) {
    return res.status(500).json({ code: "ADMIN_NOT_CONFIGURED", message: "ADMIN_API_KEY no configurado" });
  }
  if (req.headers["x-admin-key"] !== ADMIN_API_KEY) {
    return res.status(401).json({ code: "ADMIN_UNAUTHORIZED", message: "Admin key invalida" });
  }
  return next();
}

function requireProject(req, res, next) {
  const project = db.getProject(req.params.projectId);
  if (!project) {
    return res.status(404).json({ code: "PROJECT_NOT_FOUND", message: "Proyecto no encontrado" });
  }
  req.project = project;
  return next();
}

function projectRequireAuth() {
  return async function requireAuth(req, res, next) {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return res.status(401).json({ code: "MISSING_TOKEN", message: "Token requerido" });
    }
    const token = authHeader.slice("Bearer ".length);
    try {
      const payload = jwt.verify(token, JWT_SECRET);
      if (await isTokenRevoked(payload?.jti)) {
        return res.status(401).json({ code: "REVOKED_TOKEN", message: "Token revocado" });
      }
      if (req.params.projectId && payload.projectId !== req.params.projectId) {
        return res.status(403).json({ code: "PROJECT_MISMATCH", message: "Token de otro proyecto" });
      }
      req.user = payload;
      req.token = token;
      return next();
    } catch {
      return res.status(401).json({ code: "INVALID_TOKEN", message: "Token invalido o expirado" });
    }
  };
}

// ---------------------------------------------------------------------------
// Core auth handlers
// ---------------------------------------------------------------------------

async function handleChallenge(req, res, project) {
  if (isRateLimited(req.ip)) {
    return res.status(429).json({ code: "RATE_LIMITED", message: "Demasiados intentos" });
  }
  const { address, chainId } = req.body || {};
  if (!address || !ethers.isAddress(address)) {
    db.addAuthAttempt(project.id, "error", "challenge", "INVALID_ADDRESS");
    return res.status(400).json({ code: "INVALID_ADDRESS", message: "Direccion invalida" });
  }
  if (!projectAllowsOrigin(project, req.headers.origin)) {
    db.addAuthAttempt(project.id, "error", "challenge", "ORIGIN_NOT_ALLOWED");
    return res.status(403).json({ code: "ORIGIN_NOT_ALLOWED", message: "Dominio no permitido para el proyecto" });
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
  const expiresAt = Date.now() + CHALLENGE_TTL_MS;
  const message = createChallengeMessage(project.id, address, nonce, numericChainId);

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
    return res.status(429).json({ code: "RATE_LIMITED", message: "Demasiados intentos" });
  }

  const { address, chainId, nonce, signature } = req.body || {};
  if (!address || !ethers.isAddress(address)) {
    db.addAuthAttempt(project.id, "error", "verify", "INVALID_ADDRESS");
    return res.status(400).json({ code: "INVALID_ADDRESS", message: "Direccion invalida" });
  }
  if (!signature || typeof signature !== "string") {
    db.addAuthAttempt(project.id, "error", "verify", "INVALID_SIGNATURE");
    return res.status(400).json({ code: "INVALID_SIGNATURE", message: "Firma invalida" });
  }
  if (!nonce || typeof nonce !== "string") {
    db.addAuthAttempt(project.id, "error", "verify", "INVALID_NONCE");
    return res.status(400).json({ code: "INVALID_NONCE", message: "Nonce invalido" });
  }
  if (!chainId || !project.allowedChainIds.includes(Number(chainId))) {
    db.addAuthAttempt(project.id, "error", "verify", "INVALID_CHAIN");
    return res.status(400).json({ code: "INVALID_CHAIN", message: "Red invalida para este proyecto" });
  }

  const storedChallenge = await getChallenge(nonce);
  if (!storedChallenge || storedChallenge.projectId !== project.id) {
    db.addAuthAttempt(project.id, "error", "verify", "CHALLENGE_NOT_FOUND");
    return res.status(400).json({ code: "CHALLENGE_NOT_FOUND", message: "Challenge no encontrado" });
  }
  if (storedChallenge.used) {
    db.addAuthAttempt(project.id, "error", "verify", "NONCE_USED");
    return res.status(400).json({ code: "NONCE_USED", message: "Nonce ya utilizado" });
  }
  if (Date.now() > storedChallenge.expiresAt) {
    await deleteChallenge(nonce);
    db.addAuthAttempt(project.id, "error", "verify", "CHALLENGE_EXPIRED");
    return res.status(400).json({ code: "CHALLENGE_EXPIRED", message: "Challenge expirado" });
  }
  if (storedChallenge.chainId !== Number(chainId)) {
    db.addAuthAttempt(project.id, "error", "verify", "CHAIN_MISMATCH");
    return res.status(400).json({ code: "CHAIN_MISMATCH", message: "Chain ID no coincide" });
  }
  if (storedChallenge.address !== address.toLowerCase()) {
    db.addAuthAttempt(project.id, "error", "verify", "ADDRESS_MISMATCH");
    return res.status(400).json({ code: "ADDRESS_MISMATCH", message: "Address no coincide" });
  }

  let recoveredAddress;
  try {
    recoveredAddress = ethers.verifyMessage(storedChallenge.message, signature);
  } catch {
    db.addAuthAttempt(project.id, "error", "verify", "SIGNATURE_ERROR");
    return res.status(400).json({ code: "SIGNATURE_ERROR", message: "No se pudo verificar la firma" });
  }
  if (recoveredAddress.toLowerCase() !== address.toLowerCase()) {
    db.addAuthAttempt(project.id, "error", "verify", "UNAUTHORIZED");
    return res.status(401).json({ code: "UNAUTHORIZED", message: "Firma no valida para la direccion" });
  }

  if (!SKIP_ONCHAIN_CHECK && !identityContract) {
    db.addAuthAttempt(project.id, "error", "verify", "CONTRACT_NOT_CONFIGURED");
    return res.status(500).json({
      code: "CONTRACT_NOT_CONFIGURED",
      message: "Configura RPC_URL y CONTRACT_ADDRESS para verificar registro on-chain",
    });
  }
  if (!SKIP_ONCHAIN_CHECK && contractHasBytecode === false) {
    db.addAuthAttempt(project.id, "error", "verify", "CONTRACT_NOT_DEPLOYED");
    return res.status(500).json({
      code: "CONTRACT_NOT_DEPLOYED",
      message: "No hay contrato en CONTRACT_ADDRESS en esta red.",
    });
  }
  if (!SKIP_ONCHAIN_CHECK) {
    try {
      const registered = await identityContract.isRegistered(address);
      if (!registered) {
        db.addAuthAttempt(project.id, "error", "verify", "NOT_REGISTERED");
        return res.status(403).json({ code: "NOT_REGISTERED", message: "Wallet no registrada en contrato" });
      }
    } catch {
      db.addAuthAttempt(project.id, "error", "verify", "CONTRACT_READ_ERROR");
      return res.status(500).json({ code: "CONTRACT_READ_ERROR", message: "No se pudo consultar el contrato" });
    }
  }

  await markChallengeAsUsed(nonce, storedChallenge);

  const tokenId = crypto.randomUUID();
  const token = jwt.sign(
    { address: address.toLowerCase(), projectId: project.id },
    JWT_SECRET,
    { expiresIn: TOKEN_TTL, jwtid: tokenId }
  );

  const refreshTokenId = crypto.randomUUID();
  const refreshTokenExpiresAt = Math.floor(Date.now() / 1000) + REFRESH_TOKEN_TTL_SECONDS;
  db.storeRefreshToken(refreshTokenId, project.id, address.toLowerCase(), refreshTokenExpiresAt);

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

// ---------------------------------------------------------------------------
// Admin routes
// ---------------------------------------------------------------------------

app.get("/admin", (req, res) => {
  res.sendFile(path.join(__dirname, "legacy", "admin.html"));
});

app.get("/api/admin/projects", requireAdmin, (req, res) => {
  return res.json({ projects: db.getAllProjects().map(sanitizeProject) });
});

app.post("/api/admin/projects", requireAdmin, (req, res) => {
  const name = String(req.body?.name || "").trim();
  const projectId = String(req.body?.projectId || "").trim().toLowerCase();
  const webhookUrl = req.body?.webhookUrl ? String(req.body.webhookUrl).trim() : null;
  const allowedOrigins = Array.isArray(req.body?.allowedOrigins) && req.body.allowedOrigins.length > 0
    ? req.body.allowedOrigins.map((o) => String(o).trim())
    : ["*"];
  const allowedChainIds = Array.isArray(req.body?.allowedChainIds) && req.body.allowedChainIds.length > 0
    ? req.body.allowedChainIds.map(Number).filter(Number.isFinite)
    : [EXPECTED_CHAIN_ID];

  if (!name || !projectId) {
    return res.status(400).json({ code: "INVALID_INPUT", message: "name y projectId son requeridos" });
  }
  if (!/^[a-z0-9-]+$/.test(projectId)) {
    return res.status(400).json({ code: "INVALID_PROJECT_ID", message: "projectId solo permite a-z, 0-9 y -" });
  }
  if (db.projectExists(projectId)) {
    return res.status(409).json({ code: "PROJECT_EXISTS", message: "El projectId ya existe" });
  }

  const project = {
    id: projectId,
    name,
    secret: randomSecret("abs"),
    allowedOrigins,
    allowedChainIds,
    webhookUrl,
    createdAt: new Date().toISOString(),
  };
  db.insertProject(project);
  return res.status(201).json({ project: sanitizeProject(project) });
});

app.post("/api/admin/projects/:projectId/rotate-secret", requireAdmin, requireProject, (req, res) => {
  const newSecret = randomSecret("abs");
  db.updateProjectSecret(req.project.id, newSecret);
  return res.json({ project: sanitizeProject({ ...req.project, secret: newSecret }) });
});

app.get("/api/admin/projects/:projectId/attempts", requireAdmin, requireProject, (req, res) => {
  const format = req.query.format;
  const limit = Number(req.query.limit) || 200;

  if (format === "csv") {
    res.setHeader("Content-Type", "text/csv");
    res.setHeader("Content-Disposition", `attachment; filename="${req.project.id}-attempts.csv"`);
    return res.send(db.exportAuthAttemptsCsv(req.project.id, limit));
  }
  return res.json({ attempts: db.getAuthAttempts(req.project.id, limit) });
});

// ---------------------------------------------------------------------------
// v1 API routes
// ---------------------------------------------------------------------------

const v1Router = express.Router();
v1Router.use("/projects/:projectId", requireProject);

v1Router.post("/projects/:projectId/auth/challenge", async (req, res) => {
  return handleChallenge(req, res, req.project);
});

v1Router.post("/projects/:projectId/auth/verify", async (req, res) => {
  return handleVerify(req, res, req.project);
});

v1Router.post("/projects/:projectId/auth/refresh", async (req, res) => {
  const { refreshToken } = req.body || {};
  if (!refreshToken) {
    return res.status(400).json({ code: "MISSING_REFRESH_TOKEN", message: "Refresh token requerido" });
  }
  const stored = db.getRefreshToken(refreshToken);
  if (!stored || stored.project_id !== req.project.id) {
    return res.status(401).json({ code: "INVALID_REFRESH_TOKEN", message: "Refresh token invalido o expirado" });
  }
  const tokenId = crypto.randomUUID();
  const token = jwt.sign(
    { address: stored.address, projectId: stored.project_id },
    JWT_SECRET,
    { expiresIn: TOKEN_TTL, jwtid: tokenId }
  );
  return res.json({ token });
});

v1Router.get("/projects/:projectId/me", projectRequireAuth(), (req, res) => {
  return res.json({ authenticated: true, address: req.user.address, projectId: req.user.projectId });
});

v1Router.post("/projects/:projectId/auth/logout", projectRequireAuth(), async (req, res) => {
  if (req.user?.jti) {
    await revokeToken(req.user.jti, req.user.exp || Math.floor(Date.now() / 1000) + 3600);
  }
  if (req.body?.refreshToken) {
    db.revokeRefreshToken(req.body.refreshToken);
  }
  return res.json({ ok: true, message: "Sesion cerrada" });
});

app.use("/v1", v1Router);

// ---------------------------------------------------------------------------
// Legacy routes (DEFAULT_PROJECT_ID)
// ---------------------------------------------------------------------------

app.post("/auth/challenge", async (req, res) => {
  const project = db.getProject(DEFAULT_PROJECT_ID);
  if (!project) {
    return res.status(500).json({ code: "DEFAULT_PROJECT_MISSING", message: "Proyecto por defecto no configurado" });
  }
  return handleChallenge(req, res, project);
});

app.post("/auth/verify", async (req, res) => {
  const project = db.getProject(DEFAULT_PROJECT_ID);
  if (!project) {
    return res.status(500).json({ code: "DEFAULT_PROJECT_MISSING", message: "Proyecto por defecto no configurado" });
  }
  return handleVerify(req, res, project);
});

app.get("/me", projectRequireAuth(), (req, res) => {
  return res.json({ authenticated: true, address: req.user.address, projectId: req.user.projectId });
});

app.post("/auth/logout", projectRequireAuth(), async (req, res) => {
  if (req.user?.jti) {
    await revokeToken(req.user.jti, req.user.exp || Math.floor(Date.now() / 1000) + 3600);
  }
  if (req.body?.refreshToken) {
    db.revokeRefreshToken(req.body.refreshToken);
  }
  return res.json({ ok: true, message: "Sesion cerrada" });
});

// ---------------------------------------------------------------------------
// Health
// ---------------------------------------------------------------------------

app.get("/health", (req, res) => {
  res.json({
    ok: true,
    chainId: EXPECTED_CHAIN_ID,
    contractConfigured: Boolean(identityContract),
    onchainValidationEnabled: !SKIP_ONCHAIN_CHECK,
    redisEnabled: Boolean(redisClient?.isOpen),
    projectsCount: db.getAllProjects().length,
    defaultProjectId: DEFAULT_PROJECT_ID,
  });
});

// ---------------------------------------------------------------------------
// Server startup
// ---------------------------------------------------------------------------

async function startServer() {
  initializeProjects();
  await initRedis();
  if (!SKIP_ONCHAIN_CHECK) {
    try {
      await assertContractDeployed();
    } catch (err) {
      console.warn("[AuthBlock] No se pudo validar CONTRACT_ADDRESS:", err.message || err);
    }
  }
  return app.listen(PORT, () => {
    console.log(`AuthBlock backend iniciado en http://localhost:${PORT}`);
    console.log(`Panel admin: http://localhost:${PORT}/admin`);
  });
}

if (require.main === module) {
  startServer();
}

module.exports = { app, startServer };
