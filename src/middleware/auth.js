export function requireAuth(req, res, next) {
  if (!req.session?.userId) {
    req.session.flash = [{ type: 'error', text: 'Необходима авторизация' }];
    return res.redirect('/login');
  }
  next();
}

export function requireRole(role) {
  return (req, res, next) => {
    if (!req.session?.userId) {
      return res.redirect('/login');
    }
    if (req.session.role !== role) {
      return res.status(403).render('error', {
        title: 'Нет доступа',
        message: 'У вас нет прав для этого раздела',
        user: req.session,
      });
    }
    next();
  };
}
