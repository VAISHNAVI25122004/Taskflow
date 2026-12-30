import 'dotenv/config';

const parsedPort = Number(process.env.PORT);
const rawClientOrigins = process.env.CLIENT_URL || 'http://localhost:5173';

const ALLOWED_SAME_SITE = new Set(['lax', 'strict', 'none']);
const rawSameSite = (process.env.COOKIE_SAME_SITE || 'lax').trim().toLowerCase();
const nodeEnv = process.env.NODE_ENV || 'development';
const isProduction = nodeEnv === 'production';
const jwtSecret = process.env.JWT_SECRET?.trim() || '';
const mongoUri = process.env.MONGODB_URI?.trim() || '';
const anthropicApiKey = process.env.ANTHROPIC_API_KEY?.trim() || '';
const anthropicModel = process.env.ANTHROPIC_MODEL?.trim() || 'claude-sonnet-5-6';
const rawAiPlannerMode = process.env.AI_PLANNER_MODE?.trim().toLowerCase();
const aiPlannerMode = rawAiPlannerMode === 'live' ? 'live' : 'mock';
const parsedAiPlannerTimeoutMs = Number(process.env.AI_PLANNER_TIMEOUT_MS);
const aiPlannerTimeoutMs = Number.isInteger(parsedAiPlannerTimeoutMs) && parsedAiPlannerTimeoutMs > 0
  ? parsedAiPlannerTimeoutMs
  : 20000;
const clientOrigins = rawClientOrigins
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);

if (aiPlannerMode === 'live' && !anthropicApiKey) {
  throw new Error('ANTHROPIC_API_KEY is required when AI_PLANNER_MODE=live.');
}

if (isProduction) {
  if (!jwtSecret || jwtSecret.length < 32) {
    throw new Error('JWT_SECRET must be at least 32 characters in production.');
  }
  if (!/^mongodb(\+srv)?:\/\//.test(mongoUri)) {
    throw new Error('A valid MONGODB_URI must be set in production.');
  }
  if (!process.env.CLIENT_URL?.trim()) {
    throw new Error('CLIENT_URL must be explicitly set in production.');
  }
  if (!clientOrigins.length) {
    throw new Error('CLIENT_URL must include at least one valid origin in production.');
  }
  for (const origin of clientOrigins) {
    try {
      if (new URL(origin).protocol !== 'https:') throw new Error();
    } catch {
      throw new Error('CLIENT_URL must contain valid HTTPS origins in production.');
    }
  }
}

export const env = Object.freeze({
  nodeEnv,
  isProduction,
  isTest: nodeEnv === 'test',
  port: Number.isInteger(parsedPort) && parsedPort > 0 ? parsedPort : 5000,
  mongoUri,
  clientOrigins,
  jwtSecret,
  jwtExpiresIn: process.env.JWT_EXPIRES_IN?.trim() || '7d',
  cookieName: process.env.COOKIE_NAME?.trim() || 'taskflow_token',
  cookieSameSite: ALLOWED_SAME_SITE.has(rawSameSite) ? rawSameSite : 'lax',
  adminBootstrapName: process.env.ADMIN_BOOTSTRAP_NAME?.trim() || '',
  adminBootstrapEmail: process.env.ADMIN_BOOTSTRAP_EMAIL?.trim().toLowerCase() || '',
  adminBootstrapPassword: process.env.ADMIN_BOOTSTRAP_PASSWORD || '',
  cloudinaryCloudName: process.env.CLOUDINARY_CLOUD_NAME?.trim() || '',
  cloudinaryApiKey: process.env.CLOUDINARY_API_KEY?.trim() || '',
  cloudinaryApiSecret: process.env.CLOUDINARY_API_SECRET?.trim() || '',
  cloudinaryFolder: process.env.CLOUDINARY_FOLDER?.trim() || 'taskflow/attachments',
  aiPlannerMode,
  anthropicApiKey,
  anthropicModel,
  aiPlannerTimeoutMs,
});
