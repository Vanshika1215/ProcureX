const express = require('express');
const { param } = require('express-validator');
const requestController = require('../controllers/requestController');
const { authenticate, authorize } = require('../middleware/auth');
const { validateRequest } = require('../middleware/validate');
const { ROLES } = require('../utils/constants');
const {
  createRequestValidator,
  updateRequestValidator,
  approveRequestValidator,
  rejectRequestValidator
} = require('../validators/requestValidator');

const router = express.Router();
const requestIdParamValidator = [param('id').isMongoId().withMessage('Invalid request ID')];

router.use(authenticate);

router.get('/', requestController.listPurchaseRequests);
router.post(
  '/',
  authorize(ROLES.EMPLOYEE, ROLES.MANAGER, ROLES.ADMIN),
  createRequestValidator,
  validateRequest,
  requestController.createPurchaseRequest
);
router.get('/:id', requestIdParamValidator, validateRequest, requestController.getPurchaseRequestById);
router.put('/:id', updateRequestValidator, validateRequest, requestController.updateDraftRequest);
router.patch('/:id/submit', requestIdParamValidator, validateRequest, requestController.submitPurchaseRequest);
router.patch(
  '/:id/approve',
  authorize(ROLES.MANAGER),
  approveRequestValidator,
  validateRequest,
  requestController.approvePurchaseRequest
);
router.patch(
  '/:id/reject',
  authorize(ROLES.MANAGER),
  rejectRequestValidator,
  validateRequest,
  requestController.rejectPurchaseRequest
);
router.patch('/:id/cancel', requestIdParamValidator, validateRequest, requestController.cancelPurchaseRequest);

module.exports = router;
