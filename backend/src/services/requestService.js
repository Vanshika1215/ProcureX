const PurchaseRequest = require('../models/PurchaseRequest');
const Category = require('../models/Category');
const AppError = require('../utils/AppError');
const { ROLES, REQUEST_STATUS, REQUEST_PRIORITY, RESOURCE_TYPES } = require('../utils/constants');
const { computeLineAndTotalPaise } = require('../utils/money');
const { generateSequenceNumber } = require('../utils/sequence');
const { logActivity } = require('./activityService');

function escapeRegex(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function getId(ref) {
  if (!ref) return null;
  return ref._id ? String(ref._id) : String(ref);
}

async function ensureActiveCategories(items) {
  const catIds = [...new Set(items.map((item) => String(item.category)))];
  const activeCategories = await Category.find({ _id: { $in: catIds }, isActive: true }).select('_id');
  if (activeCategories.length !== catIds.length) {
    throw new AppError('One or more item categories are invalid or inactive', 400, 'INVALID_CATEGORY');
  }
}

function populateRequestQuery(query) {
  return query
    .populate('employee', 'name email role')
    .populate('department', 'name code')
    .populate('items.category', 'name')
    .populate('reviewedBy', 'name email role')
    .populate('reviewHistory.actor', 'name email role')
    .populate('purchaseOrder', 'orderNumber status totalAmountPaise expectedDeliveryDate actualDeliveryDate');
}

async function createPurchaseRequest(actor, payload) {
  const departmentId = getId(actor.department);
  if (!departmentId) {
    throw new AppError(
      'You must be assigned to a department before creating a purchase request',
      400,
      'DEPARTMENT_REQUIRED'
    );
  }

  await ensureActiveCategories(payload.items);
  const { normalizedItems, totalPaise } = computeLineAndTotalPaise(payload.items);
  const requestNumber = await generateSequenceNumber('PR');
  const shouldSubmit = payload.submit === true;
  const now = new Date();

  const history = [
    {
      action: 'CREATED',
      actor: actor._id,
      actorRole: actor.role,
      comment: shouldSubmit ? 'Created and submitted for approval' : 'Saved as draft',
      timestamp: now
    }
  ];

  if (shouldSubmit) {
    history.push({
      action: 'SUBMITTED',
      actor: actor._id,
      actorRole: actor.role,
      comment: 'Submitted to department manager',
      timestamp: now
    });
  }

  const created = await PurchaseRequest.create({
    requestNumber,
    employee: actor._id,
    department: departmentId,
    items: normalizedItems,
    estimatedTotalPaise: totalPaise,
    justification: String(payload.justification).trim(),
    priority: payload.priority || REQUEST_PRIORITY.MEDIUM,
    requiredDate: new Date(payload.requiredDate),
    status: shouldSubmit ? REQUEST_STATUS.SUBMITTED : REQUEST_STATUS.DRAFT,
    submittedAt: shouldSubmit ? now : null,
    reviewHistory: history
  });

  await logActivity({
    userId: actor._id,
    action: shouldSubmit ? 'REQUEST_SUBMITTED' : 'REQUEST_DRAFT_CREATED',
    resourceType: RESOURCE_TYPES.PURCHASE_REQUEST,
    resourceId: created._id,
    description: `${shouldSubmit ? 'Submitted' : 'Created draft'} purchase request ${created.requestNumber}`
  });

  return populateRequestQuery(PurchaseRequest.findById(created._id));
}

async function listPurchaseRequests(actor, query) {
  const {
    page = 1,
    limit = 20,
    status,
    priority,
    department,
    search,
    sortBy = 'createdAt',
    sortOrder = 'desc'
  } = query;

  const safePage = Math.max(1, parseInt(page, 10) || 1);
  const safeLimit = Math.min(50, Math.max(1, parseInt(limit, 10) || 20));
  const skip = (safePage - 1) * safeLimit;

  const filter = {};

  if (actor.role === ROLES.EMPLOYEE) {
    filter.employee = actor._id;
  } else if (actor.role === ROLES.MANAGER) {
    const deptId = getId(actor.department);
    if (!deptId) {
      return {
        items: [],
        meta: { page: safePage, limit: safeLimit, total: 0, totalPages: 1 }
      };
    }
    filter.department = deptId;
  } else if (actor.role === ROLES.ADMIN && department) {
    filter.department = department;
  }

  if (status && Object.values(REQUEST_STATUS).includes(status)) {
    filter.status = status;
  }
  if (priority && Object.values(REQUEST_PRIORITY).includes(priority)) {
    filter.priority = priority;
  }
  if (search && String(search).trim()) {
    const regex = new RegExp(escapeRegex(String(search).trim()), 'i');
    filter.$or = [
      { requestNumber: regex },
      { justification: regex },
      { 'items.itemName': regex }
    ];
  }

  const allowedSortFields = new Set(['createdAt', 'estimatedTotalPaise', 'requiredDate', 'status', 'priority', 'requestNumber']);
  const sortField = allowedSortFields.has(sortBy) ? sortBy : 'createdAt';
  const dir = sortOrder === 'asc' ? 1 : -1;

  const [items, total] = await Promise.all([
    populateRequestQuery(
      PurchaseRequest.find(filter)
        .sort({ [sortField]: dir })
        .skip(skip)
        .limit(safeLimit)
    ),
    PurchaseRequest.countDocuments(filter)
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

async function getPurchaseRequestById(actor, requestId) {
  const request = await populateRequestQuery(PurchaseRequest.findById(requestId));
  if (!request) {
    throw new AppError('Purchase request not found', 404, 'REQUEST_NOT_FOUND');
  }

  if (actor.role === ROLES.EMPLOYEE && getId(request.employee) !== String(actor._id)) {
    throw new AppError('You are not authorized to view this purchase request', 403, 'FORBIDDEN');
  }

  if (actor.role === ROLES.MANAGER) {
    const actorDeptId = getId(actor.department);
    if (!actorDeptId || getId(request.department) !== actorDeptId) {
      throw new AppError('Managers can only view requests from their assigned department', 403, 'FORBIDDEN');
    }
  }

  return request;
}

async function updateDraftRequest(actor, requestId, payload) {
  const existing = await PurchaseRequest.findById(requestId);
  if (!existing) {
    throw new AppError('Purchase request not found', 404, 'REQUEST_NOT_FOUND');
  }

  if (String(existing.employee) !== String(actor._id)) {
    throw new AppError('Only the request creator can edit this draft', 403, 'FORBIDDEN');
  }

  if (existing.status !== REQUEST_STATUS.DRAFT) {
    throw new AppError('Only draft purchase requests can be edited', 400, 'INVALID_STATUS_TRANSITION');
  }

  await ensureActiveCategories(payload.items);
  const { normalizedItems, totalPaise } = computeLineAndTotalPaise(payload.items);
  const now = new Date();

  const updated = await populateRequestQuery(
    PurchaseRequest.findOneAndUpdate(
      { _id: requestId, employee: actor._id, status: REQUEST_STATUS.DRAFT },
      {
        $set: {
          items: normalizedItems,
          estimatedTotalPaise: totalPaise,
          justification: String(payload.justification).trim(),
          priority: payload.priority || existing.priority,
          requiredDate: new Date(payload.requiredDate)
        },
        $push: {
          reviewHistory: {
            action: 'UPDATED',
            actor: actor._id,
            actorRole: actor.role,
            comment: 'Draft updated',
            timestamp: now
          }
        }
      },
      { new: true, runValidators: true }
    )
  );

  if (!updated) {
    throw new AppError('Purchase request could not be updated in its current state', 409, 'STATE_CONFLICT');
  }

  await logActivity({
    userId: actor._id,
    action: 'REQUEST_DRAFT_UPDATED',
    resourceType: RESOURCE_TYPES.PURCHASE_REQUEST,
    resourceId: updated._id,
    description: `Updated draft purchase request ${updated.requestNumber}`
  });

  return updated;
}

async function submitPurchaseRequest(actor, requestId) {
  const existing = await PurchaseRequest.findById(requestId);
  if (!existing) {
    throw new AppError('Purchase request not found', 404, 'REQUEST_NOT_FOUND');
  }

  if (String(existing.employee) !== String(actor._id)) {
    throw new AppError('Only the request creator can submit this request', 403, 'FORBIDDEN');
  }

  if (existing.status !== REQUEST_STATUS.DRAFT) {
    throw new AppError('Only draft purchase requests can be submitted', 400, 'INVALID_STATUS_TRANSITION');
  }

  const now = new Date();
  const updated = await populateRequestQuery(
    PurchaseRequest.findOneAndUpdate(
      { _id: requestId, employee: actor._id, status: REQUEST_STATUS.DRAFT },
      {
        $set: {
          status: REQUEST_STATUS.SUBMITTED,
          submittedAt: now
        },
        $push: {
          reviewHistory: {
            action: 'SUBMITTED',
            actor: actor._id,
            actorRole: actor.role,
            comment: 'Submitted for departmental approval',
            timestamp: now
          }
        }
      },
      { new: true }
    )
  );

  if (!updated) {
    throw new AppError('Request was already submitted or modified', 409, 'STATE_CONFLICT');
  }

  await logActivity({
    userId: actor._id,
    action: 'REQUEST_SUBMITTED',
    resourceType: RESOURCE_TYPES.PURCHASE_REQUEST,
    resourceId: updated._id,
    description: `Submitted purchase request ${updated.requestNumber} for approval`
  });

  return updated;
}

async function approvePurchaseRequest(actor, requestId, comment = '') {
  const actorDeptId = getId(actor.department);
  if (!actorDeptId) {
    throw new AppError('Manager must be assigned to a department to review requests', 403, 'FORBIDDEN');
  }

  const now = new Date();
  const cleanComment = String(comment || '').trim();

  // Atomic conditional update prevents race conditions and duplicate approvals
  const updated = await populateRequestQuery(
    PurchaseRequest.findOneAndUpdate(
      {
        _id: requestId,
        department: actorDeptId,
        employee: { $ne: actor._id },
        status: REQUEST_STATUS.SUBMITTED
      },
      {
        $set: {
          status: REQUEST_STATUS.APPROVED,
          reviewedBy: actor._id,
          reviewedAt: now,
          reviewComment: cleanComment
        },
        $push: {
          reviewHistory: {
            action: 'APPROVED',
            actor: actor._id,
            actorRole: actor.role,
            comment: cleanComment,
            timestamp: now
          }
        }
      },
      { new: true }
    )
  );

  if (!updated) {
    const existing = await PurchaseRequest.findById(requestId);
    if (!existing) {
      throw new AppError('Purchase request not found', 404, 'REQUEST_NOT_FOUND');
    }
    if (String(existing.department) !== actorDeptId) {
      throw new AppError('Managers can only approve requests from their assigned department', 403, 'FORBIDDEN');
    }
    if (String(existing.employee) === String(actor._id)) {
      throw new AppError('Managers cannot approve their own purchase requests', 403, 'SELF_APPROVAL_FORBIDDEN');
    }
    throw new AppError(
      `Only submitted requests can be approved (current status: ${existing.status})`,
      409,
      'INVALID_STATUS_TRANSITION'
    );
  }

  await logActivity({
    userId: actor._id,
    action: 'REQUEST_APPROVED',
    resourceType: RESOURCE_TYPES.PURCHASE_REQUEST,
    resourceId: updated._id,
    description: `Approved purchase request ${updated.requestNumber}`
  });

  return updated;
}

async function rejectPurchaseRequest(actor, requestId, reason, comment = '') {
  const actorDeptId = getId(actor.department);
  if (!actorDeptId) {
    throw new AppError('Manager must be assigned to a department to review requests', 403, 'FORBIDDEN');
  }

  const cleanReason = String(reason || '').trim();
  if (!cleanReason) {
    throw new AppError('Rejection reason is required', 400, 'VALIDATION_ERROR');
  }
  const cleanComment = String(comment || '').trim();
  const now = new Date();

  const updated = await populateRequestQuery(
    PurchaseRequest.findOneAndUpdate(
      {
        _id: requestId,
        department: actorDeptId,
        employee: { $ne: actor._id },
        status: REQUEST_STATUS.SUBMITTED
      },
      {
        $set: {
          status: REQUEST_STATUS.REJECTED,
          reviewedBy: actor._id,
          reviewedAt: now,
          reviewComment: cleanComment,
          rejectionReason: cleanReason
        },
        $push: {
          reviewHistory: {
            action: 'REJECTED',
            actor: actor._id,
            actorRole: actor.role,
            comment: cleanComment,
            reason: cleanReason,
            timestamp: now
          }
        }
      },
      { new: true }
    )
  );

  if (!updated) {
    const existing = await PurchaseRequest.findById(requestId);
    if (!existing) {
      throw new AppError('Purchase request not found', 404, 'REQUEST_NOT_FOUND');
    }
    if (String(existing.department) !== actorDeptId) {
      throw new AppError('Managers can only reject requests from their assigned department', 403, 'FORBIDDEN');
    }
    if (String(existing.employee) === String(actor._id)) {
      throw new AppError('Managers cannot reject their own purchase requests', 403, 'SELF_APPROVAL_FORBIDDEN');
    }
    throw new AppError(
      `Only submitted requests can be rejected (current status: ${existing.status})`,
      409,
      'INVALID_STATUS_TRANSITION'
    );
  }

  await logActivity({
    userId: actor._id,
    action: 'REQUEST_REJECTED',
    resourceType: RESOURCE_TYPES.PURCHASE_REQUEST,
    resourceId: updated._id,
    description: `Rejected purchase request ${updated.requestNumber}: ${cleanReason}`
  });

  return updated;
}

async function cancelPurchaseRequest(actor, requestId) {
  const existing = await PurchaseRequest.findById(requestId);
  if (!existing) {
    throw new AppError('Purchase request not found', 404, 'REQUEST_NOT_FOUND');
  }

  const isOwner = String(existing.employee) === String(actor._id);
  const isAdmin = actor.role === ROLES.ADMIN;

  if (!isOwner && !isAdmin) {
    throw new AppError('You are not authorized to cancel this purchase request', 403, 'FORBIDDEN');
  }

  const cancellableStatuses = isAdmin
    ? [REQUEST_STATUS.DRAFT, REQUEST_STATUS.SUBMITTED, REQUEST_STATUS.APPROVED]
    : [REQUEST_STATUS.DRAFT, REQUEST_STATUS.SUBMITTED];

  if (!cancellableStatuses.includes(existing.status) || existing.purchaseOrder) {
    throw new AppError(
      `Cannot cancel request in ${existing.status} status`,
      400,
      'INVALID_STATUS_TRANSITION'
    );
  }

  const now = new Date();
  const updated = await populateRequestQuery(
    PurchaseRequest.findOneAndUpdate(
      {
        _id: requestId,
        status: { $in: cancellableStatuses },
        purchaseOrder: null
      },
      {
        $set: { status: REQUEST_STATUS.CANCELLED },
        $push: {
          reviewHistory: {
            action: 'CANCELLED',
            actor: actor._id,
            actorRole: actor.role,
            comment: 'Purchase request cancelled',
            timestamp: now
          }
        }
      },
      { new: true }
    )
  );

  if (!updated) {
    throw new AppError('Request status changed concurrently and could not be cancelled', 409, 'STATE_CONFLICT');
  }

  await logActivity({
    userId: actor._id,
    action: 'REQUEST_CANCELLED',
    resourceType: RESOURCE_TYPES.PURCHASE_REQUEST,
    resourceId: updated._id,
    description: `Cancelled purchase request ${updated.requestNumber}`
  });

  return updated;
}

module.exports = {
  createPurchaseRequest,
  listPurchaseRequests,
  getPurchaseRequestById,
  updateDraftRequest,
  submitPurchaseRequest,
  approvePurchaseRequest,
  rejectPurchaseRequest,
  cancelPurchaseRequest
};
