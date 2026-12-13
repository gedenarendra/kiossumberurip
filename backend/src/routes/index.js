'use strict';

const { Router } = require('express');

const pool = require('../db/pool');
const { success } = require('../utils/response');

const authRoutes = require('./auth.routes');
const dashboardRoutes = require('./dashboard.routes');
const productsRoutes = require('./products.routes');
const discountRulesRoutes = require('./discountRules.routes');
const discountsRoutes = require('./discounts.routes');
const branchesRoutes = require('./branches.routes');
const customersRoutes = require('./customers.routes');
const categoriesRoutes = require('./categories.routes');
const servicesRoutes = require('./services.routes');
const inventoryRoutes = require('./inventory.routes');
const catalogRoutes = require('./catalog.routes');
const transactionsRoutes = require('./transactions.routes');
const restockDraftsRoutes = require('./restock-drafts.routes');
const conversationsRoutes = require('./conversations.routes');
const internalAiRoutes = require('./internalAi.routes');
const {
  requireAuth,
  requireRole,
} = require('../middleware/auth');
const dashboardController = require('../controllers/dashboardController');

const router = Router();

// Health check.
router.get('/health', async (req, res, next) => {
  try {
    const result = await pool.query(
      `SELECT
         NOW() AS server_time,
         COUNT(*) AS products
       FROM products`
    );

    return success(res, {
      status: 'ok',
      database: 'connected',
      server_time: result.rows[0].server_time,
      products: Number(result.rows[0].products),
    });
  } catch (error) {
    next(error);
  }
});

// Route autentikasi.
router.use('/auth', authRoutes);

// Data handoff DS + operasional (kontrak for_fullstack).
router.use('/dashboard', dashboardRoutes);
router.use('/products', productsRoutes);
router.use('/discount-rules', discountRulesRoutes);
router.use('/discounts', discountsRoutes);
router.use('/branches', branchesRoutes);
router.use('/customers', customersRoutes);
router.use('/categories', categoriesRoutes);
router.use('/services', servicesRoutes);
router.use('/inventory', inventoryRoutes);
router.use('/catalog', catalogRoutes);
router.use('/transactions', transactionsRoutes);
router.use('/restock-drafts', restockDraftsRoutes);
router.use('/conversations', conversationsRoutes);
router.use('/internal/ai', internalAiRoutes);

// Alias path sesuai kontrak DS (selain /dashboard/...).
router.get(
  '/restock-recommendations',
  requireAuth,
  requireRole('admin'),
  dashboardController.getRestockRecommendations
);
router.get(
  '/demand-forecast',
  requireAuth,
  requireRole('admin'),
  dashboardController.getDemandForecast
);

// Endpoint khusus admin untuk pengujian role.
router.get(
  '/admin-only',
  requireAuth,
  requireRole('admin'),
  (req, res) => {
    return success(res, {
      message: `Halo admin ${req.user.username}`,
      role: req.user.role,
    });
  }
);

module.exports = router;
