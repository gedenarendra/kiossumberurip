'use strict';

const { Router } = require('express');
const multer = require('multer');

const { requireAuth, requireRole } = require('../middleware/auth');
const validate = require('../middleware/validate');
const {
  createTransactionSchema,
  transactionIdParamSchema,
  listTransactionsQuery,
  cancelTransactionBody,
} = require('../validators/transactionValidator');
const transactionController = require('../controllers/transactionController');
const salesImportController = require('../controllers/salesImportController');

const XLSX_MIMES = new Set([
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/octet-stream',
]);

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter(_req, file, cb) {
    const nameOk = String(file?.originalname || '').toLowerCase().endsWith('.xlsx');
    const mimeOk = XLSX_MIMES.has(file?.mimetype);
    if (!nameOk || !mimeOk) {
      const err = new Error('Format file harus .xlsx');
      err.status = 400;
      err.code = 'INVALID_FILE_TYPE';
      return cb(err);
    }
    return cb(null, true);
  },
});

const router = Router();

router.use(requireAuth);

router.get(
  '/import/template',
  requireRole('admin'),
  salesImportController.downloadTemplate
);

router.post(
  '/import/preview',
  requireRole('admin'),
  upload.single('file'),
  salesImportController.previewImport
);

router.post(
  '/import/confirm',
  requireRole('admin'),
  salesImportController.confirmImport
);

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
