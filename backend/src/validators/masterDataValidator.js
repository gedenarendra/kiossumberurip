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
  includeInactive: Joi.boolean().default(false),
  include_inactive: Joi.boolean().optional(),
  limit: limitField,
  offset: offsetField,
}).custom((value) => {
  const category = value.category || value.categoryName;
  const includeInactive =
    value.includeInactive === true || value.include_inactive === true;
  return {
    ...value,
    category,
    includeInactive,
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
  includeInactive: Joi.boolean().default(false),
  include_inactive: Joi.boolean().optional(),
}).custom((value) => ({
  ...value,
  includeInactive:
    value.includeInactive === true || value.include_inactive === true,
}));

const adjustInventoryBody = Joi.object({
  branchId: branchIdOptional,
  branch_id: branchIdOptional,
  productId: Joi.string().trim().max(10).optional(),
  product_id: Joi.string().trim().max(10).optional(),
  delta: Joi.number().integer().invalid(0).optional(),
  stockQty: Joi.number().integer().min(0).optional(),
  stock_qty: Joi.number().integer().min(0).optional(),
  reason: Joi.string()
    .valid('adjustment', 'restock', 'transfer', 'initial')
    .default('adjustment'),
  note: Joi.string().trim().max(30).allow('', null).optional(),
}).custom((value, helpers) => {
  const branchId = value.branchId || value.branch_id;
  const productId = value.productId || value.product_id;
  const hasDelta = value.delta !== undefined;
  const stockQty = value.stockQty ?? value.stock_qty;
  const hasStockQty = stockQty !== undefined;

  if (!branchId) {
    return helpers.message('branchId wajib diisi');
  }
  if (!productId) {
    return helpers.message('productId wajib diisi');
  }
  if (hasDelta === hasStockQty) {
    return helpers.message('Kirim salah satu antara delta atau stockQty');
  }

  return {
    branchId,
    productId,
    delta: hasDelta ? value.delta : undefined,
    stockQty: hasStockQty ? stockQty : undefined,
    reason: value.reason,
    note: value.note ? value.note.trim() : null,
  };
});

const productIdParam = Joi.object({
  productId: Joi.string().trim().max(10).required(),
});

const createProductBody = Joi.object({
  productId: Joi.string().trim().max(10).optional(),
  product_id: Joi.string().trim().max(10).optional(),
  sku: Joi.string().trim().max(10).optional(),
  productName: Joi.string().trim().max(150).optional(),
  product_name: Joi.string().trim().max(150).optional(),
  name: Joi.string().trim().max(150).optional(),
  categoryName: Joi.string().trim().max(50).optional(),
  category_name: Joi.string().trim().max(50).optional(),
  category: Joi.string().trim().max(50).optional(),
  subcategory: Joi.string().trim().max(50).allow('', null).optional(),
  brand: Joi.string().trim().max(50).allow('', null).optional(),
  sizeSpec: Joi.string().trim().max(50).allow('', null).optional(),
  size_spec: Joi.string().trim().max(50).allow('', null).optional(),
  sellingPrice: Joi.number().integer().min(1).optional(),
  selling_price: Joi.number().integer().min(1).optional(),
  price: Joi.number().integer().min(1).optional(),
  costPrice: Joi.number().integer().min(0).optional(),
  cost_price: Joi.number().integer().min(0).optional(),
  discountPercentage: Joi.number().min(0).max(100).default(0),
  discount_percentage: Joi.number().min(0).max(100).optional(),
  minimumStock: Joi.number().integer().min(0).max(32767).default(0),
  minimum_stock: Joi.number().integer().min(0).max(32767).optional(),
  minStock: Joi.number().integer().min(0).max(32767).optional(),
  initialStock: Joi.number().integer().min(0).max(999999).default(0),
  initial_stock: Joi.number().integer().min(0).max(999999).optional(),
  isActive: Joi.boolean().default(true),
  is_active: Joi.boolean().optional(),
}).custom((value, helpers) => {
  const productId = (value.productId || value.product_id || value.sku || '').trim().toUpperCase();
  const productName = (value.productName || value.product_name || value.name || '').trim();
  const rawCategory = (value.categoryName || value.category_name || value.category || '').trim();
  const sellingPrice = value.sellingPrice ?? value.selling_price ?? value.price;

  if (!productId) return helpers.message('productId / sku wajib diisi');
  if (!productName) return helpers.message('productName / name wajib diisi');
  if (!rawCategory) return helpers.message('categoryName / category wajib diisi');
  if (sellingPrice === undefined) return helpers.message('sellingPrice / price wajib diisi');

  return {
    productId,
    productName,
    categoryName: rawCategory === 'Jasa' ? 'Jasa servis' : rawCategory,
    subcategory: (value.subcategory || '').trim() || null,
    brand: (value.brand || '').trim() || null,
    sizeSpec: (value.sizeSpec || value.size_spec || '').trim() || null,
    sellingPrice: Number(sellingPrice),
    costPrice: value.costPrice ?? value.cost_price ?? 0,
    discountPercentage: Number(value.discount_percentage ?? value.discountPercentage ?? 0),
    minimumStock: Number(value.minimum_stock ?? value.minStock ?? value.minimumStock ?? 0),
    initialStock: Number(value.initial_stock ?? value.initialStock ?? 0),
    isActive: value.is_active !== undefined ? value.is_active : value.isActive,
  };
});

const updateProductBody = Joi.object({
  productName: Joi.string().trim().max(150).optional(),
  product_name: Joi.string().trim().max(150).optional(),
  name: Joi.string().trim().max(150).optional(),
  categoryName: Joi.string().trim().max(50).optional(),
  category_name: Joi.string().trim().max(50).optional(),
  category: Joi.string().trim().max(50).optional(),
  subcategory: Joi.string().trim().max(50).allow('', null).optional(),
  brand: Joi.string().trim().max(50).allow('', null).optional(),
  sizeSpec: Joi.string().trim().max(50).allow('', null).optional(),
  size_spec: Joi.string().trim().max(50).allow('', null).optional(),
  sellingPrice: Joi.number().integer().min(1).optional(),
  selling_price: Joi.number().integer().min(1).optional(),
  price: Joi.number().integer().min(1).optional(),
  costPrice: Joi.number().integer().min(0).optional(),
  cost_price: Joi.number().integer().min(0).optional(),
  discountPercentage: Joi.number().min(0).max(100).optional(),
  discount_percentage: Joi.number().min(0).max(100).optional(),
  minimumStock: Joi.number().integer().min(0).max(32767).optional(),
  minimum_stock: Joi.number().integer().min(0).max(32767).optional(),
  minStock: Joi.number().integer().min(0).max(32767).optional(),
  isActive: Joi.boolean().optional(),
  is_active: Joi.boolean().optional(),
})
  .min(1)
  .custom((value) => {
    const out = {};
    const name = value.productName ?? value.product_name ?? value.name;
    if (name !== undefined) out.productName = name.trim();
    const cat = value.categoryName ?? value.category_name ?? value.category;
    if (cat !== undefined) {
      const trimmed = cat.trim();
      out.categoryName = trimmed === 'Jasa' ? 'Jasa servis' : trimmed;
    }
    if (value.subcategory !== undefined) out.subcategory = (value.subcategory || '').trim() || null;
    if (value.brand !== undefined) out.brand = (value.brand || '').trim() || null;
    const size = value.sizeSpec !== undefined ? value.sizeSpec : value.size_spec;
    if (size !== undefined) out.sizeSpec = (size || '').trim() || null;
    const price = value.sellingPrice ?? value.selling_price ?? value.price;
    if (price !== undefined) out.sellingPrice = Number(price);
    const cost = value.costPrice ?? value.cost_price;
    if (cost !== undefined) out.costPrice = Number(cost);
    const disc = value.discountPercentage ?? value.discount_percentage;
    if (disc !== undefined) out.discountPercentage = Number(disc);
    const min = value.minimumStock ?? value.minimum_stock ?? value.minStock;
    if (min !== undefined) out.minimumStock = Number(min);
    const active = value.isActive !== undefined ? value.isActive : value.is_active;
    if (active !== undefined) out.isActive = Boolean(active);
    return out;
  });

const categoryNameParam = Joi.object({
  categoryName: Joi.string().trim().max(50).required(),
});

const createCategoryBody = Joi.object({
  categoryName: Joi.string().trim().max(50).optional(),
  category_name: Joi.string().trim().max(50).optional(),
  name: Joi.string().trim().max(50).optional(),
  standardDiscountMinPct: Joi.number().min(0).max(100).default(0),
  standard_discount_min_pct: Joi.number().min(0).max(100).optional(),
  standardDiscountMaxPct: Joi.number().min(0).max(100).default(15),
  standard_discount_max_pct: Joi.number().min(0).max(100).optional(),
  discountRuleSource: Joi.string().trim().max(50).default('admin_panel'),
  discount_rule_source: Joi.string().trim().max(50).optional(),
}).custom((value, helpers) => {
  const categoryName = (value.categoryName || value.category_name || value.name || '').trim();
  if (!categoryName) return helpers.message('categoryName / name wajib diisi');
  const minPct = Number(value.standard_discount_min_pct ?? value.standardDiscountMinPct ?? 0);
  const maxPct = Number(value.standard_discount_max_pct ?? value.standardDiscountMaxPct ?? 15);
  if (minPct > maxPct) {
    return helpers.message('standardDiscountMinPct tidak boleh lebih besar dari standardDiscountMaxPct');
  }
  return {
    categoryName,
    standardDiscountMinPct: minPct,
    standardDiscountMaxPct: maxPct,
    discountRuleSource: (value.discount_rule_source || value.discountRuleSource || 'admin_panel').trim(),
  };
});

const updateCategoryBody = Joi.object({
  standardDiscountMinPct: Joi.number().min(0).max(100).optional(),
  standard_discount_min_pct: Joi.number().min(0).max(100).optional(),
  standardDiscountMaxPct: Joi.number().min(0).max(100).optional(),
  standard_discount_max_pct: Joi.number().min(0).max(100).optional(),
  discountRuleSource: Joi.string().trim().max(50).optional(),
  discount_rule_source: Joi.string().trim().max(50).optional(),
  isActive: Joi.boolean().optional(),
  is_active: Joi.boolean().optional(),
})
  .min(1)
  .custom((value, helpers) => {
    const minPct = value.standardDiscountMinPct ?? value.standard_discount_min_pct;
    const maxPct = value.standardDiscountMaxPct ?? value.standard_discount_max_pct;
    if (minPct !== undefined && maxPct !== undefined && Number(minPct) > Number(maxPct)) {
      return helpers.message('standardDiscountMinPct tidak boleh lebih besar dari standardDiscountMaxPct');
    }
    const out = {};
    if (minPct !== undefined) out.standardDiscountMinPct = Number(minPct);
    if (maxPct !== undefined) out.standardDiscountMaxPct = Number(maxPct);
    const src = value.discountRuleSource ?? value.discount_rule_source;
    if (src !== undefined) out.discountRuleSource = src.trim();
    const active = value.isActive !== undefined ? value.isActive : value.is_active;
    if (active !== undefined) out.isActive = Boolean(active);
    return out;
  });

const branchIdParam = Joi.object({
  branchId: Joi.string().trim().max(10).required(),
});

const createBranchBody = Joi.object({
  branchId: branchIdOptional,
  branch_id: branchIdOptional,
  branchName: Joi.string().trim().max(100).optional(),
  branch_name: Joi.string().trim().max(100).optional(),
  name: Joi.string().trim().max(100).optional(),
  address: Joi.string().trim().max(255).required(),
  phone: Joi.string().trim().max(20).allow('', null).optional(),
}).custom((value, helpers) => {
  const branchName = (value.branchName || value.branch_name || value.name || '').trim();
  if (!branchName) return helpers.message('branchName / name wajib diisi');
  return {
    branchId: value.branchId || value.branch_id || null,
    branchName,
    address: value.address.trim(),
    phone: (value.phone || '').trim() || null,
  };
});

const updateBranchBody = Joi.object({
  branchName: Joi.string().trim().max(100).optional(),
  branch_name: Joi.string().trim().max(100).optional(),
  name: Joi.string().trim().max(100).optional(),
  address: Joi.string().trim().max(255).optional(),
  phone: Joi.string().trim().max(20).allow('', null).optional(),
  isActive: Joi.boolean().optional(),
  is_active: Joi.boolean().optional(),
})
  .min(1)
  .custom((value) => {
    const out = {};
    const name = value.branchName ?? value.branch_name ?? value.name;
    if (name !== undefined) out.branchName = name.trim();
    if (value.address !== undefined) out.address = value.address.trim();
    if (value.phone !== undefined) out.phone = (value.phone || '').trim() || null;
    const active = value.isActive !== undefined ? value.isActive : value.is_active;
    if (active !== undefined) out.isActive = Boolean(active);
    return out;
  });

module.exports = {
  listWithSearchQuery,
  listCustomersQuery,
  listProductsQuery,
  listInventoryQuery,
  catalogBootstrapQuery,
  adjustInventoryBody,
  productIdParam,
  createProductBody,
  updateProductBody,
  categoryNameParam,
  createCategoryBody,
  updateCategoryBody,
  branchIdParam,
  createBranchBody,
  updateBranchBody,
};
