"use strict";

const path = require("path");
const fs = require("fs");
const crypto = require("crypto");
const express = require("express");
const cors = require("cors");

const db = require("./db");
const config = require("./src/config");
const { v1Router, legacyAuthRouter } = require("./src/routes/auth.routes");
const adminRouter = require("./src/routes/admin.routes");
const { isRedisConnected } = require("./src/services/auth.service");

const app = express();

// ---------------------------------------------------------------------------
// Global middleware
// ---------------------------------------------------------------------------

app.use(cors({ origin: config.FRONTEND_ORIGIN === "*" ? true : config.FRONTEND_ORIGIN }));
app.use(express.json());
// Sirve el build del frontend React en producción
const frontendDist = path.join(__dirname, "frontend", "dist");
if (fs.existsSync(frontendDist)) {
  app.use(express.static(frontendDist));
}
app.use(express.static(path.join(__dirname, "legacy")));
app.disable("x-powered-by");
app.use((req, res, next) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "DENY");
  res.setHeader("Referrer-Policy", "no-referrer");
  next();
});

// ---------------------------------------------------------------------------
// Project initialization & migration from legacy JSON
// ---------------------------------------------------------------------------

function randomSecret(prefix) {
  return `${prefix}_${crypto.randomBytes(16).toString("hex")}`;
}

function buildDefaultProject() {
  return {
    id: config.DEFAULT_PROJECT_ID,
    name: "Proyecto Demo",
    secret: process.env.DEFAULT_PROJECT_SECRET || randomSecret("abs"),
    allowedOrigins: ["*"],
    allowedChainIds: [config.EXPECTED_CHAIN_ID],
    webhookUrl: null,
    createdAt: new Date().toISOString(),
  };
}

function migrateFromJson() {
  const PROJECTS_FILE_PATH =
    process.env.PROJECTS_FILE_PATH ||
    path.join(__dirname, "data", "projects.json");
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
  if (!db.projectExists(config.DEFAULT_PROJECT_ID)) {
    db.insertProject(buildDefaultProject());
  }
}

initializeProjects();

// ---------------------------------------------------------------------------
// Routes
// ---------------------------------------------------------------------------

app.get("/admin", (req, res) => {
  res.sendFile(path.join(__dirname, "legacy", "admin.html"));
});

app.use("/api/admin", adminRouter);
app.use("/v1", v1Router);
app.use("/", legacyAuthRouter);

// ---------------------------------------------------------------------------
// Health
// ---------------------------------------------------------------------------

app.get("/health", (req, res) => {
  res.json({
    ok: true,
    chainId: config.EXPECTED_CHAIN_ID,
    contractConfigured: Boolean(config.identityContract),
    onchainValidationEnabled: !config.SKIP_ONCHAIN_CHECK,
    redisEnabled: isRedisConnected(),
    projectsCount: db.getAllProjects().length,
    defaultProjectId: config.DEFAULT_PROJECT_ID,
  });
});

// SPA fallback: rutas no-API devuelven index.html del frontend React
if (fs.existsSync(frontendDist)) {
  app.get("*path", (req, res, next) => {
    if (req.path.startsWith("/v1") || req.path.startsWith("/api") ||
        req.path.startsWith("/auth") || req.path === "/me" ||
        req.path === "/health" || req.path.startsWith("/admin")) {
      return next();
    }
    res.sendFile(path.join(frontendDist, "index.html"));
  });
}

module.exports = app;
