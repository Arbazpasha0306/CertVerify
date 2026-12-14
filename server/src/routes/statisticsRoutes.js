import { Router } from 'express';
import { getStatistics } from '../controllers/statisticsController.js';
import { requireAdminAuth } from '../middleware/authMiddleware.js';

const router = Router();

router.get('/', requireAdminAuth, getStatistics);

export default router;
