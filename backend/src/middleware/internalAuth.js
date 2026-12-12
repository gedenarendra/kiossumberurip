'use strict';

const crypto = require('crypto');

const env = require('../config/env');

function safeEqual(a, b) {
  const bufA = Buffer.from(String(a || ''), 'utf8');
  const bufB = Buffer.from(String(b || ''), 'utf8');
  if (bufA.length === 0 || bufA.length !== bufB.length) {
    return false;
  }
  return crypto.timingSafeEqual(bufA, bufB);
}

/**
 * Validasi API key internal untuk komunikasi server-to-server (AE -> FS).
 */
function requireInternalApiKey(req, res, next) {
  if (!env.FS_INTERNAL_API_KEY) {
    return res.status(503).json({
      success: false,
      error: {
        code: 'INTERNAL_API_UNCONFIGURED',
        message: 'FS_INTERNAL_API_KEY belum dikonfigurasi di server.',
      },
    });
  }

  const provided = req.get('x-api-key');
  if (!provided || !safeEqual(provided, env.FS_INTERNAL_API_KEY)) {
    return res.status(401).json({
      success: false,
      error: {
        code: 'UNAUTHORIZED',
        message: 'X-API-Key internal tidak valid.',
      },
    });
  }

  return next();
}

module.exports = { requireInternalApiKey };
