const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/response');
const { getEnvConfig } = require('../config/env');
const { AUTH_COOKIE_NAME } = require('../middleware/auth');
const { CSRF_COOKIE_NAME, setCsrfCookie, clearCsrfCookie } = require('../middleware/csrf');
const authService = require('../services/authService');
const catalogService = require('../services/catalogService');

function setAuthCookie(res, token, expiresAt) {
  const { cookieSecure, cookieSameSite } = getEnvConfig();
  res.cookie(AUTH_COOKIE_NAME, token, {
    httpOnly: true,
    secure: cookieSecure,
    sameSite: cookieSameSite,
    path: '/',
    expires: expiresAt
  });
}

function clearAuthCookie(res) {
  const { cookieSecure, cookieSameSite } = getEnvConfig();
  res.clearCookie(AUTH_COOKIE_NAME, {
    httpOnly: true,
    secure: cookieSecure,
    sameSite: cookieSameSite,
    path: '/'
  });
}

const register = asyncHandler(async (req, res) => {
  const { name, email, password, departmentId } = req.body;
  const { user, token, expiresAt } = await authService.registerEmployee({
    name,
    email,
    password,
    departmentId,
    userAgent: req.get('user-agent') || '',
    ipAddress: req.ip || ''
  });

  setAuthCookie(res, token, expiresAt);
  setCsrfCookie(res);

  return sendSuccess(res, {
    statusCode: 201,
    message: 'Account registered successfully',
    data: { user }
  });
});

const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;
  const { user, token, expiresAt } = await authService.loginUser({
    email,
    password,
    userAgent: req.get('user-agent') || '',
    ipAddress: req.ip || ''
  });

  setAuthCookie(res, token, expiresAt);
  setCsrfCookie(res);

  return sendSuccess(res, {
    message: 'Signed in successfully',
    data: { user }
  });
});

const logout = asyncHandler(async (req, res) => {
  await authService.logoutUser({
    sessionId: req.authSession?._id,
    userId: req.user?._id
  });

  clearAuthCookie(res);
  clearCsrfCookie(res);

  return sendSuccess(res, {
    message: 'Signed out successfully'
  });
});

const getMe = asyncHandler(async (req, res) => {
  if (!req.cookies?.[CSRF_COOKIE_NAME]) {
    setCsrfCookie(res);
  }
  return sendSuccess(res, {
    message: 'Authenticated user retrieved',
    data: { user: req.user }
  });
});

const changePassword = asyncHandler(async (req, res) => {
  const { currentPassword, newPassword } = req.body;
  const { token, expiresAt } = await authService.changePassword({
    userId: req.user._id,
    currentPassword,
    newPassword,
    userAgent: req.get('user-agent') || '',
    ipAddress: req.ip || ''
  });

  setAuthCookie(res, token, expiresAt);
  setCsrfCookie(res);

  return sendSuccess(res, {
    message: 'Password updated successfully'
  });
});

const listRegistrationDepartments = asyncHandler(async (_req, res) => {
  const departments = await catalogService.listDepartments({ activeOnly: true });
  return sendSuccess(res, {
    message: 'Active departments retrieved',
    data: {
      departments: departments.map((dept) => ({
        _id: dept._id,
        name: dept.name,
        code: dept.code
      }))
    }
  });
});

module.exports = {
  register,
  login,
  logout,
  getMe,
  changePassword,
  listRegistrationDepartments
};
