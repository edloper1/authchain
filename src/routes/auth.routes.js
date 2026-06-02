"use strict";

const crypto = require("crypto");
const express = require("express");
const jwt = require("jsonwebtoken");

const db = require("../../db");
const config = require("../config");
const requireProject = require("../middleware/requireProject");
const projectRequireAuth = require("../middleware/projectRequireAuth");
const {
  handleChallenge,
  handleVerify,
  revokeToken,
} = require("../services/auth.service");

// ---------------------------------------------------------------------------
// v1 router: /v1/projects/:projectId/...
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
    return res.status(400).json({
      code: "MISSING_REFRESH_TOKEN",
      message: "Refresh token requerido",
    });
  }
  const stored = db.getRefreshToken(refreshToken);
  if (!stored || stored.project_id !== req.project.id) {
    return res.status(401).json({
      code: "INVALID_REFRESH_TOKEN",
      message: "Refresh token invalido o expirado",
    });
  }
  const tokenId = crypto.randomUUID();
  const token = jwt.sign(
    { address: stored.address, projectId: stored.project_id },
    config.JWT_SECRET,
    { expiresIn: config.TOKEN_TTL, jwtid: tokenId }
  );
  return res.json({ token });
});

v1Router.get(
  "/projects/:projectId/me",
  projectRequireAuth(),
  (req, res) => {
    return res.json({
      authenticated: true,
      address: req.user.address,
      projectId: req.user.projectId,
    });
  }
);

v1Router.post(
  "/projects/:projectId/auth/logout",
  projectRequireAuth(),
  async (req, res) => {
    if (req.user?.jti) {
      await revokeToken(
        req.user.jti,
        req.user.exp || Math.floor(Date.now() / 1000) + 3600
      );
    }
    if (req.body?.refreshToken) {
      db.revokeRefreshToken(req.body.refreshToken);
    }
    return res.json({ ok: true, message: "Sesion cerrada" });
  }
);

// ---------------------------------------------------------------------------
// Legacy router: /auth/*, /me  (usa DEFAULT_PROJECT_ID)
// ---------------------------------------------------------------------------

const legacyAuthRouter = express.Router();

legacyAuthRouter.post("/auth/challenge", async (req, res) => {
  const project = db.getProject(config.DEFAULT_PROJECT_ID);
  if (!project) {
    return res.status(500).json({
      code: "DEFAULT_PROJECT_MISSING",
      message: "Proyecto por defecto no configurado",
    });
  }
  return handleChallenge(req, res, project);
});

legacyAuthRouter.post("/auth/verify", async (req, res) => {
  const project = db.getProject(config.DEFAULT_PROJECT_ID);
  if (!project) {
    return res.status(500).json({
      code: "DEFAULT_PROJECT_MISSING",
      message: "Proyecto por defecto no configurado",
    });
  }
  return handleVerify(req, res, project);
});

legacyAuthRouter.get("/me", projectRequireAuth(), (req, res) => {
  return res.json({
    authenticated: true,
    address: req.user.address,
    projectId: req.user.projectId,
  });
});

legacyAuthRouter.post("/auth/logout", projectRequireAuth(), async (req, res) => {
  if (req.user?.jti) {
    await revokeToken(
      req.user.jti,
      req.user.exp || Math.floor(Date.now() / 1000) + 3600
    );
  }
  if (req.body?.refreshToken) {
    db.revokeRefreshToken(req.body.refreshToken);
  }
  return res.json({ ok: true, message: "Sesion cerrada" });
});

module.exports = { v1Router, legacyAuthRouter };
