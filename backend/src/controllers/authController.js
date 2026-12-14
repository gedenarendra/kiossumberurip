'use strict';

const env = require('../config/env');
const { success, error } = require('../utils/response');
const authService = require('../services/authService');
const { AUTH_COOKIE_NAME } = require('../middleware/auth');

function getCookieOptions(req, { includeMaxAge = true } = {}) {
  const isCrossSiteHttps =
    env.NODE_ENV === 'production' ||
    Boolean(req.secure) ||
    req.get('x-forwarded-proto') === 'https';

  return {
    httpOnly: true,
    path: '/',
    sameSite: isCrossSiteHttps ? 'none' : 'lax',
    secure: isCrossSiteHttps,
    ...(includeMaxAge ? { maxAge: 8 * 60 * 60 * 1000 } : {}),
  };
}

async function login(req, res, next) {
  try {
    const result = await authService.login(req.body);
    res.cookie(AUTH_COOKIE_NAME, result.token, getCookieOptions(req));

    return success(res, result);
  } catch (err) {
    if (err.status) {
      return error(res, {
        status: err.status,
        code: err.code,
        message: err.message,
      });
    }

    return next(err);
  }
}

async function patchActiveBranch(req, res, next) {
  try {
    const branchId = req.body.branchId || req.body.branch_id;
    const userId = req.user.sub;

    const result = await authService.setActiveBranch(userId, branchId);
    res.cookie(AUTH_COOKIE_NAME, result.token, getCookieOptions(req));

    return success(res, result);
  } catch (err) {
    if (err.status) {
      return error(res, {
        status: err.status,
        code: err.code,
        message: err.message,
      });
    }

    return next(err);
  }
}

async function getMe(req, res, next) {
  try {
    const profile = await authService.getProfile(req.user.sub);

    return success(res, profile);
  } catch (err) {
    if (err.status) {
      return error(res, {
        status: err.status,
        code: err.code,
        message: err.message,
      });
    }

    return next(err);
  }
}

async function logout(req, res) {
  res.clearCookie(AUTH_COOKIE_NAME, getCookieOptions(req, { includeMaxAge: false }));
  return success(res, { loggedOut: true });
}

module.exports = {
  login,
  logout,
  patchActiveBranch,
  getMe,
};
