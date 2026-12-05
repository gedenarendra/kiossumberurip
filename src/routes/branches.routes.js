
'use strict';

const { Router } = require('express');

const { requireAuth, requireRole } = require('../middleware/auth');
const branchController = require('../controllers/branchController');

const router = Router();

router.get(
  '/',
  requireAuth,
  requireRole('admin', 'cashier'),
  branchController.listBranches
);

module.exports = router;
