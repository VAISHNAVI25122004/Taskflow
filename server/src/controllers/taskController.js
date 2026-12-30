import mongoose from 'mongoose';
import { Task } from '../models/Task.js';
import { Project } from '../models/Project.js';
import { Comment } from '../models/Comment.js';
import { Notification } from '../models/Notification.js';
import { User } from '../models/User.js';
import {
  ACTIVITY_ENTITY_TYPES,
  NOTIFICATION_TYPES,
  ROLES,
  TASK_PRIORITIES,
  TASK_STATUSES,
} from '../constants/enums.js';
import { asyncHandler } from '../middleware/asyncHandler.js';
import {
  getProjectMemberRole,
  isProjectOwner,
  isUserAssignedToTask,
} from '../middleware/projectAuth.js';
import { ApiError } from '../utils/ApiError.js';
import { sanitizeUser } from '../utils/sanitizeUser.js';
import { ACTIVITY_ACTIONS, recordActivity } from '../services/activityService.js';
import { createBulkNotifications } from '../services/notificationService.js';
import { escapeRegex } from '../utils/projectValidators.js';
import {
  TASK_SORT_OPTIONS,
  validateCreateTask,
  validateTaskListQuery,
  validateTaskStatusInput,
  validateUpdateTask,
} from '../utils/taskValidators.js';

const USER_PUBLIC_FIELDS = 'name email globalRole avatar isActive';
const PRIORITY_RANK_EXPR = {
  $switch: {
    branches: [
      { case: { $eq: ['$priority', TASK_PRIORITIES.URGENT] }, then: 4 },
      { case: { $eq: ['$priority', TASK_PRIORITIES.HIGH] }, then: 3 },
      { case: { $eq: ['$priority', TASK_PRIORITIES.MEDIUM] }, then: 2 },
      { case: { $eq: ['$priority', TASK_PRIORITIES.LOW] }, then: 1 },
    ],
    default: 0,
  },
};

function getProjectMemberIdSet(project) {
  const ids = new Set();
  if (project.owner) {
    ids.add(project.owner._id ? project.owner._id.toString() : project.owner.toString());
  }
  for (const member of project.members || []) {
    if (member?.user) {
      ids.add(member.user._id ? member.user._id.toString() : member.user.toString());
    }
  }
  return ids;
}

async function assertAssigneesBelongToProject(project, assigneeIds) {
  if (!assigneeIds || assigneeIds.length === 0) return;

  const memberIds = getProjectMemberIdSet(project);
  const nonMembers = assigneeIds.filter((id) => !memberIds.has(id));
  if (nonMembers.length > 0) {
    throw ApiError.badRequest(
      'All assigned users must be members of the task\'s project.',
      nonMembers.map((id) => ({ field: 'assignedUsers', message: `User ${id} is not in this project` }))
    );
  }

  const existingCount = await User.countDocuments({
    _id: { $in: assigneeIds },
    isActive: true,
  });
  if (existingCount !== assigneeIds.length) {
    throw ApiError.badRequest('One or more assigned users do not exist or are deactivated.');
  }
}

function getTaskPermissions(task, project, user) {
  const userId = user._id.toString();
  const isAdmin = user.globalRole === ROLES.ADMIN;
  const projectRole = project ? getProjectMemberRole(project, userId) : null;
  const isOwner = project ? isProjectOwner(project, userId) : false;
  const isManager = isAdmin || isOwner || projectRole === ROLES.PROJECT_MANAGER;
  const isAssigned = isUserAssignedToTask(task, userId);
  const creatorId = task.createdBy?._id
    ? task.createdBy._id.toString()
    : task.createdBy?.toString();
  const isCreator = creatorId === userId;

  return {
    canEdit: isManager || isAssigned || isCreator,
    canManageAllFields: isManager,
    canAssign: isManager,
    canChangeStatus: isManager || isAssigned || isCreator,
    canDelete: isManager,
  };
}

function formatTask(task, projectDoc, requester) {
  const now = new Date();
  const dueDate = task.dueDate ? new Date(task.dueDate) : null;
  const isCompleted = task.status === TASK_STATUSES.DONE;
  const isOverdue = Boolean(dueDate && !isCompleted && dueDate < now);

  const projectObj = task.project?._id ? task.project : projectDoc;
  const projectPayload = projectObj
    ? {
        id: projectObj._id.toString(),
        title: projectObj.title,
        category: projectObj.category,
        status: projectObj.status,
      }
    : { id: task.project?.toString() };

  const assignedUsers = (task.assignedUsers || [])
    .filter(Boolean)
    .map((entry) => (entry?._id ? sanitizeUser(entry) : { id: entry.toString() }));

  const createdBy = task.createdBy?._id
    ? sanitizeUser(task.createdBy)
    : task.createdBy
    ? { id: task.createdBy.toString() }
    : null;

  return {
    id: task._id.toString(),
    title: task.title,
    description: task.description || '',
    project: projectPayload,
    assignedUsers,
    createdBy,
    priority: task.priority,
    status: task.status,
    stage: task.stage || null,
    startDate: task.startDate,
    dueDate: task.dueDate,
    tags: task.tags || [],
    isCompleted,
    isOverdue,
    permissions: getTaskPermissions(task, projectDoc || projectObj, requester),
    createdAt: task.createdAt,
    updatedAt: task.updatedAt,
  };
}

export const listTasks = asyncHandler(async (req, res) => {
  const query = validateTaskListQuery(req.query);
  const user = req.user;
  const isAdmin = user.globalRole === ROLES.ADMIN;

  // Determine authorized projects for scoping.
  const projectFilter = isAdmin
    ? {}
    : { $or: [{ owner: user._id }, { 'members.user': user._id }] };

  const authorizedProjects = await Project.find(projectFilter)
    .select('title category status owner members')
    .lean();

  const projectMap = new Map(authorizedProjects.map((p) => [p._id.toString(), p]));
  let scopedProjectIds = authorizedProjects.map((p) => p._id);

  if (query.project) {
    const requestedProjectId = query.project.toString();
    if (!projectMap.has(requestedProjectId)) {
      const exists = await Project.exists({ _id: query.project });
      if (!exists) {
        throw ApiError.notFound('Project not found.');
      }
      throw ApiError.forbidden('You do not have access to tasks in this project.');
    }
    scopedProjectIds = [query.project];
  }

  if (scopedProjectIds.length === 0) {
    return res.status(200).json({
      success: true,
      tasks: [],
      pagination: {
        page: query.page,
        limit: query.limit,
        total: 0,
        totalPages: 0,
      },
    });
  }

  const match = { project: { $in: scopedProjectIds } };

  if (query.status) match.status = query.status;
  if (query.priority) match.priority = query.priority;
  if (query.stage) match.stage = query.stage;
  if (query.assignee) match.assignedUsers = query.assignee;
  if (query.tag) match.tags = query.tag;

  if (query.dueDate) {
    const dayStart = new Date(query.dueDate);
    dayStart.setUTCHours(0, 0, 0, 0);
    const dayEnd = new Date(dayStart);
    dayEnd.setUTCDate(dayEnd.getUTCDate() + 1);
    match.dueDate = { $gte: dayStart, $lt: dayEnd };
  }

  if (query.pending) {
    if (query.status === TASK_STATUSES.DONE) {
      match._id = { $in: [] };
    } else {
      match.status = query.status || { $ne: TASK_STATUSES.DONE };
    }
  }

  if (query.overdue) {
    match.status = query.status || { $ne: TASK_STATUSES.DONE };
    if (query.status === TASK_STATUSES.DONE) {
      match._id = { $in: [] };
    } else {
      match.dueDate = {
        ...(match.dueDate || {}),
        $ne: null,
        $lt: new Date(),
      };
    }
  }

  if (query.q) {
    const regex = new RegExp(escapeRegex(query.q), 'i');
    match.$or = [{ title: regex }, { description: regex }, { tags: regex }];
  }

  const skip = (query.page - 1) * query.limit;

  const pipeline = [{ $match: match }];

  if (query.sort === TASK_SORT_OPTIONS.priority) {
    pipeline.push({ $addFields: { _priorityRank: PRIORITY_RANK_EXPR } });
    pipeline.push({ $sort: { _priorityRank: -1, createdAt: -1 } });
  } else if (query.sort === TASK_SORT_OPTIONS.priority_asc) {
    pipeline.push({ $addFields: { _priorityRank: PRIORITY_RANK_EXPR } });
    pipeline.push({ $sort: { _priorityRank: 1, createdAt: -1 } });
  } else if (query.sort === TASK_SORT_OPTIONS.deadline) {
    pipeline.push({
      $addFields: { _hasDueDate: { $cond: [{ $ne: ['$dueDate', null] }, 0, 1] } },
    });
    pipeline.push({ $sort: { _hasDueDate: 1, dueDate: 1, createdAt: -1 } });
  } else if (query.sort === TASK_SORT_OPTIONS.oldest) {
    pipeline.push({ $sort: { createdAt: 1 } });
  } else {
    pipeline.push({ $sort: { createdAt: -1 } });
  }

  const [result] = await Task.aggregate([
    ...pipeline,
    {
      $facet: {
        items: [{ $skip: skip }, { $limit: query.limit }, { $project: { _id: 1 } }],
        totalCount: [{ $count: 'count' }],
      },
    },
  ]);

  const total = result?.totalCount?.[0]?.count ?? 0;
  const orderedIds = (result?.items || []).map((doc) => doc._id);

  let tasks = [];
  if (orderedIds.length > 0) {
    const docs = await Task.find({ _id: { $in: orderedIds } })
      .populate('project', 'title category status owner members')
      .populate('assignedUsers', USER_PUBLIC_FIELDS)
      .populate('createdBy', USER_PUBLIC_FIELDS);

    const docMap = new Map(docs.map((d) => [d._id.toString(), d]));
    tasks = orderedIds
      .map((id) => docMap.get(id.toString()))
      .filter(Boolean)
      .map((doc) => formatTask(doc, projectMap.get(doc.project._id.toString()), user));
  }

  res.status(200).json({
    success: true,
    tasks,
    pagination: {
      page: query.page,
      limit: query.limit,
      total,
      totalPages: total === 0 ? 0 : Math.ceil(total / query.limit),
    },
  });
});

export const createTask = asyncHandler(async (req, res) => {
  const data = validateCreateTask(req.body);

  const project = await Project.findById(data.project);
  if (!project) {
    throw ApiError.notFound('Project not found.');
  }

  const userId = req.user._id.toString();
  const isAdmin = req.user.globalRole === ROLES.ADMIN;
  const projectRole = getProjectMemberRole(project, userId);
  const canCreate =
    isAdmin || isProjectOwner(project, userId) || projectRole === ROLES.PROJECT_MANAGER;

  if (!canCreate) {
    throw ApiError.forbidden(
      'Only project managers, the project owner, or admins can create tasks.'
    );
  }

  await assertAssigneesBelongToProject(project, data.assignedUsers);

  const task = await Task.create({
    ...data,
    createdBy: req.user._id,
  });

  await task.populate('project', 'title category status');
  await task.populate('assignedUsers', USER_PUBLIC_FIELDS);
  await task.populate('createdBy', USER_PUBLIC_FIELDS);

  await recordActivity({
    project: project._id,
    actor: req.user._id,
    action: ACTIVITY_ACTIONS.TASK_CREATED,
    entityType: ACTIVITY_ENTITY_TYPES.TASK,
    entityId: task._id,
    previousValue: null,
    newValue: {
      title: task.title,
      priority: task.priority,
      status: task.status,
      stage: task.stage || null,
      assignedUsers: task.assignedUsers.map((u) => u.name),
    },
    details: { taskTitle: task.title, priority: task.priority, status: task.status, stage: task.stage || null },
  });

  const assigneeNotifyIds = (data.assignedUsers || []).filter((id) => id !== req.user._id.toString());
  if (assigneeNotifyIds.length > 0) {
    await createBulkNotifications(
      assigneeNotifyIds.map((recipient) => ({
        recipient,
        type: NOTIFICATION_TYPES.TASK_ASSIGNED,
        message: `${req.user.name} assigned you to "${task.title}".`,
        relatedProject: project._id,
        relatedTask: task._id,
      }))
    );
  }

  res.status(201).json({
    success: true,
    task: formatTask(task, project, req.user),
  });
});

export const getTaskById = asyncHandler(async (req, res) => {
  const task = await Task.findById(req.task._id)
    .populate('project', 'title category status owner members')
    .populate('assignedUsers', USER_PUBLIC_FIELDS)
    .populate('createdBy', USER_PUBLIC_FIELDS);

  if (!task) {
    throw ApiError.notFound('Task not found.');
  }

  res.status(200).json({
    success: true,
    task: formatTask(task, req.project, req.user),
  });
});

export const updateTask = asyncHandler(async (req, res) => {
  const task = req.task;
  const project = req.project;
  const permissions = getTaskPermissions(task, project, req.user);

  if (!permissions.canEdit) {
    throw ApiError.forbidden('You do not have permission to edit this task.');
  }

  const updates = validateUpdateTask(req.body, task);

  // TEAM_MEMBER assignees may only update status, description, or tags.
  if (!permissions.canManageAllFields) {
    const restrictedFields = ['title', 'priority', 'stage', 'assignedUsers', 'startDate', 'dueDate'];
    const attemptedRestricted = restrictedFields.filter((field) => updates[field] !== undefined);
    if (attemptedRestricted.length > 0) {
      throw ApiError.forbidden(
        `Only project managers, owners, or admins can update: ${attemptedRestricted.join(', ')}.`
      );
    }
  }

  if (updates.assignedUsers !== undefined) {
    await assertAssigneesBelongToProject(project, updates.assignedUsers);
  }

  const prevPriority = task.priority;
  const prevStatus = task.status;
  const prevAssigneeIds = (task.assignedUsers || []).map((id) => id.toString()).sort();

  const updated = await Task.findByIdAndUpdate(
    task._id,
    { $set: updates },
    { returnDocument: 'after', runValidators: true }
  )
    .populate('project', 'title category status')
    .populate('assignedUsers', USER_PUBLIC_FIELDS)
    .populate('createdBy', USER_PUBLIC_FIELDS);

  const activityPromises = [];

  if (updates.assignedUsers !== undefined) {
    const nextAssigneeIds = updated.assignedUsers.map((u) => u._id.toString()).sort();
    const assigneesChanged =
      prevAssigneeIds.length !== nextAssigneeIds.length ||
      prevAssigneeIds.some((id, idx) => id !== nextAssigneeIds[idx]);

    if (assigneesChanged) {
      const prevUsers = prevAssigneeIds.length
        ? await User.find({ _id: { $in: prevAssigneeIds } }).select('name').lean()
        : [];
      const prevNameMap = new Map(prevUsers.map((u) => [u._id.toString(), u.name]));
      const prevNames = prevAssigneeIds.map((id) => prevNameMap.get(id)).filter(Boolean);
      const nextNames = updated.assignedUsers.map((u) => u.name);

      activityPromises.push(
        recordActivity({
          project: project._id,
          actor: req.user._id,
          action: ACTIVITY_ACTIONS.TASK_ASSIGNED,
          entityType: ACTIVITY_ENTITY_TYPES.TASK,
          entityId: updated._id,
          previousValue: prevNames,
          newValue: nextNames,
          details: { taskTitle: updated.title },
        })
      );

      const newlyAddedIds = nextAssigneeIds.filter(
        (id) => !prevAssigneeIds.includes(id) && id !== req.user._id.toString()
      );
      if (newlyAddedIds.length > 0) {
        activityPromises.push(
          createBulkNotifications(
            newlyAddedIds.map((recipient) => ({
              recipient,
              type: NOTIFICATION_TYPES.TASK_ASSIGNED,
              message: `${req.user.name} assigned you to "${updated.title}".`,
              relatedProject: project._id,
              relatedTask: updated._id,
            }))
          )
        );
      }
    }
  }

  if (updates.priority !== undefined && updates.priority !== prevPriority) {
    activityPromises.push(
      recordActivity({
        project: project._id,
        actor: req.user._id,
        action: ACTIVITY_ACTIONS.TASK_PRIORITY_CHANGED,
        entityType: ACTIVITY_ENTITY_TYPES.TASK,
        entityId: updated._id,
        previousValue: prevPriority,
        newValue: updated.priority,
        details: { taskTitle: updated.title, from: prevPriority, to: updated.priority },
      })
    );
  }

  if (updates.status !== undefined && updates.status !== prevStatus) {
    const isCompletedTransition = updated.status === TASK_STATUSES.DONE;
    activityPromises.push(
      recordActivity({
        project: project._id,
        actor: req.user._id,
        action: isCompletedTransition
          ? ACTIVITY_ACTIONS.TASK_COMPLETED
          : ACTIVITY_ACTIONS.TASK_STATUS_CHANGED,
        entityType: ACTIVITY_ENTITY_TYPES.TASK,
        entityId: updated._id,
        previousValue: prevStatus,
        newValue: updated.status,
        details: { taskTitle: updated.title, from: prevStatus, to: updated.status },
      })
    );
  }

  const otherFields = Object.keys(updates).filter(
    (field) => !['assignedUsers', 'priority', 'status'].includes(field)
  );
  if (otherFields.length > 0) {
    const prevOther = {};
    const nextOther = {};
    for (const field of otherFields) {
      prevOther[field] = task[field] ?? null;
      nextOther[field] = updated[field] ?? null;
    }
    activityPromises.push(
      recordActivity({
        project: project._id,
        actor: req.user._id,
        action: ACTIVITY_ACTIONS.TASK_UPDATED,
        entityType: ACTIVITY_ENTITY_TYPES.TASK,
        entityId: updated._id,
        previousValue: prevOther,
        newValue: nextOther,
        details: { taskTitle: updated.title, updatedFields: otherFields },
      })
    );
  }

  await Promise.all(activityPromises);

  res.status(200).json({
    success: true,
    task: formatTask(updated, project, req.user),
  });
});

export const updateTaskStatus = asyncHandler(async (req, res) => {
  const task = req.task;
  const project = req.project;
  const permissions = getTaskPermissions(task, project, req.user);

  if (!permissions.canChangeStatus) {
    throw ApiError.forbidden('You do not have permission to change the status of this task.');
  }

  const nextStatus = validateTaskStatusInput(req.body);
  const previousStatus = task.status;

  const updated = await Task.findByIdAndUpdate(
    task._id,
    { $set: { status: nextStatus } },
    { returnDocument: 'after', runValidators: true }
  )
    .populate('project', 'title category status')
    .populate('assignedUsers', USER_PUBLIC_FIELDS)
    .populate('createdBy', USER_PUBLIC_FIELDS);

  if (previousStatus !== nextStatus) {
    const isCompletedTransition = nextStatus === TASK_STATUSES.DONE;
    await recordActivity({
      project: project._id,
      actor: req.user._id,
      action: isCompletedTransition
        ? ACTIVITY_ACTIONS.TASK_COMPLETED
        : ACTIVITY_ACTIONS.TASK_STATUS_CHANGED,
      entityType: ACTIVITY_ENTITY_TYPES.TASK,
      entityId: updated._id,
      previousValue: previousStatus,
      newValue: nextStatus,
      details: { taskTitle: updated.title, from: previousStatus, to: nextStatus },
    });
  }

  res.status(200).json({
    success: true,
    task: formatTask(updated, project, req.user),
  });
});

export const deleteTask = asyncHandler(async (req, res) => {
  const task = req.task;
  const project = req.project;
  const permissions = getTaskPermissions(task, project, req.user);

  if (!permissions.canDelete) {
    throw ApiError.forbidden(
      'Only project managers, the project owner, or admins can delete tasks.'
    );
  }

  await Promise.all([
    Comment.deleteMany({ task: task._id }),
    Notification.deleteMany({ relatedTask: task._id }),
    Task.deleteOne({ _id: task._id }),
  ]);

  await recordActivity({
    project: project._id,
    actor: req.user._id,
    action: ACTIVITY_ACTIONS.TASK_DELETED,
    entityType: ACTIVITY_ENTITY_TYPES.TASK,
    entityId: new mongoose.Types.ObjectId(task._id),
    previousValue: { title: task.title, status: task.status, priority: task.priority },
    newValue: null,
    details: { taskTitle: task.title },
  });

  res.status(200).json({
    success: true,
    message: 'Task deleted successfully.',
  });
});
