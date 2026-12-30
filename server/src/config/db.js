import mongoose from 'mongoose';
import { env } from './env.js';

const CONNECTION_STATES = Object.freeze({
  0: 'disconnected',
  1: 'connected',
  2: 'connecting',
  3: 'disconnecting',
});

let listenersRegistered = false;

function registerConnectionListeners() {
  if (listenersRegistered) return;
  listenersRegistered = true;

  mongoose.connection.on('connected', () => {
    console.log(`[db] MongoDB connected: ${mongoose.connection.name}`);
  });

  mongoose.connection.on('error', (error) => {
    console.error(`[db] MongoDB connection error: ${error.message}`);
  });

  mongoose.connection.on('disconnected', () => {
    console.warn('[db] MongoDB disconnected');
  });
}

export function getDatabaseStatus() {
  return CONNECTION_STATES[mongoose.connection.readyState] ?? 'unknown';
}

export function isValidMongoUri(uri) {
  return /^mongodb(\+srv)?:\/\//.test(uri);
}

export async function connectDB(uri = env.mongoUri) {
  if (!uri) {
    console.warn('[db] MONGODB_URI is not set. Skipping MongoDB connection.');
    return false;
  }

  if (!isValidMongoUri(uri)) {
    throw new Error(
      'Invalid MONGODB_URI format. Expected a mongodb:// or mongodb+srv:// connection string.'
    );
  }

  registerConnectionListeners();

  try {
    await mongoose.connect(uri, {
      maxPoolSize: 10,
      serverSelectionTimeoutMS: 10000,
      socketTimeoutMS: 45000,
      // Ensure indexes exist automatically in dev; in production run explicit sync or keep off if managed externally.
      autoIndex: !env.isProduction,
    });
    return true;
  } catch (error) {
    console.error(`[db] MongoDB connection failed: ${error.message}`);
    throw error;
  }
}

export async function disconnectDB() {
  if (mongoose.connection.readyState === 0) {
    return;
  }

  await mongoose.disconnect();
}
