const mongoose = require('mongoose');
const User = require('../models/User');
const Supplier = require('../models/Supplier');
const PurchaseRequest = require('../models/PurchaseRequest');
const PurchaseOrder = require('../models/PurchaseOrder');
const ActivityLog = require('../models/ActivityLog');
const { ROLES, REQUEST_STATUS, ORDER_STATUS } = require('../utils/constants');

function getObjectId(ref) {
  if (!ref) return null;
  const raw = ref._id ? String(ref._id) : String(ref);
  return mongoose.Types.ObjectId.isValid(raw) ? new mongoose.Types.ObjectId(raw) : null;
}

function buildRequestScopeMatch(actor) {
  if (actor.role === ROLES.EMPLOYEE) {
    return { employee: actor._id };
  }
  if (actor.role === ROLES.MANAGER) {
    const deptObjId = getObjectId(actor.department);
    return deptObjId ? { department: deptObjId } : { _id: null };
  }
  return {};
}

function buildOrderScopeMatch(actor, ownedRequestIds = null) {
  if (actor.role === ROLES.EMPLOYEE) {
    return { purchaseRequest: { $in: ownedRequestIds || [] } };
  }
  if (actor.role === ROLES.MANAGER) {
    const deptObjId = getObjectId(actor.department);
    return deptObjId ? { department: deptObjId } : { _id: null };
  }
  return {};
}

async function getSpendingBreakdown(reqMatch, orderMatch) {
  const [reqTotals, orderTotals] = await Promise.all([
    PurchaseRequest.aggregate([
      { $match: reqMatch },
      {
        $group: {
          _id: '$status',
          totalPaise: { $sum: '$estimatedTotalPaise' },
          count: { $sum: 1 }
        }
      }
    ]),
    PurchaseOrder.aggregate([
      { $match: orderMatch },
      {
        $group: {
          _id: '$status',
          totalPaise: { $sum: '$totalAmountPaise' },
          count: { $sum: 1 }
        }
      }
    ])
  ]);

  const reqByStatus = {};
  for (const row of reqTotals) {
    reqByStatus[row._id] = row;
  }

  const orderByStatus = {};
  for (const row of orderTotals) {
    orderByStatus[row._id] = row;
  }

  // Distinguish estimated (submitted/draft/approved/ordered/completed), approved, ordered, and delivered spending
  const estimatedPendingPaise =
    (reqByStatus[REQUEST_STATUS.SUBMITTED]?.totalPaise || 0) +
    (reqByStatus[REQUEST_STATUS.DRAFT]?.totalPaise || 0);
  const approvedAwaitingOrderPaise = reqByStatus[REQUEST_STATUS.APPROVED]?.totalPaise || 0;

  const activeOrderStatuses = [
    ORDER_STATUS.CREATED,
    ORDER_STATUS.SENT,
    ORDER_STATUS.CONFIRMED,
    ORDER_STATUS.SHIPPED
  ];
  const orderedActivePaise = activeOrderStatuses.reduce(
    (sum, st) => sum + (orderByStatus[st]?.totalPaise || 0),
    0
  );
  const deliveredPaise = orderByStatus[ORDER_STATUS.DELIVERED]?.totalPaise || 0;
  const totalCommittedProcurementPaise = orderedActivePaise + deliveredPaise;

  return {
    estimatedPendingPaise,
    approvedAwaitingOrderPaise,
    orderedActivePaise,
    deliveredPaise,
    totalCommittedProcurementPaise
  };
}

async function getDashboardSummary(actor) {
  const reqMatch = buildRequestScopeMatch(actor);
  let ownedRequestIds = null;
  if (actor.role === ROLES.EMPLOYEE) {
    ownedRequestIds = await PurchaseRequest.find({ employee: actor._id }).distinct('_id');
  }
  const orderMatch = buildOrderScopeMatch(actor, ownedRequestIds);

  const [statusCountsRaw, spending, recentRequests, recentOrders] = await Promise.all([
    PurchaseRequest.aggregate([
      { $match: reqMatch },
      { $group: { _id: '$status', count: { $sum: 1 } } }
    ]),
    getSpendingBreakdown(reqMatch, orderMatch),
    PurchaseRequest.find(reqMatch)
      .populate('employee', 'name email')
      .populate('department', 'name code')
      .sort({ createdAt: -1 })
      .limit(5)
      .lean(),
    PurchaseOrder.find(orderMatch)
      .populate('supplier', 'name code')
      .populate('department', 'name code')
      .sort({ createdAt: -1 })
      .limit(5)
      .lean()
  ]);

  const counts = {};
  let totalRequests = 0;
  for (const item of statusCountsRaw) {
    counts[item._id] = item.count;
    totalRequests += item.count;
  }

  const baseSummary = {
    role: actor.role,
    totalRequests,
    draftRequests: counts[REQUEST_STATUS.DRAFT] || 0,
    pendingRequests: counts[REQUEST_STATUS.SUBMITTED] || 0,
    approvedRequests: counts[REQUEST_STATUS.APPROVED] || 0,
    rejectedRequests: counts[REQUEST_STATUS.REJECTED] || 0,
    orderedRequests: counts[REQUEST_STATUS.ORDERED] || 0,
    completedRequests: counts[REQUEST_STATUS.COMPLETED] || 0,
    cancelledRequests: counts[REQUEST_STATUS.CANCELLED] || 0,
    spending,
    recentRequests,
    recentOrders
  };

  if (actor.role === ROLES.MANAGER) {
    const priorityQueue = await PurchaseRequest.find({
      ...reqMatch,
      status: REQUEST_STATUS.SUBMITTED
    })
      .populate('employee', 'name email')
      .populate('department', 'name code')
      .sort({ requiredDate: 1, createdAt: 1 })
      .limit(6)
      .lean();

    baseSummary.priorityQueue = priorityQueue;
  }

  if (actor.role === ROLES.ADMIN) {
    const [totalUsers, activeUsers, activeSuppliers, activeOrders, totalOrders] = await Promise.all([
      User.countDocuments({}),
      User.countDocuments({ isActive: true }),
      Supplier.countDocuments({ isActive: true }),
      PurchaseOrder.countDocuments({
        status: { $in: [ORDER_STATUS.CREATED, ORDER_STATUS.SENT, ORDER_STATUS.CONFIRMED, ORDER_STATUS.SHIPPED] }
      }),
      PurchaseOrder.countDocuments({})
    ]);

    baseSummary.totalUsers = totalUsers;
    baseSummary.activeUsers = activeUsers;
    baseSummary.activeSuppliers = activeSuppliers;
    baseSummary.activeOrders = activeOrders;
    baseSummary.totalOrders = totalOrders;
  }

  return baseSummary;
}

async function getSpendingAnalytics(actor) {
  const reqMatch = buildRequestScopeMatch(actor);
  let ownedRequestIds = null;
  if (actor.role === ROLES.EMPLOYEE) {
    ownedRequestIds = await PurchaseRequest.find({ employee: actor._id }).distinct('_id');
  }
  const orderMatch = buildOrderScopeMatch(actor, ownedRequestIds);

  const sixMonthsAgo = new Date();
  sixMonthsAgo.setUTCMonth(sixMonthsAgo.getUTCMonth() - 5);
  sixMonthsAgo.setUTCDate(1);
  sixMonthsAgo.setUTCHours(0, 0, 0, 0);

  const [monthlyOrders, monthlyRequests, departmentSpending] = await Promise.all([
    PurchaseOrder.aggregate([
      {
        $match: {
          ...orderMatch,
          status: { $ne: ORDER_STATUS.CANCELLED },
          orderDate: { $gte: sixMonthsAgo }
        }
      },
      {
        $group: {
          _id: {
            year: { $year: '$orderDate' },
            month: { $month: '$orderDate' }
          },
          orderedPaise: {
            $sum: {
              $cond: [{ $ne: ['$status', ORDER_STATUS.DELIVERED] }, '$totalAmountPaise', 0]
            }
          },
          deliveredPaise: {
            $sum: {
              $cond: [{ $eq: ['$status', ORDER_STATUS.DELIVERED] }, '$totalAmountPaise', 0]
            }
          },
          totalPaise: { $sum: '$totalAmountPaise' },
          orderCount: { $sum: 1 }
        }
      },
      { $sort: { '_id.year': 1, '_id.month': 1 } }
    ]),
    PurchaseRequest.aggregate([
      {
        $match: {
          ...reqMatch,
          status: { $nin: [REQUEST_STATUS.CANCELLED, REQUEST_STATUS.REJECTED] },
          createdAt: { $gte: sixMonthsAgo }
        }
      },
      {
        $group: {
          _id: {
            year: { $year: '$createdAt' },
            month: { $month: '$createdAt' }
          },
          estimatedPaise: { $sum: '$estimatedTotalPaise' },
          requestCount: { $sum: 1 }
        }
      },
      { $sort: { '_id.year': 1, '_id.month': 1 } }
    ]),
    actor.role === ROLES.ADMIN
      ? PurchaseOrder.aggregate([
          { $match: { status: { $ne: ORDER_STATUS.CANCELLED } } },
          {
            $group: {
              _id: '$department',
              totalPaise: { $sum: '$totalAmountPaise' },
              deliveredPaise: {
                $sum: {
                  $cond: [{ $eq: ['$status', ORDER_STATUS.DELIVERED] }, '$totalAmountPaise', 0]
                }
              },
              orderCount: { $sum: 1 }
            }
          },
          {
            $lookup: {
              from: 'departments',
              localField: '_id',
              foreignField: '_id',
              as: 'dept'
            }
          },
          { $unwind: { path: '$dept', preserveNullAndEmptyArrays: true } },
          {
            $project: {
              departmentId: '$_id',
              departmentName: { $ifNull: ['$dept.name', 'Unassigned'] },
              departmentCode: { $ifNull: ['$dept.code', 'N/A'] },
              totalPaise: 1,
              deliveredPaise: 1,
              orderCount: 1
            }
          },
          { $sort: { totalPaise: -1 } }
        ])
      : Promise.resolve([])
  ]);

  const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const monthMap = new Map();

  for (let i = 0; i < 6; i += 1) {
    const d = new Date(Date.UTC(sixMonthsAgo.getUTCFullYear(), sixMonthsAgo.getUTCMonth() + i, 1));
    const y = d.getUTCFullYear();
    const m = d.getUTCMonth() + 1;
    const key = `${y}-${m}`;
    monthMap.set(key, {
      key,
      label: `${monthNames[m - 1]} ${y}`,
      estimatedPaise: 0,
      orderedPaise: 0,
      deliveredPaise: 0,
      totalCommittedPaise: 0,
      requestCount: 0,
      orderCount: 0
    });
  }

  for (const row of monthlyRequests) {
    const key = `${row._id.year}-${row._id.month}`;
    if (monthMap.has(key)) {
      const entry = monthMap.get(key);
      entry.estimatedPaise = row.estimatedPaise;
      entry.requestCount = row.requestCount;
    }
  }

  for (const row of monthlyOrders) {
    const key = `${row._id.year}-${row._id.month}`;
    if (monthMap.has(key)) {
      const entry = monthMap.get(key);
      entry.orderedPaise = row.orderedPaise;
      entry.deliveredPaise = row.deliveredPaise;
      entry.totalCommittedPaise = row.totalPaise;
      entry.orderCount = row.orderCount;
    }
  }

  return {
    monthly: Array.from(monthMap.values()),
    byDepartment: departmentSpending
  };
}

async function getRequestStatusDistribution(actor) {
  const reqMatch = buildRequestScopeMatch(actor);
  const rows = await PurchaseRequest.aggregate([
    { $match: reqMatch },
    {
      $group: {
        _id: '$status',
        count: { $sum: 1 },
        totalPaise: { $sum: '$estimatedTotalPaise' }
      }
    }
  ]);

  const byStatus = new Map(rows.map((r) => [r._id, r]));
  return Object.values(REQUEST_STATUS).map((status) => ({
    status,
    count: byStatus.get(status)?.count || 0,
    totalPaise: byStatus.get(status)?.totalPaise || 0
  }));
}

async function getRecentActivity(actor) {
  if (actor.role === ROLES.ADMIN) {
    return ActivityLog.find({})
      .populate('user', 'name email role')
      .sort({ timestamp: -1 })
      .limit(10)
      .lean();
  }

  if (actor.role === ROLES.MANAGER) {
    const deptObjId = getObjectId(actor.department);
    const deptUserIds = deptObjId ? await User.find({ department: deptObjId }).distinct('_id') : [actor._id];
    return ActivityLog.find({ user: { $in: deptUserIds } })
      .populate('user', 'name email role')
      .sort({ timestamp: -1 })
      .limit(10)
      .lean();
  }

  return ActivityLog.find({ user: actor._id })
    .populate('user', 'name email role')
    .sort({ timestamp: -1 })
    .limit(10)
    .lean();
}

module.exports = {
  getDashboardSummary,
  getSpendingAnalytics,
  getRequestStatusDistribution,
  getRecentActivity
};
