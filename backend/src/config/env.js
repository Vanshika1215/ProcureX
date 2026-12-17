const dotenv = require('dotenv');
const path = require('path');

dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const ALLOWED_SAMESITE = new Set(['strict', 'lax', 'none']);
const DURATION_REGEX = /^\d+[smhd]$/;

function getEnvConfig() {
  const nodeEnv = process.env.NODE_ENV || 'development';
  const isProd = nodeEnv === 'production';
  const isTest = nodeEnv === 'test';

  const jwtSecret =
    process.env.JWT_SECRET ||
    (isTest ? 'test-only-jwt-secret-key-at-least-32-chars-long' : '');

  if (!jwtSecret || jwtSecret.length < 32) {
    throw new Error('JWT_SECRET must be configured and at least 32 characters long.');
  }

  if (
    isProd &&
    (jwtSecret.includes('replace-with') || jwtSecret.includes('test-only') || /^(.)\1+$/.test(jwtSecret))
  ) {
    throw new Error('JWT_SECRET must be a strong, unique production secret.');
  }

  const jwtExpiresIn = process.env.JWT_EXPIRES_IN || '1h';
  if (!DURATION_REGEX.test(String(jwtExpiresIn).trim())) {
    throw new Error('JWT_EXPIRES_IN must be a valid duration such as 15m, 1h, or 7d.');
  }

  const mongoUri = process.env.MONGODB_URI || '';
  if (isProd && !mongoUri) {
    throw new Error('MONGODB_URI is required in production.');
  }
  if (!isTest && !mongoUri) {
    console.warn('[ProcureX Config] Warning: MONGODB_URI is not set. Database connection will be skipped or fail.');
  }

  const port = parseInt(process.env.PORT || '5000', 10);
  if (!Number.isInteger(port) || port <= 0 || port > 65535) {
    throw new Error('PORT must be a valid TCP port number.');
  }

  const cookieSecure = process.env.COOKIE_SECURE ? process.env.COOKIE_SECURE === 'true' : isProd;
  const cookieSameSite = String(process.env.COOKIE_SAMESITE || (isProd ? 'strict' : 'lax')).toLowerCase();
  if (!ALLOWED_SAMESITE.has(cookieSameSite)) {
    throw new Error('COOKIE_SAMESITE must be one of: strict, lax, none.');
  }
  if (cookieSameSite === 'none' && !cookieSecure) {
    throw new Error('COOKIE_SAMESITE=none requires COOKIE_SECURE=true.');
  }

  return {
    port,
    nodeEnv,
    isProd,
    isTest,
    mongoUri,
    jwtSecret,
    jwtExpiresIn,
    clientUrl: process.env.CLIENT_URL || 'http://localhost:5173',
    cookieSecure,
    cookieSameSite
  };
}

module.exports = { getEnvConfig };
