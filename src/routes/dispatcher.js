import { Router } from 'express';
import { dispatcherController } from '../controllers/dispatcherController.js';
import { requireRole } from '../middleware/auth.js';

const router = Router();

router.use(requireRole('dispatcher'));

router.get('/', dispatcherController.index);
router.post('/requests/:id/assign', dispatcherController.assign);
router.post('/requests/:id/cancel', dispatcherController.cancel);

export default router;
