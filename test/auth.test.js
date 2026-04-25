const test = require("node:test");
const assert = require("node:assert/strict");

process.env.SKIP_ONCHAIN_CHECK = "true";
process.env.CHAIN_ID = "11155111";
process.env.JWT_SECRET = "test-secret";
process.env.CHALLENGE_TTL_MS = "1200";
process.env.ADMIN_API_KEY = "test-admin";
process.env.DEFAULT_PROJECT_ID = "demo-app";
process.env.DB_PATH = ":memory:";
process.env.PROJECTS_FILE_PATH = "/nonexistent/projects.json";

const request = require("supertest");
const { ethers } = require("ethers");
const { app } = require("../server");

test("flujo auth: challenge -> verify -> me -> logout", async () => {
  const wallet = ethers.Wallet.createRandom();
  const chainId = 11155111;

  const challengeRes = await request(app)
    .post("/auth/challenge")
    .send({ address: wallet.address, chainId });

  assert.equal(challengeRes.status, 200);
  assert.ok(challengeRes.body.nonce);
  assert.ok(challengeRes.body.message);

  const signature = await wallet.signMessage(challengeRes.body.message);

  const verifyRes = await request(app).post("/auth/verify").send({
    address: wallet.address,
    chainId,
    nonce: challengeRes.body.nonce,
    signature,
  });

  assert.equal(verifyRes.status, 200);
  assert.ok(verifyRes.body.token);

  const token = verifyRes.body.token;

  const meRes = await request(app).get("/me").set("Authorization", `Bearer ${token}`);
  assert.equal(meRes.status, 200);
  assert.equal(meRes.body.authenticated, true);
  assert.equal(meRes.body.address, wallet.address.toLowerCase());

  const logoutRes = await request(app).post("/auth/logout").set("Authorization", `Bearer ${token}`);
  assert.equal(logoutRes.status, 200);
  assert.equal(logoutRes.body.ok, true);

  const meAfterLogout = await request(app).get("/me").set("Authorization", `Bearer ${token}`);
  assert.equal(meAfterLogout.status, 401);
  assert.equal(meAfterLogout.body.code, "REVOKED_TOKEN");
});

test("rechaza chainId invalido en challenge", async () => {
  const wallet = ethers.Wallet.createRandom();
  const challengeRes = await request(app)
    .post("/auth/challenge")
    .send({ address: wallet.address, chainId: 1 });

  assert.equal(challengeRes.status, 400);
  assert.equal(challengeRes.body.code, "INVALID_CHAIN");
});

test("rechaza reuso de nonce con NONCE_USED", async () => {
  const wallet = ethers.Wallet.createRandom();
  const chainId = 11155111;

  const challengeRes = await request(app)
    .post("/auth/challenge")
    .send({ address: wallet.address, chainId });
  assert.equal(challengeRes.status, 200);

  const signature = await wallet.signMessage(challengeRes.body.message);

  const firstVerify = await request(app).post("/auth/verify").send({
    address: wallet.address,
    chainId,
    nonce: challengeRes.body.nonce,
    signature,
  });
  assert.equal(firstVerify.status, 200);

  const secondVerify = await request(app).post("/auth/verify").send({
    address: wallet.address,
    chainId,
    nonce: challengeRes.body.nonce,
    signature,
  });
  assert.equal(secondVerify.status, 400);
  assert.equal(secondVerify.body.code, "NONCE_USED");
});

test("challenge expira segun TTL", async () => {
  const wallet = ethers.Wallet.createRandom();
  const chainId = 11155111;

  const challengeRes = await request(app)
    .post("/auth/challenge")
    .send({ address: wallet.address, chainId });
  assert.equal(challengeRes.status, 200);

  await new Promise((resolve) => setTimeout(resolve, 1300));
  const signature = await wallet.signMessage(challengeRes.body.message);

  const verifyRes = await request(app).post("/auth/verify").send({
    address: wallet.address,
    chainId,
    nonce: challengeRes.body.nonce,
    signature,
  });
  assert.equal(verifyRes.status, 400);
  assert.equal(verifyRes.body.code, "CHALLENGE_EXPIRED");
});

test("flujo v1 por projectId funciona", async () => {
  const wallet = ethers.Wallet.createRandom();
  const chainId = 11155111;
  const challengeRes = await request(app)
    .post("/v1/projects/demo-app/auth/challenge")
    .send({ address: wallet.address, chainId });
  assert.equal(challengeRes.status, 200);

  const signature = await wallet.signMessage(challengeRes.body.message);
  const verifyRes = await request(app).post("/v1/projects/demo-app/auth/verify").send({
    address: wallet.address,
    chainId,
    nonce: challengeRes.body.nonce,
    signature,
  });
  assert.equal(verifyRes.status, 200);

  const meRes = await request(app)
    .get("/v1/projects/demo-app/me")
    .set("Authorization", `Bearer ${verifyRes.body.token}`);
  assert.equal(meRes.status, 200);
  assert.equal(meRes.body.projectId, "demo-app");
});

test("admin crea proyecto y lista intentos", async () => {
  const created = await request(app)
    .post("/api/admin/projects")
    .set("x-admin-key", "test-admin")
    .send({
      name: "App Cliente",
      projectId: "app-cliente",
      allowedOrigins: ["*"],
      allowedChainIds: [11155111],
    });
  assert.equal(created.status, 201);
  assert.equal(created.body.project.id, "app-cliente");

  const wallet = ethers.Wallet.createRandom();
  const challengeRes = await request(app)
    .post("/v1/projects/app-cliente/auth/challenge")
    .send({ address: wallet.address, chainId: 11155111 });
  assert.equal(challengeRes.status, 200);

  const attemptsRes = await request(app)
    .get("/api/admin/projects/app-cliente/attempts")
    .set("x-admin-key", "test-admin");
  assert.equal(attemptsRes.status, 200);
  assert.ok(Array.isArray(attemptsRes.body.attempts));
  assert.ok(attemptsRes.body.attempts.length >= 1);
});
