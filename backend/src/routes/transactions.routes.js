'use strict';

const { Router } = require('express');

const { requireAuth, requireRole } = require('../middleware/auth');
const validate = require('../middleware/validate');
const {
  createTransactionSchema,
  transactionIdParamSchema,
  listTransactionsQuery,
  cancelTransactionBody,
} = require('../validators/transactionValidator');
const transactionController = require('../controllers/transactionController');

const router = Router();

router.use(requireAuth);

router.post(
  '/',
  requireRole('admin', 'cashier'),
  validate({ body: createTransactionSchema }),
  transactionController.createTransaction
);

router.get(
  '/',
  requireRole('admin', 'cashier'),
  validate({ query: listTransactionsQuery }),
  transactionController.listTransactions
);

router.get(
  '/:transactionId/receipt',
  requireRole('admin', 'cashier'),
  validate({ params: transactionIdParamSchema }),
  transactionController.getReceipt
);

router.post(
  '/:transactionId/cancel',
  requireRole('admin'),
  validate({ params: transactionIdParamSchema, body: cancelTransactionBody }),
  transactionController.cancelTransaction
);

router.patch(
  '/:transactionId/cancel',
  requireRole('admin'),
  validate({ params: transactionIdParamSchema, body: cancelTransactionBody }),
  transactionController.cancelTransaction
);

router.get(
  '/:transactionId',
  requireRole('admin', 'cashier'),
  validate({ params: transactionIdParamSchema }),
  transactionController.getTransaction
);

module.exports = router;
