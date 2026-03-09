import Database from 'better-sqlite3';
import { runMigrations } from '../../src/db/migrations.js';
import bcrypt from 'bcryptjs';

export function createTestDb() {
  const db = new Database(':memory:');
  db.pragma('journal_mode = WAL');
  db.pragma('foreign_keys = ON');
  db.pragma('busy_timeout = 3000');
  runMigrations(db);
  return db;
}

export function seedTestDb(db) {
  const hash = (pw) => bcrypt.hashSync(pw, 4); // cost=4 для скорости тестов

  const insertUser = db.prepare(
    'INSERT INTO users (name, email, password, role) VALUES (?, ?, ?, ?)'
  );

  const dispatcher = insertUser.run('Test Dispatcher', 'dispatcher@test.local', hash('pass'), 'dispatcher');
  const master1 = insertUser.run('Test Master 1', 'master1@test.local', hash('pass'), 'master');
  const master2 = insertUser.run('Test Master 2', 'master2@test.local', hash('pass'), 'master');

  return {
    dispatcherId: dispatcher.lastInsertRowid,
    master1Id: master1.lastInsertRowid,
    master2Id: master2.lastInsertRowid,
  };
}

export function createAssignedRequest(db, masterId) {
  const result = db
    .prepare(
      `INSERT INTO requests (clientName, phone, address, problemText, status, assignedTo)
       VALUES ('Test Client', '+7 900 000 00 00', 'Test Address', 'Test Problem', 'assigned', ?)`
    )
    .run(masterId);
  return result.lastInsertRowid;
}
