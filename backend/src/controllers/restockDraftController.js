'use strict';

const restockDraftService = require('../services/restockDraftService');
const { success, error } = require('../utils/response');
const { syntheticMeta } = require('../utils/syntheticMeta');

async function listDrafts(req, res, next) {
  try {
    const q = req.validatedQuery || req.query;
    const rows = await restockDraftService.listDrafts({
      branchId: q.branchId,
      status: q.status,
      limit: q.limit,
      offset: q.offset,
    });

    return success(res, rows, {
      meta: syntheticMeta({
        count: rows.length,
        branchId: q.branchId || null,
        status: q.status || null,
      }),
    });
  } catch (err) {
    return next(err);
  }
}

async function createDraft(req, res, next) {
  try {
    const body = req.body;
    const row = await restockDraftService.createDraft({
      branchId: body.branchId,
      productId: body.productId,
      proposedQty: body.proposedQty,
      createdBy: req.user.sub,
    });

    return success(res, row, { status: 201 });
  } catch (err) {
    if (err.status) {
      return error(res, {
        status: err.status,
        code: err.code,
        message: err.message,
        details: err.details,
      });
    }
    return next(err);
  }
}

async function createFromRecommendations(req, res, next) {
  try {
    const body = req.body;
    const result = await restockDraftService.createFromRecommendations({
      branchId: body.branchId,
      statusRestock: body.statusRestock,
      createdBy: req.user.sub,
      skipExisting: body.skipExisting,
    });

    return success(res, result, {
      status: 201,
      meta: syntheticMeta({
        created_count: result.created.length,
        skipped_count: result.skipped.length,
        branchId: body.branchId,
      }),
    });
  } catch (err) {
    if (err.status) {
      return error(res, {
        status: err.status,
        code: err.code,
        message: err.message,
        details: err.details,
      });
    }
    return next(err);
  }
}

async function updateDraft(req, res, next) {
  try {
    const draftId = Number(req.params.draftId);
    const body = req.body;
    const row = await restockDraftService.updateDraft(draftId, {
      proposedQty: body.proposedQty,
      status: body.status,
    });

    return success(res, row);
  } catch (err) {
    if (err.status) {
      return error(res, {
        status: err.status,
        code: err.code,
        message: err.message,
        details: err.details,
      });
    }
    return next(err);
  }
}

async function deleteDraft(req, res, next) {
  try {
    const draftId = Number(req.params.draftId);
    const result = await restockDraftService.deleteDraft(draftId);
    return success(res, result);
  } catch (err) {
    if (err.status) {
      return error(res, {
        status: err.status,
        code: err.code,
        message: err.message,
        details: err.details,
      });
    }
    return next(err);
  }
}

async function receiveDraft(req, res, next) {
  try {
    const draftId = Number(req.params.draftId);
    const body = req.body || {};
    const row = await restockDraftService.receiveDraft(draftId, {
      receivedQty: body.receivedQty ?? null,
      note: body.note ?? null,
    });

    return success(res, row, {
      meta: syntheticMeta({
        draftId: row.draftId,
        branchId: row.branchId,
        productId: row.productId,
      }),
    });
  } catch (err) {
    if (err.status) {
      return error(res, {
        status: err.status,
        code: err.code,
        message: err.message,
        details: err.details,
      });
    }
    return next(err);
  }
}

module.exports = {
  listDrafts,
  createDraft,
  createFromRecommendations,
  updateDraft,
  receiveDraft,
  deleteDraft,
};
