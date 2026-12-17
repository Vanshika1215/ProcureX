const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/response');
const orderService = require('../services/orderService');

const listPurchaseOrders = asyncHandler(async (req, res) => {
  const { items, meta } = await orderService.listPurchaseOrders(req.user, req.query);
  return sendSuccess(res, {
    message: 'Purchase orders retrieved successfully',
    data: { orders: items },
    meta
  });
});

const getPurchaseOrderById = asyncHandler(async (req, res) => {
  const order = await orderService.getPurchaseOrderById(req.user, req.params.id);
  return sendSuccess(res, {
    message: 'Purchase order retrieved successfully',
    data: { order }
  });
});

const createPurchaseOrder = asyncHandler(async (req, res) => {
  const order = await orderService.createPurchaseOrder(req.user, req.body);
  return sendSuccess(res, {
    statusCode: 201,
    message: 'Purchase order generated successfully',
    data: { order }
  });
});

const updatePurchaseOrderStatus = asyncHandler(async (req, res) => {
  const order = await orderService.updatePurchaseOrderStatus(req.user, req.params.id, req.body);
  return sendSuccess(res, {
    message: 'Purchase order status updated successfully',
    data: { order }
  });
});

module.exports = {
  listPurchaseOrders,
  getPurchaseOrderById,
  createPurchaseOrder,
  updatePurchaseOrderStatus
};
