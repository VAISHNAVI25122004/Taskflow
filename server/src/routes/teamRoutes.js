import { Router } from 'express';
import { getTeamMemberProfile, listTeamMembers } from '../controllers/teamController.js';
import { authenticate } from '../middleware/auth.js';
import { validateObjectId } from '../middleware/validateObjectId.js';

const router = Router();

router.use(authenticate);

router.get('/', listTeamMembers);
router.get('/:userId', validateObjectId('userId'), getTeamMemberProfile);

export default router;
