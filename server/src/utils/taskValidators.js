import mongoose from 'mongoose';
import { PRODUCTION_STAGES, TASK_PRIORITIES, TASK_STATUSES } from '../constants/enums.js';
import { ApiError } from './ApiError.js';

const PRIORITY_VALUES = Object.values(TASK_PRIORITIES);
const STATUS_VALUES = Object.values(TASK_STATUSES);
const STAGE_VALUES = Object.values(PRODUCTION_STAGES);

export const TASK_SORT_OPTIONS = Object.freeze({
  newest: 'newest',
  oldest: 'oldest',
  deadline: 'deadline',
  priority: 'priority',
  priority_asc: 'priority_asc',
});

function parseOptionalDate(value, fieldName, errors) {
  if (value === undefined) return undefined;
  if (value === null || value === '') return null;
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) {
    errors.push({ field: fieldName, message: `Invalid ${fieldName}` });
    return undefined;
  }
  return parsed;
}

function normalizeTags(rawTags, errors) {
  if (rawTags === undefined) return undefined;
  if (!Array.isArray(rawTags)) {
    errors.push({ field: 'tags', message: 'Tags must be an array of strings' });
    return undefined;
  }

  const normalized = [];
  const seen = new Set();

  for (const entry of rawTags) {
    if (typeof entry !== 'string') {
      errors.push({ field: 'tags', message: 'Each tag must be a string' });
      return undefined;
    }
    const clean = entry.trim().toLowerCase();
    if (!clean) continue;
    if (clean.length > 50) {
      errors.push({ field: 'tags', message: 'Each tag cannot exceed 50 characters' });
      return undefined;
    }
    if (!seen.has(clean)) {
      seen.add(clean);
      normalized.push(clean);
    }
  }

  if (normalized.length > 20) {
    errors.push({ field: 'tags', message: 'A task cannot have more than 20 tags' });
    return undefined;
  }

  return normalized;
}

function normalizeAssignedUsers(rawUsers, errors) {
  if (rawUsers === undefined) return undefined;
  if (!Array.isArray(rawUsers)) {
    errors.push({ field: 'assignedUsers', message: 'assignedUsers must be an array of user IDs' });
    return undefined;
  }

  const uniqueIds = [];
  const seen = new Set();

  for (const entry of rawUsers) {
    const id = typeof entry === 'string' ? entry.trim() : '';
    if (!id || !mongoose.Types.ObjectId.isValid(id)) {
      errors.push({ field: 'assignedUsers', message: `Invalid assignee ID: "${entry}"` });
      return undefined;
    }
    if (!seen.has(id)) {
      seen.add(id);
      uniqueIds.push(id);
    }
  }

  return uniqueIds;
}

export function validateCreateTask(body = {}) {
  const errors = [];

  const title = typeof body.title === 'string' ? body.title.trim() : '';
  const description = typeof body.description === 'string' ? body.description.trim() : '';
  const project = typeof body.project === 'string' ? body.project.trim() : '';
  const priority =
    typeof body.priority === 'string'
      ? body.priority.trim().toUpperCase()
      : TASK_PRIORITIES.MEDIUM;
  const status =
    typeof body.status === 'string' ? body.status.trim().toUpperCase() : TASK_STATUSES.TODO;

  let stage = null;
  if (body.stage !== undefined && body.stage !== null && body.stage !== '') {
    const normalizedStage = String(body.stage).trim().toUpperCase();
    if (!STAGE_VALUES.includes(normalizedStage)) {
      errors.push({ field: 'stage', message: `Invalid production stage: ${normalizedStage}` });
    } else {
      stage = normalizedStage;
    }
  }

  if (title.length < 2) {
    errors.push({ field: 'title', message: 'Task title must be at least 2 characters long' });
  } else if (title.length > 200) {
    errors.push({ field: 'title', message: 'Task title cannot exceed 200 characters' });
  }

  if (description.length > 5000) {
    errors.push({ field: 'description', message: 'Description cannot exceed 5000 characters' });
  }

  if (!project || !mongoose.Types.ObjectId.isValid(project)) {
    errors.push({ field: 'project', message: 'A valid project ID is required' });
  }

  if (!PRIORITY_VALUES.includes(priority)) {
    errors.push({ field: 'priority', message: `Invalid task priority: ${priority}` });
  }

  if (!STATUS_VALUES.includes(status)) {
    errors.push({ field: 'status', message: `Invalid task status: ${status}` });
  }

  const assignedUsers = normalizeAssignedUsers(body.assignedUsers, errors) ?? [];
  const startDate = parseOptionalDate(body.startDate, 'startDate', errors) ?? null;
  const dueDate = parseOptionalDate(body.dueDate, 'dueDate', errors) ?? null;
  const tags = normalizeTags(body.tags, errors) ?? [];

  if (startDate && dueDate && dueDate < startDate) {
    errors.push({ field: 'dueDate', message: 'Due date must be on or after the start date' });
  }

  if (errors.length > 0) {
    throw ApiError.badRequest('Validation failed', errors);
  }

  return {
    title,
    description,
    project,
    assignedUsers,
    priority,
    status,
    stage,
    startDate,
    dueDate,
    tags,
  };
}

export function validateUpdateTask(body = {}, existingTask = null) {
  const errors = [];
  const updates = {};

  if (body.title !== undefined) {
    const title = typeof body.title === 'string' ? body.title.trim() : '';
    if (title.length < 2) {
      errors.push({ field: 'title', message: 'Task title must be at least 2 characters long' });
    } else if (title.length > 200) {
      errors.push({ field: 'title', message: 'Task title cannot exceed 200 characters' });
    } else {
      updates.title = title;
    }
  }

  if (body.description !== undefined) {
    const description = typeof body.description === 'string' ? body.description.trim() : '';
    if (description.length > 5000) {
      errors.push({ field: 'description', message: 'Description cannot exceed 5000 characters' });
    } else {
      updates.description = description;
    }
  }

  if (body.priority !== undefined) {
    const priority = typeof body.priority === 'string' ? body.priority.trim().toUpperCase() : '';
    if (!PRIORITY_VALUES.includes(priority)) {
      errors.push({ field: 'priority', message: `Invalid task priority: ${priority}` });
    } else {
      updates.priority = priority;
    }
  }

  if (body.status !== undefined) {
    const status = typeof body.status === 'string' ? body.status.trim().toUpperCase() : '';
    if (!STATUS_VALUES.includes(status)) {
      errors.push({ field: 'status', message: `Invalid task status: ${status}` });
    } else {
      updates.status = status;
    }
  }

  if (body.stage !== undefined) {
    if (body.stage === null || body.stage === '') {
      updates.stage = null;
    } else {
      const normalizedStage = String(body.stage).trim().toUpperCase();
      if (!STAGE_VALUES.includes(normalizedStage)) {
        errors.push({ field: 'stage', message: `Invalid production stage: ${normalizedStage}` });
      } else {
        updates.stage = normalizedStage;
      }
    }
  }

  if (body.assignedUsers !== undefined) {
    const assigned = normalizeAssignedUsers(body.assignedUsers, errors);
    if (assigned !== undefined) {
      updates.assignedUsers = assigned;
    }
  }

  if (body.startDate !== undefined) {
    const parsedStart = parseOptionalDate(body.startDate, 'startDate', errors);
    if (parsedStart !== undefined) {
      updates.startDate = parsedStart;
    }
  }

  if (body.dueDate !== undefined) {
    const parsedDue = parseOptionalDate(body.dueDate, 'dueDate', errors);
    if (parsedDue !== undefined) {
      updates.dueDate = parsedDue;
    }
  }

  if (body.tags !== undefined) {
    const tags = normalizeTags(body.tags, errors);
    if (tags !== undefined) {
      updates.tags = tags;
    }
  }

  const effectiveStart =
    updates.startDate !== undefined ? updates.startDate : (existingTask?.startDate ?? null);
  const effectiveDue =
    updates.dueDate !== undefined ? updates.dueDate : (existingTask?.dueDate ?? null);

  if (effectiveStart && effectiveDue && effectiveDue < effectiveStart) {
    errors.push({ field: 'dueDate', message: 'Due date must be on or after the start date' });
  }

  if (errors.length > 0) {
    throw ApiError.badRequest('Validation failed', errors);
  }

  if (Object.keys(updates).length === 0) {
    throw ApiError.badRequest('No valid fields provided for update');
  }

  return updates;
}

export function validateTaskStatusInput(body = {}) {
  const status = typeof body.status === 'string' ? body.status.trim().toUpperCase() : '';
  if (!STATUS_VALUES.includes(status)) {
    throw ApiError.badRequest(`Invalid task status. Allowed: ${STATUS_VALUES.join(', ')}`);
  }
  return status;
}

export function validateTaskListQuery(query = {}) {
  const errors = [];
  const parsed = {
    status: null,
    priority: null,
    stage: null,
    assignee: null,
    project: null,
    dueDate: null,
    overdue: false,
    pending: false,
    tag: null,
    q: null,
    sort: TASK_SORT_OPTIONS.newest,
    page: 1,
    limit: 12,
  };

  if (query.status !== undefined && query.status !== '') {
    const status = String(query.status).trim().toUpperCase();
    if (!STATUS_VALUES.includes(status)) {
      errors.push({ field: 'status', message: `Invalid status filter: ${status}` });
    } else {
      parsed.status = status;
    }
  }

  if (query.priority !== undefined && query.priority !== '') {
    const priority = String(query.priority).trim().toUpperCase();
    if (!PRIORITY_VALUES.includes(priority)) {
      errors.push({ field: 'priority', message: `Invalid priority filter: ${priority}` });
    } else {
      parsed.priority = priority;
    }
  }

  if (query.stage !== undefined && query.stage !== '') {
    const stage = String(query.stage).trim().toUpperCase();
    if (!STAGE_VALUES.includes(stage)) {
      errors.push({ field: 'stage', message: `Invalid stage filter: ${stage}` });
    } else {
      parsed.stage = stage;
    }
  }

  if (query.assignee !== undefined && query.assignee !== '') {
    const assignee = String(query.assignee).trim();
    if (!mongoose.Types.ObjectId.isValid(assignee)) {
      errors.push({ field: 'assignee', message: 'Invalid assignee filter ID' });
    } else {
      parsed.assignee = new mongoose.Types.ObjectId(assignee);
    }
  }

  if (query.project !== undefined && query.project !== '') {
    const project = String(query.project).trim();
    if (!mongoose.Types.ObjectId.isValid(project)) {
      errors.push({ field: 'project', message: 'Invalid project filter ID' });
    } else {
      parsed.project = new mongoose.Types.ObjectId(project);
    }
  }

  if (query.dueDate !== undefined && query.dueDate !== '') {
    const rawDue = String(query.dueDate).trim();
    const date = new Date(rawDue);
    if (Number.isNaN(date.getTime())) {
      errors.push({ field: 'dueDate', message: 'Invalid dueDate filter' });
    } else {
      parsed.dueDate = rawDue;
    }
  }

  if (query.overdue !== undefined && query.overdue !== '') {
    const val = String(query.overdue).trim().toLowerCase();
    if (val === 'true' || val === '1') {
      parsed.overdue = true;
    } else if (val !== 'false' && val !== '0') {
      errors.push({ field: 'overdue', message: 'overdue must be true or false' });
    }
  }

  if (query.pending !== undefined && query.pending !== '') {
    const val = String(query.pending).trim().toLowerCase();
    if (val === 'true' || val === '1') {
      parsed.pending = true;
    } else if (val !== 'false' && val !== '0') {
      errors.push({ field: 'pending', message: 'pending must be true or false' });
    }
  }

  if (query.tag !== undefined && query.tag !== '') {
    parsed.tag = String(query.tag).trim().toLowerCase();
  }

  if (query.q !== undefined && query.q !== '') {
    parsed.q = String(query.q).trim();
  }

  if (query.sort !== undefined && query.sort !== '') {
    const sort = String(query.sort).trim().toLowerCase();
    if (!Object.values(TASK_SORT_OPTIONS).includes(sort)) {
      errors.push({
        field: 'sort',
        message: `Invalid sort option. Allowed: ${Object.values(TASK_SORT_OPTIONS).join(', ')}`,
      });
    } else {
      parsed.sort = sort;
    }
  }

  if (query.page !== undefined && query.page !== '') {
    const page = Number(query.page);
    if (!Number.isInteger(page) || page < 1) {
      errors.push({ field: 'page', message: 'page must be a positive integer' });
    } else {
      parsed.page = page;
    }
  }

  if (query.limit !== undefined && query.limit !== '') {
    const limit = Number(query.limit);
    if (!Number.isInteger(limit) || limit < 1 || limit > 100) {
      errors.push({ field: 'limit', message: 'limit must be an integer between 1 and 100' });
    } else {
      parsed.limit = limit;
    }
  }

  if (errors.length > 0) {
    throw ApiError.badRequest('Invalid query parameters', errors);
  }

  return parsed;
}
