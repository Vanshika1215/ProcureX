const AppError = require('../utils/AppError');
const { getEnvConfig } = require('../config/env');

function notFoundHandler(req, _res, next) {
  next(new AppError(`Route not found: ${req.method} ${req.originalUrl}`, 404, 'ROUTE_NOT_FOUND'));
}

function errorHandler(err, _req, res, _next) {
  const { isProd } = getEnvConfig();
  let error = err;

  if (!(error instanceof AppError)) {
    if (err.name === 'ValidationError') {
      const details = Object.values(err.errors || {}).map((e) => ({
        field: e.path,
        message: e.message
      }));
      error = new AppError('Validation failed', 400, 'VALIDATION_ERROR', details);
    } else if (err.name === 'CastError') {
      error = new AppError(`Invalid ${err.path || 'identifier'} format`, 400, 'INVALID_ID');
    } else if (err.code === 11000) {
      const field = Object.keys(err.keyPattern || err.keyValue || {})[0] || 'field';
      error = new AppError(`Duplicate value for ${field}`, 409, 'DUPLICATE_RESOURCE', { field });
    } else if (err.name === 'JsonWebTokenError' || err.name === 'TokenExpiredError') {
      error = new AppError('Authentication token is invalid or expired', 401, 'AUTH_TOKEN_INVALID');
    } else {
      error = new AppError(
        isProd ? 'An unexpected internal error occurred' : err.message || 'Internal Server Error',
        err.statusCode || 500,
        'INTERNAL_ERROR'
      );
    }
  }

  if (!isProd && error.statusCode >= 500) {
    console.error('[ProcureX Error]', err);
  }

  const responseBody = {
    success: false,
    message: error.message,
    code: error.code
  };

  if (error.details) {
    responseBody.details = error.details;
  }

  if (!isProd && error.statusCode >= 500 && err.stack) {
    responseBody.stack = err.stack;
  }

  return res.status(error.statusCode).json(responseBody);
}

module.exports = {
  notFoundHandler,
  errorHandler
};
