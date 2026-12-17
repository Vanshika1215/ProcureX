const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/response');
const supplierService = require('../services/supplierService');

const listSuppliers = asyncHandler(async (req, res) => {
  const { items, meta } = await supplierService.listSuppliers(req.query);
  return sendSuccess(res, {
    message: 'Suppliers retrieved successfully',
    data: { suppliers: items },
    meta
  });
});

const getSupplierById = asyncHandler(async (req, res) => {
  const result = await supplierService.getSupplierById(req.params.id);
  return sendSuccess(res, {
    message: 'Supplier retrieved successfully',
    data: result
  });
});

const createSupplier = asyncHandler(async (req, res) => {
  const supplier = await supplierService.createSupplier(req.user._id, req.body);
  return sendSuccess(res, {
    statusCode: 201,
    message: 'Supplier created successfully',
    data: { supplier }
  });
});

const updateSupplier = asyncHandler(async (req, res) => {
  const supplier = await supplierService.updateSupplier(req.user._id, req.params.id, req.body);
  return sendSuccess(res, {
    message: 'Supplier updated successfully',
    data: { supplier }
  });
});

const updateSupplierStatus = asyncHandler(async (req, res) => {
  const supplier = await supplierService.updateSupplierStatus(req.user._id, req.params.id, req.body.isActive);
  return sendSuccess(res, {
    message: 'Supplier status updated successfully',
    data: { supplier }
  });
});

module.exports = {
  listSuppliers,
  getSupplierById,
  createSupplier,
  updateSupplier,
  updateSupplierStatus
};
