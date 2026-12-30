import mongoose from 'mongoose';
import { Project } from '../models/Project.js';
import { Task } from '../models/Task.js';
import { Comment } from '../models/Comment.js';
import { Activity } from '../models/Activity.js';
import { Notification } from '../models/Notification.js';
import { User } from '../models/User.js';
import {
  ACTIVITY_ENTITY_TYPES,
  NOTIFICATION_TYPES,
  PRODUCTION_STAGES,
  PROJECT_CATEGORIES,
  PROJECT_STATUSES,
  ROLES,
  TASK_PRIORITIES,
  TASK_STATUSES,
} from '../constants/enums.js';
import {
  PRODUCTION_STAGE_LIST,
  PRODUCTION_TEMPLATES,
  findTemplateByKey,
} from '../constants/productionTemplates.js';
import { asyncHandler } from '../middleware/asyncHandler.js';
import { getProjectMemberRole, isProjectOwner } from '../middleware/projectAuth.js';
import { ApiError } from '../utils/ApiError.js';
import { sanitizeUser } from '../utils/sanitizeUser.js';
import {
  ACTIVITY_ACTIONS,
  getProjectActivities,
  recordActivity,
} from '../services/activityService.js';
import { createNotification } from '../services/notificationService.js';
import {
  escapeRegex,
  validateAddMemberInput,
  validateCreateProject,
  validateMemberRoleInput,
  validateProjectStatusInput,
  validateUpdateProject,
} from '../utils/projectValidators.js';

const USER_PUBLIC_FIELDS = 'name email globalRole avatar isActive';

async function getProjectTaskStatsMap(projectIds) {
  const statsMap = new Map();
  if (!projectIds.length) return statsMap;

  const objectIds = projectIds.map((id) =>
    id instanceof mongoose.Types.ObjectId ? id : new mongoose.Types.ObjectId(id)
  );

  const rows = await Task.aggregate([
    { $match: { project: { $in: objectIds } } },
    {
      $group: {
        _id: '$project',
        totalTasks: { $sum: 1 },
        todoTasks: {
          $sum: { $cond: [{ $eq: ['$status', TASK_STATUSES.TODO] }, 1, 0] },
        },
        inProgressTasks: {
          $sum: { $cond: [{ $eq: ['$status', TASK_STATUSES.IN_PROGRESS] }, 1, 0] },
        },
        inReviewTasks: {
          $sum: { $cond: [{ $eq: ['$status', TASK_STATUSES.IN_REVIEW] }, 1, 0] },
        },
        completedTasks: {
          $sum: { $cond: [{ $eq: ['$status', TASK_STATUSES.DONE] }, 1, 0] },
        },
      },
    },
  ]);

  for (const row of rows) {
    const progress =
      row.totalTasks > 0 ? Math.round((row.completedTasks / row.totalTasks) * 100) : 0;
    statsMap.set(row._id.toString(), {
      totalTasks: row.totalTasks,
      todoTasks: row.todoTasks,
      inProgressTasks: row.inProgressTasks,
      inReviewTasks: row.inReviewTasks,
      completedTasks: row.completedTasks,
      progress,
    });
  }

  return statsMap;
}

function emptyTaskStats() {
  return {
    totalTasks: 0,
    todoTasks: 0,
    inProgressTasks: 0,
    inReviewTasks: 0,
    completedTasks: 0,
    progress: 0,
  };
}

function formatProjectResponse(project, user, statsMap) {
  const id = project._id.toString();
  const userId = user._id.toString();
  const owner = isProjectOwner(project, userId);
  const isAdmin = user.globalRole === ROLES.ADMIN;
  const projectRole = isAdmin ? ROLES.ADMIN : getProjectMemberRole(project, userId);
  const canManage = isAdmin || owner || projectRole === ROLES.PROJECT_MANAGER;

  const ownerDoc = project.owner?._id ? project.owner : null;
  const members = (project.members || [])
    .filter((entry) => entry?.user)
    .map((entry) => {
      const memberUser = entry.user?._id ? entry.user : null;
      return {
        user: memberUser ? sanitizeUser(memberUser) : { id: entry.user.toString() },
        role: entry.role,
        joinedAt: entry.joinedAt,
        isOwner: ownerDoc
          ? ownerDoc._id.toString() === (memberUser ? memberUser._id.toString() : entry.user.toString())
          : project.owner?.toString() === (memberUser ? memberUser._id.toString() : entry.user.toString()),
      };
    });

  const stats = statsMap?.get(id) ?? emptyTaskStats();

  return {
    id,
    title: project.title,
    description: project.description || '',
    coverImage: project.coverImage || '',
    category: project.category,
    status: project.status,
    startDate: project.startDate,
    deadline: project.deadline,
    owner: ownerDoc ? sanitizeUser(ownerDoc) : { id: project.owner?.toString() },
    members,
    memberCount: members.length,
    taskStats: stats,
    progress: stats.progress,
    permissions: {
      projectRole,
      isOwner: owner,
      canEdit: canManage,
      canDelete: isAdmin || owner,
      canManageMembers: canManage,
    },
    createdAt: project.createdAt,
    updatedAt: project.updatedAt,
  };
}

function buildSortOption(sortParam) {
  switch (sortParam) {
    case 'oldest':
      return { createdAt: 1 };
    case 'deadline':
      return { deadline: 1, createdAt: -1 };
    case 'title':
      return { title: 1 };
    case 'newest':
    default:
      return { createdAt: -1 };
  }
}

export const listProjects = asyncHandler(async (req, res) => {
  const { q, category, status, sort } = req.query;
  const userId = req.user._id;
  const isAdmin = req.user.globalRole === ROLES.ADMIN;

  const filter = {};

  if (!isAdmin) {
    filter.$or = [{ owner: userId }, { 'members.user': userId }];
  }

  if (typeof q === 'string' && q.trim()) {
    const regex = new RegExp(escapeRegex(q.trim()), 'i');
    const searchCond = { $or: [{ title: regex }, { description: regex }] };
    if (filter.$or) {
      filter.$and = [{ $or: filter.$or }, searchCond];
      delete filter.$or;
    } else {
      filter.$or = searchCond.$or;
    }
  }

  if (typeof category === 'string' && category.trim()) {
    const normalizedCategory = category.trim().toUpperCase();
    if (!Object.values(PROJECT_CATEGORIES).includes(normalizedCategory)) {
      throw ApiError.badRequest(`Invalid category filter: ${normalizedCategory}`);
    }
    filter.category = normalizedCategory;
  }

  if (typeof status === 'string' && status.trim()) {
    const normalizedStatus = status.trim().toUpperCase();
    if (!Object.values(PROJECT_STATUSES).includes(normalizedStatus)) {
      throw ApiError.badRequest(`Invalid status filter: ${normalizedStatus}`);
    }
    filter.status = normalizedStatus;
  }

  const projects = await Project.find(filter)
    .populate('owner', USER_PUBLIC_FIELDS)
    .populate('members.user', USER_PUBLIC_FIELDS)
    .sort(buildSortOption(sort));

  const statsMap = await getProjectTaskStatsMap(projects.map((p) => p._id));
  const formatted = projects.map((project) => formatProjectResponse(project, req.user, statsMap));

  res.status(200).json({
    success: true,
    count: formatted.length,
    projects: formatted,
  });
});

function computeStageDueDate(stageKey, startDate, deadline) {
  if (!deadline) return null;
  const startMs = new Date(startDate || Date.now()).getTime();
  const endMs = new Date(deadline).getTime();
  if (!Number.isFinite(startMs) || !Number.isFinite(endMs) || endMs <= startMs) {
    return deadline;
  }
  const stageRatios = {
    [PRODUCTION_STAGES.PRE_PRODUCTION]: 0.25,
    [PRODUCTION_STAGES.PRODUCTION]: 0.55,
    [PRODUCTION_STAGES.POST_PRODUCTION]: 0.85,
    [PRODUCTION_STAGES.DISTRIBUTION]: 1.0,
  };
  const ratio = stageRatios[stageKey] ?? 1.0;
  return new Date(Math.round(startMs + (endMs - startMs) * ratio));
}

function sanitizeStageTasksInput(rawTasks) {
  if (!Array.isArray(rawTasks)) return [];
  const validStages = new Set(Object.values(PRODUCTION_STAGES));
  const validPriorities = new Set(Object.values(TASK_PRIORITIES));

  const cleaned = [];
  for (const item of rawTasks.slice(0, 50)) {
    const title = typeof item?.title === 'string' ? item.title.trim() : '';
    const stage = typeof item?.stage === 'string' ? item.stage.trim().toUpperCase() : '';
    if (title.length < 2 || !validStages.has(stage)) continue;

    const priorityRaw = typeof item?.priority === 'string' ? item.priority.trim().toUpperCase() : TASK_PRIORITIES.MEDIUM;
    const priority = validPriorities.has(priorityRaw) ? priorityRaw : TASK_PRIORITIES.MEDIUM;
    const description = typeof item?.description === 'string' ? item.description.trim().slice(0, 5000) : '';
    const tags = Array.isArray(item?.tags)
      ? [...new Set(item.tags.map((t) => String(t).trim().toLowerCase()).filter(Boolean))].slice(0, 10)
      : [];
    const dueDate = item?.dueDate ? new Date(item.dueDate) : undefined;

    cleaned.push({
      title: title.slice(0, 200),
      description,
      stage,
      priority,
      tags,
      dueDate: dueDate && !Number.isNaN(dueDate.getTime()) ? dueDate : undefined,
    });
  }
  return cleaned;
}

async function getProjectStageProgress(projectId) {
  const rows = await Task.aggregate([
    { $match: { project: projectId, stage: { $ne: null } } },
    {
      $group: {
        _id: '$stage',
        totalTasks: { $sum: 1 },
        completedTasks: {
          $sum: { $cond: [{ $eq: ['$status', TASK_STATUSES.DONE] }, 1, 0] },
        },
        inProgressTasks: {
          $sum: { $cond: [{ $eq: ['$status', TASK_STATUSES.IN_PROGRESS] }, 1, 0] },
        },
        inReviewTasks: {
          $sum: { $cond: [{ $eq: ['$status', TASK_STATUSES.IN_REVIEW] }, 1, 0] },
        },
        todoTasks: {
          $sum: { $cond: [{ $eq: ['$status', TASK_STATUSES.TODO] }, 1, 0] },
        },
      },
    },
  ]);

  const map = new Map(rows.map((r) => [r._id, r]));

  return PRODUCTION_STAGE_LIST.map((stage) => {
    const row = map.get(stage.key) || {
      totalTasks: 0,
      completedTasks: 0,
      inProgressTasks: 0,
      inReviewTasks: 0,
      todoTasks: 0,
    };
    const progress =
      row.totalTasks > 0 ? Math.round((row.completedTasks / row.totalTasks) * 100) : 0;
    return {
      key: stage.key,
      label: stage.label,
      description: stage.description,
      order: stage.order,
      totalTasks: row.totalTasks,
      completedTasks: row.completedTasks,
      pendingTasks: row.totalTasks - row.completedTasks,
      inProgressTasks: row.inProgressTasks,
      inReviewTasks: row.inReviewTasks,
      todoTasks: row.todoTasks,
      progress,
    };
  });
}

export const listProjectTemplates = asyncHandler(async (_req, res) => {
  res.status(200).json({
    success: true,
    stages: PRODUCTION_STAGE_LIST,
    templates: PRODUCTION_TEMPLATES,
  });
});

export const createProject = asyncHandler(async (req, res) => {
  const data = validateCreateProject(req.body);
  const ownerId = req.user._id;

  const templateKey = typeof req.body.templateKey === 'string' ? req.body.templateKey.trim() : '';
  const matchedTemplate = templateKey ? findTemplateByKey(templateKey) : null;
  if (templateKey && !matchedTemplate) {
    throw ApiError.badRequest(`Unknown production template: ${templateKey}`);
  }

  const project = await Project.create({
    ...data,
    templateKey: matchedTemplate ? matchedTemplate.key : '',
    owner: ownerId,
    members: [
      {
        user: ownerId,
        role: ROLES.PROJECT_MANAGER,
        joinedAt: new Date(),
      },
    ],
  });

  // Seed customized or default suggested stage tasks inside the unified Task collection.
  const customTasks = sanitizeStageTasksInput(req.body.stageTasks);
  const tasksToCreate = customTasks.length
    ? customTasks
    : matchedTemplate
    ? matchedTemplate.suggestedTasks
    : [];

  let seededTasksCount = 0;
  if (tasksToCreate.length > 0) {
    const docs = tasksToCreate.map((task) => ({
      title: task.title,
      description: task.description || '',
      project: project._id,
      assignedUsers: [],
      createdBy: ownerId,
      priority: task.priority || TASK_PRIORITIES.MEDIUM,
      status: TASK_STATUSES.TODO,
      stage: task.stage,
      dueDate: task.dueDate || computeStageDueDate(task.stage, project.startDate, project.deadline),
      tags: task.tags || [],
    }));
    await Task.insertMany(docs);
    seededTasksCount = docs.length;
  }

  await project.populate('owner', USER_PUBLIC_FIELDS);
  await project.populate('members.user', USER_PUBLIC_FIELDS);

  await recordActivity({
    project: project._id,
    actor: req.user._id,
    action: ACTIVITY_ACTIONS.PROJECT_CREATED,
    entityType: ACTIVITY_ENTITY_TYPES.PROJECT,
    entityId: project._id,
    previousValue: null,
    newValue: {
      title: project.title,
      category: project.category,
      status: project.status,
      templateKey: project.templateKey || null,
      seededTasksCount,
    },
    details: {
      title: project.title,
      category: project.category,
      status: project.status,
      templateName: matchedTemplate?.name || null,
      seededTasksCount,
    },
  });

  const statsMap = await getProjectTaskStatsMap([project._id]);

  res.status(201).json({
    success: true,
    project: formatProjectResponse(project, req.user, statsMap),
    seededTasksCount,
  });
});

export const getProjectById = asyncHandler(async (req, res) => {
  const project = await Project.findById(req.project._id)
    .populate('owner', USER_PUBLIC_FIELDS)
    .populate('members.user', USER_PUBLIC_FIELDS);

  if (!project) {
    throw ApiError.notFound('Project not found.');
  }

  const [statsMap, activityResult, stageProgress] = await Promise.all([
    getProjectTaskStatsMap([project._id]),
    getProjectActivities({ projectId: project._id, page: 1, limit: 15 }),
    getProjectStageProgress(project._id),
  ]);

  res.status(200).json({
    success: true,
    project: {
      ...formatProjectResponse(project, req.user, statsMap),
      templateKey: project.templateKey || '',
      stageProgress,
    },
    recentActivity: activityResult.activities,
  });
});

export const listProjectActivity = asyncHandler(async (req, res) => {
  const { entityType, action, page, limit } = req.query;

  let normalizedEntityType = null;
  if (typeof entityType === 'string' && entityType.trim()) {
    const upper = entityType.trim().toUpperCase();
    if (!Object.values(ACTIVITY_ENTITY_TYPES).includes(upper)) {
      throw ApiError.badRequest(
        `Invalid entityType filter. Allowed: ${Object.values(ACTIVITY_ENTITY_TYPES).join(', ')}`
      );
    }
    normalizedEntityType = upper;
  }

  let normalizedAction = null;
  if (typeof action === 'string' && action.trim()) {
    const upper = action.trim().toUpperCase();
    if (!Object.values(ACTIVITY_ACTIONS).includes(upper)) {
      throw ApiError.badRequest(`Invalid action filter: ${upper}`);
    }
    normalizedAction = upper;
  }

  const parsedPage = page !== undefined && page !== '' ? Number(page) : 1;
  const parsedLimit = limit !== undefined && limit !== '' ? Number(limit) : 20;

  if (!Number.isInteger(parsedPage) || parsedPage < 1) {
    throw ApiError.badRequest('page must be a positive integer');
  }
  if (!Number.isInteger(parsedLimit) || parsedLimit < 1 || parsedLimit > 100) {
    throw ApiError.badRequest('limit must be an integer between 1 and 100');
  }

  const result = await getProjectActivities({
    projectId: req.project._id,
    entityType: normalizedEntityType,
    action: normalizedAction,
    page: parsedPage,
    limit: parsedLimit,
  });

  res.status(200).json({
    success: true,
    ...result,
  });
});

export const updateProject = asyncHandler(async (req, res) => {
  const existing = req.project;
  const updates = validateUpdateProject(req.body, existing);

  const prevSnapshot = {};
  const nextSnapshot = {};
  const changedFields = [];

  for (const key of Object.keys(updates)) {
    const oldVal = existing[key] instanceof Date ? existing[key].toISOString() : existing[key];
    const newVal = updates[key] instanceof Date ? updates[key].toISOString() : updates[key];
    if (String(oldVal ?? '') !== String(newVal ?? '')) {
      prevSnapshot[key] = existing[key] ?? null;
      nextSnapshot[key] = updates[key] ?? null;
      changedFields.push(key);
    }
  }

  const updated = await Project.findByIdAndUpdate(
    existing._id,
    { $set: updates },
    { returnDocument: 'after', runValidators: true }
  )
    .populate('owner', USER_PUBLIC_FIELDS)
    .populate('members.user', USER_PUBLIC_FIELDS);

  if (changedFields.length > 0) {
    if (changedFields.length === 1 && changedFields[0] === 'status') {
      await recordActivity({
        project: updated._id,
        actor: req.user._id,
        action: ACTIVITY_ACTIONS.PROJECT_STATUS_CHANGED,
        entityType: ACTIVITY_ENTITY_TYPES.PROJECT,
        entityId: updated._id,
        previousValue: existing.status,
        newValue: updated.status,
        details: { title: updated.title, from: existing.status, to: updated.status },
      });
    } else {
      await recordActivity({
        project: updated._id,
        actor: req.user._id,
        action: ACTIVITY_ACTIONS.PROJECT_UPDATED,
        entityType: ACTIVITY_ENTITY_TYPES.PROJECT,
        entityId: updated._id,
        previousValue: prevSnapshot,
        newValue: nextSnapshot,
        details: { title: updated.title, updatedFields: changedFields },
      });
    }
  }

  const statsMap = await getProjectTaskStatsMap([updated._id]);

  res.status(200).json({
    success: true,
    project: formatProjectResponse(updated, req.user, statsMap),
  });
});

export const updateProjectStatus = asyncHandler(async (req, res) => {
  const nextStatus = validateProjectStatusInput(req.body);
  const previousStatus = req.project.status;

  const updated = await Project.findByIdAndUpdate(
    req.project._id,
    { $set: { status: nextStatus } },
    { returnDocument: 'after', runValidators: true }
  )
    .populate('owner', USER_PUBLIC_FIELDS)
    .populate('members.user', USER_PUBLIC_FIELDS);

  if (previousStatus !== nextStatus) {
    await recordActivity({
      project: updated._id,
      actor: req.user._id,
      action: ACTIVITY_ACTIONS.PROJECT_STATUS_CHANGED,
      entityType: ACTIVITY_ENTITY_TYPES.PROJECT,
      entityId: updated._id,
      previousValue: previousStatus,
      newValue: nextStatus,
      details: { title: updated.title, from: previousStatus, to: nextStatus },
    });
  }

  const statsMap = await getProjectTaskStatsMap([updated._id]);

  res.status(200).json({
    success: true,
    project: formatProjectResponse(updated, req.user, statsMap),
  });
});

export const deleteProject = asyncHandler(async (req, res) => {
  const projectId = req.project._id;

  const taskIds = await Task.find({ project: projectId }).distinct('_id');

  await Promise.all([
    taskIds.length ? Comment.deleteMany({ task: { $in: taskIds } }) : Promise.resolve(),
    Task.deleteMany({ project: projectId }),
    Activity.deleteMany({ project: projectId }),
    Notification.deleteMany({
      $or: [
        { relatedProject: projectId },
        ...(taskIds.length ? [{ relatedTask: { $in: taskIds } }] : []),
      ],
    }),
    Project.deleteOne({ _id: projectId }),
  ]);

  res.status(200).json({
    success: true,
    message: 'Project deleted successfully.',
  });
});

export const addProjectMember = asyncHandler(async (req, res) => {
  const { userId, email, role } = validateAddMemberInput(req.body);

  const targetUser = userId
    ? await User.findById(userId)
    : await User.findOne({ email });

  if (!targetUser) {
    throw ApiError.notFound('User not found.');
  }

  if (!targetUser.isActive) {
    throw ApiError.badRequest('Cannot add a deactivated user to a project.');
  }

  const targetId = targetUser._id.toString();
  const project = req.project;

  const alreadyMember = (project.members || []).some(
    (entry) => entry.user.toString() === targetId
  );

  if (alreadyMember || isProjectOwner(project, targetId)) {
    throw ApiError.conflict('User is already a member of this project.');
  }

  project.members.push({
    user: targetUser._id,
    role,
    joinedAt: new Date(),
  });
  await project.save();

  await project.populate('owner', USER_PUBLIC_FIELDS);
  await project.populate('members.user', USER_PUBLIC_FIELDS);

  await recordActivity({
    project: project._id,
    actor: req.user._id,
    action: ACTIVITY_ACTIONS.MEMBER_ADDED,
    entityType: ACTIVITY_ENTITY_TYPES.MEMBER,
    entityId: targetUser._id,
    previousValue: null,
    newValue: { name: targetUser.name, email: targetUser.email, role },
    details: { memberName: targetUser.name, memberEmail: targetUser.email, role },
  });

  if (targetUser._id.toString() !== req.user._id.toString()) {
    await createNotification({
      recipient: targetUser._id,
      type: NOTIFICATION_TYPES.PROJECT_INVITE,
      message: `${req.user.name} added you to project "${project.title}" as ${role.replace(/_/g, ' ')}.`,
      relatedProject: project._id,
    });
  }

  const statsMap = await getProjectTaskStatsMap([project._id]);

  res.status(201).json({
    success: true,
    project: formatProjectResponse(project, req.user, statsMap),
  });
});

export const updateProjectMemberRole = asyncHandler(async (req, res) => {
  const targetUserId = req.params.userId;
  const role = validateMemberRoleInput(req.body);
  const project = req.project;

  if (isProjectOwner(project, targetUserId)) {
    throw ApiError.badRequest('The project owner role cannot be changed.');
  }

  const member = (project.members || []).find(
    (entry) => entry.user.toString() === targetUserId
  );

  if (!member) {
    throw ApiError.notFound('Member not found in this project.');
  }

  const previousRole = member.role;
  member.role = role;
  await project.save();

  await project.populate('owner', USER_PUBLIC_FIELDS);
  await project.populate('members.user', USER_PUBLIC_FIELDS);

  if (previousRole !== role) {
    const memberObj = project.members.find((entry) => entry.user?._id?.toString() === targetUserId);
    await recordActivity({
      project: project._id,
      actor: req.user._id,
      action: ACTIVITY_ACTIONS.MEMBER_ROLE_UPDATED,
      entityType: ACTIVITY_ENTITY_TYPES.MEMBER,
      entityId: new mongoose.Types.ObjectId(targetUserId),
      previousValue: previousRole,
      newValue: role,
      details: {
        memberName: memberObj?.user?.name || 'a member',
        from: previousRole,
        to: role,
      },
    });
  }

  const statsMap = await getProjectTaskStatsMap([project._id]);

  res.status(200).json({
    success: true,
    project: formatProjectResponse(project, req.user, statsMap),
  });
});

export const removeProjectMember = asyncHandler(async (req, res) => {
  const targetUserId = req.params.userId;
  const project = req.project;

  if (isProjectOwner(project, targetUserId)) {
    throw ApiError.badRequest('The project owner cannot be removed from the project.');
  }

  const existingIndex = (project.members || []).findIndex(
    (entry) => entry.user.toString() === targetUserId
  );

  if (existingIndex === -1) {
    throw ApiError.notFound('Member not found in this project.');
  }

  const removedEntry = project.members[existingIndex];
  const removedRole = removedEntry?.role || null;
  const removedUser = await User.findById(targetUserId).select('name email').lean();

  project.members.splice(existingIndex, 1);
  await project.save();

  // Keep task assignments consistent with current project membership.
  await Task.updateMany(
    { project: project._id, assignedUsers: targetUserId },
    { $pull: { assignedUsers: targetUserId } }
  );

  await project.populate('owner', USER_PUBLIC_FIELDS);
  await project.populate('members.user', USER_PUBLIC_FIELDS);

  await recordActivity({
    project: project._id,
    actor: req.user._id,
    action: ACTIVITY_ACTIONS.MEMBER_REMOVED,
    entityType: ACTIVITY_ENTITY_TYPES.MEMBER,
    entityId: new mongoose.Types.ObjectId(targetUserId),
    previousValue: {
      name: removedUser?.name || 'Member',
      email: removedUser?.email || '',
      role: removedRole,
    },
    newValue: null,
    details: {
      memberName: removedUser?.name || 'a member',
      memberEmail: removedUser?.email || '',
      role: removedRole,
    },
  });

  const statsMap = await getProjectTaskStatsMap([project._id]);

  res.status(200).json({
    success: true,
    project: formatProjectResponse(project, req.user, statsMap),
  });
});
