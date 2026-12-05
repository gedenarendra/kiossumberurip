
'use strict';

function notFound(req, res) {
  return res.status(404).json({
    success: false,
    error: {
      code: 'NOT_FOUND',
      message: `Endpoint tidak ditemukan: ${req.method} ${req.originalUrl}`,
    },
  });
}

module.exports = notFound;
