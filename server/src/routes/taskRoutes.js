import { Router } from 'express';
import {
  createTask,
  deleteTask,
  getTaskById,
  listTasks,
  updateTask,
  updateTaskStatus,
} from '../controllers/taskController.js';
import { createComment, listTaskComments } from '../controllers/commentController.js';
import { authenticate } from '../middleware/auth.js';
import { requireTaskAccess } from '../middleware/projectAuth.js';

const router = Router();

router.use(authenticate);

router.get('/', listTasks);
router.post('/', createTask);

router.get('/:id', requireTaskAccess({ paramName: 'id' }), getTaskById);
router.put('/:id', requireTaskAccess({ paramName: 'id' }), updateTask);
router.patch('/:id/status', requireTaskAccess({ paramName: 'id' }), updateTaskStatus);
router.delete('/:id', requireTaskAccess({ paramName: 'id' }), deleteTask);

router.get('/:taskId/comments', requireTaskAccess({ paramName: 'taskId' }), listTaskComments);
router.post('/:taskId/comments', requireTaskAccess({ paramName: 'taskId' }), createComment);

export default router;
