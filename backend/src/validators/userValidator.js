const { body, param } = require('express-validator');
const { ROLES } = require('../utils/constants');

const updateProfileValidator = [
  body('name')
    .trim()
    .notEmpty()
    .withMessage('Name is required')
    .isLength({ min: 2, max: 100 })
    .withMessage('Name must be between 2 and 100 characters')
];

const updateUserRoleValidator = [
  param('id').isMongoId().withMessage('Invalid user ID'),
  body('role')
    .notEmpty()
    .withMessage('Role is required')
    .isIn(Object.values(ROLES))
    .withMessage('Invalid role')
];

const updateUserStatusValidator = [
  param('id').isMongoId().withMessage('Invalid user ID'),
  body('isActive')
    .isBoolean()
    .withMessage('isActive must be a boolean')
];

const updateUserDepartmentValidator = [
  param('id').isMongoId().withMessage('Invalid user ID'),
  body('departmentId')
    .optional({ nullable: true })
    .custom((val) => val === null || val === '' || /^[0-9a-fA-F]{24}$/.test(val))
    .withMessage('Invalid department ID')
];

module.exports = {
  updateProfileValidator,
  updateUserRoleValidator,
  updateUserStatusValidator,
  updateUserDepartmentValidator
};
