'use strict';

const inventoryService = require('../services/inventoryService');
const { success, error } = require('../utils/response');
const { syntheticMeta } = require('../utils/syntheticMeta');
const {
  enrichBranchFields,
  resolveBranchScopeForUser,
} = require('../utils/branchCompat');

function resolveBranchScope(user, queryBranchId) {
  return resolveBranchScopeForUser(user, queryBranchId, { write: false });
}

async function listInventory(req, res, next) {
  try {
    const q = req.validatedQuery || req.query;
    const scope = resolveBranchScope(req.user, q.branchId);

    if (!scope.ok) {
      return error(res, {
        status: scope.status,
        code: scope.code,
        message: scope.message,
      });
    }

    const rows = await inventoryService.listInventory({
      branchId: scope.branchId,
      productId: q.productId,
      category: q.category,
      search: q.search,
      lowStockOnly: q.lowStockOnly,
      limit: q.limit,
      offset: q.offset,
    });

    const branchMeta = scope.branchId
      ? enrichBranchFields(scope.branchId)
      : { branchId: null, branchNumericId: null };

    return success(res, rows, {
      meta: syntheticMeta({
        count: rows.length,
        branchId: branchMeta.branchId,
        branchNumericId: branchMeta.branchNumericId,
        scope: scope.branchId ? 'single_branch' : 'all_branches',
      }),
    });
  } catch (err) {
    return next(err);
  }
}

async function adjustInventory(req, res, next) {
  try {
    const body = req.body;
    const scope = resolveBranchScopeForUser(req.user, body.branchId, {
      requireForAdmin: true,
      write: true,
    });

    if (!scope.ok) {
      return error(res, {
        status: scope.status,
        code: scope.code,
        message: scope.message,
      });
    }

    const result = await inventoryService.adjustInventory({
      branchId: scope.branchId,
      productId: body.productId,
      delta: body.delta,
      stockQty: body.stockQty,
      reason: body.reason,
      note: body.note,
      user: req.user,
    });

    return success(res, result, {
      meta: syntheticMeta({
        branchId: result.branchId,
        branchNumericId: result.branchNumericId,
        productId: result.productId,
      }),
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = { listInventory, adjustInventory };
