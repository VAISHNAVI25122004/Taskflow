import { Router } from 'express';
import { deleteComment, updateComment } from '../controllers/commentController.js';
import { authenticate } from '../middleware/auth.js';
import { validateObjectId } from '../middleware/validateObjectId.js';

const router = Router();

router.use(authenticate);

router.put('/:id', validateObjectId('id'), updateComment);
router.delete('/:id', validateObjectId('id'), deleteComment);

export default router;
