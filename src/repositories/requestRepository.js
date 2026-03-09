import { getDb } from '../config/database.js';

export const requestRepository = {
  findAll(status = null) {
    if (status) {
      return getDb()
        .prepare(
          `SELECT r.*, u.name as masterName
           FROM requests r
           LEFT JOIN users u ON r.assignedTo = u.id
           WHERE r.status = ?
           ORDER BY r.createdAt DESC`
        )
        .all(status);
    }
    return getDb()
      .prepare(
        `SELECT r.*, u.name as masterName
         FROM requests r
         LEFT JOIN users u ON r.assignedTo = u.id
         ORDER BY r.createdAt DESC`
      )
      .all();
  },

  findByMaster(masterId) {
    return getDb()
      .prepare(
        `SELECT r.*, u.name as masterName
         FROM requests r
         LEFT JOIN users u ON r.assignedTo = u.id
         WHERE r.assignedTo = ?
         ORDER BY r.createdAt DESC`
      )
      .all(masterId);
  },

  findById(id) {
    return getDb()
      .prepare(
        `SELECT r.*, u.name as masterName
         FROM requests r
         LEFT JOIN users u ON r.assignedTo = u.id
         WHERE r.id = ?`
      )
      .get(id);
  },

  findByIdRaw(id) {
    return getDb().prepare('SELECT * FROM requests WHERE id = ?').get(id);
  },

  create({ clientName, phone, address, problemText }) {
    const result = getDb()
      .prepare(
        `INSERT INTO requests (clientName, phone, address, problemText, status)
         VALUES (?, ?, ?, ?, 'new')`
      )
      .run(clientName, phone, address, problemText);
    return this.findById(result.lastInsertRowid);
  },

  updateStatus(id, status, assignedTo = undefined) {
    if (assignedTo !== undefined) {
      getDb()
        .prepare(
          `UPDATE requests SET status = ?, assignedTo = ?, updatedAt = datetime('now'), version = version + 1
           WHERE id = ?`
        )
        .run(status, assignedTo, id);
    } else {
      getDb()
        .prepare(
          `UPDATE requests SET status = ?, updatedAt = datetime('now'), version = version + 1
           WHERE id = ?`
        )
        .run(status, id);
    }
    return this.findById(id);
  },
};
