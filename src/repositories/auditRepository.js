import { getDb } from '../config/database.js';

export const auditRepository = {
  log({ requestId, userId, action, fromStatus, toStatus }) {
    return getDb()
      .prepare(
        `INSERT INTO audit_log (requestId, userId, action, fromStatus, toStatus)
         VALUES (?, ?, ?, ?, ?)`
      )
      .run(requestId, userId ?? null, action, fromStatus ?? null, toStatus ?? null);
  },

  findByRequest(requestId) {
    return getDb()
      .prepare(
        `SELECT a.*, u.name as userName
         FROM audit_log a
         LEFT JOIN users u ON a.userId = u.id
         WHERE a.requestId = ?
         ORDER BY a.createdAt ASC`
      )
      .all(requestId);
  },
};
