const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/response');
const requestService = require('../services/requestService');

const listPurchaseRequests = asyncHandler(async (req, res) => {
  const { items, meta } = await requestService.listPurchaseRequests(req.user, req.query);
  return sendSuccess(res, {
    message: 'Purchase requests retrieved successfully',
    data: { requests: items },
    meta
  });
});

const getPurchaseRequestById = asyncHandler(async (req, res) => {
  const request = await requestService.getPurchaseRequestById(req.user, req.params.id);
  return sendSuccess(res, {
    message: 'Purchase request retrieved successfully',
    data: { request }
  });
});

const createPurchaseRequest = asyncHandler(async (req, res) => {
  const request = await requestService.createPurchaseRequest(req.user, req.body);
  return sendSuccess(res, {
    statusCode: 201,
    message: req.body.submit
      ? 'Purchase request submitted successfully'
      : 'Purchase request draft created successfully',
    data: { request }
  });
});

const updateDraftRequest = asyncHandler(async (req, res) => {
  const request = await requestService.updateDraftRequest(req.user, req.params.id, req.body);
  return sendSuccess(res, {
    message: 'Purchase request draft updated successfully',
    data: { request }
  });
});

const submitPurchaseRequest = asyncHandler(async (req, res) => {
  const request = await requestService.submitPurchaseRequest(req.user, req.params.id);
  return sendSuccess(res, {
    message: 'Purchase request submitted for approval',
    data: { request }
  });
});

const approvePurchaseRequest = asyncHandler(async (req, res) => {
  const request = await requestService.approvePurchaseRequest(req.user, req.params.id, req.body.comment);
  return sendSuccess(res, {
    message: 'Purchase request approved successfully',
    data: { request }
  });
});

const rejectPurchaseRequest = asyncHandler(async (req, res) => {
  const request = await requestService.rejectPurchaseRequest(
    req.user,
    req.params.id,
    req.body.reason,
    req.body.comment
  );
  return sendSuccess(res, {
    message: 'Purchase request rejected',
    data: { request }
  });
});

const cancelPurchaseRequest = asyncHandler(async (req, res) => {
  const request = await requestService.cancelPurchaseRequest(req.user, req.params.id);
  return sendSuccess(res, {
    message: 'Purchase request cancelled',
    data: { request }
  });
});

module.exports = {
  listPurchaseRequests,
  getPurchaseRequestById,
  createPurchaseRequest,
  updateDraftRequest,
  submitPurchaseRequest,
  approvePurchaseRequest,
  rejectPurchaseRequest,
  cancelPurchaseRequest
};
