'use strict';

const { Router } = require('express');

const {
  requireAuth,
  requireRole,
} = require('../middleware/auth');

const validate = require('../middleware/validate');
const { listProductsQuery } = require('../validators/masterDataValidator');
const productController = require('../controllers/productController');

const router = Router();

router.use(requireAuth);

router.get(
  '/',
  requireRole('admin', 'cashier'),
  validate({ query: listProductsQuery }),
  productController.listProducts
);

/** Harga modal — tidak untuk kasir (kontrak handoff). */
router.get(
  '/costs',
  requireRole('admin'),
  productController.listProductCosts
);

module.exports = router;
