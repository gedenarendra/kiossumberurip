'use strict';

const handoffData = require('../services/handoffDataService');
const { normalizeBranchId } = require('../utils/branchCompat');
const { success } = require('../utils/response');
const { syntheticMeta } = require('../utils/syntheticMeta');

async function getSummary(req, res, next) {
  try {
    const payload = handoffData.getDashboardSummary();

    return success(res, payload, {
      meta: syntheticMeta({
        periode: payload.meta?.periode,
        tanggal_data_stok: payload.meta?.tanggal_data_stok,
      }),
    });
  } catch (error) {
    return next(error);
  }
}

async function getRestockRecommendations(req, res, next) {
  try {
    const branchId = normalizeBranchId(
      req.query.branch_id || req.query.branchId
    );

    const rows = handoffData.getRestockRecommendations({
      branchId,
    });

    return success(res, rows, {
      meta: syntheticMeta({
        filter_branch_id: branchId || null,
        count: rows.length,
      }),
    });
  } catch (error) {
    return next(error);
  }
}

async function getDemandForecast(req, res, next) {
  try {
    const rows = handoffData.getDemandForecast();

    return success(res, rows, {
      meta: syntheticMeta({ count: rows.length }),
    });
  } catch (error) {
    return next(error);
  }
}

module.exports = {
  getSummary,
  getRestockRecommendations,
  getDemandForecast,
};
