const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/response');
const userService = require('../services/userService');

const listUsers = asyncHandler(async (req, res) => {
  const { items, meta } = await userService.listUsers(req.query);
  return sendSuccess(res, {
    message: 'Users retrieved successfully',
    data: { users: items },
    meta
  });
});

const getUserById = asyncHandler(async (req, res) => {
  const user = await userService.getUserById(req.params.id);
  return sendSuccess(res, {
    message: 'User retrieved successfully',
    data: { user }
  });
});

const updateOwnProfile = asyncHandler(async (req, res) => {
  const user = await userService.updateOwnProfile(req.user._id, req.body);
  return sendSuccess(res, {
    message: 'Profile updated successfully',
    data: { user }
  });
});

const updateUserRole = asyncHandler(async (req, res) => {
  const user = await userService.updateUserRole(req.params.id, req.body.role, req.user._id);
  return sendSuccess(res, {
    message: 'User role updated successfully',
    data: { user }
  });
});

const updateUserStatus = asyncHandler(async (req, res) => {
  const user = await userService.updateUserStatus(req.params.id, req.body.isActive, req.user._id);
  return sendSuccess(res, {
    message: 'User status updated successfully',
    data: { user }
  });
});

const updateUserDepartment = asyncHandler(async (req, res) => {
  const user = await userService.updateUserDepartment(req.params.id, req.body.departmentId, req.user._id);
  return sendSuccess(res, {
    message: 'User department updated successfully',
    data: { user }
  });
});

module.exports = {
  listUsers,
  getUserById,
  updateOwnProfile,
  updateUserRole,
  updateUserStatus,
  updateUserDepartment
};
