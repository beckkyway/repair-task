import { Router } from 'express';
import { masterController } from '../controllers/masterController.js';
import { requireRole } from '../middleware/auth.js';

const router = Router();

router.use(requireRole('master'));

router.get('/', masterController.index);
router.post('/requests/:id/take', masterController.take);
router.post('/requests/:id/complete', masterController.complete);

export default router;
