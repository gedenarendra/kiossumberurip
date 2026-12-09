'use strict';

const { Router } = require('express');

const {
  requireAuth,
  requireRole,
} = require('../middleware/auth');
const validate = require('../middleware/validate');
const { updateDiscountRulesSchema } = require('../validators/discountValidator');

const discountRuleController = require('../controllers/discountRuleController');

const router = Router();

router.get(
  '/',
  requireAuth,
  requireRole('admin', 'cashier'),
  discountRuleController.getDiscountRules
);

router.put(
  '/',
  requireAuth,
  requireRole('admin'),
  validate({ body: updateDiscountRulesSchema }),
  discountRuleController.updateDiscountRules
);

router.patch(
  '/',
  requireAuth,
  requireRole('admin'),
  validate({ body: updateDiscountRulesSchema }),
  discountRuleController.updateDiscountRules
);

module.exports = router;
