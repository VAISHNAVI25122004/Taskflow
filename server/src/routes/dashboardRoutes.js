import { Router } from 'express';
import {
  getDashboardActivities,
  getDashboardDeadlines,
  getDashboardStats,
  getDashboardTasks,
} from '../controllers/dashboardController.js';
import { authenticate } from '../middleware/auth.js';

const router = Router();

router.use(authenticate);

router.get('/stats', getDashboardStats);
router.get('/activities', getDashboardActivities);
router.get('/tasks', getDashboardTasks);
router.get('/deadlines', getDashboardDeadlines);

export default router;
