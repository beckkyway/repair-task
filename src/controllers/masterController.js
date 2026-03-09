import { requestService } from '../services/requestService.js';
import { AppError } from '../utils/errors.js';

export const masterController = {
  index(req, res, next) {
    try {
      const requests = requestService.getByMaster(req.session.userId);
      const flash = req.session.flash || [];
      req.session.flash = [];
      res.render('master/index', {
        title: 'Панель мастера',
        requests,
        flash,
        user: req.session,
      });
    } catch (err) {
      next(err);
    }
  },

  take(req, res, next) {
    try {
      const { id } = req.params;
      requestService.takeToWork(Number(id), req.session.userId);
      req.session.flash = [{ type: 'success', text: 'Заявка взята в работу' }];
      res.redirect('/master');
    } catch (err) {
      if (err instanceof AppError) {
        const status = err.status === 409 ? 409 : 302;
        req.session.flash = [{ type: 'error', text: err.message }];
        if (req.headers.accept?.includes('application/json')) {
          return res.status(err.status).json({ error: err.message });
        }
        return res.redirect('/master');
      }
      next(err);
    }
  },

  complete(req, res, next) {
    try {
      const { id } = req.params;
      requestService.complete(Number(id), req.session.userId);
      req.session.flash = [{ type: 'success', text: 'Заявка завершена' }];
      res.redirect('/master');
    } catch (err) {
      if (err instanceof AppError) {
        req.session.flash = [{ type: 'error', text: err.message }];
        return res.redirect('/master');
      }
      next(err);
    }
  },
};
