import { User } from '../models/User.js';
import { ROLES } from '../constants/enums.js';
import { asyncHandler } from '../middleware/asyncHandler.js';
import { ApiError } from '../utils/ApiError.js';
import { sanitizeUser } from '../utils/sanitizeUser.js';
import { validateLoginInput, validateRegisterInput } from '../utils/authValidators.js';
import { clearAuthCookie, setAuthCookie, signAuthToken } from '../utils/token.js';

export const register = asyncHandler(async (req, res) => {
  const { name, email, password } = validateRegisterInput(req.body);

  const existingUser = await User.findOne({ email }).select('_id').lean();
  if (existingUser) {
    throw ApiError.conflict('An account with this email already exists.');
  }

  // Public registration always creates a TEAM_MEMBER account.
  const user = await User.create({
    name,
    email,
    password,
    globalRole: ROLES.TEAM_MEMBER,
    isActive: true,
  });

  const token = signAuthToken(user);
  setAuthCookie(res, token);

  res.status(201).json({
    success: true,
    user: sanitizeUser(user),
  });
});

export const login = asyncHandler(async (req, res) => {
  const { email, password } = validateLoginInput(req.body);

  const user = await User.findOne({ email }).select('+password');
  if (!user) {
    throw ApiError.unauthorized('Invalid email or password.');
  }

  const isPasswordValid = await user.comparePassword(password);
  if (!isPasswordValid) {
    throw ApiError.unauthorized('Invalid email or password.');
  }

  if (!user.isActive) {
    throw ApiError.forbidden('Your account has been deactivated. Contact an administrator.');
  }

  const token = signAuthToken(user);
  setAuthCookie(res, token);

  res.status(200).json({
    success: true,
    user: sanitizeUser(user),
  });
});

export const logout = asyncHandler(async (_req, res) => {
  clearAuthCookie(res);

  res.status(200).json({
    success: true,
    message: 'Logged out successfully.',
  });
});

export const getMe = asyncHandler(async (req, res) => {
  res.status(200).json({
    success: true,
    user: sanitizeUser(req.user),
  });
});
