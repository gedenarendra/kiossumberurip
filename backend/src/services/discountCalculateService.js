'use strict';

const pool = require('../db/pool');

/** Batas diskon rekanan — API Contract / Project Plan. */
const REKANAN_MAX_DISCOUNT_PCT = 15;

const CUSTOMER_ALIASES = {
  general: 'umum',
  partner: 'rekanan',
};

function normalizeCustomerType(raw) {
  if (!raw) return null;
  const key = String(raw).toLowerCase();
  return CUSTOMER_ALIASES[key] || key;
}

function roundMoney(value) {
  return Math.round(Number(value) || 0);
}

function roundPct(value) {
  return Math.round((Number(value) || 0) * 100) / 100;
}

async function fetchCustomer(customerId) {
  const { rows } = await pool.query(
    `SELECT customer_id, customer_type, customer_name, partner_fee_pct, is_active
     FROM customers
     WHERE customer_id = $1
     LIMIT 1`,
    [customerId]
  );

  return rows[0] || null;
}

async function fetchDiscountRule(customerType) {
  const { rows } = await pool.query(
    `SELECT
       customer_type,
       mode,
       default_pct_of_limit,
       max_pct_of_limit,
       rule_status
     FROM discount_rules
     WHERE customer_type = $1
     LIMIT 1`,
    [customerType]
  );

  return rows[0] || null;
}

async function fetchProductsByIds(productIds) {
  const { rows } = await pool.query(
    `SELECT
       p.product_id,
       p.product_name,
       p.category_name,
       p.selling_price,
       p.discount_percentage,
       p.is_active,
       c.standard_discount_min_pct,
       c.standard_discount_max_pct
     FROM products p
     INNER JOIN categories c ON c.category_name = p.category_name
     WHERE p.product_id = ANY($1::varchar[])`,
    [productIds]
  );

  const map = new Map();
  for (const row of rows) {
    map.set(row.product_id, row);
  }
  return map;
}

/**
 * Hitung % diskon baris: harga dari DB, tidak mempercayai diskon final frontend.
 */
function resolveLineDiscountPct({
  product,
  rule,
  customerType,
  requestedDiscountPct,
}) {
  const productMax = Number(product.discount_percentage) || 0;
  const categoryMax = Number(product.standard_discount_max_pct);

  let allowedMax = productMax;

  if (Number.isFinite(categoryMax)) {
    allowedMax = Math.min(allowedMax, categoryMax);
  }

  if (customerType === 'rekanan') {
    allowedMax = Math.min(allowedMax, REKANAN_MAX_DISCOUNT_PCT);
  }

  const defaultFactor = Number(rule.default_pct_of_limit) / 100;
  const maxFactor = Number(rule.max_pct_of_limit) / 100;

  const autoDefaultPct = roundPct(productMax * defaultFactor);
  const negotiableCapPct = roundPct(Math.min(productMax * maxFactor, allowedMax));

  let appliedPct;

  if (rule.mode === 'otomatis') {
    appliedPct = Math.min(autoDefaultPct, negotiableCapPct);
  } else if (
    requestedDiscountPct !== undefined &&
    requestedDiscountPct !== null
  ) {
    const requested = Number(requestedDiscountPct);

    if (Number.isNaN(requested) || requested < 0 || requested > 100) {
      throw Object.assign(new Error('requestedDiscountPct tidak valid'), {
        status: 400,
        code: 'INVALID_DISCOUNT_REQUEST',
      });
    }

    if (requested - negotiableCapPct > 0.001) {
      throw Object.assign(
        new Error(
          `Diskon ${requested}% melebihi batas ${negotiableCapPct}% untuk produk ${product.product_id}`
        ),
        {
          status: 422,
          code: 'DISCOUNT_EXCEEDS_LIMIT',
          details: {
            productId: product.product_id,
            requestedDiscountPct: requested,
            maxAllowedDiscountPct: negotiableCapPct,
          },
        }
      );
    }

    appliedPct = roundPct(requested);
  } else {
    appliedPct = Math.min(autoDefaultPct, negotiableCapPct);
  }

  if (appliedPct - allowedMax > 0.001) {
    appliedPct = allowedMax;
  }

  if (appliedPct - productMax > 0.001) {
    throw Object.assign(
      new Error(
        `Diskon melebihi batas produk ${product.discount_percentage}%`
      ),
      {
        status: 422,
        code: 'DISCOUNT_EXCEEDS_PRODUCT_LIMIT',
        details: { productId: product.product_id, productMaxPct: productMax },
      }
    );
  }

  return {
    discountPctApplied: roundPct(appliedPct),
    maxAllowedDiscountPct: negotiableCapPct,
    productMaxDiscountPct: roundPct(productMax),
    discountMode: rule.mode,
  };
}

/**
 * Kalkulasi keranjang POS — fee rekanan terpisah (biaya toko), bukan diskon.
 */
async function calculateDiscounts({
  customerType: customerTypeInput,
  customerId,
  items,
}) {
  if (!items || items.length === 0) {
    throw Object.assign(new Error('items tidak boleh kosong'), {
      status: 400,
      code: 'EMPTY_ITEMS',
    });
  }

  let customerType = normalizeCustomerType(customerTypeInput);
  let partnerFeePct = 0;
  let customerName = null;

  if (customerId) {
    const customer = await fetchCustomer(customerId);

    if (!customer || !customer.is_active) {
      throw Object.assign(new Error('Pelanggan tidak ditemukan'), {
        status: 404,
        code: 'CUSTOMER_NOT_FOUND',
      });
    }

    customerType = customer.customer_type;
    customerName = customer.customer_name;
    partnerFeePct = customer.partner_fee_pct
      ? Number(customer.partner_fee_pct)
      : 0;
  }

  if (!customerType) {
    customerType = 'umum';
  }

  customerType = normalizeCustomerType(customerType);

  const allowedTypes = new Set([
    'umum',
    'rekanan',
    'keluarga',
    'pemerintah',
  ]);

  if (!allowedTypes.has(customerType)) {
    throw Object.assign(new Error('customerType tidak valid'), {
      status: 400,
      code: 'INVALID_CUSTOMER_TYPE',
    });
  }

  const rule = await fetchDiscountRule(customerType);

  if (!rule) {
    throw Object.assign(new Error('Aturan diskon tidak tersedia'), {
      status: 422,
      code: 'DISCOUNT_RULE_NOT_FOUND',
    });
  }

  const status = String(rule.rule_status || '').toLowerCase();
  if (status.includes('nonaktif') || status === 'inactive') {
    throw Object.assign(new Error('Aturan diskon tidak aktif'), {
      status: 422,
      code: 'DISCOUNT_RULE_INACTIVE',
    });
  }

  const productIds = [...new Set(items.map((i) => i.productId))];
  const productMap = await fetchProductsByIds(productIds);

  const lineResults = [];
  let grossAmount = 0;
  let totalDiscountAmount = 0;
  let netAmount = 0;

  for (const item of items) {
    const product = productMap.get(item.productId);

    if (!product || !product.is_active) {
      throw Object.assign(
        new Error(`Produk ${item.productId} tidak ditemukan`),
        {
          status: 404,
          code: 'PRODUCT_NOT_FOUND',
          details: { productId: item.productId },
        }
      );
    }

    const quantity = item.quantity;
    const unitPrice = Number(product.selling_price);
    const lineGross = unitPrice * quantity;

    const discountMeta = resolveLineDiscountPct({
      product,
      rule,
      customerType,
      requestedDiscountPct: item.requestedDiscountPct,
    });

    const discountAmount = roundMoney(
      lineGross * (discountMeta.discountPctApplied / 100)
    );
    const lineNet = lineGross - discountAmount;

    grossAmount += lineGross;
    totalDiscountAmount += discountAmount;
    netAmount += lineNet;

    lineResults.push({
      productId: product.product_id,
      productName: product.product_name,
      categoryName: product.category_name,
      quantity,
      unitPrice,
      lineGross,
      discountPctApplied: discountMeta.discountPctApplied,
      discountAmount,
      lineNet,
      maxAllowedDiscountPct: discountMeta.maxAllowedDiscountPct,
      productMaxDiscountPct: discountMeta.productMaxDiscountPct,
    });
  }

  const partnerFeeAmount =
    customerType === 'rekanan' && partnerFeePct > 0
      ? roundMoney(netAmount * partnerFeePct)
      : 0;

  return {
    customerId: customerId || null,
    customerType,
    customerName,
    discountMode: rule.mode,
    items: lineResults,
    totals: {
      grossAmount,
      totalDiscountAmount,
      netAmount,
      partnerFeePct: Number(partnerFeePct) || 0,
      /** Biaya toko — tidak mengurangi tagihan pelanggan. */
      partnerFeeAmount,
      amountDue: netAmount,
    },
    pricingNote:
      'amountDue = harga setelah diskon baris. partnerFeeAmount adalah biaya toko (other_cost), bukan diskon pelanggan.',
    data_source: 'synthetic',
  };
}

module.exports = { calculateDiscounts, normalizeCustomerType };
