const express = require('express');
const catalogController = require('../controllers/catalogController');
const { authenticate, authorize } = require('../middleware/auth');
const { validateRequest } = require('../middleware/validate');
const { ROLES } = require('../utils/constants');
const { createCategoryValidator, updateCategoryValidator } = require('../validators/catalogValidator');

const router = express.Router();

router.use(authenticate);

router.get('/', catalogController.listCategories);
router.post('/', authorize(ROLES.ADMIN), createCategoryValidator, validateRequest, catalogController.createCategory);
router.put('/:id', authorize(ROLES.ADMIN), updateCategoryValidator, validateRequest, catalogController.updateCategory);

module.exports = router;
