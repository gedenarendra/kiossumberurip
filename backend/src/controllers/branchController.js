'use strict';

const branchService = require('../services/branchService');
const { success } = require('../utils/response');
const { syntheticMeta } = require('../utils/syntheticMeta');
const { resolveLockedBranchForUser } = require('../utils/branchCompat');

async function listBranches(req, res, next) {
  try {
    const rows = await branchService.listBranches();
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

module.exports = { listBranches };
