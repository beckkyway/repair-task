import { requestService } from '../services/requestService.js';
import { AppError } from '../utils/errors.js';

export const dispatcherController = {
  index(req, res, next) {
    try {
      const { status } = req.query;
      const requests = requestService.getAll(status || null);
      const masters = requestService.getMasters();
      const flash = req.session.flash || [];
      req.session.flash = [];
      const statuses = ['new', 'assigned', 'in_progress', 'done', 'canceled'];
      res.render('dispatcher/index', {
        title: 'Панель диспетчера',
        requests,
        masters,
        flash,
        currentStatus: status || '',
        statuses,
        user: req.session,
      });
    } catch (err) {
      next(err);
    }
  },

  assign(req, res, next) {
    try {
      const { id } = req.params;
      const { masterId } = req.body;
      if (!masterId) {
        req.session.flash = [{ type: 'error', text: 'Выберите мастера' }];
        return res.redirect('/dispatcher');
      }
      requestService.assign(Number(id), Number(masterId), req.session.userId);
      req.session.flash = [{ type: 'success', text: 'Мастер назначен' }];
      res.redirect('/dispatcher');
    } catch (err) {
      if (err instanceof AppError) {
        req.session.flash = [{ type: 'error', text: err.message }];
        return res.redirect('/dispatcher');
      }
      next(err);
    }
  },

  cancel(req, res, next) {
    try {
      const { id } = req.params;
      requestService.cancel(Number(id), req.session.userId);
      req.session.flash = [{ type: 'success', text: 'Заявка отменена' }];
      res.redirect('/dispatcher');
    } catch (err) {
      if (err instanceof AppError) {
        req.session.flash = [{ type: 'error', text: err.message }];
        return res.redirect('/dispatcher');
      }
      next(err);
    }
  },
};
