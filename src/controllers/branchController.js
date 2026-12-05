
'use strict';

const branchService = require('../services/branchService');
const { success } = require('../utils/response');
const { syntheticMeta } = require('../utils/syntheticMeta');

async function listBranches(req, res, next) {
  try {
    const rows = await branchService.listBranches();

    return success(res, rows, {
      meta: syntheticMeta({ count: rows.length }),
    });
  } catch (error) {
    return next(error);
  }
}

module.exports = { listBranches };
