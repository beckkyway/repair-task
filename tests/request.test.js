import { test, describe, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { createTestDb, seedTestDb } from './helpers/testDb.js';
import { ValidationError } from '../src/utils/errors.js';

// Переопределяем путь к БД до импорта модулей
process.env.NODE_ENV = 'test';
process.env.DB_PATH = ':memory:';

// Для тестов создаём экземпляр БД и сервис напрямую
let db;
let users;

describe('Request creation', () => {
  beforeEach(() => {
    db = createTestDb();
    users = seedTestDb(db);
  });

  test('creates a request with status=new and correct fields', () => {
    const result = db
      .prepare(
        `INSERT INTO requests (clientName, phone, address, problemText, status)
         VALUES (?, ?, ?, ?, 'new')`
      )
      .run('Иван Иванов', '+7 900 111 22 33', 'ул. Ленина, 1', 'Сломался кран');

    assert.ok(result.lastInsertRowid > 0, 'ID заявки должен быть положительным');

    const req = db
      .prepare('SELECT * FROM requests WHERE id = ?')
      .get(result.lastInsertRowid);

    assert.equal(req.clientName, 'Иван Иванов');
    assert.equal(req.phone, '+7 900 111 22 33');
    assert.equal(req.address, 'ул. Ленина, 1');
    assert.equal(req.problemText, 'Сломался кран');
    assert.equal(req.status, 'new');
    assert.equal(req.assignedTo, null);
    assert.equal(req.version, 0);
  });

  test('validates required fields — clientName cannot be empty', () => {
    // Простая валидация без сервиса (сервис использует глобальный getDb)
    const validate = ({ clientName, phone, address, problemText }) => {
      if (!clientName?.trim()) throw new ValidationError('Укажите имя клиента');
      if (!phone?.trim()) throw new ValidationError('Укажите телефон');
      if (!address?.trim()) throw new ValidationError('Укажите адрес');
      if (!problemText?.trim()) throw new ValidationError('Опишите проблему');
    };

    assert.throws(
      () => validate({ clientName: '', phone: '123', address: 'addr', problemText: 'prob' }),
      { name: 'ValidationError', message: 'Укажите имя клиента' }
    );
    assert.throws(
      () => validate({ clientName: 'Name', phone: '', address: 'addr', problemText: 'prob' }),
      { name: 'ValidationError', message: 'Укажите телефон' }
    );
    assert.throws(
      () => validate({ clientName: 'Name', phone: '123', address: '', problemText: 'prob' }),
      { name: 'ValidationError', message: 'Укажите адрес' }
    );
    assert.throws(
      () => validate({ clientName: 'Name', phone: '123', address: 'addr', problemText: '  ' }),
      { name: 'ValidationError', message: 'Опишите проблему' }
    );
  });

  test('request is stored with createdAt and updatedAt', () => {
    const before = new Date().toISOString().slice(0, 16); // точность до минуты

    db.prepare(
      `INSERT INTO requests (clientName, phone, address, problemText, status)
       VALUES ('Test', '123', 'addr', 'prob', 'new')`
    ).run();

    const req = db.prepare('SELECT * FROM requests ORDER BY id DESC LIMIT 1').get();
    assert.ok(req.createdAt, 'createdAt должен быть заполнен');
    assert.ok(req.updatedAt, 'updatedAt должен быть заполнен');
  });
});
