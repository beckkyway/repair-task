import { Router } from 'express';
import { requestController } from '../controllers/requestController.js';

const router = Router();

router.get('/new', requestController.showNew);
router.post('/', requestController.create);

export default router;
