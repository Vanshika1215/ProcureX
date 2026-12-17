const express = require('express');
const { param } = require('express-validator');
const supplierController = require('../controllers/supplierController');
const { authenticate, authorize } = require('../middleware/auth');
const { validateRequest } = require('../middleware/validate');
const { ROLES } = require('../utils/constants');
const {
  createSupplierValidator,
  updateSupplierValidator,
  updateSupplierStatusValidator
} = require('../validators/supplierValidator');

const router = express.Router();
const supplierIdParamValidator = [param('id').isMongoId().withMessage('Invalid supplier ID')];

router.use(authenticate);

router.get('/', authorize(ROLES.ADMIN, ROLES.MANAGER), supplierController.listSuppliers);
router.get(
  '/:id',
  authorize(ROLES.ADMIN, ROLES.MANAGER),
  supplierIdParamValidator,
  validateRequest,
  supplierController.getSupplierById
);
router.post('/', authorize(ROLES.ADMIN), createSupplierValidator, validateRequest, supplierController.createSupplier);
router.put('/:id', authorize(ROLES.ADMIN), updateSupplierValidator, validateRequest, supplierController.updateSupplier);
router.patch(
  '/:id/status',
  authorize(ROLES.ADMIN),
  updateSupplierStatusValidator,
  validateRequest,
  supplierController.updateSupplierStatus
);

module.exports = router;
