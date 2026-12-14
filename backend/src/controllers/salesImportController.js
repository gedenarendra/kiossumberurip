'use strict';

const salesImportService = require('../services/salesImportService');
const { runIdempotent } = require('../services/idempotencyService');
const { success } = require('../utils/response');

async function downloadTemplate(req, res, next) {
  try {
    const buffer = await salesImportService.generateTemplateWorkbook();
    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    );
    res.setHeader(
      'Content-Disposition',
      'attachment; filename="template_import_penjualan.xlsx"'
    );
    return res.send(Buffer.from(buffer));
  } catch (error) {
    return next(error);
  }
}

async function previewImport(req, res, next) {
  try {
    if (!req.file || !req.file.buffer) {
      return res.status(400).json({
        success: false,
        error: {
          code: 'FILE_REQUIRED',
          message: 'Silakan unggah file Excel (.xlsx) terlebih dahulu.',
        },
      });
    }

    const rawDeduct = req.body?.deductStock;
    const deductStock =
      rawDeduct === undefined
        ? true
        : String(rawDeduct).toLowerCase() !== 'false' && rawDeduct !== '0';

    const result = await salesImportService.previewSalesImport({
      buffer: req.file.buffer,
      deductStock,
    });

    return success(res, result, {
      meta: { data_source: 'excel_preview' },
    });
  } catch (error) {
    return next(error);
  }
}

async function confirmImport(req, res, next) {
  try {
    const { rows, deductStock = true } = req.body || {};
    const idempotencyKey = req.get('idempotency-key') || null;
    const { status, body: payload } = await runIdempotent({
      scope: 'import_confirm',
      userId: req.user?.sub,
      key: idempotencyKey,
      execute: async () => {
        const result = await salesImportService.confirmSalesImport({
          rows,
          deductStock: Boolean(deductStock),
          user: req.user,
        });

        return {
          status: 201,
          body: {
            success: true,
            data: result,
            meta: { data_source: 'database' },
          },
        };
      },
    });

    return res.status(status).json(payload);
  } catch (error) {
    return next(error);
  }
}

module.exports = {
  downloadTemplate,
  previewImport,
  confirmImport,
};
