import mongoose from 'mongoose';
import { Project } from '../models/Project.js';
import { Task } from '../models/Task.js';
import { ROLES } from '../constants/enums.js';
import { ApiError } from '../utils/ApiError.js';
import { asyncHandler } from './asyncHandler.js';

export function isProjectOwner(project, userId) {
  if (!project?.owner || !userId) return false;
  const ownerId = project.owner._id ? project.owner._id.toString() : project.owner.toString();
  return ownerId === userId.toString();
}

export function getProjectMemberRole(project, userId) {
  if (!project || !userId) return null;
  const targetId = userId.toString();

  // The project owner always holds manager-level authority inside their own project.
  if (isProjectOwner(project, targetId)) {
    return ROLES.PROJECT_MANAGER;
  }

  const membership = (project.members || []).find((member) => {
    if (!member?.user) return false;
    const memberId = member.user._id ? member.user._id.toString() : member.user.toString();
    return memberId === targetId;
  });

  return membership ? membership.role : null;
}

export function isUserAssignedToTask(task, userId) {
  if (!task || !userId) return false;
  const targetId = userId.toString();
  return (task.assignedUsers || []).some((entry) => {
    const id = entry?._id ? entry._id.toString() : entry?.toString();
    return id === targetId;
  });
}

function isTaskCreator(task, userId) {
  if (!task?.createdBy || !userId) return false;
  const creatorId = task.createdBy._id ? task.createdBy._id.toString() : task.createdBy.toString();
  return creatorId === userId.toString();
}

/**
 * Enforces project-level membership and optional project-level roles,
 * kept strictly separate from globalRole (except ADMIN oversight).
 */
export function requireProjectAccess({
  paramName = 'projectId',
  allowedProjectRoles = null,
  requireOwner = false,
} = {}) {
  return asyncHandler(async (req, _res, next) => {
    if (!req.user) {
      throw ApiError.unauthorized('Authentication required.');
    }

    const projectId = req.params[paramName];
    if (!projectId || !mongoose.Types.ObjectId.isValid(projectId)) {
      throw ApiError.badRequest(`Invalid project identifier: "${paramName}"`);
    }

    const project = await Project.findById(projectId);
    if (!project) {
      throw ApiError.notFound('Project not found.');
    }

    const userId = req.user._id.toString();
    const owner = isProjectOwner(project, userId);

    // Global ADMIN has application-level oversight.
    if (req.user.globalRole === ROLES.ADMIN) {
      req.project = project;
      req.projectRole = ROLES.ADMIN;
      req.isProjectOwner = owner;
      return next();
    }

    if (requireOwner && !owner) {
      throw ApiError.forbidden('Only the project owner or an admin can perform this action.');
    }

    const projectRole = getProjectMemberRole(project, userId);
    if (!projectRole) {
      throw ApiError.forbidden('You do not have access to this project.');
    }

    if (Array.isArray(allowedProjectRoles) && !allowedProjectRoles.includes(projectRole)) {
      throw ApiError.forbidden('Insufficient project-level permissions for this action.');
    }

    req.project = project;
    req.projectRole = projectRole;
    req.isProjectOwner = owner;
    return next();
  });
}

/**
 * Enforces task-level authorization grounded in parent project membership
 * and (when requireAssigned is true) task assignment or creator status.
 */
export function requireTaskAccess({
  paramName = 'taskId',
  allowedProjectRoles = null,
  requireAssignedForMembers = false,
} = {}) {
  return asyncHandler(async (req, _res, next) => {
    if (!req.user) {
      throw ApiError.unauthorized('Authentication required.');
    }

    const taskId = req.params[paramName];
    if (!taskId || !mongoose.Types.ObjectId.isValid(taskId)) {
      throw ApiError.badRequest(`Invalid task identifier: "${paramName}"`);
    }

    const task = await Task.findById(taskId);
    if (!task) {
      throw ApiError.notFound('Task not found.');
    }

    const project = await Project.findById(task.project);
    if (!project) {
      throw ApiError.notFound('Parent project not found.');
    }

    const userId = req.user._id.toString();
    const owner = isProjectOwner(project, userId);

    if (req.user.globalRole === ROLES.ADMIN) {
      req.task = task;
      req.project = project;
      req.projectRole = ROLES.ADMIN;
      req.isProjectOwner = owner;
      return next();
    }

    const projectRole = getProjectMemberRole(project, userId);
    if (!projectRole) {
      throw ApiError.forbidden('You do not have access to this task.');
    }

    if (Array.isArray(allowedProjectRoles) && !allowedProjectRoles.includes(projectRole)) {
      throw ApiError.forbidden('Insufficient project-level permissions for this task.');
    }

    if (
      requireAssignedForMembers &&
      projectRole === ROLES.TEAM_MEMBER &&
      !isUserAssignedToTask(task, userId) &&
      !isTaskCreator(task, userId)
    ) {
      throw ApiError.forbidden('Only assigned members or project managers can modify this task.');
    }

    req.task = task;
    req.project = project;
    req.projectRole = projectRole;
    req.isProjectOwner = owner;
    return next();
  });
}
