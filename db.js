const Database = require("better-sqlite3");
const path = require("path");
const fs = require("fs");

const DB_PATH = process.env.DB_PATH || path.join(__dirname, "data", "authblock.db");

let _db = null;

function db() {
  if (_db) return _db;
  if (DB_PATH !== ":memory:") {
    const dir = path.dirname(DB_PATH);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  }
  _db = new Database(DB_PATH);
  _db.pragma("journal_mode = WAL");
  _db.pragma("foreign_keys = ON");
  migrate(_db);
  return _db;
}

function resetDb() {
  if (_db) {
    _db.close();
    _db = null;
  }
}

function migrate(database) {
  database.exec(`
    CREATE TABLE IF NOT EXISTS projects (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      secret TEXT NOT NULL,
      allowed_origins TEXT NOT NULL DEFAULT '["*"]',
      allowed_chain_ids TEXT NOT NULL,
      webhook_url TEXT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS auth_attempts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      project_id TEXT NOT NULL,
      status TEXT NOT NULL,
      stage TEXT NOT NULL,
      detail TEXT NOT NULL,
      at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_auth_attempts_project ON auth_attempts(project_id);
    CREATE INDEX IF NOT EXISTS idx_auth_attempts_at ON auth_attempts(at);

    CREATE TABLE IF NOT EXISTS refresh_tokens (
      id TEXT PRIMARY KEY,
      project_id TEXT NOT NULL,
      address TEXT NOT NULL,
      expires_at INTEGER NOT NULL,
      revoked INTEGER NOT NULL DEFAULT 0,
      created_at INTEGER NOT NULL DEFAULT (unixepoch())
    );
  `);
}

// --- Projects ---

function deserializeProject(row) {
  return {
    id: row.id,
    name: row.name,
    secret: row.secret,
    allowedOrigins: JSON.parse(row.allowed_origins),
    allowedChainIds: JSON.parse(row.allowed_chain_ids),
    webhookUrl: row.webhook_url || null,
    createdAt: row.created_at,
  };
}

function getProject(id) {
  const row = db().prepare("SELECT * FROM projects WHERE id = ?").get(id);
  return row ? deserializeProject(row) : null;
}

function getAllProjects() {
  return db().prepare("SELECT * FROM projects ORDER BY created_at ASC").all().map(deserializeProject);
}

function projectExists(id) {
  return !!db().prepare("SELECT 1 FROM projects WHERE id = ?").get(id);
}

function insertProject(project) {
  db().prepare(`
    INSERT INTO projects (id, name, secret, allowed_origins, allowed_chain_ids, webhook_url, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(
    project.id,
    project.name,
    project.secret,
    JSON.stringify(project.allowedOrigins),
    JSON.stringify(project.allowedChainIds),
    project.webhookUrl || null,
    project.createdAt,
  );
}

function updateProjectSecret(id, secret) {
  db().prepare("UPDATE projects SET secret = ? WHERE id = ?").run(secret, id);
}

// --- Auth attempts ---

function addAuthAttempt(projectId, status, stage, detail) {
  db().prepare(`
    INSERT INTO auth_attempts (project_id, status, stage, detail, at)
    VALUES (?, ?, ?, ?, ?)
  `).run(projectId, status, stage, detail, new Date().toISOString());
}

function getAuthAttempts(projectId, limit = 200) {
  return db().prepare(`
    SELECT status, stage, detail, at
    FROM auth_attempts
    WHERE project_id = ?
    ORDER BY id DESC
    LIMIT ?
  `).all(projectId, limit);
}

function exportAuthAttemptsCsv(projectId, limit = 5000) {
  const rows = db().prepare(`
    SELECT at, status, stage, detail
    FROM auth_attempts
    WHERE project_id = ?
    ORDER BY id DESC
    LIMIT ?
  `).all(projectId, limit);
  const header = "at,status,stage,detail";
  const lines = rows.map((r) => `${r.at},${r.status},${r.stage},"${r.detail}"`);
  return [header, ...lines].join("\n");
}

// --- Refresh tokens ---

function storeRefreshToken(id, projectId, address, expiresAt) {
  db().prepare(`
    INSERT INTO refresh_tokens (id, project_id, address, expires_at)
    VALUES (?, ?, ?, ?)
  `).run(id, projectId, address, expiresAt);
}

function getRefreshToken(id) {
  return db().prepare(
    "SELECT * FROM refresh_tokens WHERE id = ? AND revoked = 0 AND expires_at > ?"
  ).get(id, Math.floor(Date.now() / 1000));
}

function revokeRefreshToken(id) {
  db().prepare("UPDATE refresh_tokens SET revoked = 1 WHERE id = ?").run(id);
}

function cleanupExpiredRefreshTokens() {
  db().prepare("DELETE FROM refresh_tokens WHERE expires_at < ?").run(Math.floor(Date.now() / 1000));
}

module.exports = {
  resetDb,
  getProject,
  getAllProjects,
  projectExists,
  insertProject,
  updateProjectSecret,
  addAuthAttempt,
  getAuthAttempts,
  exportAuthAttemptsCsv,
  storeRefreshToken,
  getRefreshToken,
  revokeRefreshToken,
  cleanupExpiredRefreshTokens,
};
