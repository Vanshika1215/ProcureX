const Supplier = require('../models/Supplier');
const Category = require('../models/Category');
const PurchaseOrder = require('../models/PurchaseOrder');
const AppError = require('../utils/AppError');
const { RESOURCE_TYPES } = require('../utils/constants');
const { logActivity } = require('./activityService');

function escapeRegex(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

async function validateCategoryIds(categoryIds = []) {
  if (!categoryIds.length) {
    return [];
  }
  const uniqueIds = [...new Set(categoryIds.map(String))];
  const found = await Category.find({ _id: { $in: uniqueIds }, isActive: true }).select('_id');
  if (found.length !== uniqueIds.length) {
    throw new AppError('One or more selected categories are invalid or inactive', 400, 'INVALID_CATEGORY');
  }
  return uniqueIds;
}

async function createSupplier(actorId, payload) {
  const categories = await validateCategoryIds(payload.categories || []);
  const supplier = await Supplier.create({
    name: String(payload.name).trim(),
    code: String(payload.code).trim().toUpperCase(),
    contactPerson: String(payload.contactPerson).trim(),
    email: String(payload.email).trim().toLowerCase(),
    phone: String(payload.phone).trim(),
    address: String(payload.address).trim(),
    categories,
    gstNumber: payload.gstNumber ? String(payload.gstNumber).trim().toUpperCase() : '',
    isActive: true
  });

  await logActivity({
    userId: actorId,
    action: 'SUPPLIER_CREATED',
    resourceType: RESOURCE_TYPES.SUPPLIER,
    resourceId: supplier._id,
    description: `Added supplier ${supplier.name} (${supplier.code})`
  });

  return Supplier.findById(supplier._id).populate('categories', 'name isActive');
}

async function listSuppliers({ page = 1, limit = 20, search, isActive, category, sortBy = 'createdAt', sortOrder = 'desc' }) {
  const safePage = Math.max(1, parseInt(page, 10) || 1);
  const safeLimit = Math.min(50, Math.max(1, parseInt(limit, 10) || 20));
  const skip = (safePage - 1) * safeLimit;

  const filter = {};
  if (isActive === 'true' || isActive === true) {
    filter.isActive = true;
  } else if (isActive === 'false' || isActive === false) {
    filter.isActive = false;
  }
  if (category) {
    filter.categories = category;
  }
  if (search && String(search).trim()) {
    const regex = new RegExp(escapeRegex(String(search).trim()), 'i');
    filter.$or = [{ name: regex }, { code: regex }, { contactPerson: regex }, { email: regex }];
  }

  const allowedSortFields = new Set(['name', 'code', 'createdAt', 'isActive']);
  const sortField = allowedSortFields.has(sortBy) ? sortBy : 'createdAt';
  const dir = sortOrder === 'asc' ? 1 : -1;

  const [items, total] = await Promise.all([
    Supplier.find(filter)
      .populate('categories', 'name isActive')
      .sort({ [sortField]: dir })
      .skip(skip)
      .limit(safeLimit),
    Supplier.countDocuments(filter)
  ]);

  return {
    items,
    meta: {
      page: safePage,
      limit: safeLimit,
      total,
      totalPages: Math.max(1, Math.ceil(total / safeLimit))
    }
  };
}

async function getSupplierById(supplierId) {
  const supplier = await Supplier.findById(supplierId).populate('categories', 'name isActive');
  if (!supplier) {
    throw new AppError('Supplier not found', 404, 'SUPPLIER_NOT_FOUND');
  }

  const purchaseOrders = await PurchaseOrder.find({ supplier: supplier._id })
    .populate('department', 'name code')
    .populate('purchaseRequest', 'requestNumber')
    .sort({ createdAt: -1 })
    .limit(20)
    .lean();

  return { supplier, purchaseOrders };
}

async function updateSupplier(actorId, supplierId, payload) {
  const categories = await validateCategoryIds(payload.categories || []);
  const supplier = await Supplier.findByIdAndUpdate(
    supplierId,
    {
      $set: {
        name: String(payload.name).trim(),
        code: String(payload.code).trim().toUpperCase(),
        contactPerson: String(payload.contactPerson).trim(),
        email: String(payload.email).trim().toLowerCase(),
        phone: String(payload.phone).trim(),
        address: String(payload.address).trim(),
        categories,
        gstNumber: payload.gstNumber ? String(payload.gstNumber).trim().toUpperCase() : ''
      }
    },
    { new: true, runValidators: true }
  ).populate('categories', 'name isActive');

  if (!supplier) {
    throw new AppError('Supplier not found', 404, 'SUPPLIER_NOT_FOUND');
  }

  await logActivity({
    userId: actorId,
    action: 'SUPPLIER_UPDATED',
    resourceType: RESOURCE_TYPES.SUPPLIER,
    resourceId: supplier._id,
    description: `Updated supplier ${supplier.name} (${supplier.code})`
  });

  return supplier;
}

async function updateSupplierStatus(actorId, supplierId, isActive) {
  const supplier = await Supplier.findByIdAndUpdate(
    supplierId,
    { $set: { isActive: Boolean(isActive) } },
    { new: true }
  ).populate('categories', 'name isActive');

  if (!supplier) {
    throw new AppError('Supplier not found', 404, 'SUPPLIER_NOT_FOUND');
  }

  await logActivity({
    userId: actorId,
    action: isActive ? 'SUPPLIER_ACTIVATED' : 'SUPPLIER_DEACTIVATED',
    resourceType: RESOURCE_TYPES.SUPPLIER,
    resourceId: supplier._id,
    description: `${isActive ? 'Activated' : 'Deactivated'} supplier ${supplier.name} (${supplier.code})`
  });

  return supplier;
}

module.exports = {
  createSupplier,
  listSuppliers,
  getSupplierById,
  updateSupplier,
  updateSupplierStatus
};
