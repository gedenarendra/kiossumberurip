
'use strict';

const { success, error } = require('../utils/response');
const authService = require('../services/authService');

async function login(req, res, next) {
  try {
    const result = await authService.login(req.body);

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

module.exports = {
  login,
  patchActiveBranch,
  getMe,
};
