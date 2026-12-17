const { validationResult } = require('express-validator');
const AppError = require('../utils/AppError');

function validateRequest(req, _res, next) {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    const details = errors.array({ onlyFirstError: true }).map((err) => ({
      field: err.path,
      message: err.msg
    }));
    return next(new AppError(details[0]?.message || 'Validation failed', 400, 'VALIDATION_ERROR', details));
  }
  return next();
}

module.exports = { validateRequest };
