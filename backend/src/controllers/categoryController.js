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

async function createCategory(req, res, next) {
  try {
    const created = await categoryService.createCategory(req.body);
    return success(res, created, {
      status: 201,
      meta: syntheticMeta({ categoryName: created.categoryName }),
    });
  } catch (error) {
    return next(error);
  }
}

async function updateCategory(req, res, next) {
  try {
    const updated = await categoryService.updateCategory(
      req.params.categoryName,
      req.body
    );
    return success(res, updated, {
      meta: syntheticMeta({ categoryName: updated.categoryName }),
    });
  } catch (error) {
    return next(error);
  }
}

module.exports = { listCategories, createCategory, updateCategory };
