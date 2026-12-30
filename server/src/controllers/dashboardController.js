import mongoose from 'mongoose';
import { Project } from '../models/Project.js';
import { Task } from '../models/Task.js';
import { Activity } from '../models/Activity.js';
import { User } from '../models/User.js';
import {
  ACTIVITY_ENTITY_TYPES,
  PROJECT_STATUSES,
  ROLES,
  TASK_PRIORITIES,
  TASK_STATUSES,
} from '../constants/enums.js';
import { asyncHandler } from '../middleware/asyncHandler.js';
import { ApiError } from '../utils/ApiError.js';
import { sanitizeUser } from '../utils/sanitizeUser.js';
import { escapeRegex } from '../utils/projectValidators.js';
import { TASK_SORT_OPTIONS, validateTaskListQuery } from '../utils/taskValidators.js';
import { formatActivity } from '../services/activityService.js';

const USER_PUBLIC_FIELDS = 'name email globalRole avatar isActive';

const STATUS_ORDER = [
  { status: TASK_STATUSES.TODO, label: 'To Do' },
  { status: TASK_STATUSES.IN_PROGRESS, label: 'In Progress' },
  { status: TASK_STATUSES.IN_REVIEW, label: 'In Review' },
  { status: TASK_STATUSES.DONE, label: 'Done' },
];

const PRIORITY_ORDER = [
  { priority: TASK_PRIORITIES.LOW, label: 'Low' },
  { priority: TASK_PRIORITIES.MEDIUM, label: 'Medium' },
  { priority: TASK_PRIORITIES.HIGH, label: 'High' },
  { priority: TASK_PRIORITIES.URGENT, label: 'Urgent' },
];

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

async function getAuthorizedProjects(user) {
  const filter =
    user.globalRole === ROLES.ADMIN
      ? {}
      : { $or: [{ owner: user._id }, { 'members.user': user._id }] };

  return Project.find(filter)
    .select('title category status owner members deadline updatedAt')
    .sort({ updatedAt: -1 })
    .lean();
}

export const getDashboardStats = asyncHandler(async (req, res) => {
  const now = new Date();
  const projects = await getAuthorizedProjects(req.user);
  const projectIds = projects.map((p) => p._id);

  const totalProjects = projects.length;
  const activeProjects = projects.filter((p) => p.status === PROJECT_STATUSES.ACTIVE).length;

  if (projectIds.length === 0) {
    return res.status(200).json({
      success: true,
      summary: {
        totalProjects: 0,
        activeProjects: 0,
        totalTasks: 0,
        completedTasks: 0,
        pendingTasks: 0,
        overdueTasks: 0,
        completionPercentage: 0,
      },
      taskDistribution: STATUS_ORDER.map((item) => ({ ...item, count: 0 })),
      priorityDistribution: PRIORITY_ORDER.map((item) => ({ ...item, count: 0 })),
      projectProgress: [],
      teamProductivity: [],
      generatedAt: now.toISOString(),
    });
  }

  const [
    overallAgg,
    statusRows,
    priorityRows,
    perProjectRows,
    productivityRows,
  ] = await Promise.all([
    Task.aggregate([
      { $match: { project: { $in: projectIds } } },
      {
        $group: {
          _id: null,
          totalTasks: { $sum: 1 },
          completedTasks: {
            $sum: { $cond: [{ $eq: ['$status', TASK_STATUSES.DONE] }, 1, 0] },
          },
          overdueTasks: {
            $sum: {
              $cond: [
                {
                  $and: [
                    { $ne: ['$status', TASK_STATUSES.DONE] },
                    { $ne: ['$dueDate', null] },
                    { $lt: ['$dueDate', now] },
                  ],
                },
                1,
                0,
              ],
            },
          },
        },
      },
    ]),
    Task.aggregate([
      { $match: { project: { $in: projectIds } } },
      { $group: { _id: '$status', count: { $sum: 1 } } },
    ]),
    Task.aggregate([
      { $match: { project: { $in: projectIds } } },
      { $group: { _id: '$priority', count: { $sum: 1 } } },
    ]),
    Task.aggregate([
      { $match: { project: { $in: projectIds } } },
      {
        $group: {
          _id: '$project',
          totalTasks: { $sum: 1 },
          completedTasks: {
            $sum: { $cond: [{ $eq: ['$status', TASK_STATUSES.DONE] }, 1, 0] },
          },
          overdueTasks: {
            $sum: {
              $cond: [
                {
                  $and: [
                    { $ne: ['$status', TASK_STATUSES.DONE] },
                    { $ne: ['$dueDate', null] },
                    { $lt: ['$dueDate', now] },
                  ],
                },
                1,
                0,
              ],
            },
          },
        },
      },
    ]),
    Task.aggregate([
      { $match: { project: { $in: projectIds }, assignedUsers: { $exists: true, $ne: [] } } },
      { $unwind: '$assignedUsers' },
      {
        $group: {
          _id: '$assignedUsers',
          totalAssigned: { $sum: 1 },
          completedTasks: {
            $sum: { $cond: [{ $eq: ['$status', TASK_STATUSES.DONE] }, 1, 0] },
          },
          overdueTasks: {
            $sum: {
              $cond: [
                {
                  $and: [
                    { $ne: ['$status', TASK_STATUSES.DONE] },
                    { $ne: ['$dueDate', null] },
                    { $lt: ['$dueDate', now] },
                  ],
                },
                1,
                0,
              ],
            },
          },
        },
      },
      { $sort: { completedTasks: -1, totalAssigned: -1 } },
      { $limit: 8 },
    ]),
  ]);

  const overall = overallAgg[0] || { totalTasks: 0, completedTasks: 0, overdueTasks: 0 };
  const pendingTasks = overall.totalTasks - overall.completedTasks;
  const completionPercentage =
    overall.totalTasks > 0
      ? Math.round((overall.completedTasks / overall.totalTasks) * 100)
      : 0;

  const statusMap = new Map(statusRows.map((row) => [row._id, row.count]));
  const priorityMap = new Map(priorityRows.map((row) => [row._id, row.count]));
  const perProjectMap = new Map(perProjectRows.map((row) => [row._id.toString(), row]));

  const taskDistribution = STATUS_ORDER.map((item) => ({
    ...item,
    count: statusMap.get(item.status) || 0,
  }));

  const priorityDistribution = PRIORITY_ORDER.map((item) => ({
    ...item,
    count: priorityMap.get(item.priority) || 0,
  }));

  const projectProgress = projects.slice(0, 8).map((project) => {
    const row = perProjectMap.get(project._id.toString()) || {
      totalTasks: 0,
      completedTasks: 0,
      overdueTasks: 0,
    };
    const pending = row.totalTasks - row.completedTasks;
    const progress =
      row.totalTasks > 0 ? Math.round((row.completedTasks / row.totalTasks) * 100) : 0;
    return {
      id: project._id.toString(),
      title: project.title,
      category: project.category,
      status: project.status,
      deadline: project.deadline || null,
      totalTasks: row.totalTasks,
      completedTasks: row.completedTasks,
      pendingTasks: pending,
      overdueTasks: row.overdueTasks,
      progress,
    };
  });

  const userIds = productivityRows.map((row) => row._id);
  const users = userIds.length
    ? await User.find({ _id: { $in: userIds } }).select(USER_PUBLIC_FIELDS).lean()
    : [];
  const userMap = new Map(users.map((u) => [u._id.toString(), u]));

  const teamProductivity = productivityRows
    .map((row) => {
      const member = userMap.get(row._id.toString());
      if (!member) return null;
      const pending = row.totalAssigned - row.completedTasks;
      const completionRate =
        row.totalAssigned > 0 ? Math.round((row.completedTasks / row.totalAssigned) * 100) : 0;
      return {
        id: member._id.toString(),
        name: member.name,
        email: member.email,
        avatar: member.avatar || '',
        globalRole: member.globalRole,
        totalAssigned: row.totalAssigned,
        completedTasks: row.completedTasks,
        pendingTasks: pending,
        overdueTasks: row.overdueTasks,
        completionRate,
      };
    })
    .filter(Boolean);

  res.status(200).json({
    success: true,
    summary: {
      totalProjects,
      activeProjects,
      totalTasks: overall.totalTasks,
      completedTasks: overall.completedTasks,
      pendingTasks,
      overdueTasks: overall.overdueTasks,
      completionPercentage,
    },
    taskDistribution,
    priorityDistribution,
    projectProgress,
    teamProductivity,
    generatedAt: now.toISOString(),
  });
});

export const getDashboardActivities = asyncHandler(async (req, res) => {
  const { entityType, page, limit } = req.query;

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

  const parsedPage = page !== undefined && page !== '' ? Number(page) : 1;
  const parsedLimit = limit !== undefined && limit !== '' ? Number(limit) : 15;

  if (!Number.isInteger(parsedPage) || parsedPage < 1) {
    throw ApiError.badRequest('page must be a positive integer');
  }
  if (!Number.isInteger(parsedLimit) || parsedLimit < 1 || parsedLimit > 50) {
    throw ApiError.badRequest('limit must be an integer between 1 and 50');
  }

  const projects = await getAuthorizedProjects(req.user);
  const projectIds = projects.map((p) => p._id);
  const projectTitleMap = new Map(projects.map((p) => [p._id.toString(), p.title]));

  if (projectIds.length === 0) {
    return res.status(200).json({
      success: true,
      activities: [],
      pagination: { page: parsedPage, limit: parsedLimit, total: 0, totalPages: 0 },
    });
  }

  const filter = { project: { $in: projectIds } };
  if (normalizedEntityType) filter.entityType = normalizedEntityType;

  const skip = (parsedPage - 1) * parsedLimit;
  const [rows, total] = await Promise.all([
    Activity.find(filter)
      .populate('actor', 'name email avatar globalRole')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(parsedLimit)
      .lean(),
    Activity.countDocuments(filter),
  ]);

  const activities = rows.map((row) => {
    const formatted = formatActivity(row);
    formatted.projectTitle = projectTitleMap.get(formatted.project) || 'Project';
    return formatted;
  });

  res.status(200).json({
    success: true,
    activities,
    pagination: {
      page: parsedPage,
      limit: parsedLimit,
      total,
      totalPages: total === 0 ? 0 : Math.ceil(total / parsedLimit),
    },
  });
});

export const getDashboardTasks = asyncHandler(async (req, res) => {
  const scope = typeof req.query.scope === 'string' ? req.query.scope.trim().toLowerCase() : 'assigned';
  if (scope !== 'assigned' && scope !== 'all') {
    throw ApiError.badRequest('Invalid scope parameter. Allowed: assigned, all');
  }

  const query = validateTaskListQuery({
    ...req.query,
    limit: req.query.limit ?? 8,
  });

  const projects = await getAuthorizedProjects(req.user);
  const projectMap = new Map(projects.map((p) => [p._id.toString(), p]));
  let scopedProjectIds = projects.map((p) => p._id);

  if (query.project) {
    if (!projectMap.has(query.project.toString())) {
      const exists = await Project.exists({ _id: query.project });
      if (!exists) throw ApiError.notFound('Project not found.');
      throw ApiError.forbidden('You do not have access to tasks in this project.');
    }
    scopedProjectIds = [query.project];
  }

  if (scopedProjectIds.length === 0) {
    return res.status(200).json({
      success: true,
      tasks: [],
      pagination: { page: query.page, limit: query.limit, total: 0, totalPages: 0 },
    });
  }

  const match = { project: { $in: scopedProjectIds } };

  if (scope === 'assigned') {
    match.assignedUsers = new mongoose.Types.ObjectId(req.user._id);
  } else if (query.assignee) {
    match.assignedUsers = query.assignee;
  }

  if (query.status) match.status = query.status;
  if (query.priority) match.priority = query.priority;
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
    if (query.status === TASK_STATUSES.DONE) {
      match._id = { $in: [] };
    } else {
      match.status = query.status || { $ne: TASK_STATUSES.DONE };
      match.dueDate = { ...(match.dueDate || {}), $ne: null, $lt: new Date() };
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
  const now = new Date();

  let tasks = [];
  if (orderedIds.length > 0) {
    const docs = await Task.find({ _id: { $in: orderedIds } })
      .populate('project', 'title category status')
      .populate('assignedUsers', USER_PUBLIC_FIELDS);

    const docMap = new Map(docs.map((d) => [d._id.toString(), d]));
    tasks = orderedIds
      .map((id) => docMap.get(id.toString()))
      .filter(Boolean)
      .map((task) => {
        const isCompleted = task.status === TASK_STATUSES.DONE;
        const isOverdue = Boolean(task.dueDate && !isCompleted && new Date(task.dueDate) < now);
        return {
          id: task._id.toString(),
          title: task.title,
          description: task.description || '',
          priority: task.priority,
          status: task.status,
          dueDate: task.dueDate,
          tags: task.tags || [],
          isCompleted,
          isOverdue,
          project: task.project
            ? {
                id: task.project._id.toString(),
                title: task.project.title,
                category: task.project.category,
                status: task.project.status,
              }
            : null,
          assignedUsers: (task.assignedUsers || []).map((u) => sanitizeUser(u)),
          createdAt: task.createdAt,
          updatedAt: task.updatedAt,
        };
      });
  }

  res.status(200).json({
    success: true,
    scope,
    tasks,
    pagination: {
      page: query.page,
      limit: query.limit,
      total,
      totalPages: total === 0 ? 0 : Math.ceil(total / query.limit),
    },
  });
});

export const getDashboardDeadlines = asyncHandler(async (req, res) => {
  const days = req.query.days !== undefined && req.query.days !== '' ? Number(req.query.days) : 14;
  const limit = req.query.limit !== undefined && req.query.limit !== '' ? Number(req.query.limit) : 10;
  const includeOverdue = String(req.query.includeOverdue ?? 'true').toLowerCase() !== 'false';

  if (!Number.isInteger(days) || days < 1 || days > 90) {
    throw ApiError.badRequest('days must be an integer between 1 and 90');
  }
  if (!Number.isInteger(limit) || limit < 1 || limit > 50) {
    throw ApiError.badRequest('limit must be an integer between 1 and 50');
  }

  const projects = await getAuthorizedProjects(req.user);
  const projectIds = projects.map((p) => p._id);

  if (projectIds.length === 0) {
    return res.status(200).json({
      success: true,
      days,
      deadlines: [],
    });
  }

  const now = new Date();
  const windowEnd = new Date(now.getTime() + days * 24 * 60 * 60 * 1000);

  const dueFilter = includeOverdue
    ? { $ne: null, $lte: windowEnd }
    : { $gte: now, $lte: windowEnd };

  const tasks = await Task.find({
    project: { $in: projectIds },
    status: { $ne: TASK_STATUSES.DONE },
    dueDate: dueFilter,
  })
    .populate('project', 'title category')
    .populate('assignedUsers', USER_PUBLIC_FIELDS)
    .sort({ dueDate: 1 })
    .limit(limit)
    .lean();

  const deadlines = tasks.map((task) => {
    const dueMs = new Date(task.dueDate).getTime();
    const diffDays = Math.ceil((dueMs - now.getTime()) / (24 * 60 * 60 * 1000));
    const isOverdue = dueMs < now.getTime();
    return {
      id: task._id.toString(),
      title: task.title,
      priority: task.priority,
      status: task.status,
      dueDate: task.dueDate,
      isOverdue,
      daysRemaining: diffDays,
      project: task.project
        ? { id: task.project._id.toString(), title: task.project.title, category: task.project.category }
        : null,
      assignedUsers: (task.assignedUsers || []).map((u) => sanitizeUser(u)),
    };
  });

  res.status(200).json({
    success: true,
    days,
    deadlines,
  });
});
