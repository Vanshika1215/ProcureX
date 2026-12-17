const rateLimit = require('express-rate-limit');
const { getEnvConfig } = require('../config/env');

function createAuthRateLimiter() {
  const { isTest } = getEnvConfig();
  return rateLimit({
    windowMs: 15 * 60 * 1000,
    max: isTest ? 500 : 20,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
      success: false,
      message: 'Too many authentication attempts. Please try again later.',
      code: 'RATE_LIMIT_EXCEEDED'
    }
  });
}

function createApiRateLimiter() {
  const { isTest } = getEnvConfig();
  return rateLimit({
    windowMs: 15 * 60 * 1000,
    max: isTest ? 2000 : 500,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
      success: false,
      message: 'Too many requests from this IP. Please try again later.',
      code: 'RATE_LIMIT_EXCEEDED'
    }
  });
}

module.exports = {
  createAuthRateLimiter,
  createApiRateLimiter
};
