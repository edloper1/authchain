"use strict";

require("dotenv").config();

const { validateEnv } = require("./src/config");
const config = require("./src/config");
const app = require("./app");
const {
  initRedis,
  assertContractDeployed,
} = require("./src/services/auth.service");

validateEnv();

async function startServer() {
  await initRedis();
  if (!config.SKIP_ONCHAIN_CHECK) {
    try {
      await assertContractDeployed();
    } catch (err) {
      console.warn(
        "[AuthBlock] No se pudo validar CONTRACT_ADDRESS:",
        err.message || err
      );
    }
  }
  return app.listen(config.PORT, () => {
    console.log(`AuthBlock backend iniciado en http://localhost:${config.PORT}`);
    console.log(`Panel admin: http://localhost:${config.PORT}/admin`);
  });
}

if (require.main === module) {
  startServer();
}

module.exports = { app, startServer };
