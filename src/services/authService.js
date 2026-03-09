import bcrypt from 'bcryptjs';
import { userRepository } from '../repositories/userRepository.js';
import { UnauthorizedError } from '../utils/errors.js';

export const authService = {
  async login(email, password) {
    if (!email || !password) {
      throw new UnauthorizedError('Введите email и пароль');
    }

    const user = userRepository.findByEmail(email.trim().toLowerCase());
    if (!user) {
      throw new UnauthorizedError('Неверный email или пароль');
    }

    const valid = await bcrypt.compare(password, user.password);
    if (!valid) {
      throw new UnauthorizedError('Неверный email или пароль');
    }

    return { id: user.id, name: user.name, role: user.role, email: user.email };
  },
};
