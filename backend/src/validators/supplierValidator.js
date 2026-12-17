const { body, param } = require('express-validator');

const createSupplierValidator = [
  body('name')
    .trim()
    .notEmpty()
    .withMessage('Supplier name is required')
    .isLength({ min: 2, max: 120 })
    .withMessage('Supplier name must be between 2 and 120 characters'),
  body('code')
    .trim()
    .notEmpty()
    .withMessage('Supplier code is required')
    .isLength({ min: 2, max: 30 })
    .withMessage('Supplier code must be between 2 and 30 characters'),
  body('contactPerson')
    .trim()
    .notEmpty()
    .withMessage('Contact person is required')
    .isLength({ min: 2, max: 100 })
    .withMessage('Contact person must be between 2 and 100 characters'),
  body('email')
    .trim()
    .notEmpty()
    .withMessage('Supplier email is required')
    .isEmail()
    .withMessage('Please provide a valid email address')
    .normalizeEmail(),
  body('phone')
    .trim()
    .notEmpty()
    .withMessage('Phone number is required')
    .isLength({ min: 5, max: 30 })
    .withMessage('Phone number must be between 5 and 30 characters'),
  body('address')
    .trim()
    .notEmpty()
    .withMessage('Address is required')
    .isLength({ min: 5, max: 300 })
    .withMessage('Address must be between 5 and 300 characters'),
  body('categories')
    .optional()
    .isArray()
    .withMessage('Categories must be an array of category IDs'),
  body('categories.*')
    .optional()
    .isMongoId()
    .withMessage('Each category must be a valid category ID'),
  body('gstNumber')
    .optional()
    .trim()
    .isLength({ max: 30 })
    .withMessage('GST number cannot exceed 30 characters')
];

const updateSupplierValidator = [
  param('id').isMongoId().withMessage('Invalid supplier ID'),
  ...createSupplierValidator
];

const updateSupplierStatusValidator = [
  param('id').isMongoId().withMessage('Invalid supplier ID'),
  body('isActive')
    .isBoolean()
    .withMessage('isActive must be a boolean')
];

module.exports = {
  createSupplierValidator,
  updateSupplierValidator,
  updateSupplierStatusValidator
};
