import { authService } from '../services/authService.js';
import { AppError } from '../utils/errors.js';

export const authController = {
  showLogin(req, res) {
    if (req.session?.userId) {
      return res.redirect(req.session.role === 'dispatcher' ? '/dispatcher' : '/master');
    }
    const flash = req.session.flash || [];
    req.session.flash = [];
    res.render('auth/login', { title: 'Вход', flash, user: null });
  },

  async login(req, res, next) {
    try {
      const { email, password } = req.body;
      const user = await authService.login(email, password);
      req.session.userId = user.id;
      req.session.role = user.role;
      req.session.name = user.name;
      res.redirect(user.role === 'dispatcher' ? '/dispatcher' : '/master');
    } catch (err) {
      if (err instanceof AppError) {
        req.session.flash = [{ type: 'error', text: err.message }];
        return res.redirect('/login');
      }
      next(err);
    }
  },

  logout(req, res) {
    req.session.destroy(() => {
      res.redirect('/login');
    });
  },
};
