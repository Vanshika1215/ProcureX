const express = require('express');
const activityController = require('../controllers/activityController');
const { authenticate, authorize } = require('../middleware/auth');
const { ROLES } = require('../utils/constants');

const router = express.Router();

router.use(authenticate);
router.get('/', authorize(ROLES.ADMIN), activityController.listActivityLogs);

module.exports = router;
