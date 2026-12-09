'use strict';

const { Router } = require('express');

const { requireAuth, requireRole } = require('../middleware/auth');
const validate = require('../middleware/validate');
const {
  branchIdParam,
  createBranchBody,
  updateBranchBody,
} = require('../validators/masterDataValidator');
const branchController = require('../controllers/branchController');

const router = Router();

router.get(
  '/',
  requireAuth,
  requireRole('admin', 'cashier'),
  branchController.listBranches
);

router.post(
  '/',
  requireAuth,
  requireRole('admin'),
  validate({ body: createBranchBody }),
  branchController.createBranch
);

router.patch(
  '/:branchId',
  requireAuth,
  requireRole('admin'),
  validate({ params: branchIdParam, body: updateBranchBody }),
  branchController.updateBranch
);

module.exports = router;
