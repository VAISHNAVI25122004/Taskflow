import mongoose from 'mongoose';
import {
  PROJECT_CATEGORIES,
  PROJECT_STATUSES,
  ROLES,
} from '../constants/enums.js';
import { ApiError } from './ApiError.js';

const IMAGE_URL_REGEX = /^(https?:\/\/|\/)/i;
const PROJECT_MEMBER_ROLES = [ROLES.PROJECT_MANAGER, ROLES.TEAM_MEMBER];
const CATEGORY_VALUES = Object.values(PROJECT_CATEGORIES);
const STATUS_VALUES = Object.values(PROJECT_STATUSES);

function parseDateField(value, fieldName, errors) {
  if (value === undefined) return undefined;
  if (value === null || value === '') return null;
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) {
    errors.push({ field: fieldName, message: `Invalid ${fieldName}` });
    return undefined;
  }
  return parsed;
}

export function escapeRegex(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function validateCreateProject(body = {}) {
  const errors = [];

  const title = typeof body.title === 'string' ? body.title.trim() : '';
  const description = typeof body.description === 'string' ? body.description.trim() : '';
  const coverImage = typeof body.coverImage === 'string' ? body.coverImage.trim() : '';
  const category =
    typeof body.category === 'string'
      ? body.category.trim().toUpperCase()
      : PROJECT_CATEGORIES.GENERAL_BUSINESS;
  const status =
    typeof body.status === 'string'
      ? body.status.trim().toUpperCase()
      : PROJECT_STATUSES.PLANNING;

  if (title.length < 2) {
    errors.push({ field: 'title', message: 'Project title must be at least 2 characters long' });
  } else if (title.length > 150) {
    errors.push({ field: 'title', message: 'Project title cannot exceed 150 characters' });
  }

  if (description.length > 2000) {
    errors.push({ field: 'description', message: 'Description cannot exceed 2000 characters' });
  }

  if (coverImage && !IMAGE_URL_REGEX.test(coverImage)) {
    errors.push({
      field: 'coverImage',
      message: 'Cover image must be a valid HTTP(S) URL or relative path',
    });
  }

  if (!CATEGORY_VALUES.includes(category)) {
    errors.push({ field: 'category', message: `Invalid project category: ${category}` });
  }

  if (!STATUS_VALUES.includes(status)) {
    errors.push({ field: 'status', message: `Invalid project status: ${status}` });
  }

  const startDate =
    body.startDate !== undefined && body.startDate !== null && body.startDate !== ''
      ? parseDateField(body.startDate, 'startDate', errors)
      : new Date();
  const deadline = parseDateField(body.deadline, 'deadline', errors) ?? null;

  if (startDate && deadline && deadline < startDate) {
    errors.push({ field: 'deadline', message: 'Deadline must be on or after the start date' });
  }

  if (errors.length > 0) {
    throw ApiError.badRequest('Validation failed', errors);
  }

  return {
    title,
    description,
    coverImage,
    category,
    status,
    startDate,
    deadline,
  };
}

export function validateUpdateProject(body = {}, existingProject = null) {
  const errors = [];
  const updates = {};

  if (body.title !== undefined) {
    const title = typeof body.title === 'string' ? body.title.trim() : '';
    if (title.length < 2) {
      errors.push({ field: 'title', message: 'Project title must be at least 2 characters long' });
    } else if (title.length > 150) {
      errors.push({ field: 'title', message: 'Project title cannot exceed 150 characters' });
    } else {
      updates.title = title;
    }
  }

  if (body.description !== undefined) {
    const description = typeof body.description === 'string' ? body.description.trim() : '';
    if (description.length > 2000) {
      errors.push({ field: 'description', message: 'Description cannot exceed 2000 characters' });
    } else {
      updates.description = description;
    }
  }

  if (body.coverImage !== undefined) {
    const coverImage = typeof body.coverImage === 'string' ? body.coverImage.trim() : '';
    if (coverImage && !IMAGE_URL_REGEX.test(coverImage)) {
      errors.push({
        field: 'coverImage',
        message: 'Cover image must be a valid HTTP(S) URL or relative path',
      });
    } else {
      updates.coverImage = coverImage;
    }
  }

  if (body.category !== undefined) {
    const category = typeof body.category === 'string' ? body.category.trim().toUpperCase() : '';
    if (!CATEGORY_VALUES.includes(category)) {
      errors.push({ field: 'category', message: `Invalid project category: ${category}` });
    } else {
      updates.category = category;
    }
  }

  if (body.status !== undefined) {
    const status = typeof body.status === 'string' ? body.status.trim().toUpperCase() : '';
    if (!STATUS_VALUES.includes(status)) {
      errors.push({ field: 'status', message: `Invalid project status: ${status}` });
    } else {
      updates.status = status;
    }
  }

  if (body.startDate !== undefined) {
    const parsedStart = parseDateField(body.startDate, 'startDate', errors);
    if (parsedStart === null) {
      errors.push({ field: 'startDate', message: 'Start date cannot be empty' });
    } else if (parsedStart) {
      updates.startDate = parsedStart;
    }
  }

  if (body.deadline !== undefined) {
    const parsedDeadline = parseDateField(body.deadline, 'deadline', errors);
    if (parsedDeadline !== undefined) {
      updates.deadline = parsedDeadline;
    }
  }

  const effectiveStart = updates.startDate ?? existingProject?.startDate ?? null;
  const effectiveDeadline =
    updates.deadline !== undefined ? updates.deadline : (existingProject?.deadline ?? null);

  if (effectiveStart && effectiveDeadline && effectiveDeadline < effectiveStart) {
    errors.push({ field: 'deadline', message: 'Deadline must be on or after the start date' });
  }

  if (errors.length > 0) {
    throw ApiError.badRequest('Validation failed', errors);
  }

  if (Object.keys(updates).length === 0) {
    throw ApiError.badRequest('No valid fields provided for update');
  }

  return updates;
}

export function validateProjectStatusInput(body = {}) {
  const status = typeof body.status === 'string' ? body.status.trim().toUpperCase() : '';
  if (!STATUS_VALUES.includes(status)) {
    throw ApiError.badRequest(`Invalid project status. Allowed: ${STATUS_VALUES.join(', ')}`);
  }
  return status;
}

export function validateAddMemberInput(body = {}) {
  const errors = [];
  const rawUserId = typeof body.userId === 'string' ? body.userId.trim() : '';
  const rawEmail = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
  const role =
    typeof body.role === 'string' ? body.role.trim().toUpperCase() : ROLES.TEAM_MEMBER;

  if (!rawUserId && !rawEmail) {
    errors.push({ field: 'userId', message: 'Either userId or email is required' });
  } else if (rawUserId && !mongoose.Types.ObjectId.isValid(rawUserId)) {
    errors.push({ field: 'userId', message: 'Invalid userId format' });
  }

  if (!PROJECT_MEMBER_ROLES.includes(role)) {
    errors.push({
      field: 'role',
      message: `Project member role must be one of: ${PROJECT_MEMBER_ROLES.join(', ')}`,
    });
  }

  if (errors.length > 0) {
    throw ApiError.badRequest('Validation failed', errors);
  }

  return {
    userId: rawUserId || null,
    email: rawEmail || null,
    role,
  };
}

export function validateMemberRoleInput(body = {}) {
  const role = typeof body.role === 'string' ? body.role.trim().toUpperCase() : '';
  if (!PROJECT_MEMBER_ROLES.includes(role)) {
    throw ApiError.badRequest(
      `Project member role must be one of: ${PROJECT_MEMBER_ROLES.join(', ')}`
    );
  }
  return role;
}
