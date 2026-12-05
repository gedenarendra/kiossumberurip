
'use strict';

const { Router } = require('express');

const validate = require('../middleware/validate');
const { requireAuth, requireRole } = require('../middleware/auth');
const { listWithSearchQuery } = require('../validators/masterDataValidator');
const serviceController = require('../controllers/serviceController');

const router = Router();

router.get(
  '/',
  requireAuth,
  requireRole('admin', 'cashier'),
  validate({ query: listWithSearchQuery }),
  serviceController.listServices
);

module.exports = router;
