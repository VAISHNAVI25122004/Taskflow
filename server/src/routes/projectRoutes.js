import { Router } from 'express';
import {
  addProjectMember,
  createProject,
  deleteProject,
  getProjectById,
  listProjectActivity,
  listProjectTemplates,
  listProjects,
  removeProjectMember,
  updateProject,
  updateProjectMemberRole,
  updateProjectStatus,
} from '../controllers/projectController.js';
import { authenticate, authorizeRoles } from '../middleware/auth.js';
import { requireProjectAccess } from '../middleware/projectAuth.js';
import { validateObjectId } from '../middleware/validateObjectId.js';
import { ROLES } from '../constants/enums.js';
import {
  cancelProjectInvitation,
  createProjectInvitation,
  listProjectInvitations,
} from '../controllers/invitationController.js';
import { createAiPlan } from '../controllers/aiPlannerController.js';
import { aiPlannerRateLimiter } from '../middleware/aiPlannerRateLimiter.js';

const router = Router();

router.use(authenticate);

router.get('/', listProjects);
router.get('/templates', listProjectTemplates);
router.post('/', authorizeRoles(ROLES.ADMIN, ROLES.PROJECT_MANAGER), createProject);
router.post(
  '/:projectId/ai/plan',
  requireProjectAccess({ allowedProjectRoles: [ROLES.PROJECT_MANAGER] }),
  aiPlannerRateLimiter,
  createAiPlan
);

router.get(
  '/:projectId/invitations',
  requireProjectAccess({ allowedProjectRoles: [ROLES.PROJECT_MANAGER] }),
  listProjectInvitations
);
router.post(
  '/:projectId/invitations',
  requireProjectAccess({ allowedProjectRoles: [ROLES.PROJECT_MANAGER] }),
  createProjectInvitation
);
router.delete(
  '/:projectId/invitations/:invitationId',
  validateObjectId('invitationId'),
  requireProjectAccess({ allowedProjectRoles: [ROLES.PROJECT_MANAGER] }),
  cancelProjectInvitation
);

router.get('/:projectId', requireProjectAccess(), getProjectById);
router.get('/:projectId/activity', requireProjectAccess(), listProjectActivity);
router.put(
  '/:projectId',
  requireProjectAccess({ allowedProjectRoles: [ROLES.PROJECT_MANAGER] }),
  updateProject
);
router.patch(
  '/:projectId/status',
  requireProjectAccess({ allowedProjectRoles: [ROLES.PROJECT_MANAGER] }),
  updateProjectStatus
);
router.delete(
  '/:projectId',
  requireProjectAccess({ requireOwner: true }),
  deleteProject
);

router.post(
  '/:projectId/members',
  requireProjectAccess({ allowedProjectRoles: [ROLES.PROJECT_MANAGER] }),
  addProjectMember
);
router.patch(
  '/:projectId/members/:userId',
  validateObjectId('userId'),
  requireProjectAccess({ allowedProjectRoles: [ROLES.PROJECT_MANAGER] }),
  updateProjectMemberRole
);
router.delete(
  '/:projectId/members/:userId',
  validateObjectId('userId'),
  requireProjectAccess({ allowedProjectRoles: [ROLES.PROJECT_MANAGER] }),
  removeProjectMember
);

export default router;
