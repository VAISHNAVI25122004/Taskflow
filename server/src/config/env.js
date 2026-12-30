import 'dotenv/config';

const parsedPort = Number(process.env.PORT);
const rawClientOrigins = process.env.CLIENT_URL || 'http://localhost:5173';

const ALLOWED_SAME_SITE = new Set(['lax', 'strict', 'none']);
const rawSameSite = (process.env.COOKIE_SAME_SITE || 'lax').trim().toLowerCase();
const nodeEnv = process.env.NODE_ENV || 'development';
const isProduction = nodeEnv === 'production';
const jwtSecret = process.env.JWT_SECRET?.trim() || '';

if (isProduction && !jwtSecret) {
  throw new Error('JWT_SECRET environment variable must be set in production.');
}

export const env = Object.freeze({
  nodeEnv,
  isProduction,
  isTest: nodeEnv === 'test',
  port: Number.isInteger(parsedPort) && parsedPort > 0 ? parsedPort : 5000,
  mongoUri: process.env.MONGODB_URI?.trim() || '',
  clientOrigins: rawClientOrigins
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean),
  jwtSecret,
  jwtExpiresIn: process.env.JWT_EXPIRES_IN?.trim() || '7d',
  cookieName: process.env.COOKIE_NAME?.trim() || 'taskflow_token',
  cookieSameSite: ALLOWED_SAME_SITE.has(rawSameSite) ? rawSameSite : 'lax',
});
