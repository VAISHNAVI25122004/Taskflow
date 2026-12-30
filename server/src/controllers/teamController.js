import mongoose from 'mongoose';
import { User } from '../models/User.js';
import { Project } from '../models/Project.js';
import { Task } from '../models/Task.js';
import { ROLES, TASK_STATUSES } from '../constants/enums.js';
import { asyncHandler } from '../middleware/asyncHandler.js';
import { getProjectMemberRole, isProjectOwner } from '../middleware/projectAuth.js';
import { ApiError } from '../utils/ApiError.js';
import { sanitizeUser } from '../utils/sanitizeUser.js';
import { escapeRegex } from '../utils/projectValidators.js';

function emptyWorkloadStats() {
  return {
    totalTasks: 0,
    todoTasks: 0,
    inProgressTasks: 0,
    inReviewTasks: 0,
    completedTasks: 0,
    overdueTasks: 0,
    activeTasks: 0,
    completionRate: 0,
    activeProjectsCount: 0,
  };
}

async function getAuthorizedProjectIds(user) {
  if (user.globalRole === ROLES.ADMIN) {
    return Project.find({}).distinct('_id');
  }

  return Project.find({
    $or: [{ owner: user._id }, { 'members.user': user._id }],
  }).distinct('_id');
}

async function getUserWorkloadMap(userIds, projectIds) {
  const workloadMap = new Map();
  if (!userIds.length || !projectIds.length) return workloadMap;

  const userObjectIds = userIds.map((id) =>
    id instanceof mongoose.Types.ObjectId ? id : new mongoose.Types.ObjectId(id)
  );
  const now = new Date();

  const [taskRows, projectRows] = await Promise.all([
    Task.aggregate([
      {
        $match: {
          project: { $in: projectIds },
          assignedUsers: { $in: userObjectIds },
        },
      },
      { $unwind: '$assignedUsers' },
      { $match: { assignedUsers: { $in: userObjectIds } } },
      {
        $group: {
          _id: '$assignedUsers',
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
    Project.find({
      _id: { $in: projectIds },
      $or: [
        { owner: { $in: userObjectIds } },
        { 'members.user': { $in: userObjectIds } },
      ],
    })
      .select('owner members.user status')
      .lean(),
  ]);

  const projectCountMap = new Map();
  for (const project of projectRows) {
    const memberSet = new Set();
    if (project.owner) memberSet.add(project.owner.toString());
    for (const member of project.members || []) {
      if (member?.user) memberSet.add(member.user.toString());
    }
    for (const uid of memberSet) {
      if (project.status !== 'ARCHIVED') {
        projectCountMap.set(uid, (projectCountMap.get(uid) || 0) + 1);
      }
    }
  }

  for (const row of taskRows) {
    const uid = row._id.toString();
    const activeTasks = row.totalTasks - row.completedTasks;
    const completionRate =
      row.totalTasks > 0 ? Math.round((row.completedTasks / row.totalTasks) * 100) : 0;
    workloadMap.set(uid, {
      totalTasks: row.totalTasks,
      todoTasks: row.todoTasks,
      inProgressTasks: row.inProgressTasks,
      inReviewTasks: row.inReviewTasks,
      completedTasks: row.completedTasks,
      overdueTasks: row.overdueTasks,
      activeTasks,
      completionRate,
      activeProjectsCount: projectCountMap.get(uid) || 0,
    });
  }

  for (const uid of userObjectIds.map((id) => id.toString())) {
    if (!workloadMap.has(uid)) {
      workloadMap.set(uid, {
        ...emptyWorkloadStats(),
        activeProjectsCount: projectCountMap.get(uid) || 0,
      });
    }
  }

  return workloadMap;
}

export const listTeamMembers = asyncHandler(async (req, res) => {
  const { q, role, includeInactive } = req.query;
  const requester = req.user;
  const isAdmin = requester.globalRole === ROLES.ADMIN;
  const isManager = requester.globalRole === ROLES.PROJECT_MANAGER;

  const authorizedProjectIds = await getAuthorizedProjectIds(requester);

  const userFilter = {};

  if (!isAdmin || includeInactive !== 'true') {
    userFilter.isActive = true;
  }

  // Team members only see colleagues from their authorized projects (plus themselves).
  if (!isAdmin && !isManager) {
    const projects = await Project.find({ _id: { $in: authorizedProjectIds } })
      .select('owner members.user')
      .lean();
    const allowedUserIds = new Set([requester._id.toString()]);
    for (const project of projects) {
      if (project.owner) allowedUserIds.add(project.owner.toString());
      for (const member of project.members || []) {
        if (member?.user) allowedUserIds.add(member.user.toString());
      }
    }
    userFilter._id = { $in: [...allowedUserIds] };
  }

  if (typeof q === 'string' && q.trim()) {
    const regex = new RegExp(escapeRegex(q.trim()), 'i');
    userFilter.$or = [{ name: regex }, { email: regex }];
  }

  if (typeof role === 'string' && role.trim()) {
    const normalizedRole = role.trim().toUpperCase();
    if (!Object.values(ROLES).includes(normalizedRole)) {
      throw ApiError.badRequest(`Invalid role filter: ${normalizedRole}`);
    }
    userFilter.globalRole = normalizedRole;
  }

  const users = await User.find(userFilter).sort({ name: 1 });
  const workloadMap = await getUserWorkloadMap(
    users.map((u) => u._id),
    authorizedProjectIds
  );

  const members = users.map((user) => ({
    ...sanitizeUser(user),
    stats: workloadMap.get(user._id.toString()) ?? emptyWorkloadStats(),
  }));

  res.status(200).json({
    success: true,
    count: members.length,
    members,
  });
});

export const getTeamMemberProfile = asyncHandler(async (req, res) => {
  const targetUserId = req.params.userId;
  const requester = req.user;
  const isAdmin = requester.globalRole === ROLES.ADMIN;
  const isManager = requester.globalRole === ROLES.PROJECT_MANAGER;
  const isSelf = requester._id.toString() === targetUserId;

  const targetUser = await User.findById(targetUserId);
  if (!targetUser) {
    throw ApiError.notFound('Team member not found.');
  }

  const authorizedProjectIds = await getAuthorizedProjectIds(requester);

  // TEAM_MEMBER can only view themselves or users who share an authorized project.
  if (!isAdmin && !isManager && !isSelf) {
    const sharesProject = await Project.exists({
      _id: { $in: authorizedProjectIds },
      $or: [{ owner: targetUser._id }, { 'members.user': targetUser._id }],
    });
    if (!sharesProject) {
      throw ApiError.forbidden('You do not have permission to view this member profile.');
    }
  }

  const [workloadMap, projects] = await Promise.all([
    getUserWorkloadMap([targetUser._id], authorizedProjectIds),
    Project.find({
      _id: { $in: authorizedProjectIds },
      $or: [{ owner: targetUser._id }, { 'members.user': targetUser._id }],
    })
      .select('title category status startDate deadline owner members')
      .sort({ updatedAt: -1 })
      .lean(),
  ]);

  const projectIds = projects.map((p) => p._id);
  const projectTaskRows = projectIds.length
    ? await Task.aggregate([
        { $match: { project: { $in: projectIds } } },
        {
          $group: {
            _id: '$project',
            totalTasks: { $sum: 1 },
            completedTasks: {
              $sum: { $cond: [{ $eq: ['$status', TASK_STATUSES.DONE] }, 1, 0] },
            },
          },
        },
      ])
    : [];

  const progressMap = new Map(
    projectTaskRows.map((row) => [
      row._id.toString(),
      row.totalTasks > 0 ? Math.round((row.completedTasks / row.totalTasks) * 100) : 0,
    ])
  );

  const memberProjects = projects.map((project) => ({
    id: project._id.toString(),
    title: project.title,
    category: project.category,
    status: project.status,
    startDate: project.startDate,
    deadline: project.deadline,
    projectRole: getProjectMemberRole(project, targetUser._id),
    isOwner: isProjectOwner(project, targetUser._id),
    progress: progressMap.get(project._id.toString()) ?? 0,
  }));

  res.status(200).json({
    success: true,
    member: {
      ...sanitizeUser(targetUser),
      stats: workloadMap.get(targetUser._id.toString()) ?? emptyWorkloadStats(),
      projects: memberProjects,
    },
  });
});
