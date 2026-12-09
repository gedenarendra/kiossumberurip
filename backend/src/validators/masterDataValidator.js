'use strict';

const Joi = require('joi');
const { branchIdOptional } = require('./branchSchema');

const limitField = Joi.number().integer().min(1).max(500).default(100);
const offsetField = Joi.number().integer().min(0).default(0);

const listWithSearchQuery = Joi.object({
  search: Joi.string().trim().max(100).optional(),
  limit: limitField,
  offset: offsetField,
});

const listCustomersQuery = Joi.object({
  search: Joi.string().trim().max(100).optional(),
  customerType: Joi.string()
    .valid('umum', 'rekanan', 'keluarga', 'pemerintah')
    .optional(),
  customer_type: Joi.string()
    .valid('umum', 'rekanan', 'keluarga', 'pemerintah')
    .optional(),
  limit: limitField,
  offset: offsetField,
});

const listProductsQuery = Joi.object({
  search: Joi.string().trim().max(100).optional(),
  category: Joi.string().trim().max(50).optional(),
  categoryName: Joi.string().trim().max(50).optional(),
  limit: limitField,
  offset: offsetField,
}).custom((value) => {
  const category = value.category || value.categoryName;
  return {
    ...value,
    category,
  };
});

const listInventoryQuery = Joi.object({
  branchId: branchIdOptional,
  branch_id: branchIdOptional,
  productId: Joi.string().trim().max(10).optional(),
  product_id: Joi.string().trim().max(10).optional(),
  category: Joi.string().trim().max(50).optional(),
  categoryName: Joi.string().trim().max(50).optional(),
  search: Joi.string().trim().max(100).optional(),
  lowStockOnly: Joi.boolean().default(false),
  low_stock_only: Joi.boolean().optional(),
  limit: limitField,
  offset: offsetField,
}).custom((value, helpers) => {
  const branchId = value.branchId || value.branch_id;
  const productId = value.productId || value.product_id;
  const category = value.category || value.categoryName;
  const lowStockOnly =
    value.lowStockOnly === true || value.low_stock_only === true;

  if (productId && value.search) {
    return helpers.error('any.invalid', {
      message: 'Gunakan productId atau search, tidak keduanya',
    });
  }

  return {
    ...value,
    branchId,
    productId,
    category,
    lowStockOnly,
  };
});

const catalogBootstrapQuery = Joi.object({
  productLimit: Joi.number().integer().min(1).max(500).default(100),
  inventoryLimit: Joi.number().integer().min(1).max(500).default(100),
  includeInventory: Joi.boolean().default(true),
});

module.exports = {
  listWithSearchQuery,
  listCustomersQuery,
  listProductsQuery,
  listInventoryQuery,
  catalogBootstrapQuery,
};
