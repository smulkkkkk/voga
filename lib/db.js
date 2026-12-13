// Banco SQLite embutido no Node (node:sqlite). Todas as consultas usam
// parâmetros preparados — nunca concatenação de strings (anti SQL injection).
import { DatabaseSync } from "node:sqlite";
import fs from "node:fs";
import path from "node:path";

export function openDb(file) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const db = new DatabaseSync(file);
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;
    PRAGMA secure_delete = ON;

    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY,
      email TEXT NOT NULL UNIQUE COLLATE NOCASE,
      name TEXT NOT NULL,
      pass_hash TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'user' CHECK (role IN ('user','admin')),
      plan TEXT NOT NULL DEFAULT 'free',
      plan_until INTEGER,
      disabled INTEGER NOT NULL DEFAULT 0,
      totp_secret TEXT,
      totp_last INTEGER NOT NULL DEFAULT -1,
      failed_logins INTEGER NOT NULL DEFAULT 0,
      locked_until INTEGER NOT NULL DEFAULT 0,
      lang TEXT NOT NULL DEFAULT 'en',
      level TEXT NOT NULL DEFAULT 'iniciante',
      mascot TEXT NOT NULL DEFAULT 'zuri',
      langs TEXT NOT NULL DEFAULT '["en"]',
      xp INTEGER NOT NULL DEFAULT 0,
      streak INTEGER NOT NULL DEFAULT 0,
      last_active TEXT,
      daily_goal INTEGER NOT NULL DEFAULT 50,
      created_at INTEGER NOT NULL,
      pass_changed_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS sessions (
      id_hash TEXT PRIMARY KEY,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      csrf TEXT NOT NULL,
      created_at INTEGER NOT NULL,
      last_seen INTEGER NOT NULL,
      ip TEXT,
      ua TEXT
    );
    CREATE INDEX IF NOT EXISTS sessions_user ON sessions(user_id);

    CREATE TABLE IF NOT EXISTS pending_2fa (
      token_hash TEXT PRIMARY KEY,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      expires INTEGER NOT NULL,
      attempts INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS usage (
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      day TEXT NOT NULL,
      ai INTEGER NOT NULL DEFAULT 0,
      xp INTEGER NOT NULL DEFAULT 0,
      PRIMARY KEY (user_id, day)
    );

    CREATE TABLE IF NOT EXISTS cards (
      id INTEGER PRIMARY KEY,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      lang TEXT NOT NULL,
      card_key TEXT NOT NULL,
      front TEXT NOT NULL,
      back TEXT NOT NULL,
      custom INTEGER NOT NULL DEFAULT 0,
      ease REAL NOT NULL DEFAULT 2.5,
      interval INTEGER NOT NULL DEFAULT 0,
      reps INTEGER NOT NULL DEFAULT 0,
      lapses INTEGER NOT NULL DEFAULT 0,
      due INTEGER NOT NULL,
      created_at INTEGER NOT NULL,
      UNIQUE (user_id, lang, card_key)
    );
    CREATE INDEX IF NOT EXISTS cards_due ON cards(user_id, lang, due);

    CREATE TABLE IF NOT EXISTS videos (
      id INTEGER PRIMARY KEY,
      lang TEXT NOT NULL,
      title TEXT NOT NULL,
      youtube_id TEXT NOT NULL,
      kind TEXT NOT NULL,
      level TEXT NOT NULL,
      created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
      created_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS audit (
      id INTEGER PRIMARY KEY,
      at INTEGER NOT NULL,
      user_id INTEGER,
      actor_id INTEGER,
      action TEXT NOT NULL,
      detail TEXT,
      ip TEXT
    );
    CREATE INDEX IF NOT EXISTS audit_at ON audit(at);
  `);
  return db;
}
