import { requestService } from '../services/requestService.js';
import { AppError } from '../utils/errors.js';

export const requestController = {
  showNew(req, res) {
    const flash = req.session.flash || [];
    req.session.flash = [];
    res.render('requests/new', { title: 'Подать заявку', flash, user: req.session?.userId ? req.session : null });
  },

  create(req, res, next) {
    try {
      const { clientName, phone, address, problemText } = req.body;
      const req_ = requestService.create({ clientName, phone, address, problemText });
      req.session.flash = [{ type: 'success', text: `Заявка №${req_.id} принята. Мы свяжемся с вами в ближайшее время.` }];
      res.redirect('/requests/new');
    } catch (err) {
      if (err instanceof AppError) {
        req.session.flash = [{ type: 'error', text: err.message }];
        return res.redirect('/requests/new');
      }
      next(err);
    }
  },
};
