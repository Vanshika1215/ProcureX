const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/response');
const dashboardService = require('../services/dashboardService');

const getDashboardSummary = asyncHandler(async (req, res) => {
  const summary = await dashboardService.getDashboardSummary(req.user);
  return sendSuccess(res, {
    message: 'Dashboard summary retrieved successfully',
    data: { summary }
  });
});

const getSpendingAnalytics = asyncHandler(async (req, res) => {
  const analytics = await dashboardService.getSpendingAnalytics(req.user);
  return sendSuccess(res, {
    message: 'Spending analytics retrieved successfully',
    data: { analytics }
  });
});

const getRequestStatusDistribution = asyncHandler(async (req, res) => {
  const distribution = await dashboardService.getRequestStatusDistribution(req.user);
  return sendSuccess(res, {
    message: 'Request status distribution retrieved successfully',
    data: { distribution }
  });
});

const getRecentActivity = asyncHandler(async (req, res) => {
  const activities = await dashboardService.getRecentActivity(req.user);
  return sendSuccess(res, {
    message: 'Recent activity retrieved successfully',
    data: { activities }
  });
});

module.exports = {
  getDashboardSummary,
  getSpendingAnalytics,
  getRequestStatusDistribution,
  getRecentActivity
};
