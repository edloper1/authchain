"use strict";

const db = require("../../db");

function requireProject(req, res, next) {
  const project = db.getProject(req.params.projectId);
  if (!project) {
    return res
      .status(404)
      .json({ code: "PROJECT_NOT_FOUND", message: "Proyecto no encontrado" });
  }
  req.project = project;
  return next();
}

module.exports = requireProject;
