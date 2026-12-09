'use strict';

const { Router } = require('express');

const { requireAuth, requireRole } = require('../middleware/auth');
const validate = require('../middleware/validate');
const {
  listInventoryQuery,
  adjustInventoryBody,
} = require('../validators/masterDataValidator');
const inventoryController = require('../controllers/inventoryController');

const router = Router();

router.get(
  '/',
  requireAuth,
  requireRole('admin', 'cashier'),
  validate({ query: listInventoryQuery }),
  inventoryController.listInventory
);

router.post(
  '/adjust',
  requireAuth,
  requireRole('admin'),
  validate({ body: adjustInventoryBody }),
  inventoryController.adjustInventory
);

module.exports = router;
