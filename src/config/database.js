import Database from 'better-sqlite3';
import { runMigrations } from '../db/migrations.js';
import { runSeeds } from '../db/seeds.js';

let db;

export function getDb() {
  if (!db) {
    const dbPath = process.env.DB_PATH || './data/repair.db';
    db = new Database(dbPath);
    db.pragma('journal_mode = WAL');
    db.pragma('foreign_keys = ON');
    db.pragma('busy_timeout = 5000');
    runMigrations(db);
    if (process.env.NODE_ENV !== 'test') {
      runSeeds(db);
    }
  }
  return db;
}

export function closeDb() {
  if (db) {
    db.close();
    db = null;
  }
}

export function resetDb() {
  db = null;
}
