'use strict';

const env = require('../config/env');

// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, next) {
  let status = err.status || err.statusCode || 500;
  let code = err.code || 'INTERNAL_ERROR';
  let message = err.message || 'Terjadi kesalahan internal';
  let details = err.details;

  if (err.name === 'MulterError') {
    status = 400;
    code = err.code === 'LIMIT_FILE_SIZE' ? 'FILE_TOO_LARGE' : 'UPLOAD_ERROR';
    message =
      err.code === 'LIMIT_FILE_SIZE'
        ? 'Ukuran file melebihi batas maksimal 5 MB'
        : err.message;
  }

  // Pemetaan error PostgreSQL.
  if (
    err.code &&
    typeof err.code === 'string' &&
    /^[0-9A-Z]{5}$/.test(err.code) &&
    err.severity
  ) {
    switch (err.code) {
      case '23505':
        status = 409;
        code = 'DUPLICATE';
        message = 'Data sudah ada (pelanggaran keunikan)';
        break;

      case '23503':
        status = 400;
        code = 'FOREIGN_KEY_VIOLATION';
        message = 'Referensi data tidak valid';
        break;

      case '23514':
        status = 400;
        code = 'CHECK_VIOLATION';
        message = 'Nilai melanggar aturan data';
        break;

      case '23502':
        status = 400;
        code = 'MISSING_FIELD';
        message = 'Ada field wajib yang kosong';
        break;

      case '22P02':
        status = 400;
        code = 'INVALID_FORMAT';
        message = 'Format nilai tidak valid';
        break;

      case '40001':
      case '40P01':
        status = 409;
        code = 'CONFLICT';
        message = 'Konflik transaksi, coba lagi';
        break;

      default:
        status = 500;
        code = 'DB_ERROR';
        message = 'Kesalahan pada database';
    }

    if (env.NODE_ENV !== 'production') {
      message = err.message || message;
    }

    details = undefined;
  }

  // Logging error di server.
  console.error(
    `[${new Date().toISOString()}] ${req.method} ${req.originalUrl} -> ${status} ${code}`
  );

  if (env.NODE_ENV !== 'production') {
    console.error(err.stack || err);
  }

  return res.status(status).json({
    success: false,
    error: {
      code,
      message,
      ...(details ? { details } : {}),
    },
  });
}

module.exports = errorHandler;
