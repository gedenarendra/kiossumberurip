"use strict";

const pool = require("../db/pool");
const { isServiceCategoryName } = require("../utils/categoryCompat");
const {
  calculateDiscounts,
  normalizeCustomerType,
} = require("./discountCalculateService");
const { getDiscountRules } = require("./discountRuleService");

function createAppError(status, code, message) {
  const err = new Error(message);
  err.status = status;
  err.code = code;
  return err;
}

/**
 * Harga jual produk/jasa tanpa harga modal (product_costs dilarang).
 */
async function getProductPrice(productId) {
  const { rows } = await pool.query(
    `SELECT product_id, product_name, category_name, selling_price, is_active
     FROM products
     WHERE product_id = $1
     LIMIT 1`,
    [productId],
  );

  const row = rows[0];
  if (!row) {
    throw createAppError(
      404,
      "PRODUCT_NOT_FOUND",
      `Produk ${productId} tidak ditemukan`,
    );
  }

  return {
    product_id: row.product_id,
    product_name: row.product_name,
    category_name: row.category_name,
    selling_price: Number(row.selling_price),
    currency: "IDR",
    is_active: Boolean(row.is_active),
  };
}

/**
 * Stok produk di cabang tertentu (jasa mengembalikan stock_qty = null).
 */
async function getProductStock({ productId, branchId }) {
  const prodRes = await pool.query(
    `SELECT product_id, product_name, category_name, is_active
     FROM products
     WHERE product_id = $1
     LIMIT 1`,
    [productId],
  );
  const product = prodRes.rows[0];
  if (!product || !product.is_active) {
    throw createAppError(
      404,
      "PRODUCT_NOT_FOUND",
      `Produk ${productId} tidak ditemukan`,
    );
  }

  const branchRes = await pool.query(
    `SELECT branch_id, branch_name, is_active
     FROM branches
     WHERE branch_id = $1
     LIMIT 1`,
    [branchId],
  );
  const branch = branchRes.rows[0];
  if (!branch || !branch.is_active) {
    throw createAppError(
      404,
      "BRANCH_NOT_FOUND",
      `Cabang ${branchId} tidak ditemukan`,
    );
  }

  const isService = isServiceCategoryName(product.category_name);
  if (isService) {
    return {
      product_id: product.product_id,
      product_name: product.product_name,
      branch_id: branch.branch_id,
      branch_name: branch.branch_name,
      is_service: true,
      stock_qty: null,
      minimum_stock: null,
      as_of_date: new Date().toISOString().slice(0, 10),
    };
  }

  const invRes = await pool.query(
    `SELECT stock_qty, minimum_stock, to_char(COALESCE(as_of_date, updated_at::date), 'YYYY-MM-DD') AS as_of_date
     FROM inventory
     WHERE branch_id = $1 AND product_id = $2
     LIMIT 1`,
    [branchId, productId],
  );
  const inv = invRes.rows[0];
  if (!inv) {
    throw createAppError(
      404,
      "INVENTORY_NOT_FOUND",
      `Stok produk ${productId} di cabang ${branchId} tidak ditemukan`,
    );
  }

  return {
    product_id: product.product_id,
    product_name: product.product_name,
    branch_id: branch.branch_id,
    branch_name: branch.branch_name,
    is_service: false,
    stock_qty: Number(inv.stock_qty),
    minimum_stock: Number(inv.minimum_stock),
    as_of_date: inv.as_of_date,
  };
}

/**
 * Kalkulasi aturan & estimasi harga setelah diskon menggunakan discountCalculateService.
 */
async function getProductDiscount({ productId, customerType = "umum" }) {
  const normalizedType = normalizeCustomerType(customerType) || "umum";

  try {
    const calc = await calculateDiscounts({
      customerType: normalizedType,
      items: [{ productId, quantity: 1 }],
    });
    const line = calc.items[0];
    const maxPct = Number(line.maxAllowedDiscountPct || 0);
    const estMax = Math.round(line.unitPrice * (1 - maxPct / 100));

    return {
      product_id: line.productId,
      product_name: line.productName,
      customer_type: calc.customerType,
      mode: calc.discountMode,
      default_discount_pct: Number(line.discountPctApplied),
      maximum_discount_pct: maxPct,
      selling_price: Number(line.unitPrice),
      estimated_price_after_default_discount: Number(line.lineNet),
      estimated_price_after_max_discount: estMax,
      currency: "IDR",
    };
  } catch (err) {
    if (err.code === "DISCOUNT_RULE_INACTIVE") {
      const priceInfo = await getProductPrice(productId);
      if (!priceInfo.is_active) {
        throw createAppError(
          404,
          "PRODUCT_NOT_FOUND",
          `Produk ${productId} tidak ditemukan`,
        );
      }
      return {
        product_id: priceInfo.product_id,
        product_name: priceInfo.product_name,
        customer_type: normalizedType,
        mode: "inactive",
        default_discount_pct: 0,
        maximum_discount_pct: 0,
        selling_price: priceInfo.selling_price,
        estimated_price_after_default_discount: priceInfo.selling_price,
        estimated_price_after_max_discount: priceInfo.selling_price,
        currency: "IDR",
      };
    }
    throw err;
  }
}

/**
 * Sinkronisasi katalog produk untuk in-memory cache AE (tanpa cost_price).
 */
async function getCatalogUpdates({ updatedSince = null } = {}) {
  const params = [];
  let whereSql = "";

  if (updatedSince) {
    params.push(updatedSince);
    whereSql = "WHERE updated_at >= $1";
  }

  const { rows } = await pool.query(
    `SELECT
       product_id,
       product_name,
       category_name,
       subcategory,
       brand,
       size_spec,
       is_active,
       updated_at
     FROM products
     ${whereSql}
     ORDER BY product_id`,
    params,
  );

  let lastUpdated = null;
  const products = rows.map((row) => {
    if (row.updated_at && (!lastUpdated || row.updated_at > lastUpdated)) {
      lastUpdated = row.updated_at;
    }
    return {
      product_id: row.product_id,
      product_name: row.product_name,
      category_name: row.category_name,
      subcategory: row.subcategory,
      brand: row.brand,
      size_spec: row.size_spec,
      is_active: Boolean(row.is_active),
    };
  });

  return {
    products,
    total: products.length,
    last_updated: lastUpdated
      ? new Date(lastUpdated).toISOString()
      : new Date().toISOString(),
  };
}

/**
 * Daftar ringkas seluruh produk aktif (hanya product_id dan product_name) untuk lookup AE.
 */
async function listProductNames() {
  const { rows } = await pool.query(
    `SELECT product_id, product_name
     FROM products
     WHERE is_active = TRUE
     ORDER BY product_id`,
  );

  const products = rows.map((row) => ({
    product_id: row.product_id,
    product_name: row.product_name,
  }));

  return {
    products,
    total: products.length,
  };
}

/**
 * Daftar aturan diskon per tipe pelanggan dan batas diskon per kategori untuk AE.
 */
async function getDiscountRulesList() {
  const { by_customer_type, limit_by_category } = await getDiscountRules();
  return {
    by_customer_type,
    limit_by_category,
  };
}

module.exports = {
  getProductPrice,
  getProductStock,
  getProductDiscount,
  getCatalogUpdates,
  listProductNames,
  getDiscountRulesList,
};
