const express = require('express');
const { getDBStatus } = require('../config/db');

const authRoutes = require('./authRoutes');
const userRoutes = require('./userRoutes');
const departmentRoutes = require('./departmentRoutes');
const categoryRoutes = require('./categoryRoutes');
const supplierRoutes = require('./supplierRoutes');
const requestRoutes = require('./requestRoutes');
const orderRoutes = require('./orderRoutes');
const dashboardRoutes = require('./dashboardRoutes');
const activityRoutes = require('./activityRoutes');

const router = express.Router();

router.get('/health', (_req, res) => {
  const database = getDBStatus();
  const isHealthy = database === 'connected';
  return res.status(isHealthy ? 200 : 503).json({
    success: isHealthy,
    message: isHealthy ? 'ProcureX API is healthy' : 'ProcureX API database disconnected',
    data: {
      status: isHealthy ? 'ok' : 'degraded',
      service: 'procurex-api',
      database,
      timestamp: new Date().toISOString()
    }
  });
});

router.use('/auth', authRoutes);
router.use('/users', userRoutes);
router.use('/departments', departmentRoutes);
router.use('/categories', categoryRoutes);
router.use('/suppliers', supplierRoutes);
router.use('/requests', requestRoutes);
router.use('/orders', orderRoutes);
router.use('/dashboard', dashboardRoutes);
router.use('/activity-logs', activityRoutes);

module.exports = router;
