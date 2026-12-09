'use strict';

const authService = require('./authService');
const categoryService = require('./categoryService');
const branchService = require('./branchService');
const productService = require('./productService');
const inventoryService = require('./inventoryService');
const {
  enrichBranchFields,
  resolveEffectiveBranchForUser,
  normalizeBranchId,
} = require('../utils/branchCompat');

/**
 * Paket data awal layar POS — mengurangi merge manual di FE.
 */
async function getCatalogBootstrap(user, options = {}) {
  const {
    productLimit = 100,
    inventoryLimit = 100,
    includeInventory = true,
    includeInactive = false,
  } = options;

  const profile = await authService.getProfile(user.sub);

  const categoriesPos = categoryService.listPosCategories();
  const categoriesMaster = await categoryService.listCategories();
  const allBranches = await branchService.listBranches();

  const effectiveBranchId = resolveEffectiveBranchForUser({
    role: profile.role,
    branchId: profile.branchId,
    activeBranchId: profile.activeBranchId,
  });

  const branches =
    profile.role !== 'admin' && effectiveBranchId
      ? allBranches.filter((b) => b.branchId === effectiveBranchId)
      : allBranches;

  const products = await productService.listProducts({
    limit: productLimit,
    includeInactive,
  });
  const services = await productService.listServices({
    limit: productLimit,
    includeInactive,
  });

  let inventory = [];
  if (includeInventory && effectiveBranchId) {
    inventory = await inventoryService.listInventory({
      branchId: effectiveBranchId,
      limit: inventoryLimit,
    });
  }

  const branchFields = enrichBranchFields(effectiveBranchId);

  return {
    user: profile,
    branches,
    categories: {
      pos: categoriesPos,
      master: categoriesMaster,
    },
    products,
    services,
    inventory,
    activeBranch: {
      ...branchFields,
      effectiveBranchId: effectiveBranchId,
    },
    stockByBranch: buildStockByBranchKeys(inventory, effectiveBranchId),
  };
}

/**
 * Indeks stok per cabang dengan kunci numerik (mock) dan BR0x.
 */
function buildStockByBranchKeys(inventoryRows, branchId) {
  const normalized = normalizeBranchId(branchId);
  if (!normalized || !inventoryRows.length) {
    return {};
  }

  const fields = enrichBranchFields(normalized);
  const byProduct = {};

  for (const row of inventoryRows) {
    byProduct[row.productId] = {
      stockQty: row.stockQty,
      minimumStock: row.minimumStock,
      isLowStock: row.isLowStock,
    };
  }

  const payload = {
    [normalized]: byProduct,
  };

  if (fields.branchNumericId) {
    payload[fields.branchNumericId] = byProduct;
    payload[String(fields.branchNumericId)] = byProduct;
  }

  return payload;
}

module.exports = { getCatalogBootstrap };
