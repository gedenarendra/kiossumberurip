'use strict';

const categoryService = require('../services/categoryService');
const { success } = require('../utils/response');
const { syntheticMeta } = require('../utils/syntheticMeta');

async function listCategories(req, res, next) {
  try {
    const view = String(req.query.view || '').trim().toLowerCase();
    const rows =
      view === 'pos' ? categoryService.listPosCategories() : await categoryService.listCategories();

    return success(res, rows, {
      meta: syntheticMeta({ count: rows.length, view: view || 'ds' }),
    });
  } catch (error) {
    return next(error);
  }
}

module.exports = { listCategories };
