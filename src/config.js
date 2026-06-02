"use strict";

const { ethers } = require("ethers");

const IDENTITY_AUTH_ABI = [
  "function isRegistered(address user) external view returns (bool)",
];

const config = {
  PORT: process.env.PORT || 3000,
  JWT_SECRET: process.env.JWT_SECRET || "dev-only-secret",
  FRONTEND_ORIGIN: process.env.FRONTEND_ORIGIN || "*",
  CHALLENGE_TTL_MS: Number(process.env.CHALLENGE_TTL_MS || 5 * 60 * 1000),
  EXPECTED_CHAIN_ID: Number(process.env.CHAIN_ID || 11155111),
  TOKEN_TTL: process.env.TOKEN_TTL || "30m",
  REFRESH_TOKEN_TTL_SECONDS: Number(
    process.env.REFRESH_TOKEN_TTL_SECONDS || 7 * 24 * 60 * 60
  ),
  SKIP_ONCHAIN_CHECK: process.env.SKIP_ONCHAIN_CHECK === "true",
  REDIS_URL: process.env.REDIS_URL || "",
  ADMIN_API_KEY: process.env.ADMIN_API_KEY || "admin-dev-key",
  DEFAULT_PROJECT_ID: process.env.DEFAULT_PROJECT_ID || "demo-app",
};

const provider = process.env.RPC_URL
  ? new ethers.JsonRpcProvider(process.env.RPC_URL)
  : null;

const identityContract =
  provider && process.env.CONTRACT_ADDRESS
    ? new ethers.Contract(
        process.env.CONTRACT_ADDRESS,
        IDENTITY_AUTH_ABI,
        provider
      )
    : null;

function validateEnv() {
  const warnings = [];
  const errors = [];
  const isProd = process.env.NODE_ENV === "production";

  if (
    !process.env.JWT_SECRET ||
    process.env.JWT_SECRET === "replace-with-strong-secret"
  ) {
    (isProd ? errors : warnings).push(
      "JWT_SECRET no configurado o usa el valor de ejemplo"
    );
  }
  if (
    !process.env.ADMIN_API_KEY ||
    process.env.ADMIN_API_KEY === "change-me-admin-key"
  ) {
    (isProd ? errors : warnings).push(
      "ADMIN_API_KEY no configurado o usa el valor de ejemplo"
    );
  }
  if (!process.env.RPC_URL && process.env.SKIP_ONCHAIN_CHECK !== "true") {
    warnings.push(
      "RPC_URL no configurado — verificacion on-chain desactivada. Agrega SKIP_ONCHAIN_CHECK=true para silenciar."
    );
  }
  if (
    !process.env.CONTRACT_ADDRESS &&
    process.env.SKIP_ONCHAIN_CHECK !== "true"
  ) {
    warnings.push(
      "CONTRACT_ADDRESS no configurado — verificacion on-chain desactivada."
    );
  }

  for (const w of warnings) console.warn(`[AuthBlock] ⚠  ${w}`);
  if (errors.length > 0) {
    for (const e of errors) console.error(`[AuthBlock] ✗  ${e}`);
    process.exit(1);
  }
}

module.exports = { ...config, provider, identityContract, validateEnv };
