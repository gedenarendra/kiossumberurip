'use strict';

const { Router } = require('express');

const {
  requireAuth,
  requireRole,
} = require('../middleware/auth');

const validate = require('../middleware/validate');
const {
  listProductsQuery,
  productIdParam,
  createProductBody,
  updateProductBody,
} = require('../validators/masterDataValidator');
const productController = require('../controllers/productController');

const router = Router();

router.use(requireAuth);

router.get(
  '/',
  requireRole('admin', 'cashier'),
  validate({ query: listProductsQuery }),
  productController.listProducts
);

router.post(
  '/',
  requireRole('admin'),
  validate({ body: createProductBody }),
  productController.createProduct
);

/** Harga modal — tidak untuk kasir (kontrak handoff). */
router.get(
  '/costs',
  requireRole('admin'),
  productController.listProductCosts
);

router.patch(
  '/:productId',
  requireRole('admin'),
  validate({ params: productIdParam, body: updateProductBody }),
  productController.updateProduct
);

module.exports = router;
