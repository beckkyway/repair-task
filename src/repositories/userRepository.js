import { getDb } from '../config/database.js';

export const userRepository = {
  findByEmail(email) {
    return getDb().prepare('SELECT * FROM users WHERE email = ?').get(email);
  },

  findById(id) {
    return getDb().prepare('SELECT * FROM users WHERE id = ?').get(id);
  },

  findAllMasters() {
    return getDb().prepare("SELECT * FROM users WHERE role = 'master' ORDER BY name").all();
  },
};
