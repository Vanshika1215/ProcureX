const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const Session = require('../models/Session');
const Department = require('../models/Department');
const AppError = require('../utils/AppError');
const { getEnvConfig } = require('../config/env');
const { ROLES, RESOURCE_TYPES } = require('../utils/constants');
const { logActivity } = require('./activityService');

function parseDurationMs(expiresIn) {
  if (typeof expiresIn === 'number') {
    return expiresIn * 1000;
  }
  const match = /^(\d+)([smhd])$/.exec(String(expiresIn).trim());
  if (!match) {
    return 60 * 60 * 1000;
  }
  const value = parseInt(match[1], 10);
  const unit = match[2];
  const multipliers = {
    s: 1000,
    m: 60 * 1000,
    h: 60 * 60 * 1000,
    d: 24 * 60 * 60 * 1000
  };
  return value * multipliers[unit];
}

async function createAuthSession(user, { userAgent = '', ipAddress = '' } = {}) {
  const { jwtSecret, jwtExpiresIn } = getEnvConfig();
  const jti = crypto.randomUUID();
  const expiresAt = new Date(Date.now() + parseDurationMs(jwtExpiresIn));

  const session = await Session.create({
    user: user._id,
    jti,
    tokenVersion: user.tokenVersion,
    expiresAt,
    userAgent: String(userAgent).slice(0, 250),
    ipAddress: String(ipAddress).slice(0, 80)
  });

  const token = jwt.sign(
    {
      sub: String(user._id),
      role: user.role,
      ver: user.tokenVersion,
      jti
    },
    jwtSecret,
    {
      algorithm: 'HS256',
      expiresIn: jwtExpiresIn
    }
  );

  return { token, session, expiresAt };
}

async function registerEmployee({ name, email, password, departmentId, userAgent, ipAddress }) {
  const normalizedEmail = String(email).trim().toLowerCase();
  const existing = await User.findOne({ email: normalizedEmail });
  if (existing) {
    throw new AppError('An account with this email already exists', 409, 'EMAIL_EXISTS');
  }

  let department = null;
  if (departmentId) {
    const dept = await Department.findOne({ _id: departmentId, isActive: true });
    if (!dept) {
      throw new AppError('Selected department is invalid or inactive', 400, 'INVALID_DEPARTMENT');
    }
    department = dept._id;
  }

  const { isTest } = getEnvConfig();
  const passwordHash = await bcrypt.hash(password, isTest ? 10 : 12);

  // Public registration strictly assigns EMPLOYEE role regardless of request body
  const createdUser = await User.create({
    name: String(name).trim(),
    email: normalizedEmail,
    passwordHash,
    role: ROLES.EMPLOYEE,
    department,
    isActive: true,
    lastLoginAt: new Date()
  });

  const user = await User.findById(createdUser._id).populate('department', 'name code isActive');
  const { token, expiresAt } = await createAuthSession(user, { userAgent, ipAddress });

  await logActivity({
    userId: user._id,
    action: 'USER_REGISTERED',
    resourceType: RESOURCE_TYPES.AUTH,
    resourceId: user._id,
    description: `Employee account registered for ${user.email}`
  });

  return { user, token, expiresAt };
}

async function loginUser({ email, password, userAgent, ipAddress }) {
  const normalizedEmail = String(email).trim().toLowerCase();
  const user = await User.findOne({ email: normalizedEmail })
    .select('+passwordHash')
    .populate('department', 'name code isActive');

  if (!user) {
    throw new AppError('Invalid email or password', 401, 'INVALID_CREDENTIALS');
  }

  const isPasswordValid = await bcrypt.compare(password, user.passwordHash);
  if (!isPasswordValid) {
    throw new AppError('Invalid email or password', 401, 'INVALID_CREDENTIALS');
  }

  if (!user.isActive) {
    throw new AppError('Your account has been deactivated. Contact an administrator.', 403, 'ACCOUNT_DISABLED');
  }

  user.lastLoginAt = new Date();
  await user.save();

  const { token, expiresAt } = await createAuthSession(user, { userAgent, ipAddress });

  await logActivity({
    userId: user._id,
    action: 'USER_LOGIN',
    resourceType: RESOURCE_TYPES.AUTH,
    resourceId: user._id,
    description: `${user.name} signed in`
  });

  const sanitizedUser = await User.findById(user._id).populate('department', 'name code isActive');
  return { user: sanitizedUser, token, expiresAt };
}

async function logoutUser({ sessionId, userId }) {
  if (sessionId) {
    await Session.findByIdAndUpdate(sessionId, { $set: { isRevoked: true } });
  }
  if (userId) {
    await logActivity({
      userId,
      action: 'USER_LOGOUT',
      resourceType: RESOURCE_TYPES.AUTH,
      resourceId: userId,
      description: 'User signed out'
    });
  }
}

async function changePassword({ userId, currentPassword, newPassword, userAgent, ipAddress }) {
  if (currentPassword === newPassword) {
    throw new AppError('New password must differ from current password', 400, 'VALIDATION_ERROR');
  }

  const user = await User.findById(userId).select('+passwordHash');
  if (!user) {
    throw new AppError('User account not found', 404, 'USER_NOT_FOUND');
  }

  const matches = await bcrypt.compare(currentPassword, user.passwordHash);
  if (!matches) {
    throw new AppError('Current password is incorrect', 401, 'INVALID_CREDENTIALS');
  }

  const { isTest } = getEnvConfig();
  user.passwordHash = await bcrypt.hash(newPassword, isTest ? 10 : 12);
  user.tokenVersion += 1;
  user.passwordChangedAt = new Date();
  await user.save();

  // Revoke all previous sessions for this user
  await Session.updateMany({ user: user._id, isRevoked: false }, { $set: { isRevoked: true } });

  // Issue a fresh session for the active client while invalidating all older tokens
  const { token, expiresAt } = await createAuthSession(user, { userAgent, ipAddress });

  await logActivity({
    userId: user._id,
    action: 'PASSWORD_CHANGED',
    resourceType: RESOURCE_TYPES.AUTH,
    resourceId: user._id,
    description: 'Password changed and previous sessions invalidated'
  });

  return { token, expiresAt };
}

module.exports = {
  registerEmployee,
  loginUser,
  logoutUser,
  changePassword,
  parseDurationMs
};
