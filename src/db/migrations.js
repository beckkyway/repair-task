export function runMigrations(db) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id        INTEGER PRIMARY KEY AUTOINCREMENT,
      name      TEXT NOT NULL,
      email     TEXT UNIQUE NOT NULL,
      password  TEXT NOT NULL,
      role      TEXT NOT NULL CHECK(role IN ('dispatcher', 'master')),
      createdAt TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS requests (
      id          INTEGER PRIMARY KEY AUTOINCREMENT,
      clientName  TEXT NOT NULL,
      phone       TEXT NOT NULL,
      address     TEXT NOT NULL,
      problemText TEXT NOT NULL,
      status      TEXT NOT NULL DEFAULT 'new'
                  CHECK(status IN ('new', 'assigned', 'in_progress', 'done', 'canceled')),
      assignedTo  INTEGER REFERENCES users(id),
      version     INTEGER NOT NULL DEFAULT 0,
      createdAt   TEXT NOT NULL DEFAULT (datetime('now')),
      updatedAt   TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS audit_log (
      id         INTEGER PRIMARY KEY AUTOINCREMENT,
      requestId  INTEGER NOT NULL REFERENCES requests(id),
      userId     INTEGER REFERENCES users(id),
      action     TEXT NOT NULL,
      fromStatus TEXT,
      toStatus   TEXT,
      createdAt  TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);
}
