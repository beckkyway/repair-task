import express from 'express';
import session from 'express-session';
import methodOverride from 'method-override';
import { createRequire } from 'module';
import { fileURLToPath } from 'url';
import path from 'path';

import { getDb } from './config/database.js';
import authRoutes from './routes/auth.js';
import requestRoutes from './routes/requests.js';
import dispatcherRoutes from './routes/dispatcher.js';
import masterRoutes from './routes/master.js';
import { errorHandler } from './middleware/errorHandler.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const require = createRequire(import.meta.url);
const ConnectSQLite = require('connect-sqlite3')(session);

export function createApp() {
  const app = express();

  // Инициализация БД при старте
  getDb();

  // Шаблонизатор
  app.set('view engine', 'ejs');
  app.set('views', path.join(__dirname, 'views'));

  // Middleware
  app.use(express.urlencoded({ extended: true }));
  app.use(express.json());
  app.use(methodOverride('_method'));

  // Сессии
  const dbPath = process.env.DB_PATH || './data/repair.db';
  const sessionStore = new ConnectSQLite({
    db: path.basename(dbPath),
    dir: path.dirname(dbPath),
    table: 'sessions',
  });

  app.use(
    session({
      store: sessionStore,
      secret: process.env.SESSION_SECRET || 'dev-secret-change-in-prod',
      resave: false,
      saveUninitialized: false,
      cookie: {
        maxAge: 8 * 60 * 60 * 1000, // 8 часов
        httpOnly: true,
      },
    })
  );

  // Передача данных пользователя во все шаблоны
  app.use((req, res, next) => {
    res.locals.user = req.session?.userId ? req.session : null;
    next();
  });

  // Корневой редирект
  app.get('/', (req, res) => {
    if (!req.session?.userId) return res.redirect('/requests/new');
    if (req.session.role === 'dispatcher') return res.redirect('/dispatcher');
    return res.redirect('/master');
  });

  // Маршруты
  app.use('/', authRoutes);
  app.use('/requests', requestRoutes);
  app.use('/dispatcher', dispatcherRoutes);
  app.use('/master', masterRoutes);

  // 404
  app.use((req, res) => {
    res.status(404).render('error', {
      title: 'Страница не найдена',
      message: 'Запрошенная страница не существует',
    });
  });

  // Обработчик ошибок
  app.use(errorHandler);

  return app;
}
