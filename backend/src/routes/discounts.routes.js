'use strict';

const { Router } = require('express');

const { requireAuth, requireRole } = require('../middleware/auth');
const validate = require('../middleware/validate');
const { calculateDiscountSchema } = require('../validators/discountValidator');
const discountController = require('../controllers/discountController');

const router = Router();

router.use(requireAuth);

router.post(
  '/calculate',
  requireRole('admin', 'cashier'),
  validate({ body: calculateDiscountSchema }),
  discountController.calculateDiscounts
);

module.exports = router;
