"use strict";

const jwt = require("jsonwebtoken");
const config = require("../config");
const { isTokenRevoked } = require("../services/auth.service");

function projectRequireAuth() {
  return async function requireAuth(req, res, next) {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return res
        .status(401)
        .json({ code: "MISSING_TOKEN", message: "Token requerido" });
    }
    const token = authHeader.slice("Bearer ".length);
    try {
      const payload = jwt.verify(token, config.JWT_SECRET);
      if (await isTokenRevoked(payload?.jti)) {
        return res
          .status(401)
          .json({ code: "REVOKED_TOKEN", message: "Token revocado" });
      }
      if (req.params.projectId && payload.projectId !== req.params.projectId) {
        return res
          .status(403)
          .json({ code: "PROJECT_MISMATCH", message: "Token de otro proyecto" });
      }
      req.user = payload;
      req.token = token;
      return next();
    } catch {
      return res
        .status(401)
        .json({ code: "INVALID_TOKEN", message: "Token invalido o expirado" });
    }
  };
}

module.exports = projectRequireAuth;
