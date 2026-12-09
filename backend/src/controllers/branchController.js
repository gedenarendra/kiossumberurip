'use strict';

const branchService = require('../services/branchService');
const { success } = require('../utils/response');
const { syntheticMeta } = require('../utils/syntheticMeta');
const { resolveLockedBranchForUser } = require('../utils/branchCompat');

async function listBranches(req, res, next) {
  try {
    const includeInactive =
      req.user?.role === 'admin' &&
      String(req.query.includeInactive || req.query.include_inactive) === 'true';
    const rows = await branchService.listBranches({ includeInactive });
    const lockedBranch = resolveLockedBranchForUser(req.user);
    const visibleRows = lockedBranch
      ? rows.filter((b) => b.branchId === lockedBranch)
      : rows;

    return success(res, visibleRows, {
      meta: syntheticMeta({
        count: visibleRows.length,
        lockedBranchId: lockedBranch || null,
      }),
    });
  } catch (error) {
    return next(error);
  }
}

async function createBranch(req, res, next) {
  try {
    const created = await branchService.createBranch(req.body);
    return success(res, created, {
      status: 201,
      meta: syntheticMeta({ branchId: created.branchId }),
    });
  } catch (error) {
    return next(error);
  }
}

async function updateBranch(req, res, next) {
  try {
    const updated = await branchService.updateBranch(
      req.params.branchId,
      req.body
    );
    return success(res, updated, {
      meta: syntheticMeta({ branchId: updated.branchId }),
    });
  } catch (error) {
    return next(error);
  }
}

module.exports = { listBranches, createBranch, updateBranch };
