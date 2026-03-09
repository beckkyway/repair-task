import { auditRepository } from '../repositories/auditRepository.js';

export const auditService = {
  log(params) {
    return auditRepository.log(params);
  },

  getByRequest(requestId) {
    return auditRepository.findByRequest(requestId);
  },
};
