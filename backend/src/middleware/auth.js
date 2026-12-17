const jwt = require('jsonwebtoken');
const User = require('../models/User');
const Session = require('../models/Session');
const AppError = require('../utils/AppError');
const { getEnvConfig } = require('../config/env');

const AUTH_COOKIE_NAME = 'procurex_token';

function clearStaleAuthCookie(res) {
  const { cookieSecure, cookieSameSite } = getEnvConfig();
  res.clearCookie(AUTH_COOKIE_NAME, {
    httpOnly: true,
    secure: cookieSecure,
    sameSite: cookieSameSite,
    path: '/'
  });
}

async function authenticate(req, res, next) {
  try {
    const token = req.cookies?.[AUTH_COOKIE_NAME];
    if (!token) {
      return next(new AppError('Authentication required', 401, 'AUTH_REQUIRED'));
    }

    const { jwtSecret } = getEnvConfig();
    let payload;
    try {
      payload = jwt.verify(token, jwtSecret, { algorithms: ['HS256'] });
    } catch {
      clearStaleAuthCookie(res);
      return next(new AppError('Invalid or expired session token', 401, 'AUTH_TOKEN_INVALID'));
    }

    if (!payload.sub || !payload.jti || typeof payload.ver !== 'number') {
      clearStaleAuthCookie(res);
      return next(new AppError('Malformed authentication token', 401, 'AUTH_TOKEN_INVALID'));
    }

    const [user, session] = await Promise.all([
      User.findById(payload.sub).populate('department', 'name code isActive'),
      Session.findOne({ jti: payload.jti, user: payload.sub })
    ]);

    if (!user) {
      clearStaleAuthCookie(res);
      return next(new AppError('User account no longer exists', 401, 'AUTH_USER_NOT_FOUND'));
    }

    if (!user.isActive) {
      clearStaleAuthCookie(res);
      return next(new AppError('Your account has been deactivated. Please contact an administrator.', 403, 'ACCOUNT_DISABLED'));
    }

    if (user.tokenVersion !== payload.ver) {
      clearStaleAuthCookie(res);
      return next(new AppError('Session has been invalidated. Please sign in again.', 401, 'SESSION_INVALIDATED'));
    }

    if (!session || session.isRevoked || session.expiresAt <= new Date()) {
      clearStaleAuthCookie(res);
      return next(new AppError('Session has expired or been logged out.', 401, 'SESSION_REVOKED'));
    }

    req.user = user;
    req.authSession = session;
    return next();
  } catch (err) {
    return next(err);
  }
}

function authorize(...allowedRoles) {
  return (req, _res, next) => {
    if (!req.user) {
      return next(new AppError('Authentication required', 401, 'AUTH_REQUIRED'));
    }
    if (!allowedRoles.includes(req.user.role)) {
      return next(new AppError('You do not have permission to perform this action', 403, 'FORBIDDEN'));
    }
    return next();
  };
}

module.exports = {
  AUTH_COOKIE_NAME,
  authenticate,
  authorize
};
