const express = require('express');
const catalogController = require('../controllers/catalogController');
const { authenticate, authorize } = require('../middleware/auth');
const { validateRequest } = require('../middleware/validate');
const { ROLES } = require('../utils/constants');
const { createDepartmentValidator, updateDepartmentValidator } = require('../validators/catalogValidator');

const router = express.Router();

router.use(authenticate);

router.get('/', catalogController.listDepartments);
router.post('/', authorize(ROLES.ADMIN), createDepartmentValidator, validateRequest, catalogController.createDepartment);
router.put('/:id', authorize(ROLES.ADMIN), updateDepartmentValidator, validateRequest, catalogController.updateDepartment);

module.exports = router;
