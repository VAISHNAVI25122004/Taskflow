import { ROLES } from '../constants/enums.js';
import { ApiError } from './ApiError.js';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const HAS_LETTER_REGEX = /[A-Za-z]/;
const HAS_NUMBER_REGEX = /\d/;

export function validateRegisterInput(body = {}) {
  const errors = [];

  const rawName = typeof body.name === 'string' ? body.name.trim() : '';
  const rawEmail = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
  const rawPassword = typeof body.password === 'string' ? body.password : '';

  // Reject any attempt to self-assign ADMIN or elevated roles on public signup.
  const requestedRole = body.globalRole ?? body.role;
  if (requestedRole !== undefined && requestedRole !== null && requestedRole !== '') {
    const normalizedRole = String(requestedRole).trim().toUpperCase();
    if (normalizedRole === ROLES.ADMIN) {
      throw ApiError.forbidden('You cannot assign yourself the ADMIN role.');
    }
    if (normalizedRole !== ROLES.TEAM_MEMBER) {
      if (Object.values(ROLES).includes(normalizedRole)) {
        throw ApiError.forbidden('Public registration only creates TEAM_MEMBER accounts.');
      }
      throw ApiError.badRequest('Invalid role specified.');
    }
  }

  if (rawName.length < 2) {
    errors.push({ field: 'name', message: 'Name must be at least 2 characters long' });
  } else if (rawName.length > 100) {
    errors.push({ field: 'name', message: 'Name cannot exceed 100 characters' });
  }

  if (!rawEmail || !EMAIL_REGEX.test(rawEmail)) {
    errors.push({ field: 'email', message: 'Please provide a valid email address' });
  }

  if (rawPassword.length < 8) {
    errors.push({ field: 'password', message: 'Password must be at least 8 characters long' });
  } else if (rawPassword.length > 128) {
    errors.push({ field: 'password', message: 'Password cannot exceed 128 characters' });
  } else if (!HAS_LETTER_REGEX.test(rawPassword) || !HAS_NUMBER_REGEX.test(rawPassword)) {
    errors.push({
      field: 'password',
      message: 'Password must contain at least one letter and one number',
    });
  }

  if (errors.length > 0) {
    throw ApiError.badRequest('Validation failed', errors);
  }

  return {
    name: rawName,
    email: rawEmail,
    password: rawPassword,
  };
}

export function validateLoginInput(body = {}) {
  const errors = [];

  const rawEmail = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
  const rawPassword = typeof body.password === 'string' ? body.password : '';

  if (!rawEmail || !EMAIL_REGEX.test(rawEmail)) {
    errors.push({ field: 'email', message: 'Please provide a valid email address' });
  }

  if (!rawPassword) {
    errors.push({ field: 'password', message: 'Password is required' });
  }

  if (errors.length > 0) {
    throw ApiError.badRequest('Validation failed', errors);
  }

  return {
    email: rawEmail,
    password: rawPassword,
  };
}
