const PurchaseOrder = require('../models/PurchaseOrder');
const PurchaseRequest = require('../models/PurchaseRequest');
const Supplier = require('../models/Supplier');
const AppError = require('../utils/AppError');
const { runInTransaction } = require('../config/db');
const {
  ROLES,
  REQUEST_STATUS,
  ORDER_STATUS,
  ALLOWED_ORDER_TRANSITIONS,
  RESOURCE_TYPES
} = require('../utils/constants');
const { parseItemPricePaise } = require('../utils/money');
const { generateSequenceNumber } = require('../utils/sequence');
const { logActivity } = require('./activityService');

function escapeRegex(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function getId(ref) {
  if (!ref) return null;
  return ref._id ? String(ref._id) : String(ref);
}

function populateOrderQuery(query) {
  return query
    .populate({
      path: 'purchaseRequest',
      select: 'requestNumber status employee department priority requiredDate justification estimatedTotalPaise',
      populate: { path: 'employee', select: 'name email' }
    })
    .populate('supplier', 'name code contactPerson email phone isActive')
    .populate('department', 'name code')
    .populate('items.category', 'name')
    .populate('createdBy', 'name email')
    .populate('statusHistory.actor', 'name email role');
}

async function createPurchaseOrder(actor, payload) {
  const createdOrderId = await runInTransaction(async (session) => {
    const supplierQuery = Supplier.findById(payload.supplierId);
    if (session) supplierQuery.session(session);
    const supplier = await supplierQuery;

    if (!supplier) {
      throw new AppError('Supplier not found', 404, 'SUPPLIER_NOT_FOUND');
    }
    if (!supplier.isActive) {
      throw new AppError('Only active suppliers can receive new purchase orders', 400, 'SUPPLIER_INACTIVE');
    }

    // Atomically claim the approved request so concurrent PO creation fails safely
    const claimedRequest = await PurchaseRequest.findOneAndUpdate(
      {
        _id: payload.purchaseRequestId,
        status: REQUEST_STATUS.APPROVED,
        purchaseOrder: null
      },
      {
        $set: { status: REQUEST_STATUS.ORDERED }
      },
      { new: true, session: session || undefined }
    );

    if (!claimedRequest) {
      const existingReqQuery = PurchaseRequest.findById(payload.purchaseRequestId);
      if (session) existingReqQuery.session(session);
      const existingReq = await existingReqQuery;

      if (!existingReq) {
        throw new AppError('Purchase request not found', 404, 'REQUEST_NOT_FOUND');
      }
      if (existingReq.purchaseOrder || existingReq.status === REQUEST_STATUS.ORDERED || existingReq.status === REQUEST_STATUS.COMPLETED) {
        throw new AppError('A purchase order has already been generated for this request', 409, 'DUPLICATE_ORDER');
      }
      throw new AppError(
        `Purchase orders can only be generated from approved requests (current status: ${existingReq.status})`,
        400,
        'INVALID_STATUS_TRANSITION'
      );
    }

    // Compute final order line items and total strictly on backend in integer paise
    const priceOverrides = Array.isArray(payload.items) ? payload.items : [];
    let totalAmountPaise = 0;

    const orderItems = claimedRequest.items.map((reqItem, idx) => {
      const override = priceOverrides[idx];
      const unitPricePaise = override && (override.unitPrice !== undefined || override.unitPricePaise !== undefined)
        ? parseItemPricePaise(override)
        : reqItem.unitPricePaise;
      const lineTotalPaise = unitPricePaise * reqItem.quantity;
      totalAmountPaise += lineTotalPaise;
      return {
        itemName: reqItem.itemName,
        category: reqItem.category,
        quantity: reqItem.quantity,
        unitPricePaise,
        lineTotalPaise
      };
    });

    const orderNumber = await generateSequenceNumber('PO', session);
    const now = new Date();
    const cleanNotes = payload.notes ? String(payload.notes).trim() : '';

    const [createdOrder] = await PurchaseOrder.create(
      [
        {
          orderNumber,
          purchaseRequest: claimedRequest._id,
          supplier: supplier._id,
          department: claimedRequest.department,
          items: orderItems,
          totalAmountPaise,
          orderDate: now,
          expectedDeliveryDate: new Date(payload.expectedDeliveryDate),
          createdBy: actor._id,
          notes: cleanNotes,
          status: ORDER_STATUS.CREATED,
          statusHistory: [
            {
              status: ORDER_STATUS.CREATED,
              actor: actor._id,
              note: cleanNotes || 'Purchase order generated',
              timestamp: now
            }
          ]
        }
      ],
      session ? { session } : {}
    );

    await PurchaseRequest.findByIdAndUpdate(
      claimedRequest._id,
      {
        $set: { purchaseOrder: createdOrder._id },
        $push: {
          reviewHistory: {
            action: 'ORDERED',
            actor: actor._id,
            actorRole: actor.role,
            comment: `Purchase order ${orderNumber} generated for supplier ${supplier.name}`,
            timestamp: now
          }
        }
      },
      session ? { session } : {}
    );

    await logActivity(
      {
        userId: actor._id,
        action: 'PO_CREATED',
        resourceType: RESOURCE_TYPES.PURCHASE_ORDER,
        resourceId: createdOrder._id,
        description: `Generated purchase order ${orderNumber} for ${claimedRequest.requestNumber}`
      },
      session
    );

    return createdOrder._id;
  });

  return populateOrderQuery(PurchaseOrder.findById(createdOrderId));
}

async function listPurchaseOrders(actor, query) {
  const {
    page = 1,
    limit = 20,
    status,
    supplier,
    search,
    sortBy = 'createdAt',
    sortOrder = 'desc'
  } = query;

  const safePage = Math.max(1, parseInt(page, 10) || 1);
  const safeLimit = Math.min(50, Math.max(1, parseInt(limit, 10) || 20));
  const skip = (safePage - 1) * safeLimit;

  const filter = {};

  if (actor.role === ROLES.EMPLOYEE) {
    const ownedRequests = await PurchaseRequest.find({ employee: actor._id }).distinct('_id');
    filter.purchaseRequest = { $in: ownedRequests };
  } else if (actor.role === ROLES.MANAGER) {
    const deptId = getId(actor.department);
    if (!deptId) {
      return {
        items: [],
        meta: { page: safePage, limit: safeLimit, total: 0, totalPages: 1 }
      };
    }
    filter.department = deptId;
  }

  if (status && Object.values(ORDER_STATUS).includes(status)) {
    filter.status = status;
  }
  if (supplier) {
    filter.supplier = supplier;
  }
  if (search && String(search).trim()) {
    const regex = new RegExp(escapeRegex(String(search).trim()), 'i');
    filter.$or = [{ orderNumber: regex }, { notes: regex }, { 'items.itemName': regex }];
  }

  const allowedSortFields = new Set(['createdAt', 'orderDate', 'expectedDeliveryDate', 'totalAmountPaise', 'status', 'orderNumber']);
  const sortField = allowedSortFields.has(sortBy) ? sortBy : 'createdAt';
  const dir = sortOrder === 'asc' ? 1 : -1;

  const [items, total] = await Promise.all([
    populateOrderQuery(
      PurchaseOrder.find(filter)
        .sort({ [sortField]: dir })
        .skip(skip)
        .limit(safeLimit)
    ),
    PurchaseOrder.countDocuments(filter)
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

async function getPurchaseOrderById(actor, orderId) {
  const order = await populateOrderQuery(PurchaseOrder.findById(orderId));
  if (!order) {
    throw new AppError('Purchase order not found', 404, 'ORDER_NOT_FOUND');
  }

  if (actor.role === ROLES.EMPLOYEE) {
    const reqEmployeeId = getId(order.purchaseRequest?.employee);
    if (reqEmployeeId !== String(actor._id)) {
      throw new AppError('You are not authorized to view this purchase order', 403, 'FORBIDDEN');
    }
  } else if (actor.role === ROLES.MANAGER) {
    const actorDeptId = getId(actor.department);
    if (!actorDeptId || getId(order.department) !== actorDeptId) {
      throw new AppError('Managers can only view orders for their assigned department', 403, 'FORBIDDEN');
    }
  }

  return order;
}

async function updatePurchaseOrderStatus(actor, orderId, { status, note = '', actualDeliveryDate }) {
  const updatedOrderId = await runInTransaction(async (session) => {
    const orderQuery = PurchaseOrder.findById(orderId);
    if (session) orderQuery.session(session);
    const existing = await orderQuery;

    if (!existing) {
      throw new AppError('Purchase order not found', 404, 'ORDER_NOT_FOUND');
    }

    const allowedNext = ALLOWED_ORDER_TRANSITIONS[existing.status] || [];
    if (!allowedNext.includes(status)) {
      throw new AppError(
        `Invalid order status transition from ${existing.status} to ${status}`,
        400,
        'INVALID_STATUS_TRANSITION'
      );
    }

    const now = new Date();
    const cleanNote = String(note || '').trim();
    const updateSet = { status };

    if (status === ORDER_STATUS.DELIVERED) {
      updateSet.actualDeliveryDate = actualDeliveryDate ? new Date(actualDeliveryDate) : now;
    }

    const updatedOrder = await PurchaseOrder.findOneAndUpdate(
      { _id: orderId, status: existing.status },
      {
        $set: updateSet,
        $push: {
          statusHistory: {
            status,
            actor: actor._id,
            note: cleanNote || `Status updated to ${status}`,
            timestamp: now
          }
        }
      },
      { new: true, session: session || undefined }
    );

    if (!updatedOrder) {
      throw new AppError('Purchase order status changed concurrently', 409, 'STATE_CONFLICT');
    }

    if (status === ORDER_STATUS.DELIVERED) {
      await PurchaseRequest.findByIdAndUpdate(
        existing.purchaseRequest,
        {
          $set: { status: REQUEST_STATUS.COMPLETED },
          $push: {
            reviewHistory: {
              action: 'COMPLETED',
              actor: actor._id,
              actorRole: actor.role,
              comment: `Order ${existing.orderNumber} marked as delivered`,
              timestamp: now
            }
          }
        },
        session ? { session } : {}
      );
    } else if (status === ORDER_STATUS.CANCELLED) {
      await PurchaseRequest.findByIdAndUpdate(
        existing.purchaseRequest,
        {
          $set: { status: REQUEST_STATUS.CANCELLED },
          $push: {
            reviewHistory: {
              action: 'CANCELLED',
              actor: actor._id,
              actorRole: actor.role,
              comment: cleanNote || `Linked purchase order ${existing.orderNumber} was cancelled`,
              timestamp: now
            }
          }
        },
        session ? { session } : {}
      );
    }

    await logActivity(
      {
        userId: actor._id,
        action: 'PO_STATUS_UPDATED',
        resourceType: RESOURCE_TYPES.PURCHASE_ORDER,
        resourceId: updatedOrder._id,
        description: `Updated order ${updatedOrder.orderNumber} status from ${existing.status} to ${status}`
      },
      session
    );

    return updatedOrder._id;
  });

  return populateOrderQuery(PurchaseOrder.findById(updatedOrderId));
}

module.exports = {
  createPurchaseOrder,
  listPurchaseOrders,
  getPurchaseOrderById,
  updatePurchaseOrderStatus
};
