
'use strict';

const productService = require('../services/productService');
const { success } = require('../utils/response');
const { syntheticMeta } = require('../utils/syntheticMeta');

async function listServices(req, res, next) {
  try {
    const q = req.validatedQuery || req.query;

    const rows = await productService.listServices({
      search: q.search,
      limit: q.limit ?? 100,
      offset: q.offset ?? 0,
    });

    return success(res, rows, {
      meta: syntheticMeta({
        count: rows.length,
        category: productService.SERVICE_CATEGORY,
      }),
    });
  } catch (error) {
    return next(error);
  }
}

module.exports = { listServices };
