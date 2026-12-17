const express = require('express');
const dashboardController = require('../controllers/dashboardController');
const { authenticate } = require('../middleware/auth');

const router = express.Router();

router.use(authenticate);

router.get('/summary', dashboardController.getDashboardSummary);
router.get('/analytics', dashboardController.getSpendingAnalytics);
router.get('/status-distribution', dashboardController.getRequestStatusDistribution);
router.get('/recent-activity', dashboardController.getRecentActivity);

module.exports = router;
