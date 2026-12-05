
'use strict';

const { Router } = require('express');

const validate = require('../middleware/validate');
const { requireAuth, requireRole } = require('../middleware/auth');
const { listCustomersQuery } = require('../validators/masterDataValidator');
const customerController = require('../controllers/customerController');

const router = Router();

router.get(
  '/',
  requireAuth,
  requireRole('admin', 'cashier'),
  validate({ query: listCustomersQuery }),
  customerController.listCustomers
);

module.exports = router;
