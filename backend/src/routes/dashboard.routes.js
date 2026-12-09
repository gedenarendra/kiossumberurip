'use strict';

const { Router } = require('express');

const {
  requireAuth,
  requireRole,
} = require('../middleware/auth');

const dashboardController = require('../controllers/dashboardController');

const router = Router();

// Semua endpoint dasbor: hanya pemilik (role admin di sistem ini).
router.use(requireAuth, requireRole('admin'));

router.get('/analytics', require('./analytics'));
router.get('/summary', dashboardController.getSummary);
router.get(
  '/restock-recommendations',
  dashboardController.getRestockRecommendations
);
router.get('/demand-forecast', dashboardController.getDemandForecast);

module.exports = router;
