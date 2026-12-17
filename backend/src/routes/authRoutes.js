const express = require('express');
const authController = require('../controllers/authController');
const { authenticate } = require('../middleware/auth');
const { createAuthRateLimiter } = require('../middleware/rateLimiter');
const { validateRequest } = require('../middleware/validate');
const {
  registerValidator,
  loginValidator,
  changePasswordValidator
} = require('../validators/authValidator');

const router = express.Router();
const authLimiter = createAuthRateLimiter();

router.get('/departments', authController.listRegistrationDepartments);
router.post('/register', authLimiter, registerValidator, validateRequest, authController.register);
router.post('/login', authLimiter, loginValidator, validateRequest, authController.login);
router.post('/logout', authenticate, authController.logout);
router.get('/me', authenticate, authController.getMe);
router.patch('/change-password', authLimiter, authenticate, changePasswordValidator, validateRequest, authController.changePassword);

module.exports = router;
