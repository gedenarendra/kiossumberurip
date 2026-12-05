
'use strict';

const categoryService = require('../services/categoryService');
const { success } = require('../utils/response');
const { syntheticMeta } = require('../utils/syntheticMeta');

async function listCategories(req, res, next) {
  try {
    const rows = await categoryService.listCategories();

    return success(res, rows, {
      meta: syntheticMeta({ count: rows.length }),
    });
  } catch (error) {
    return next(error);
  }
}

module.exports = { listCategories };
