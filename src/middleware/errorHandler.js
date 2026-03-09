import { AppError } from '../utils/errors.js';

export function errorHandler(err, req, res, next) {
  if (err instanceof AppError) {
    // API-запросы — JSON
    if (req.headers.accept?.includes('application/json')) {
      return res.status(err.status).json({ error: err.message });
    }
    // Браузерные запросы — flash + redirect обратно
    req.session.flash = [{ type: 'error', text: err.message }];
    return res.redirect('back');
  }

  console.error('Unhandled error:', err);
  if (req.headers.accept?.includes('application/json')) {
    return res.status(500).json({ error: 'Внутренняя ошибка сервера' });
  }
  res.status(500).render('error', {
    title: 'Ошибка сервера',
    message: 'Что-то пошло не так. Попробуйте позже.',
    user: req.session,
  });
}
