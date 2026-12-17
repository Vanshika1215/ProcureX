const express = require('express');
const { param } = require('express-validator');
const userController = require('../controllers/userController');
const { authenticate, authorize } = require('../middleware/auth');
const { validateRequest } = require('../middleware/validate');
const { ROLES } = require('../utils/constants');
const {
  updateProfileValidator,
  updateUserRoleValidator,
  updateUserStatusValidator,
  updateUserDepartmentValidator
} = require('../validators/userValidator');

const router = express.Router();

const userIdParamValidator = [param('id').isMongoId().withMessage('Invalid user ID')];

router.use(authenticate);

router.patch('/me', updateProfileValidator, validateRequest, userController.updateOwnProfile);

router.get('/', authorize(ROLES.ADMIN), userController.listUsers);
router.get('/:id', authorize(ROLES.ADMIN), userIdParamValidator, validateRequest, userController.getUserById);
router.patch('/:id/role', authorize(ROLES.ADMIN), updateUserRoleValidator, validateRequest, userController.updateUserRole);
router.patch('/:id/status', authorize(ROLES.ADMIN), updateUserStatusValidator, validateRequest, userController.updateUserStatus);
router.patch(
  '/:id/department',
  authorize(ROLES.ADMIN),
  updateUserDepartmentValidator,
  validateRequest,
  userController.updateUserDepartment
);

module.exports = router;
