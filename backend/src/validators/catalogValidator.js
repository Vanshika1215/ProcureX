const { body, param } = require('express-validator');

const createDepartmentValidator = [
  body('name')
    .trim()
    .notEmpty()
    .withMessage('Department name is required')
    .isLength({ min: 2, max: 80 })
    .withMessage('Department name must be between 2 and 80 characters'),
  body('code')
    .trim()
    .notEmpty()
    .withMessage('Department code is required')
    .isLength({ min: 2, max: 20 })
    .withMessage('Department code must be between 2 and 20 characters'),
  body('description')
    .optional()
    .trim()
    .isLength({ max: 500 })
    .withMessage('Description cannot exceed 500 characters')
];

const updateDepartmentValidator = [
  param('id').isMongoId().withMessage('Invalid department ID'),
  ...createDepartmentValidator,
  body('isActive').optional().isBoolean().withMessage('isActive must be a boolean')
];

const createCategoryValidator = [
  body('name')
    .trim()
    .notEmpty()
    .withMessage('Category name is required')
    .isLength({ min: 2, max: 80 })
    .withMessage('Category name must be between 2 and 80 characters'),
  body('description')
    .optional()
    .trim()
    .isLength({ max: 500 })
    .withMessage('Description cannot exceed 500 characters')
];

const updateCategoryValidator = [
  param('id').isMongoId().withMessage('Invalid category ID'),
  ...createCategoryValidator,
  body('isActive').optional().isBoolean().withMessage('isActive must be a boolean')
];

module.exports = {
  createDepartmentValidator,
  updateDepartmentValidator,
  createCategoryValidator,
  updateCategoryValidator
};
