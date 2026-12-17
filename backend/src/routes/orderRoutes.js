const express = require('express');
const { param } = require('express-validator');
const orderController = require('../controllers/orderController');
const { authenticate, authorize } = require('../middleware/auth');
const { validateRequest } = require('../middleware/validate');
const { ROLES } = require('../utils/constants');
const { createOrderValidator, updateOrderStatusValidator } = require('../validators/orderValidator');

const router = express.Router();
const orderIdParamValidator = [param('id').isMongoId().withMessage('Invalid order ID')];

router.use(authenticate);

router.get('/', orderController.listPurchaseOrders);
router.post('/', authorize(ROLES.ADMIN), createOrderValidator, validateRequest, orderController.createPurchaseOrder);
router.get('/:id', orderIdParamValidator, validateRequest, orderController.getPurchaseOrderById);
router.patch(
  '/:id/status',
  authorize(ROLES.ADMIN),
  updateOrderStatusValidator,
  validateRequest,
  orderController.updatePurchaseOrderStatus
);

module.exports = router;
