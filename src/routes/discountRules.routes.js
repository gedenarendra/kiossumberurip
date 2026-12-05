'use strict';

const { Router } = require('express');

const {
  requireAuth,
  requireRole,
} = require('../middleware/auth');

const discountRuleController = require('../controllers/discountRuleController');

const router = Router();

router.get(
  '/',
  requireAuth,
  requireRole('admin', 'cashier'),
  discountRuleController.getDiscountRules
);

module.exports = router;
