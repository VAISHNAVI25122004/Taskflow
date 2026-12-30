import mongoose from 'mongoose';
import { env } from '../config/env.js';
import { User } from '../models/User.js';
import { ApiError } from '../utils/ApiError.js';
import { clearAuthCookie, verifyAuthToken } from '../utils/token.js';
import { asyncHandler } from './asyncHandler.js';

function extractToken(req) {
  const cookieToken = req.cookies?.[env.cookieName];
  if (cookieToken && typeof cookieToken === 'string') {
    return { token: cookieToken, fromCookie: true };
  }

  const authHeader = req.headers.authorization;
  if (authHeader && typeof authHeader === 'string' && authHeader.startsWith('Bearer ')) {
    const bearerToken = authHeader.slice(7).trim();
    if (bearerToken) {
      return { token: bearerToken, fromCookie: false };
    }
  }

  return { token: null, fromCookie: false };
}

export const authenticate = asyncHandler(async (req, res, next) => {
  const { token, fromCookie } = extractToken(req);

  if (!token) {
    throw ApiError.unauthorized('Authentication required. Please log in.');
  }

  let payload;
  try {
    payload = verifyAuthToken(token);
  } catch (error) {
    if (fromCookie) {
      clearAuthCookie(res);
    }

    if (error?.name === 'TokenExpiredError') {
      throw ApiError.unauthorized('Session expired. Please log in again.');
    }
    throw ApiError.unauthorized('Invalid authentication token.');
  }

  if (!payload?.sub || !mongoose.Types.ObjectId.isValid(payload.sub)) {
    if (fromCookie) clearAuthCookie(res);
    throw ApiError.unauthorized('Invalid authentication token.');
  }

  const user = await User.findById(payload.sub);
  if (!user) {
    if (fromCookie) clearAuthCookie(res);
    throw ApiError.unauthorized('Account associated with this session no longer exists.');
  }

  if (!user.isActive) {
    if (fromCookie) clearAuthCookie(res);
    throw ApiError.forbidden('Your account has been deactivated. Contact an administrator.');
  }

  req.user = user;
  req.auth = {
    userId: user._id.toString(),
    tokenRole: payload.role,
  };

  next();
});

export function authorizeRoles(...allowedRoles) {
  return (req, _res, next) => {
    if (!req.user) {
      return next(ApiError.unauthorized('Authentication required.'));
    }

    if (!allowedRoles.includes(req.user.globalRole)) {
      return next(
        ApiError.forbidden('You do not have permission to access this resource.')
      );
    }

    return next();
  };
}
