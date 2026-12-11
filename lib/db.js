'use strict';
const mysql = require('mysql2/promise');

let pool = null;

function getPool() {
  if (!pool) {
    pool = mysql.createPool({
      host: process.env.DB_HOST || 'localhost',
      port: +(process.env.DB_PORT || 3306),
      user: process.env.DB_USER,
      password: process.env.DB_PASS,
      database: process.env.DB_NAME,
      charset: 'utf8mb4',
      waitForConnections: true,
      connectionLimit: +(process.env.DB_POOL || 8),
      dateStrings: true,
      supportBigNumbers: true,
    });
  }
  return pool;
}

async function q(sql, params) {
  const [rows] = await getPool().query(sql, params);
  return rows;
}
async function one(sql, params) {
  const rows = await q(sql, params);
  return rows[0] || null;
}

const SCHEMA = [
  `CREATE TABLE IF NOT EXISTS users (
    id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(120) NOT NULL,
    email VARCHAR(190) NOT NULL UNIQUE,
    password_hash VARCHAR(100) NOT NULL,
    role VARCHAR(20) NOT NULL DEFAULT 'editor',
    lang VARCHAR(5) NOT NULL DEFAULT 'tr',
    active TINYINT(1) NOT NULL DEFAULT 1,
    last_login DATETIME NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,
  `CREATE TABLE IF NOT EXISTS sessions (
    sid VARCHAR(128) NOT NULL PRIMARY KEY,
    expires BIGINT UNSIGNED NOT NULL,
    data MEDIUMTEXT NOT NULL,
    INDEX (expires)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,
  `CREATE TABLE IF NOT EXISTS settings (
    k VARCHAR(64) NOT NULL PRIMARY KEY,
    v LONGTEXT NOT NULL,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,
  `CREATE TABLE IF NOT EXISTS pages (
    slug VARCHAR(64) NOT NULL PRIMARY KEY,
    data LONGTEXT NOT NULL,
    updated_by INT UNSIGNED NULL,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,
  `CREATE TABLE IF NOT EXISTS items (
    id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    type VARCHAR(32) NOT NULL,
    slug VARCHAR(190) NULL,
    sort INT NOT NULL DEFAULT 0,
    status VARCHAR(16) NOT NULL DEFAULT 'published',
    item_date DATE NULL,
    data LONGTEXT NOT NULL,
    updated_by INT UNSIGNED NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX (type, status, sort),
    INDEX (type, item_date),
    UNIQUE KEY type_slug (type, slug)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,
  `CREATE TABLE IF NOT EXISTS media (
    id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    file VARCHAR(255) NOT NULL,
    original VARCHAR(255) NOT NULL,
    mime VARCHAR(100) NOT NULL,
    size INT UNSIGNED NOT NULL,
    alt VARCHAR(255) NOT NULL DEFAULT '',
    uploaded_by INT UNSIGNED NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,
  `CREATE TABLE IF NOT EXISTS submissions (
    id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    type VARCHAR(20) NOT NULL,
    ref VARCHAR(40) NOT NULL,
    name VARCHAR(190) NOT NULL DEFAULT '',
    email VARCHAR(190) NOT NULL DEFAULT '',
    phone VARCHAR(40) NOT NULL DEFAULT '',
    subject VARCHAR(255) NOT NULL DEFAULT '',
    data LONGTEXT NOT NULL,
    file VARCHAR(255) NULL,
    file_name VARCHAR(255) NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'new',
    note TEXT NULL,
    ip VARCHAR(64) NOT NULL DEFAULT '',
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX (type, status),
    INDEX (created_at)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,
  `CREATE TABLE IF NOT EXISTS ai_chats (
    id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    session VARCHAR(40) NOT NULL DEFAULT '',
    source VARCHAR(12) NOT NULL DEFAULT 'site',
    q TEXT NOT NULL,
    a MEDIUMTEXT NOT NULL,
    provider VARCHAR(16) NOT NULL DEFAULT '',
    model VARCHAR(80) NOT NULL DEFAULT '',
    lang VARCHAR(8) NOT NULL DEFAULT '',
    ok TINYINT(1) NOT NULL DEFAULT 1,
    unknown TINYINT(1) NOT NULL DEFAULT 0,
    taught TINYINT(1) NOT NULL DEFAULT 0,
    rating TINYINT NULL,
    tokens_in INT UNSIGNED NOT NULL DEFAULT 0,
    tokens_out INT UNSIGNED NOT NULL DEFAULT 0,
    ms INT UNSIGNED NOT NULL DEFAULT 0,
    ip_hash VARCHAR(32) NOT NULL DEFAULT '',
    error TEXT NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    INDEX (created_at),
    INDEX (unknown, taught),
    INDEX (ip_hash, created_at)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,
  `CREATE TABLE IF NOT EXISTS crm_log (
    id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    sub_id INT UNSIGNED NOT NULL,
    kind VARCHAR(20) NOT NULL,
    text TEXT NULL,
    ok TINYINT(1) NOT NULL DEFAULT 1,
    user_name VARCHAR(120) NOT NULL DEFAULT '',
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    INDEX (sub_id, id)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,
  `CREATE TABLE IF NOT EXISTS ai_events (
    id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    session VARCHAR(40) NOT NULL DEFAULT '',
    kind VARCHAR(20) NOT NULL,
    chat_id INT UNSIGNED NULL,
    place VARCHAR(20) NOT NULL DEFAULT '',
    page VARCHAR(190) NOT NULL DEFAULT '',
    lang VARCHAR(8) NOT NULL DEFAULT '',
    source VARCHAR(12) NOT NULL DEFAULT 'site',
    ip_hash VARCHAR(32) NOT NULL DEFAULT '',
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    INDEX (kind, created_at),
    INDEX (session)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,
  `CREATE TABLE IF NOT EXISTS openday_regs (
    id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
    ref VARCHAR(24) NOT NULL,
    event_date VARCHAR(10) NOT NULL DEFAULT '',
    parent_name VARCHAR(120) NOT NULL,
    phone VARCHAR(30) NOT NULL DEFAULT '',
    email VARCHAR(160) NOT NULL DEFAULT '',
    whatsapp VARCHAR(30) NOT NULL DEFAULT '',
    child_name VARCHAR(120) NOT NULL DEFAULT '',
    child_age TINYINT UNSIGNED NULL,
    grade VARCHAR(40) NOT NULL DEFAULT '',
    level VARCHAR(40) NOT NULL DEFAULT '',
    status VARCHAR(16) NOT NULL DEFAULT 'new',
    note TEXT NULL,
    meta TEXT NULL,
    ip_hash VARCHAR(64) NOT NULL DEFAULT '',
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    KEY (event_date), KEY (status), KEY (created_at)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,
  `CREATE TABLE IF NOT EXISTS landing_stats (
    slug VARCHAR(100) NOT NULL,
    day DATE NOT NULL,
    views INT UNSIGNED NOT NULL DEFAULT 0,
    leads INT UNSIGNED NOT NULL DEFAULT 0,
    PRIMARY KEY (slug, day)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,
  /* v1.24 — first-party, cookieless, aggregated visit / event counts (no IP, no personal data) */
  `CREATE TABLE IF NOT EXISTS mk_hits (
    day DATE NOT NULL,
    kind VARCHAR(24) NOT NULL,
    path VARCHAR(190) NOT NULL DEFAULT '/',
    channel VARCHAR(16) NOT NULL DEFAULT 'direct',
    device VARCHAR(8) NOT NULL DEFAULT 'desktop',
    lang VARCHAR(5) NOT NULL DEFAULT '',
    src VARCHAR(80) NOT NULL DEFAULT '',
    campaign VARCHAR(80) NOT NULL DEFAULT '',
    n INT UNSIGNED NOT NULL DEFAULT 0,
    PRIMARY KEY (day, kind, path, channel, device, lang, src, campaign),
    KEY k_kind (kind, day)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,
  `CREATE TABLE IF NOT EXISTS mk_cache (
    k VARCHAR(120) NOT NULL PRIMARY KEY,
    v MEDIUMTEXT,
    at DATETIME NOT NULL
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,
];

async function hasColumn(table, col) {
  const r = await one('SELECT COUNT(*) n FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME=? AND COLUMN_NAME=?', [table, col]);
  return r && +r.n > 0;
}
async function migrate() {
  for (const sql of SCHEMA) await q(sql);
  /* v1.10 — per-user permissions (NULL = all non-admin areas) */
  if (!(await hasColumn('users', 'perms'))) await q('ALTER TABLE users ADD COLUMN perms TEXT NULL AFTER role');
  /* v1.9 — richer AI logs: page, suggested actions, clicked action */
  if (!(await hasColumn('ai_chats', 'page'))) {
    await q("ALTER TABLE ai_chats ADD COLUMN page VARCHAR(190) NOT NULL DEFAULT '' AFTER source, ADD COLUMN actions VARCHAR(80) NOT NULL DEFAULT '' AFTER unknown, ADD COLUMN clicked VARCHAR(80) NOT NULL DEFAULT '' AFTER actions, ADD INDEX (session)");
  }
  /* v1.9 — CRM pipeline stage for applications */
  if (!(await hasColumn('submissions', 'stage'))) {
    await q("ALTER TABLE submissions ADD COLUMN stage VARCHAR(20) NOT NULL DEFAULT 'new' AFTER status, ADD INDEX (stage)");
  }
}

module.exports = { getPool, q, one, migrate };
