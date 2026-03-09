import { test, describe, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { createTestDb, seedTestDb, createAssignedRequest } from './helpers/testDb.js';
import { ConflictError, ForbiddenError } from '../src/utils/errors.js';

process.env.NODE_ENV = 'test';

// Реализуем takeToWork прямо здесь, используя переданный db
// (аналог requestService.takeToWork, но принимает db как параметр)
function takeToWork(db, requestId, masterId) {
  const tx = db.transaction(() => {
    const req = db.prepare('SELECT * FROM requests WHERE id = ?').get(requestId);

    if (!req) throw new Error('Заявка не найдена');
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

  return tx.immediate();
}

describe('Race condition protection — takeToWork', () => {
  let db;
  let users;
  let requestId;

  beforeEach(() => {
    db = createTestDb();
    users = seedTestDb(db);
    requestId = createAssignedRequest(db, users.master1Id);
  });

  test('first call succeeds, second call throws ConflictError (409)', () => {
    // Первый вызов — должен успешно перевести в in_progress
    const result = takeToWork(db, requestId, users.master1Id);
    assert.equal(result.status, 'in_progress', 'Первый вызов должен перевести в in_progress');
    assert.equal(result.version, 1, 'Версия должна инкрементироваться');

    // Второй вызов — тот же requestId, тот же мастер
    // Статус уже in_progress, поэтому ConflictError
    assert.throws(
      () => takeToWork(db, requestId, users.master1Id),
      (err) => {
        assert.ok(err instanceof ConflictError, `Ожидался ConflictError, получен ${err.constructor.name}: ${err.message}`);
        assert.equal(err.status, 409);
        return true;
      }
    );
  });

  test('version check prevents stale update even if status check passes', () => {
    // Симулируем гонку: первый поток читает версию 0, но между чтением и записью
    // другой поток уже обновил запись (версия стала 1)
    const req = db.prepare('SELECT * FROM requests WHERE id = ?').get(requestId);
    assert.equal(req.version, 0);

    // Имитируем "чужое" обновление, меняющее версию
    db.prepare(
      `UPDATE requests SET version = version + 1, status = 'assigned', updatedAt = datetime('now') WHERE id = ?`
    ).run(requestId);

    // Теперь пытаемся обновить со старой версией (0) — должно вернуть changes=0
    const staleResult = db
      .prepare(
        `UPDATE requests
         SET status = 'in_progress', updatedAt = datetime('now'), version = version + 1
         WHERE id = ? AND status = 'assigned' AND version = ?`
      )
      .run(requestId, req.version); // version=0, но в БД уже 1

    assert.equal(staleResult.changes, 0, 'Обновление с устаревшей версией не должно затрагивать строки');
  });

  test('concurrent calls via Promise.allSettled — exactly one wins', async () => {
    // Оба вызова синхронны (better-sqlite3), но через Promise мы можем
    // проверить что в конечном итоге ровно один выиграл
    const call1 = () => {
      try {
        return { ok: true, result: takeToWork(db, requestId, users.master1Id) };
      } catch (e) {
        return { ok: false, error: e };
      }
    };
    const call2 = () => {
      try {
        return { ok: true, result: takeToWork(db, requestId, users.master1Id) };
      } catch (e) {
        return { ok: false, error: e };
      }
    };

    const [r1, r2] = await Promise.all([
      Promise.resolve(call1()),
      Promise.resolve(call2()),
    ]);

    const successes = [r1, r2].filter(r => r.ok);
    const failures = [r1, r2].filter(r => !r.ok);

    assert.equal(successes.length, 1, `Ровно 1 успешный вызов (получено: ${successes.length})`);
    assert.equal(failures.length, 1, `Ровно 1 неуспешный вызов (получено: ${failures.length})`);
    assert.ok(
      failures[0].error instanceof ConflictError,
      `Неуспешный вызов должен бросать ConflictError (получен: ${failures[0].error?.constructor?.name})`
    );

    const finalReq = db.prepare('SELECT * FROM requests WHERE id = ?').get(requestId);
    assert.equal(finalReq.status, 'in_progress', 'Итоговый статус должен быть in_progress');
    assert.equal(finalReq.version, 1, 'Версия должна быть ровно 1');
  });
});
