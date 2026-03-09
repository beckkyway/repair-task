import bcrypt from 'bcryptjs';
import { getDb } from '../config/database.js';

export function runSeeds(db) {
  const existing = db.prepare('SELECT COUNT(*) as count FROM users').get();
  if (existing.count > 0) return;

  const hash = (pw) => bcrypt.hashSync(pw, 10);

  // Пользователи
  const insertUser = db.prepare(
    'INSERT INTO users (name, email, password, role) VALUES (?, ?, ?, ?)'
  );

  const dispatcher = insertUser.run('Анна Диспетчер', 'dispatcher@repair.local', hash('dispatch123'), 'dispatcher');
  const master1 = insertUser.run('Иван Мастер', 'master1@repair.local', hash('master123'), 'master');
  const master2 = insertUser.run('Пётр Мастер', 'master2@repair.local', hash('master456'), 'master');

  const dispatcherId = dispatcher.lastInsertRowid;
  const master1Id = master1.lastInsertRowid;
  const master2Id = master2.lastInsertRowid;

  // Заявки
  const insertRequest = db.prepare(
    `INSERT INTO requests (clientName, phone, address, problemText, status, assignedTo)
     VALUES (?, ?, ?, ?, ?, ?)`
  );

  const req1 = insertRequest.run('Сергей Иванов', '+7 (900) 111-22-33', 'ул. Ленина, д. 5, кв. 12', 'Не работает кран на кухне, протечка под раковиной', 'new', null);
  const req2 = insertRequest.run('Мария Петрова', '+7 (900) 222-33-44', 'пр. Мира, д. 17, кв. 34', 'Не закрывается входная дверь, сломан замок', 'assigned', master1Id);
  const req3 = insertRequest.run('Алексей Сидоров', '+7 (900) 333-44-55', 'ул. Гагарина, д. 3, кв. 7', 'Не работает электричество в одной из комнат', 'in_progress', master1Id);
  const req4 = insertRequest.run('Елена Козлова', '+7 (900) 444-55-66', 'ул. Садовая, д. 22, кв. 56', 'Засорилась канализация в ванной', 'done', master2Id);
  const req5 = insertRequest.run('Дмитрий Новиков', '+7 (900) 555-66-77', 'пр. Победы, д. 8, кв. 101', 'Сломана батарея отопления, течёт', 'canceled', null);
  const req6 = insertRequest.run('Ольга Морозова', '+7 (900) 666-77-88', 'ул. Цветочная, д. 1, кв. 3', 'Не работает домофон, нужна замена панели', 'new', null);

  // Аудит лог
  const insertAudit = db.prepare(
    `INSERT INTO audit_log (requestId, userId, action, fromStatus, toStatus) VALUES (?, ?, ?, ?, ?)`
  );

  insertAudit.run(req1.lastInsertRowid, null, 'created', null, 'new');
  insertAudit.run(req2.lastInsertRowid, null, 'created', null, 'new');
  insertAudit.run(req2.lastInsertRowid, dispatcherId, 'assigned', 'new', 'assigned');
  insertAudit.run(req3.lastInsertRowid, null, 'created', null, 'new');
  insertAudit.run(req3.lastInsertRowid, dispatcherId, 'assigned', 'new', 'assigned');
  insertAudit.run(req3.lastInsertRowid, master1Id, 'taken', 'assigned', 'in_progress');
  insertAudit.run(req4.lastInsertRowid, null, 'created', null, 'new');
  insertAudit.run(req4.lastInsertRowid, dispatcherId, 'assigned', 'new', 'assigned');
  insertAudit.run(req4.lastInsertRowid, master2Id, 'taken', 'assigned', 'in_progress');
  insertAudit.run(req4.lastInsertRowid, master2Id, 'completed', 'in_progress', 'done');
  insertAudit.run(req5.lastInsertRowid, null, 'created', null, 'new');
  insertAudit.run(req5.lastInsertRowid, dispatcherId, 'canceled', 'new', 'canceled');
  insertAudit.run(req6.lastInsertRowid, null, 'created', null, 'new');
}

// Запуск как скрипт напрямую
if (process.argv[1] && process.argv[1].endsWith('seeds.js')) {
  const db = getDb();
  runSeeds(db);
  console.log('Seeds applied successfully');
}
