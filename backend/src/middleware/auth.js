'use strict';

const jwt = require('jsonwebtoken');

const env = require('../config/env');
const { error } = require('../utils/response');
const { resolveLockedBranchForUser } = require('../utils/branchCompat');

const AUTH_COOKIE_NAME = 'ksu_auth_token';

function parseCookieValue(cookieHeader, name) {
  if (!cookieHeader || typeof cookieHeader !== 'string') return null;
  const pairs = cookieHeader.split(';');
  for (const pair of pairs) {
    const idx = pair.indexOf('=');
    if (idx === -1) continue;
    const k = pair.slice(0, idx).trim();
    if (k === name) {
      const rawVal = pair.slice(idx + 1).trim();
      try {
        return decodeURIComponent(rawVal);
      } catch {
        return rawVal;
      }
    }
  }
  return null;
}

// Mengambil token dari Authorization header atau cookie HttpOnly.
function extractToken(req) {
  const header = req.headers.authorization || '';

  if (header.startsWith('Bearer ')) {
    return header.slice(7);
  }

  return parseCookieValue(req.headers.cookie, AUTH_COOKIE_NAME);
}

// Memastikan pengguna sudah terautentikasi.
function requireAuth(req, res, next) {
  const token = extractToken(req);

  if (!token) {
    return error(res, {
      status: 401,
      code: 'UNAUTHORIZED',
      message: 'Token tidak disertakan',
    });
  }

  try {
    req.user = jwt.verify(token, env.JWT_SECRET);

    return next();
  } catch (err) {
    return error(res, {
      status: 401,
      code: 'TOKEN_INVALID',
      message: 'Token tidak valid atau kedaluwarsa',
    });
  }
}

// Memeriksa hak akses berdasarkan role.
function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user) {
      return error(res, {
        status: 401,
        code: 'UNAUTHORIZED',
        message: 'Belum terautentikasi',
      });
    }

    if (!roles.includes(req.user.role)) {
      return error(res, {
        status: 403,
        code: 'FORBIDDEN',
        message: 'Akses ditolak untuk role ini',
      });
    }

    return next();
  };
}

/**
 * Kasir wajib punya activeBranchId di JWT (setelah PATCH /auth/active-branch).
 * Admin: opsional jika adminOptional=true.
 */
function requireActiveBranch({ adminOptional = false } = {}) {
  return (req, res, next) => {
    if (!req.user) {
      return error(res, {
        status: 401,
        code: 'UNAUTHORIZED',
        message: 'Belum terautentikasi',
      });
    }

    const activeBranchId =
      resolveLockedBranchForUser(req.user) || req.user.activeBranchId || null;

    if (req.user.role === 'admin' && adminOptional) {
      req.activeBranchId = activeBranchId;
      return next();
    }

    if (!activeBranchId) {
      return error(res, {
        status: 428,
        code: 'ACTIVE_BRANCH_REQUIRED',
        message:
          'Cabang aktif belum dipilih. Gunakan PATCH /api/v1/auth/active-branch',
      });
    }

    req.activeBranchId = activeBranchId;
    return next();
  };
}

module.exports = {
  AUTH_COOKIE_NAME,
  requireAuth,
  requireRole,
  requireActiveBranch,
};
