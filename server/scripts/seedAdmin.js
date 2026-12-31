import { pathToFileURL } from 'node:url';
import 'dotenv/config';
import { env } from '../src/config/env.js';
import { connectDB, disconnectDB } from '../src/config/db.js';
import { User } from '../src/models/User.js';
import { ROLES } from '../src/constants/enums.js';
import { validateRegisterInput } from '../src/utils/authValidators.js';

export async function seedAdminUser({
  email,
  password,
  name = 'System Admin',
  resetPassword = false,
  adminOnly = false,
  userModel = User,
}) {
  if (!email || !password) {
    throw new Error('ADMIN_SEED_EMAIL and ADMIN_SEED_PASSWORD are required.');
  }

  const validated = validateRegisterInput({
    name,
    email,
    password,
    globalRole: ROLES.TEAM_MEMBER,
  });

  const existing = await userModel.findOne({ email: validated.email });

  if (adminOnly) {
    if (!existing) {
      throw new Error(
        `Account ${validated.email} does not exist. Refusing to create a user in --admin-only mode.`
      );
    }
    if (existing.globalRole !== ROLES.ADMIN) {
      throw new Error(
        `Account ${validated.email} has role ${existing.globalRole}, not ADMIN. Refusing to proceed in --admin-only mode.`
      );
    }
    if (!resetPassword) {
      return {
        action: existing.isActive ? 'already_admin' : 'inactive_admin_unchanged',
        email: validated.email,
      };
    }

    // Update only the password; keep globalRole and isActive completely unchanged.
    existing.password = validated.password;
    await existing.save();

    return {
      action: existing.isActive ? 'password_reset' : 'inactive_admin_password_reset',
      email: validated.email,
    };
  }

  if (!existing) {
    await userModel.create({
      name: validated.name,
      email: validated.email,
      password: validated.password,
      globalRole: ROLES.ADMIN,
      isActive: true,
    });
    return { action: 'created', email: validated.email };
  }

  const wasAdmin = existing.globalRole === ROLES.ADMIN;
  const wasActive = existing.isActive;

  existing.globalRole = ROLES.ADMIN;
  existing.isActive = true;

  if (resetPassword) {
    existing.password = validated.password;
  }

  await existing.save();

  if (resetPassword) {
    return {
      action: wasAdmin && wasActive ? 'password_reset' : 'promoted_password_reset',
      email: validated.email,
    };
  }

  if (wasAdmin && wasActive) {
    return { action: 'already_admin', email: validated.email };
  }

  return { action: 'promoted', email: validated.email };
}

export async function runSeedAdmin({
  environment = process.env,
  adminOnly = false,
  connect = connectDB,
  disconnect = disconnectDB,
  userModel = User,
} = {}) {
  const email = environment.ADMIN_SEED_EMAIL?.trim().toLowerCase() || '';
  const password = environment.ADMIN_SEED_PASSWORD || '';
  const name = environment.ADMIN_SEED_NAME?.trim() || 'System Admin';
  const resetPassword = environment.ADMIN_SEED_RESET_PASSWORD === 'true';

  if (!email || !password) {
    throw new Error('ADMIN_SEED_EMAIL and ADMIN_SEED_PASSWORD are required.');
  }

  let connected = false;
  try {
    connected = await connect();
    if (!connected) {
      throw new Error('MONGODB_URI is not set or MongoDB is unavailable.');
    }

    return await seedAdminUser({
      email,
      password,
      name,
      resetPassword,
      adminOnly,
      userModel,
    });
  } finally {
    if (connected) {
      await disconnect();
    }
  }
}

async function main(argv = process.argv.slice(2)) {
  try {
    const adminOnly = argv.includes('--admin-only');
    const result = await runSeedAdmin({ adminOnly });
    const actionLabels = {
      created: 'created as active ADMIN',
      promoted: 'promoted to active ADMIN',
      already_admin: 'already active ADMIN; no changes made',
      inactive_admin_unchanged: 'existing inactive ADMIN; no changes made',
      password_reset: 'already active ADMIN; password reset',
      inactive_admin_password_reset: 'existing inactive ADMIN; password reset (isActive unchanged)',
      promoted_password_reset: 'promoted to active ADMIN; password reset',
    };
    console.log(`[seed:admin] ${result.email} ${actionLabels[result.action] || result.action}`);
  } catch (error) {
    const message = error?.message || 'Admin seed failed.';
    console.error(`[seed:admin] ${message}`);
    process.exitCode = 1;
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await main();
}
