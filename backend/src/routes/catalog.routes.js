'use strict';

const { Router } = require('express');

const { requireAuth, requireRole } = require('../middleware/auth');
const validate = require('../middleware/validate');
const { catalogBootstrapQuery } = require('../validators/masterDataValidator');
const catalogController = require('../controllers/catalogController');

const router = Router();

router.get(
  '/bootstrap',
  requireAuth,
  requireRole('admin', 'cashier'),
  validate({ query: catalogBootstrapQuery }),
  catalogController.getBootstrap
);

module.exports = router;
