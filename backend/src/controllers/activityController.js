const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/response');
const activityService = require('../services/activityService');

const listActivityLogs = asyncHandler(async (req, res) => {
  const { items, meta } = await activityService.listActivityLogs(req.query);
  return sendSuccess(res, {
    message: 'Activity logs retrieved successfully',
    data: { logs: items },
    meta
  });
});

module.exports = {
  listActivityLogs
};
