import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';

const TOKEN_ISSUER = 'taskflow-api';
const TOKEN_AUDIENCE = 'taskflow-client';

const UNIT_MS = Object.freeze({
  s: 1000,
  m: 60 * 1000,
  h: 60 * 60 * 1000,
  d: 24 * 60 * 60 * 1000,
});

export function parseDurationMs(value, fallbackMs = 7 * 24 * 60 * 60 * 1000) {
  if (typeof value === 'number' && Number.isFinite(value) && value > 0) {
    return value * 1000;
  }

  if (typeof value === 'string') {
    const match = value.trim().match(/^(\d+)([smhd])$/i);
    if (match) {
      const amount = Number(match[1]);
      const unit = match[2].toLowerCase();
      return amount * UNIT_MS[unit];
    }

    const numeric = Number(value.trim());
    if (Number.isFinite(numeric) && numeric > 0) {
      return numeric * 1000;
    }
  }

  return fallbackMs;
}

function assertJwtSecret() {
  if (!env.jwtSecret) {
    throw new Error('JWT_SECRET environment variable is not configured.');
  }
}

export function signAuthToken(user, options = {}) {
  assertJwtSecret();

  return jwt.sign(
    {
      sub: user._id.toString(),
      role: user.globalRole,
    },
    env.jwtSecret,
    {
      expiresIn: options.expiresIn || env.jwtExpiresIn,
      issuer: TOKEN_ISSUER,
      audience: TOKEN_AUDIENCE,
    }
  );
}

export function verifyAuthToken(token) {
  assertJwtSecret();

  return jwt.verify(token, env.jwtSecret, {
    issuer: TOKEN_ISSUER,
    audience: TOKEN_AUDIENCE,
  });
}

export function getAuthCookieBaseOptions() {
  const sameSite = env.cookieSameSite;
  return {
    httpOnly: true,
    secure: env.isProduction || sameSite === 'none',
    sameSite,
    path: '/',
  };
}

export function setAuthCookie(res, token) {
  res.cookie(env.cookieName, token, {
    ...getAuthCookieBaseOptions(),
    maxAge: parseDurationMs(env.jwtExpiresIn),
  });
}

export function clearAuthCookie(res) {
  res.clearCookie(env.cookieName, getAuthCookieBaseOptions());
}
