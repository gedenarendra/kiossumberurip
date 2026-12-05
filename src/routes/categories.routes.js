
'use strict';

const { Router } = require('express');

const { requireAuth, requireRole } = require('../middleware/auth');
const categoryController = require('../controllers/categoryController');

const router = Router();

router.get(
  '/',
  requireAuth,
  requireRole('admin', 'cashier'),
  categoryController.listCategories
);

module.exports = router;
