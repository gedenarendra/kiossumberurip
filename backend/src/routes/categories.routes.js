'use strict';

const { Router } = require('express');

const { requireAuth, requireRole } = require('../middleware/auth');
const validate = require('../middleware/validate');
const {
  categoryNameParam,
  createCategoryBody,
  updateCategoryBody,
} = require('../validators/masterDataValidator');
const categoryController = require('../controllers/categoryController');

const router = Router();

router.get(
  '/',
  requireAuth,
  requireRole('admin', 'cashier'),
  categoryController.listCategories
);

router.post(
  '/',
  requireAuth,
  requireRole('admin'),
  validate({ body: createCategoryBody }),
  categoryController.createCategory
);

router.patch(
  '/:categoryName',
  requireAuth,
  requireRole('admin'),
  validate({ params: categoryNameParam, body: updateCategoryBody }),
  categoryController.updateCategory
);

module.exports = router;
