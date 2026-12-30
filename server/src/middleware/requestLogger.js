import morgan from 'morgan';
import { env } from '../config/env.js';

export function createRequestLogger() {
  const format = env.isProduction ? 'combined' : 'dev';

  return morgan(format, {
    skip: () => env.isTest,
  });
}
