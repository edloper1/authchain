"use strict";

const crypto = require("crypto");
const express = require("express");

const db = require("../../db");
const config = require("../config");
const requireAdmin = require("../middleware/requireAdmin");
const requireProject = require("../middleware/requireProject");

const router = express.Router();

function randomSecret(prefix) {
  return `${prefix}_${crypto.randomBytes(16).toString("hex")}`;
}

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

router.get("/projects", requireAdmin, (req, res) => {
  return res.json({ projects: db.getAllProjects().map(sanitizeProject) });
});

router.post("/projects", requireAdmin, (req, res) => {
  const name = String(req.body?.name || "").trim();
  const projectId = String(req.body?.projectId || "")
    .trim()
    .toLowerCase();
  const webhookUrl = req.body?.webhookUrl
    ? String(req.body.webhookUrl).trim()
    : null;
  const allowedOrigins =
    Array.isArray(req.body?.allowedOrigins) &&
    req.body.allowedOrigins.length > 0
      ? req.body.allowedOrigins.map((o) => String(o).trim())
      : ["*"];
  const allowedChainIds =
    Array.isArray(req.body?.allowedChainIds) &&
    req.body.allowedChainIds.length > 0
      ? req.body.allowedChainIds.map(Number).filter(Number.isFinite)
      : [config.EXPECTED_CHAIN_ID];

  if (!name || !projectId) {
    return res
      .status(400)
      .json({ code: "INVALID_INPUT", message: "name y projectId son requeridos" });
  }
  if (!/^[a-z0-9-]+$/.test(projectId)) {
    return res.status(400).json({
      code: "INVALID_PROJECT_ID",
      message: "projectId solo permite a-z, 0-9 y -",
    });
  }
  if (db.projectExists(projectId)) {
    return res
      .status(409)
      .json({ code: "PROJECT_EXISTS", message: "El projectId ya existe" });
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

router.post(
  "/projects/:projectId/rotate-secret",
  requireAdmin,
  requireProject,
  (req, res) => {
    const newSecret = randomSecret("abs");
    db.updateProjectSecret(req.project.id, newSecret);
    return res.json({
      project: sanitizeProject({ ...req.project, secret: newSecret }),
    });
  }
);

router.get(
  "/projects/:projectId/attempts",
  requireAdmin,
  requireProject,
  (req, res) => {
    const format = req.query.format;
    const limit = Number(req.query.limit) || 200;

    if (format === "csv") {
      res.setHeader("Content-Type", "text/csv");
      res.setHeader(
        "Content-Disposition",
        `attachment; filename="${req.project.id}-attempts.csv"`
      );
      return res.send(db.exportAuthAttemptsCsv(req.project.id, limit));
    }
    return res.json({ attempts: db.getAuthAttempts(req.project.id, limit) });
  }
);

module.exports = router;
