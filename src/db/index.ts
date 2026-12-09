import fs from 'node:fs';
import path from 'node:path';
import Database from 'better-sqlite3';
import { drizzle } from 'drizzle-orm/better-sqlite3';

import { mikeSchema } from './schema';
import type { MikeDatabase } from './schema';
import { seedIfEmpty } from './seed';

interface DbContainer {
  dbPath: string;
  sqlite: Database.Database;
  db: MikeDatabase;
}

declare global {
  var __mikeDbContainer: DbContainer | undefined;
}

const SCHEMA_SQL = `
CREATE TABLE IF NOT EXISTS budget_accounts (
  code TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  kro TEXT NOT NULL,
  unit_code TEXT NOT NULL,
  fiscal_year INTEGER NOT NULL,
  pagu_revisi INTEGER NOT NULL,
  realisasi INTEGER NOT NULL,
  outstanding INTEGER NOT NULL,
  blocked INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS rpd_monthly (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  account_code TEXT NOT NULL REFERENCES budget_accounts(code),
  month INTEGER NOT NULL,
  target_amount INTEGER NOT NULL,
  realisasi_amount INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS tagihan (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  tagihan_no TEXT NOT NULL UNIQUE,
  client_request_id TEXT UNIQUE,
  account_code TEXT NOT NULL REFERENCES budget_accounts(code),
  unit_code TEXT NOT NULL,
  activity_name TEXT NOT NULL,
  participants INTEGER,
  days INTEGER,
  unit_rate INTEGER,
  amount INTEGER NOT NULL,
  stage TEXT NOT NULL,
  pic_name TEXT,
  st_no TEXT,
  nd_no TEXT,
  spby_no TEXT,
  is_demo_seed INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS revision_requests (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  request_code TEXT NOT NULL UNIQUE,
  fiscal_year INTEGER NOT NULL,
  source_account_code TEXT NOT NULL,
  target_account_code TEXT NOT NULL,
  source_semula INTEGER NOT NULL,
  source_menjadi INTEGER NOT NULL,
  target_semula INTEGER NOT NULL,
  target_menjadi INTEGER NOT NULL,
  status TEXT NOT NULL,
  approved_at TEXT
);
`;

function resolveDbPath(): string {
  const configured = process.env.MIKE_DB_PATH?.trim();
  if (configured) {
    return configured;
  }
  return path.join(process.cwd(), 'data', 'mike.db');
}

function initializeContainer(dbPath: string): DbContainer {
  fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  const sqlite = new Database(dbPath);
  sqlite.pragma('journal_mode = WAL');
  sqlite.pragma('foreign_keys = ON');
  sqlite.exec(SCHEMA_SQL);

  const db = drizzle(sqlite, { schema: mikeSchema });
  seedIfEmpty(db);

  return { dbPath, sqlite, db };
}

function ensureContainer(): DbContainer {
  const targetPath = resolveDbPath();
  const current = globalThis.__mikeDbContainer;

  if (current && current.dbPath === targetPath) {
    return current;
  }

  if (current) {
    current.sqlite.close();
    globalThis.__mikeDbContainer = undefined;
  }

  const next = initializeContainer(targetPath);
  globalThis.__mikeDbContainer = next;
  return next;
}

/**
 * Returns the Drizzle SQLite database instance, initializing tables and demo seed on first run.
 */
export function getDb(): MikeDatabase {
  return ensureContainer().db;
}

/**
 * Returns the underlying better-sqlite3 Database instance for explicit synchronous transactions.
 */
export function getSqlite(): Database.Database {
  return ensureContainer().sqlite;
}

/**
 * Closes any active SQLite connection so tests can swap MIKE_DB_PATH cleanly.
 */
export function resetDbConnectionForTests(): void {
  const current = globalThis.__mikeDbContainer;
  if (current) {
    current.sqlite.close();
    globalThis.__mikeDbContainer = undefined;
  }
}
