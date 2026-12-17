const { body, param } = require('express-validator');
const { REQUEST_PRIORITY } = require('../utils/constants');

const requestItemsValidator = [
  body('items')
    .isArray({ min: 1 })
    .withMessage('At least one procurement item is required'),
  body('items.*.itemName')
    .trim()
    .notEmpty()
    .withMessage('Item name is required')
    .isLength({ min: 2, max: 150 })
    .withMessage('Item name must be between 2 and 150 characters'),
  body('items.*.category')
    .notEmpty()
    .withMessage('Item category is required')
    .isMongoId()
    .withMessage('Invalid category ID'),
  body('items.*.quantity')
    .isInt({ min: 1, max: 100000 })
    .withMessage('Quantity must be an integer between 1 and 100000'),
  body('items.*.unitPrice')
    .optional()
    .isFloat({ gt: 0, max: 100000000 })
    .withMessage('Unit price must be a positive number'),
  body('items.*.unitPricePaise')
    .optional()
    .isInt({ min: 1 })
    .withMessage('Unit price in paise must be a positive integer'),
  body('items.*.notes')
    .optional()
    .trim()
    .isLength({ max: 300 })
    .withMessage('Item notes cannot exceed 300 characters')
];

const createRequestValidator = [
  ...requestItemsValidator,
  body('justification')
    .trim()
    .notEmpty()
    .withMessage('Purchase justification is required')
    .isLength({ min: 5, max: 1000 })
    .withMessage('Justification must be between 5 and 1000 characters'),
  body('priority')
    .optional()
    .isIn(Object.values(REQUEST_PRIORITY))
    .withMessage('Invalid priority level'),
  body('requiredDate')
    .notEmpty()
    .withMessage('Required delivery date is required')
    .isISO8601()
    .withMessage('Required delivery date must be a valid date'),
  body('submit')
    .optional()
    .isBoolean()
    .withMessage('submit flag must be a boolean')
];

const updateRequestValidator = [
  param('id').isMongoId().withMessage('Invalid request ID'),
  ...requestItemsValidator,
  body('justification')
    .trim()
    .notEmpty()
    .withMessage('Purchase justification is required')
    .isLength({ min: 5, max: 1000 })
    .withMessage('Justification must be between 5 and 1000 characters'),
  body('priority')
    .optional()
    .isIn(Object.values(REQUEST_PRIORITY))
    .withMessage('Invalid priority level'),
  body('requiredDate')
    .notEmpty()
    .withMessage('Required delivery date is required')
    .isISO8601()
    .withMessage('Required delivery date must be a valid date')
];

const approveRequestValidator = [
  param('id').isMongoId().withMessage('Invalid request ID'),
  body('comment')
    .optional()
    .trim()
    .isLength({ max: 1000 })
    .withMessage('Review comment cannot exceed 1000 characters')
];

const rejectRequestValidator = [
  param('id').isMongoId().withMessage('Invalid request ID'),
  body('reason')
    .trim()
    .notEmpty()
    .withMessage('Rejection reason is required')
    .isLength({ min: 5, max: 1000 })
    .withMessage('Rejection reason must be between 5 and 1000 characters'),
  body('comment')
    .optional()
    .trim()
    .isLength({ max: 1000 })
    .withMessage('Review comment cannot exceed 1000 characters')
];

module.exports = {
  createRequestValidator,
  updateRequestValidator,
  approveRequestValidator,
  rejectRequestValidator
};
