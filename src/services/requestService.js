import { getDb } from '../config/database.js';
import { requestRepository } from '../repositories/requestRepository.js';
import { userRepository } from '../repositories/userRepository.js';
import { auditRepository } from '../repositories/auditRepository.js';
import {
  ValidationError,
  NotFoundError,
  ConflictError,
  ForbiddenError,
} from '../utils/errors.js';

export const requestService = {
  getAll(status = null) {
    return requestRepository.findAll(status);
  },

  getByMaster(masterId) {
    return requestRepository.findByMaster(masterId);
  },

  getById(id) {
    const req = requestRepository.findById(id);
    if (!req) throw new NotFoundError('Заявка не найдена');
    return req;
  },

  create({ clientName, phone, address, problemText }) {
    if (!clientName?.trim()) throw new ValidationError('Укажите имя клиента');
    if (!phone?.trim()) throw new ValidationError('Укажите телефон');
    if (!address?.trim()) throw new ValidationError('Укажите адрес');
    if (!problemText?.trim()) throw new ValidationError('Опишите проблему');

    const req = requestRepository.create({ clientName: clientName.trim(), phone: phone.trim(), address: address.trim(), problemText: problemText.trim() });
    auditRepository.log({ requestId: req.id, userId: null, action: 'created', fromStatus: null, toStatus: 'new' });
    return req;
  },

  assign(requestId, masterId, dispatcherId) {
    const req = requestRepository.findByIdRaw(requestId);
    if (!req) throw new NotFoundError('Заявка не найдена');
    if (req.status === 'canceled' || req.status === 'done') {
      throw new ConflictError(`Нельзя назначить мастера для заявки со статусом "${req.status}"`);
    }

    const master = userRepository.findById(masterId);
    if (!master || master.role !== 'master') throw new ValidationError('Мастер не найден');

    const updated = requestRepository.updateStatus(requestId, 'assigned', masterId);
    auditRepository.log({ requestId, userId: dispatcherId, action: 'assigned', fromStatus: req.status, toStatus: 'assigned' });
    return updated;
  },

  cancel(requestId, dispatcherId) {
    const req = requestRepository.findByIdRaw(requestId);
    if (!req) throw new NotFoundError('Заявка не найдена');
    if (req.status === 'done' || req.status === 'canceled') {
      throw new ConflictError(`Нельзя отменить заявку со статусом "${req.status}"`);
    }

    const updated = requestRepository.updateStatus(requestId, 'canceled');
    auditRepository.log({ requestId, userId: dispatcherId, action: 'canceled', fromStatus: req.status, toStatus: 'canceled' });
    return updated;
  },

  // Критический метод с двойной защитой от гонки:
  // 1. BEGIN IMMEDIATE — захватывает write lock на уровне SQLite
  // 2. Проверка version — оптимистичная блокировка (CAS)
  takeToWork(requestId, masterId) {
    const db = getDb();

    const tx = db.transaction(() => {
      const req = db.prepare('SELECT * FROM requests WHERE id = ?').get(requestId);

      if (!req) throw new NotFoundError('Заявка не найдена');
      if (req.status !== 'assigned') {
        throw new ConflictError(`Заявка не в статусе "назначена" (текущий: ${req.status})`);
      }
      if (req.assignedTo !== masterId) {
        throw new ForbiddenError('Эта заявка назначена другому мастеру');
      }

      const result = db
        .prepare(
          `UPDATE requests
           SET status = 'in_progress', updatedAt = datetime('now'), version = version + 1
           WHERE id = ? AND status = 'assigned' AND version = ?`
        )
        .run(requestId, req.version);

      if (result.changes === 0) {
        throw new ConflictError('Заявка уже изменена конкурирующим запросом');
      }

      db.prepare(
        `INSERT INTO audit_log (requestId, userId, action, fromStatus, toStatus)
         VALUES (?, ?, 'taken', 'assigned', 'in_progress')`
      ).run(requestId, masterId);

      return db.prepare('SELECT * FROM requests WHERE id = ?').get(requestId);
    });

    // BEGIN IMMEDIATE — write lock захватывается сразу, до первого чтения
    return tx.immediate();
  },

  complete(requestId, masterId) {
    const req = requestRepository.findByIdRaw(requestId);
    if (!req) throw new NotFoundError('Заявка не найдена');
    if (req.assignedTo !== masterId) throw new ForbiddenError('Эта заявка назначена другому мастеру');
    if (req.status !== 'in_progress') {
      throw new ConflictError(`Завершить можно только заявку в работе (текущий статус: ${req.status})`);
    }

    const updated = requestRepository.updateStatus(requestId, 'done');
    auditRepository.log({ requestId, userId: masterId, action: 'completed', fromStatus: 'in_progress', toStatus: 'done' });
    return updated;
  },

  getMasters() {
    return userRepository.findAllMasters();
  },
};
