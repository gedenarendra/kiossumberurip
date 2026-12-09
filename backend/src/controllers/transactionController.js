'use strict';

const transactionService = require('../services/transactionService');
const { success, error } = require('../utils/response');
const { syntheticMeta } = require('../utils/syntheticMeta');
const {
  resolveLockedBranchForUser,
  resolveBranchScopeForUser,
} = require('../utils/branchCompat');

function resolveBranchScope(user, queryBranchId, type = 'read') {
  return resolveBranchScopeForUser(user, queryBranchId, {
    write: type === 'write',
  });
}

function resolveBranchForTransaction(user, bodyBranchId) {
  return resolveBranchScopeForUser(user, bodyBranchId, {
    requireForAdmin: true,
    write: true,
  });
}

function receiptBranchScope(user) {
  return resolveLockedBranchForUser(user);
}

async function createTransaction(req, res, next) {
  try {
    const body = req.body;
    const scope = resolveBranchForTransaction(req.user, body.branchId);

    if (!scope.ok) {
      return error(res, {
        status: scope.status,
        code: scope.code,
        message: scope.message,
      });
    }

    const result = await transactionService.createTransaction({
      user: req.user,
      branchId: scope.branchId,
      customerType: body.customerType,
      customerId: body.customerId,
      items: body.items,
      paymentMethod: body.paymentMethod,
      paymentAmount: body.paymentAmount,
      discountReason: body.discountReason,
    });

    return success(res, result, {
      status: 201,
      meta: syntheticMeta({
        transactionId: result.transactionId,
        branchId: result.branchId,
      }),
    });
  } catch (err) {
    return next(err);
  }
}

async function listTransactions(req, res, next) {
  try {
    const q = req.validatedQuery || req.query;
    const scope = resolveBranchScope(req.user, q.branchId, 'read');

    if (!scope.ok) {
      return error(res, {
        status: scope.status,
        code: scope.code,
        message: scope.message,
      });
    }

    const result = await transactionService.listTransactions({
      branchId: scope.branchId,
      dateFrom: q.dateFrom,
      dateTo: q.dateTo,
      customerId: q.customerId,
      search: q.search,
      limit: q.limit,
      offset: q.offset,
    });

    return success(res, result.items, {
      meta: syntheticMeta({
        total: result.total,
        count: result.items.length,
        branchId: scope.branchId,
        scope: scope.branchId ? 'single_branch' : 'all_branches',
        offset: q.offset,
        limit: q.limit,
      }),
    });
  } catch (err) {
    return next(err);
  }
}

async function getTransaction(req, res, next) {
  try {
    const { transactionId } = req.params;
    const branchScope = resolveLockedBranchForUser(req.user);

    const detail = await transactionService.getTransactionById(transactionId, {
      branchScope,
      includeFinancials: req.user.role === 'admin',
    });

    return success(res, detail, {
      meta: syntheticMeta({ transactionId }),
    });
  } catch (err) {
    return next(err);
  }
}

async function getReceipt(req, res, next) {
  try {
    const { transactionId } = req.params;
    const branchScope = receiptBranchScope(req.user);

    const receipt = await transactionService.getReceipt(transactionId, {
      branchScope,
    });

    return success(res, receipt, {
      meta: syntheticMeta({ transactionId }),
    });
  } catch (err) {
    return next(err);
  }
}

async function cancelTransaction(req, res, next) {
  try {
    const { transactionId } = req.params;
    const result = await transactionService.cancelTransaction(transactionId, {
      reason: req.body?.reason || null,
    });

    return success(res, result, {
      meta: syntheticMeta({
        transactionId: result.transactionId,
        branchId: result.branchId,
      }),
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  createTransaction,
  listTransactions,
  getTransaction,
  getReceipt,
  cancelTransaction,
};
