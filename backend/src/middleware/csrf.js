const crypto = require('crypto');
const AppError = require('../utils/AppError');
const { getEnvConfig } = require('../config/env');
const { AUTH_COOKIE_NAME } = require('./auth');

const CSRF_COOKIE_NAME = 'procurex_csrf';
const STATE_CHANGING_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

function generateCsrfToken() {
  return crypto.randomBytes(32).toString('hex');
}

function setCsrfCookie(res, token = generateCsrfToken()) {
  const { cookieSecure, cookieSameSite } = getEnvConfig();
  res.cookie(CSRF_COOKIE_NAME, token, {
    httpOnly: false,
    secure: cookieSecure,
    sameSite: cookieSameSite,
    path: '/',
    maxAge: 24 * 60 * 60 * 1000
  });
  return token;
}

function clearCsrfCookie(res) {
  const { cookieSecure, cookieSameSite } = getEnvConfig();
  res.clearCookie(CSRF_COOKIE_NAME, {
    httpOnly: false,
    secure: cookieSecure,
    sameSite: cookieSameSite,
    path: '/'
  });
}

function csrfProtection(req, _res, next) {
  if (!STATE_CHANGING_METHODS.has(req.method)) {
    return next();
  }

  // Only enforce double-submit CSRF token when cookie-authenticated session is active
  const hasAuthCookie = Boolean(req.cookies?.[AUTH_COOKIE_NAME]);
  if (!hasAuthCookie) {
    return next();
  }

  const cookieToken = req.cookies?.[CSRF_COOKIE_NAME];
  const headerToken = req.headers['x-csrf-token'];

  if (!cookieToken || !headerToken || typeof headerToken !== 'string') {
    return next(new AppError('Missing CSRF protection token', 403, 'CSRF_TOKEN_INVALID'));
  }

  const cookieBuf = Buffer.from(cookieToken);
  const headerBuf = Buffer.from(headerToken);

  if (cookieBuf.length !== headerBuf.length || !crypto.timingSafeEqual(cookieBuf, headerBuf)) {
    return next(new AppError('Invalid CSRF protection token', 403, 'CSRF_TOKEN_INVALID'));
  }

  return next();
}

module.exports = {
  CSRF_COOKIE_NAME,
  generateCsrfToken,
  setCsrfCookie,
  clearCsrfCookie,
  csrfProtection
};
