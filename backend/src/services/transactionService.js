'use strict';

const pool = require('../db/pool');
const discountCalculateService = require('./discountCalculateService');

const SERVICE_CATEGORY = 'Jasa servis';
const { BRANCH_IDS } = require('../utils/branchCompat');
const { isServiceCategoryName } = require('../utils/categoryCompat');

function roundMoney(value) {
  return Math.round(Number(value) || 0);
}

function jakartaDateString() {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Jakarta',
  }).format(new Date());
}

function jakartaDateCompact() {
  return jakartaDateString().replace(/-/g, '');
}

function mapTransactionType(customerType) {
  switch (customerType) {
    case 'rekanan':
      return 'rekanan';
    case 'pemerintah':
      return 'pemerintah_inaproc';
    default:
      return 'retail';
  }
}

async function fetchCostMap(client, productIds) {
  const { rows } = await client.query(
    `SELECT product_id, cost_price FROM product_costs WHERE product_id = ANY($1::varchar[])`,
    [productIds]
  );
  const map = new Map();
  for (const row of rows) {
    map.set(row.product_id, Number(row.cost_price) || 0);
  }
  return map;
}

async function nextTransactionId(client, branchId, dateCompact) {
  const prefix = `TRX-${branchId}-${dateCompact}-`;
  const { rows } = await client.query(
    `SELECT transaction_id
     FROM transactions
     WHERE transaction_id LIKE $1
     ORDER BY transaction_id DESC
     LIMIT 1`,
    [`${prefix}%`]
  );

  let seq = 1;
  if (rows[0]) {
    const tail = rows[0].transaction_id.slice(prefix.length);
    const parsed = parseInt(tail, 10);
    if (!Number.isNaN(parsed)) {
      seq = parsed + 1;
    }
  }

  return `${prefix}${String(seq).padStart(3, '0')}`;
}

async function allocateDetailIds(client, count) {
  const { rows } = await client.query(
    `SELECT COALESCE(MAX(CAST(SUBSTRING(detail_id FROM 5) AS INTEGER)), 0) AS max_id
     FROM transaction_details`
  );
  let start = Number(rows[0].max_id) || 0;
  const ids = [];
  for (let i = 0; i < count; i += 1) {
    start += 1;
    ids.push(`DTL-${String(start).padStart(6, '0')}`);
  }
  return ids;
}

/**
 * Simpan transaksi POS atomik: header, detail, stok (kecuali jasa), stock_movements.
 */
async function createTransaction({
  user,
  branchId,
  customerType,
  customerId,
  items,
  paymentMethod,
  paymentAmount,
  discountReason,
}) {
  if (!BRANCH_IDS.has(branchId)) {
    throw Object.assign(new Error('branchId tidak valid'), {
      status: 400,
      code: 'INVALID_BRANCH',
    });
  }

  const pricing = await discountCalculateService.calculateDiscounts({
    customerType,
    customerId,
    items,
  });

  const amountDue = pricing.totals.amountDue;
  const paid = roundMoney(paymentAmount);

  if (paid < amountDue) {
    throw Object.assign(
      new Error(
        `Pembayaran (${paid}) kurang dari tagihan (${amountDue})`
      ),
      {
        status: 400,
        code: 'PAYMENT_INSUFFICIENT',
        details: { amountDue, paymentAmount: paid },
      }
    );
  }

  const changeAmount = paid - amountDue;
  const productIds = pricing.items.map((line) => line.productId);

  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    const costMap = await fetchCostMap(client, productIds);
    const physicalLines = pricing.items.filter(
      (line) => line.categoryName !== SERVICE_CATEGORY
    );

    for (const line of physicalLines) {
      const { rows } = await client.query(
        `SELECT stock_qty
         FROM inventory
         WHERE branch_id = $1 AND product_id = $2
         FOR UPDATE`,
        [branchId, line.productId]
      );

      if (rows.length === 0) {
        throw Object.assign(
          new Error(
            `Produk ${line.productId} tidak tersedia di inventori cabang ${branchId}`
          ),
          {
            status: 409,
            code: 'INVENTORY_NOT_FOUND',
            details: { branchId, productId: line.productId },
          }
        );
      }

      if (rows[0].stock_qty < line.quantity) {
        throw Object.assign(
          new Error(
            `Stok tidak cukup untuk ${line.productId} (tersedia ${rows[0].stock_qty}, diminta ${line.quantity})`
          ),
          {
            status: 409,
            code: 'INSUFFICIENT_STOCK',
            details: {
              branchId,
              productId: line.productId,
              available: rows[0].stock_qty,
              requested: line.quantity,
            },
          }
        );
      }
    }

    const dateCompact = jakartaDateCompact();
    const transactionDate = jakartaDateString();
    const transactionId = await nextTransactionId(
      client,
      branchId,
      dateCompact
    );
    const detailIds = await allocateDetailIds(client, pricing.items.length);

    let totalCost = 0;
    const detailRows = pricing.items.map((line, index) => {
      const unitCost = costMap.get(line.productId) || 0;
      const costSubtotal = unitCost * line.quantity;
      const profit = line.lineNet - costSubtotal;
      totalCost += costSubtotal;

      return {
        detailId: detailIds[index],
        productId: line.productId,
        quantity: line.quantity,
        unitPrice: line.unitPrice,
        discount: line.discountAmount,
        discountPctApplied: line.discountPctApplied,
        subtotal: line.lineNet,
        costSubtotal,
        profit,
      };
    });

    const partnerFeeAmount = pricing.totals.partnerFeeAmount || 0;
    const grossProfit =
      pricing.totals.netAmount - totalCost - partnerFeeAmount;
    const totalItems = pricing.items.reduce(
      (sum, line) => sum + line.quantity,
      0
    );

    await client.query(
      `INSERT INTO transactions (
         transaction_id,
         branch_id,
         customer_id,
         transaction_date,
         transaction_type,
         customer_type_snapshot,
         total_items,
         gross_amount,
         discount_amount,
         net_amount,
         total_cost,
         other_cost,
         gross_profit,
         payment_method,
         payment_amount,
         change_amount,
         status,
         discount_reason,
         data_source,
         created_by
       ) VALUES (
         $1, $2, $3, $4, $5, $6, $7, $8, $9, $10,
         $11, $12, $13, $14, $15, $16, $17, $18, $19, $20
       )`,
      [
        transactionId,
        branchId,
        pricing.customerId,
        transactionDate,
        mapTransactionType(pricing.customerType),
        pricing.customerType,
        totalItems,
        pricing.totals.grossAmount,
        pricing.totals.totalDiscountAmount,
        pricing.totals.netAmount,
        totalCost,
        partnerFeeAmount,
        grossProfit,
        paymentMethod,
        paid,
        changeAmount,
        'completed',
        discountReason || null,
        'synthetic',
        user.sub,
      ]
    );

    for (const detail of detailRows) {
      await client.query(
        `INSERT INTO transaction_details (
           detail_id,
           transaction_id,
           product_id,
           quantity,
           unit_price,
           discount,
           discount_pct_applied,
           subtotal,
           cost_subtotal,
           profit
         ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
        [
          detail.detailId,
          transactionId,
          detail.productId,
          detail.quantity,
          detail.unitPrice,
          detail.discount,
          detail.discountPctApplied,
          detail.subtotal,
          detail.costSubtotal,
          detail.profit,
        ]
      );
    }

    for (const line of physicalLines) {
      const { rowCount } = await client.query(
        `UPDATE inventory
         SET stock_qty = stock_qty - $3,
             updated_at = NOW()
         WHERE branch_id = $1
           AND product_id = $2
           AND stock_qty >= $3`,
        [branchId, line.productId, line.quantity]
      );

      if (rowCount !== 1) {
        throw Object.assign(new Error('Gagal mengurangi stok'), {
          status: 409,
          code: 'STOCK_UPDATE_FAILED',
          details: { branchId, productId: line.productId },
        });
      }

      await client.query(
        `INSERT INTO stock_movements (
           branch_id,
           product_id,
           qty_change,
           reason,
           reference_type,
           reference_id
         ) VALUES ($1, $2, $3, 'sale', 'transaction', $4)`,
        [branchId, line.productId, -line.quantity, transactionId]
      );
    }

    await client.query('COMMIT');

    return {
      transactionId,
      branchId,
      transactionDate,
      transactionType: mapTransactionType(pricing.customerType),
      customerId: pricing.customerId,
      customerType: pricing.customerType,
      customerName: pricing.customerName,
      discountMode: pricing.discountMode,
      items: pricing.items.map((line, idx) => ({
        ...line,
        detailId: detailRows[idx].detailId,
        costSubtotal: detailRows[idx].costSubtotal,
        profit: detailRows[idx].profit,
      })),
      totals: {
        grossAmount: pricing.totals.grossAmount,
        totalDiscountAmount: pricing.totals.totalDiscountAmount,
        netAmount: pricing.totals.netAmount,
        totalCost,
        partnerFeeAmount,
        grossProfit,
        amountDue,
        paymentAmount: paid,
        changeAmount,
      },
      paymentMethod,
      status: 'completed',
      data_source: 'synthetic',
    };
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

async function listTransactions({
  branchId,
  dateFrom,
  dateTo,
  customerId,
  search,
  limit = 50,
  offset = 0,
}) {
  const conditions = ['1=1'];
  const params = [];

  if (branchId) {
    params.push(branchId);
    conditions.push(`t.branch_id = $${params.length}`);
  }

  if (dateFrom) {
    params.push(dateFrom);
    conditions.push(`t.transaction_date >= $${params.length}::date`);
  }

  if (dateTo) {
    params.push(dateTo);
    conditions.push(`t.transaction_date <= $${params.length}::date`);
  }

  if (customerId) {
    params.push(customerId);
    conditions.push(`t.customer_id = $${params.length}`);
  }

  if (search) {
    params.push(`%${search}%`);
    conditions.push(`t.transaction_id ILIKE $${params.length}`);
  }

  const whereClause = conditions.join(' AND ');

  const countResult = await pool.query(
    `SELECT COUNT(*)::int AS total
     FROM transactions t
     WHERE ${whereClause}`,
    params
  );
  const total = countResult.rows[0]?.total ?? 0;

  params.push(limit, offset);
  const limitIdx = params.length - 1;
  const offsetIdx = params.length;

  const { rows } = await pool.query(
    `SELECT
       t.transaction_id,
       t.branch_id,
       b.branch_name,
       to_char(t.transaction_date, 'YYYY-MM-DD') AS transaction_date,
       t.transaction_type,
       t.customer_type_snapshot,
       t.customer_id,
       c.customer_name,
       t.total_items,
       t.gross_amount,
       t.discount_amount,
       t.net_amount,
       t.payment_method,
       t.payment_amount,
       t.change_amount,
       t.status,
       t.data_source,
       t.created_at
     FROM transactions t
     INNER JOIN branches b ON b.branch_id = t.branch_id
     LEFT JOIN customers c ON c.customer_id = t.customer_id
     WHERE ${whereClause}
     ORDER BY t.transaction_date DESC, t.transaction_id DESC
     LIMIT $${limitIdx} OFFSET $${offsetIdx}`,
    params
  );

  return {
    total,
    items: rows.map((row) => ({
      transactionId: row.transaction_id,
      branchId: row.branch_id,
      branchName: row.branch_name,
      transactionDate: row.transaction_date,
      transactionType: row.transaction_type,
      customerType: row.customer_type_snapshot,
      customerId: row.customer_id,
      customerName: row.customer_name,
      totalItems: row.total_items,
      grossAmount: row.gross_amount,
      discountAmount: row.discount_amount,
      netAmount: row.net_amount,
      paymentMethod: row.payment_method,
      paymentAmount: row.payment_amount,
      changeAmount: row.change_amount,
      status: row.status,
      data_source: row.data_source || 'synthetic',
      createdAt: row.created_at,
    })),
  };
}

async function fetchTransactionHeader(transactionId, { branchScope }) {
  const params = [transactionId];
  let branchClause = '';

  if (branchScope) {
    params.push(branchScope);
    branchClause = ` AND t.branch_id = $${params.length}`;
  }

  const { rows } = await pool.query(
    `SELECT
       t.transaction_id,
       t.branch_id,
       b.branch_name,
       t.customer_id,
       to_char(t.transaction_date, 'YYYY-MM-DD') AS transaction_date,
       t.transaction_type,
       t.customer_type_snapshot,
       t.total_items,
       t.gross_amount,
       t.discount_amount,
       t.net_amount,
       t.total_cost,
       t.other_cost,
       t.gross_profit,
       t.payment_method,
       t.payment_amount,
       t.change_amount,
       t.status,
       t.discount_reason,
       t.created_at,
       t.created_by,
       c.customer_name
     FROM transactions t
     INNER JOIN branches b ON b.branch_id = t.branch_id
     LEFT JOIN customers c ON c.customer_id = t.customer_id
     WHERE t.transaction_id = $1${branchClause}
     LIMIT 1`,
    params
  );

  if (rows.length === 0) {
    throw Object.assign(new Error('Transaksi tidak ditemukan'), {
      status: 404,
      code: 'TRANSACTION_NOT_FOUND',
    });
  }

  return rows[0];
}

async function fetchTransactionLines(transactionId, { includeFinancials }) {
  const financialCols = includeFinancials
    ? `d.cost_subtotal,
       d.profit,`
    : '';

  const { rows } = await pool.query(
    `SELECT
       d.detail_id,
       d.product_id,
       p.product_name,
       p.category_name,
       d.quantity,
       d.unit_price,
       d.discount,
       d.discount_pct_applied,
       d.subtotal,
       ${financialCols}
       d.created_at
     FROM transaction_details d
     INNER JOIN products p ON p.product_id = d.product_id
     WHERE d.transaction_id = $1
     ORDER BY d.detail_id`,
    [transactionId]
  );

  return rows.map((row) => {
    const line = {
      detailId: row.detail_id,
      productId: row.product_id,
      productName: row.product_name,
      categoryName: row.category_name,
      quantity: row.quantity,
      unitPrice: row.unit_price,
      discountAmount: row.discount,
      discountPctApplied: Number(row.discount_pct_applied),
      lineNet: row.subtotal,
    };

    if (includeFinancials) {
      line.costSubtotal = row.cost_subtotal;
      line.profit = row.profit;
    }

    return line;
  });
}

async function getTransactionById(transactionId, { branchScope, includeFinancials }) {
  const header = await fetchTransactionHeader(transactionId, { branchScope });
  const items = await fetchTransactionLines(transactionId, { includeFinancials });

  const payload = {
    transactionId: header.transaction_id,
    branchId: header.branch_id,
    branchName: header.branch_name,
    transactionDate: header.transaction_date,
    customerId: header.customer_id,
    customerName: header.customer_name,
    customerType: header.customer_type_snapshot,
    transactionType: header.transaction_type,
    paymentMethod: header.payment_method,
    paymentAmount: header.payment_amount,
    changeAmount: header.change_amount,
    status: header.status,
    discountReason: header.discount_reason,
    totals: {
      grossAmount: header.gross_amount,
      discountAmount: header.discount_amount,
      netAmount: header.net_amount,
      partnerFeeAmount: header.other_cost,
      amountDue: header.net_amount,
    },
    items,
    createdAt: header.created_at,
    data_source: 'synthetic',
  };

  if (includeFinancials) {
    payload.totals.totalCost = header.total_cost;
    payload.totals.grossProfit = header.gross_profit;
    payload.createdBy = header.created_by;
  }

  return payload;
}

async function getReceipt(transactionId, { branchScope }) {
  const params = [transactionId];
  let branchClause = '';

  if (branchScope) {
    params.push(branchScope);
    branchClause = ` AND t.branch_id = $${params.length}`;
  }

  const { rows: headerRows } = await pool.query(
    `SELECT
       t.transaction_id,
       t.branch_id,
       b.branch_name,
       t.customer_id,
       to_char(t.transaction_date, 'YYYY-MM-DD') AS transaction_date,
       t.transaction_type,
       t.customer_type_snapshot,
       t.total_items,
       t.gross_amount,
       t.discount_amount,
       t.net_amount,
       t.other_cost,
       t.payment_method,
       t.payment_amount,
       t.change_amount,
       t.status,
       t.created_at,
       c.customer_name
     FROM transactions t
     INNER JOIN branches b ON b.branch_id = t.branch_id
     LEFT JOIN customers c ON c.customer_id = t.customer_id
     WHERE t.transaction_id = $1${branchClause}
     LIMIT 1`,
    params
  );

  if (headerRows.length === 0) {
    throw Object.assign(new Error('Transaksi tidak ditemukan'), {
      status: 404,
      code: 'TRANSACTION_NOT_FOUND',
    });
  }

  const header = headerRows[0];

  const { rows: details } = await pool.query(
    `SELECT
       d.detail_id,
       d.product_id,
       p.product_name,
       p.category_name,
       d.quantity,
       d.unit_price,
       d.discount,
       d.discount_pct_applied,
       d.subtotal
     FROM transaction_details d
     INNER JOIN products p ON p.product_id = d.product_id
     WHERE d.transaction_id = $1
     ORDER BY d.detail_id`,
    [transactionId]
  );

  return {
    transactionId: header.transaction_id,
    branchId: header.branch_id,
    branchName: header.branch_name,
    transactionDate: header.transaction_date,
    customerId: header.customer_id,
    customerName: header.customer_name,
    customerType: header.customer_type_snapshot,
    transactionType: header.transaction_type,
    paymentMethod: header.payment_method,
    paymentAmount: header.payment_amount,
    changeAmount: header.change_amount,
    status: header.status,
    totals: {
      grossAmount: header.gross_amount,
      discountAmount: header.discount_amount,
      netAmount: header.net_amount,
      partnerFeeAmount: header.other_cost,
      amountDue: header.net_amount,
    },
    items: details.map((row) => ({
      detailId: row.detail_id,
      productId: row.product_id,
      productName: row.product_name,
      categoryName: row.category_name,
      quantity: row.quantity,
      unitPrice: row.unit_price,
      discountAmount: row.discount,
      discountPctApplied: Number(row.discount_pct_applied),
      lineNet: row.subtotal,
    })),
    createdAt: header.created_at,
    data_source: 'synthetic',
  };
}

/**
 * Batalkan transaksi (void): ubah status ke 'cancelled', kembalikan stok produk fisik, dan catat stock_movements.
 */
async function cancelTransaction(transactionId, { reason = null } = {}) {
  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    const headerRes = await client.query(
      `SELECT transaction_id, branch_id, status
       FROM transactions
       WHERE transaction_id = $1
       FOR UPDATE`,
      [transactionId]
    );

    if (headerRes.rows.length === 0) {
      throw Object.assign(
        new Error(`Transaksi ${transactionId} tidak ditemukan`),
        {
          status: 404,
          code: 'TRANSACTION_NOT_FOUND',
        }
      );
    }

    const header = headerRes.rows[0];
    if (header.status === 'cancelled') {
      throw Object.assign(
        new Error(`Transaksi ${transactionId} sudah dibatalkan`),
        {
          status: 409,
          code: 'TRANSACTION_ALREADY_CANCELLED',
        }
      );
    }

    const detailRes = await client.query(
      `SELECT d.product_id, d.quantity, p.category_name
       FROM transaction_details d
       INNER JOIN products p ON p.product_id = d.product_id
       WHERE d.transaction_id = $1`,
      [transactionId]
    );

    const restoredItems = [];
    for (const line of detailRes.rows) {
      if (isServiceCategoryName(line.category_name)) {
        continue;
      }

      const qty = Number(line.quantity) || 0;
      if (qty <= 0) {
        continue;
      }

      const invRes = await client.query(
        `UPDATE inventory
         SET stock_qty = stock_qty + $3,
             updated_at = NOW()
         WHERE branch_id = $1 AND product_id = $2
         RETURNING stock_qty`,
        [header.branch_id, line.product_id, qty]
      );

      if (invRes.rows.length > 0) {
        restoredItems.push({
          productId: line.product_id,
          quantity: qty,
          stockQty: Number(invRes.rows[0].stock_qty),
        });

        await client.query(
          `INSERT INTO stock_movements (
             branch_id,
             product_id,
             qty_change,
             reason,
             reference_type,
             reference_id
           ) VALUES ($1, $2, $3, 'adjustment', 'transaction_cancel', $4)`,
          [header.branch_id, line.product_id, qty, transactionId]
        );
      }
    }

    await client.query(
      `UPDATE transactions
       SET status = 'cancelled',
           updated_at = NOW()
       WHERE transaction_id = $1`,
      [transactionId]
    );

    await client.query('COMMIT');

    return {
      transactionId,
      branchId: header.branch_id,
      status: 'cancelled',
      reason: reason || null,
      restoredItems,
    };
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

module.exports = {
  createTransaction,
  listTransactions,
  getTransactionById,
  getReceipt,
  cancelTransaction,
  SERVICE_CATEGORY,
};
