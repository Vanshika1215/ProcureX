const { body, param } = require('express-validator');
const { ORDER_STATUS } = require('../utils/constants');

const createOrderValidator = [
  body('purchaseRequestId')
    .notEmpty()
    .withMessage('Purchase request ID is required')
    .isMongoId()
    .withMessage('Invalid purchase request ID'),
  body('supplierId')
    .notEmpty()
    .withMessage('Supplier ID is required')
    .isMongoId()
    .withMessage('Invalid supplier ID'),
  body('expectedDeliveryDate')
    .notEmpty()
    .withMessage('Expected delivery date is required')
    .isISO8601()
    .withMessage('Expected delivery date must be a valid date'),
  body('notes')
    .optional()
    .trim()
    .isLength({ max: 1000 })
    .withMessage('Notes cannot exceed 1000 characters'),
  body('items')
    .optional()
    .isArray({ min: 1 })
    .withMessage('Order items must be a non-empty array if provided'),
  body('items.*.unitPrice')
    .optional()
    .isFloat({ gt: 0, max: 100000000 })
    .withMessage('Final unit price must be a positive number'),
  body('items.*.unitPricePaise')
    .optional()
    .isInt({ min: 1 })
    .withMessage('Final unit price in paise must be a positive integer')
];

const updateOrderStatusValidator = [
  param('id').isMongoId().withMessage('Invalid order ID'),
  body('status')
    .notEmpty()
    .withMessage('Status is required')
    .isIn(Object.values(ORDER_STATUS))
    .withMessage('Invalid order status'),
  body('note')
    .optional()
    .trim()
    .isLength({ max: 500 })
    .withMessage('Note cannot exceed 500 characters'),
  body('actualDeliveryDate')
    .optional({ nullable: true })
    .isISO8601()
    .withMessage('Actual delivery date must be a valid date')
];

module.exports = {
  createOrderValidator,
  updateOrderStatusValidator
};
