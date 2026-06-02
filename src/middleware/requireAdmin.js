"use strict";

const config = require("../config");

function requireAdmin(req, res, next) {
  if (!config.ADMIN_API_KEY) {
    return res
      .status(500)
      .json({ code: "ADMIN_NOT_CONFIGURED", message: "ADMIN_API_KEY no configurado" });
  }
  if (req.headers["x-admin-key"] !== config.ADMIN_API_KEY) {
    return res
      .status(401)
      .json({ code: "ADMIN_UNAUTHORIZED", message: "Admin key invalida" });
  }
  return next();
}

module.exports = requireAdmin;
