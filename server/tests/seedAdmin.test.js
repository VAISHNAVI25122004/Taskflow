import mongoose from 'mongoose';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { MongoMemoryReplSet } from 'mongodb-memory-server';
import app from '../src/app.js';
import { connectDB, disconnectDB } from '../src/config/db.js';
import { ROLES } from '../src/constants/enums.js';
import { User } from '../src/models/User.js';
import { seedAdminUser, runSeedAdmin } from '../scripts/seedAdmin.js';

let mongo;

beforeAll(async () => {
  const testUri = process.env.MONGODB_URI_TEST;
  if (testUri) {
    const databaseName = new URL(testUri).pathname.slice(1).split('/')[0];
    if (!databaseName.toLowerCase().includes('test')) {
      throw new Error('MONGODB_URI_TEST must target a database whose name includes "test".');
    }
    await connectDB(testUri);
  } else {
    mongo = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
    await connectDB(mongo.getUri());
  }
});

beforeEach(async () => {
  await mongoose.connection.db.dropDatabase();
});

afterAll(async () => {
  await disconnectDB();
  await mongo?.stop();
});

describe('admin seed', () => {
  it('creates once, preserves the password on the second run, and resets only when requested', async () => {
    const input = {
      email: 'seed-admin@example.test',
      password: 'SeedPass123',
      name: 'Seed Administrator',
      resetPassword: false,
    };

    const first = await seedAdminUser(input);
    expect(first.action).toBe('created');

    const firstUser = await User.findOne({ email: input.email }).select('+password');
    expect(firstUser.globalRole).toBe(ROLES.ADMIN);
    expect(firstUser.isActive).toBe(true);
    expect(await firstUser.comparePassword(input.password)).toBe(true);

    const second = await seedAdminUser(input);
    expect(second.action).toBe('already_admin');

    const preserved = await User.findOne({ email: input.email }).select('+password');
    expect(await preserved.comparePassword(input.password)).toBe(true);

    const reset = await seedAdminUser({ ...input, resetPassword: true, password: 'ResetPass456' });
    expect(reset.action).toBe('password_reset');

    const resetUser = await User.findOne({ email: input.email }).select('+password');
    expect(await resetUser.comparePassword(input.password)).toBe(false);
    expect(await resetUser.comparePassword('ResetPass456')).toBe(true);

    expect(await User.countDocuments({ email: input.email })).toBe(1);
  });

  it('promotes an existing user without resetting its password', async () => {
    const existing = await User.create({
      name: 'Existing Member',
      email: 'promote-admin@example.test',
      password: 'ExistingPass123',
      globalRole: ROLES.TEAM_MEMBER,
      isActive: false,
    });

    const result = await seedAdminUser({
      email: existing.email,
      password: 'SeedPass123',
      name: 'Existing Member',
      resetPassword: false,
    });

    expect(result.action).toBe('promoted');
    const promoted = await User.findOne({ email: existing.email }).select('+password');
    expect(promoted.globalRole).toBe(ROLES.ADMIN);
    expect(promoted.isActive).toBe(true);
    expect(await promoted.comparePassword('ExistingPass123')).toBe(true);
    expect(await promoted.comparePassword('SeedPass123')).toBe(false);
  });

  it('fails before connecting when seed credentials are missing', async () => {
    const connect = vi.fn();
    await expect(runSeedAdmin({
      environment: {},
      connect,
      disconnect: vi.fn(),
    })).rejects.toThrow('ADMIN_SEED_EMAIL and ADMIN_SEED_PASSWORD are required');
    expect(connect).not.toHaveBeenCalled();
  });

  it('public registration still rejects an attempted ADMIN role', async () => {
    const response = await request(app).post('/api/auth/register').send({
      name: 'Public User',
      email: 'public-admin@example.test',
      password: 'PublicPass123',
      globalRole: ROLES.ADMIN,
    });
    expect(response.status).toBe(403);
  });
});
