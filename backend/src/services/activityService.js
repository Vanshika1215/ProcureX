const ActivityLog = require('../models/ActivityLog');

function escapeRegex(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

async function logActivity(
  { userId, action, resourceType, resourceId = null, description, metadata = {} },
  session = null
) {
  const payload = {
    user: userId,
    action,
    resourceType,
    resourceId,
    description,
    metadata,
    timestamp: new Date()
  };

  if (session) {
    const [doc] = await ActivityLog.create([payload], { session });
    return doc;
  }
  return ActivityLog.create(payload);
}

async function listActivityLogs({ page = 1, limit = 20, resourceType, userId, search }) {
  const safePage = Math.max(1, parseInt(page, 10) || 1);
  const safeLimit = Math.min(50, Math.max(1, parseInt(limit, 10) || 20));
  const skip = (safePage - 1) * safeLimit;

  const filter = {};
  if (resourceType) {
    filter.resourceType = resourceType;
  }
  if (userId) {
    filter.user = userId;
  }
  if (search && String(search).trim()) {
    const regex = new RegExp(escapeRegex(String(search).trim()), 'i');
    filter.$or = [{ action: regex }, { description: regex }];
  }

  const [items, total] = await Promise.all([
    ActivityLog.find(filter)
      .populate('user', 'name email role')
      .sort({ timestamp: -1 })
      .skip(skip)
      .limit(safeLimit)
      .lean(),
    ActivityLog.countDocuments(filter)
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

module.exports = {
  logActivity,
  listActivityLogs
};
