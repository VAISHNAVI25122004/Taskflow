import mongoose from 'mongoose';
import { env } from '../config/env.js';
import { ApiError } from '../utils/ApiError.js';

export function notFoundHandler(req, _res, next) {
  next(ApiError.notFound(`Route not found: ${req.method} ${req.originalUrl}`));
}

function normalizeError(err) {
  if (err instanceof ApiError) {
    return err;
  }

  if (err instanceof mongoose.Error.ValidationError) {
    const details = Object.values(err.errors).map((fieldError) => ({
      field: fieldError.path,
      message: fieldError.message,
    }));
    return ApiError.badRequest('Validation failed', details);
  }

  if (err instanceof mongoose.Error.CastError) {
    return ApiError.badRequest(`Invalid value for field "${err.path}"`);
  }

  if (err?.code === 11000) {
    const duplicateFields = Object.keys(err.keyPattern || err.keyValue || {});
    const label = duplicateFields.length ? duplicateFields.join(', ') : 'resource';
    return ApiError.conflict(`Duplicate value for ${label}`, {
      fields: duplicateFields,
    });
  }

  if (err?.type === 'entity.parse.failed') {
    return ApiError.badRequest('Malformed JSON payload');
  }

  if (err?.name === 'JsonWebTokenError') {
    return ApiError.unauthorized('Invalid authentication token');
  }

  if (err?.name === 'TokenExpiredError') {
    return ApiError.unauthorized('Authentication token has expired');
  }

  const statusCode =
    Number.isInteger(err?.statusCode) && err.statusCode >= 400 && err.statusCode < 600
      ? err.statusCode
      : 500;
  const message =
    statusCode >= 500 && env.isProduction
      ? 'Internal server error'
      : err?.message || 'Internal server error';

  return new ApiError(statusCode, message);
}

// Express requires all 4 parameters to recognize an error-handling middleware.
// eslint-disable-next-line no-unused-vars
export function errorHandler(err, _req, res, _next) {
  const normalized = normalizeError(err);

  if (!env.isTest && normalized.statusCode >= 500) {
    console.error('[error]', err);
  }

  const payload = {
    success: false,
    message: normalized.message,
  };

  if (normalized.details) {
    payload.details = normalized.details;
  }

  if (!env.isProduction && err?.stack) {
    payload.stack = err.stack;
  }

  res.status(normalized.statusCode).json(payload);
}
