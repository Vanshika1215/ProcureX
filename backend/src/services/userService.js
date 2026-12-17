const User = require('../models/User');
const Session = require('../models/Session');
const Department = require('../models/Department');
const AppError = require('../utils/AppError');
const { ROLES, RESOURCE_TYPES } = require('../utils/constants');
const { logActivity } = require('./activityService');

function escapeRegex(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

async function listUsers({ page = 1, limit = 20, search, role, isActive, department }) {
  const safePage = Math.max(1, parseInt(page, 10) || 1);
  const safeLimit = Math.min(50, Math.max(1, parseInt(limit, 10) || 20));
  const skip = (safePage - 1) * safeLimit;

  const filter = {};
  if (role && Object.values(ROLES).includes(role)) {
    filter.role = role;
  }
  if (isActive === 'true' || isActive === true) {
    filter.isActive = true;
  } else if (isActive === 'false' || isActive === false) {
    filter.isActive = false;
  }
  if (department) {
    filter.department = department;
  }
  if (search && String(search).trim()) {
    const regex = new RegExp(escapeRegex(String(search).trim()), 'i');
    filter.$or = [{ name: regex }, { email: regex }];
  }

  const [items, total] = await Promise.all([
    User.find(filter)
      .populate('department', 'name code isActive')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(safeLimit),
    User.countDocuments(filter)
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

async function getUserById(userId) {
  const user = await User.findById(userId).populate('department', 'name code isActive');
  if (!user) {
    throw new AppError('User not found', 404, 'USER_NOT_FOUND');
  }
  return user;
}

async function updateOwnProfile(userId, { name }) {
  const user = await User.findByIdAndUpdate(
    userId,
    { $set: { name: String(name).trim() } },
    { new: true, runValidators: true }
  ).populate('department', 'name code isActive');

  if (!user) {
    throw new AppError('User not found', 404, 'USER_NOT_FOUND');
  }

  await logActivity({
    userId,
    action: 'PROFILE_UPDATED',
    resourceType: RESOURCE_TYPES.USER,
    resourceId: user._id,
    description: `${user.name} updated profile details`
  });

  return user;
}

async function ensureAnotherActiveAdminExists(excludedUserId) {
  const count = await User.countDocuments({
    _id: { $ne: excludedUserId },
    role: ROLES.ADMIN,
    isActive: true
  });
  return count > 0;
}

async function updateUserRole(targetUserId, newRole, actorId) {
  const targetUser = await User.findById(targetUserId);
  if (!targetUser) {
    throw new AppError('User not found', 404, 'USER_NOT_FOUND');
  }

  if (targetUser.role === ROLES.ADMIN && newRole !== ROLES.ADMIN) {
    const hasBackupAdmin = await ensureAnotherActiveAdminExists(targetUser._id);
    if (!hasBackupAdmin) {
      throw new AppError('Cannot demote the last active administrator', 400, 'LAST_ADMIN_PROTECTION');
    }
  }

  const previousRole = targetUser.role;
  targetUser.role = newRole;
  targetUser.tokenVersion += 1;
  await targetUser.save();
  await Session.updateMany({ user: targetUser._id, isRevoked: false }, { $set: { isRevoked: true } });

  await logActivity({
    userId: actorId,
    action: 'USER_ROLE_UPDATED',
    resourceType: RESOURCE_TYPES.USER,
    resourceId: targetUser._id,
    description: `Changed role for ${targetUser.email} from ${previousRole} to ${newRole}`,
    metadata: { previousRole, newRole }
  });

  return User.findById(targetUser._id).populate('department', 'name code isActive');
}

async function updateUserStatus(targetUserId, isActive, actorId) {
  const targetUser = await User.findById(targetUserId);
  if (!targetUser) {
    throw new AppError('User not found', 404, 'USER_NOT_FOUND');
  }

  if (targetUser.role === ROLES.ADMIN && isActive === false) {
    const hasBackupAdmin = await ensureAnotherActiveAdminExists(targetUser._id);
    if (!hasBackupAdmin) {
      throw new AppError('Cannot deactivate the last active administrator', 400, 'LAST_ADMIN_PROTECTION');
    }
  }

  targetUser.isActive = Boolean(isActive);
  if (!isActive) {
    targetUser.tokenVersion += 1;
    await Session.updateMany({ user: targetUser._id, isRevoked: false }, { $set: { isRevoked: true } });
  }
  await targetUser.save();

  await logActivity({
    userId: actorId,
    action: isActive ? 'USER_ACTIVATED' : 'USER_DEACTIVATED',
    resourceType: RESOURCE_TYPES.USER,
    resourceId: targetUser._id,
    description: `${isActive ? 'Activated' : 'Deactivated'} user account ${targetUser.email}`
  });

  return User.findById(targetUser._id).populate('department', 'name code isActive');
}

async function updateUserDepartment(targetUserId, departmentId, actorId) {
  const targetUser = await User.findById(targetUserId);
  if (!targetUser) {
    throw new AppError('User not found', 404, 'USER_NOT_FOUND');
  }

  let resolvedDeptId = null;
  let deptName = 'Unassigned';
  if (departmentId) {
    const dept = await Department.findById(departmentId);
    if (!dept || !dept.isActive) {
      throw new AppError('Department not found or inactive', 400, 'INVALID_DEPARTMENT');
    }
    resolvedDeptId = dept._id;
    deptName = dept.name;
  }

  targetUser.department = resolvedDeptId;
  await targetUser.save();

  await logActivity({
    userId: actorId,
    action: 'USER_DEPARTMENT_UPDATED',
    resourceType: RESOURCE_TYPES.USER,
    resourceId: targetUser._id,
    description: `Assigned ${targetUser.email} to department ${deptName}`
  });

  return User.findById(targetUser._id).populate('department', 'name code isActive');
}

module.exports = {
  listUsers,
  getUserById,
  updateOwnProfile,
  updateUserRole,
  updateUserStatus,
  updateUserDepartment
};
