'use strict';

const ExcelJS = require('exceljs');
const pool = require('../db/pool');
const { isServiceCategoryName } = require('../utils/categoryCompat');

const ALLOWED_CUSTOMER_TYPES = new Set([
  'umum',
  'rekanan',
  'keluarga',
  'pemerintah',
]);
const ALLOWED_PAYMENT_METHODS = new Set(['cash', 'qris', 'transfer']);

const HEADER_ALIASES = {
  tanggal_transaksi: 'tanggal_transaksi',
  tanggal: 'tanggal_transaksi',
  transaction_date: 'tanggal_transaksi',
  kode_cabang: 'kode_cabang',
  cabang: 'kode_cabang',
  branch_id: 'kode_cabang',
  branch_name: 'kode_cabang',
  kode_produk: 'kode_produk',
  produk: 'kode_produk',
  product_id: 'kode_produk',
  product_name: 'kode_produk',
  qty: 'qty',
  quantity: 'qty',
  jumlah: 'qty',
  no_nota: 'no_nota',
  no_transaksi: 'no_nota',
  invoice: 'no_nota',
  tipe_pelanggan: 'tipe_pelanggan',
  customer_type: 'tipe_pelanggan',
  kode_pelanggan: 'kode_pelanggan',
  customer_id: 'kode_pelanggan',
  harga_satuan: 'harga_satuan',
  unit_price: 'harga_satuan',
  harga: 'harga_satuan',
  diskon_rupiah: 'diskon_rupiah',
  diskon: 'diskon_rupiah',
  discount: 'diskon_rupiah',
  metode_pembayaran: 'metode_pembayaran',
  payment_method: 'metode_pembayaran',
};

function appError(status, code, message, details) {
  return Object.assign(new Error(message), { status, code, details });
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

function cellText(value) {
  if (value === null || value === undefined) return '';
  if (typeof value === 'object') {
    if (value.text !== undefined) return String(value.text).trim();
    if (value.result !== undefined) return String(value.result).trim();
    if (Array.isArray(value.richText)) {
      return value.richText.map((t) => t.text || '').join('').trim();
    }
  }
  return String(value).trim();
}

function parseExcelDate(value) {
  if (value === null || value === undefined || value === '') return null;

  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    const y = value.getUTCFullYear();
    const m = String(value.getUTCMonth() + 1).padStart(2, '0');
    const d = String(value.getUTCDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  if (typeof value === 'number' && Number.isFinite(value)) {
    // Excel serial date (days since 1899-12-30)
    const utcMs = Math.round((value - 25569) * 86400 * 1000);
    const dt = new Date(utcMs);
    if (!Number.isNaN(dt.getTime())) {
      const y = dt.getUTCFullYear();
      const m = String(dt.getUTCMonth() + 1).padStart(2, '0');
      const d = String(dt.getUTCDate()).padStart(2, '0');
      return `${y}-${m}-${d}`;
    }
  }

  const str = cellText(value);
  if (/^\d{4}-\d{2}-\d{2}$/.test(str)) {
    const dt = new Date(`${str}T00:00:00Z`);
    if (!Number.isNaN(dt.getTime()) && dt.toISOString().slice(0, 10) === str) {
      return str;
    }
    return null;
  }

  const slashMatch = str.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
  if (slashMatch) {
    const dd = slashMatch[1].padStart(2, '0');
    const mm = slashMatch[2].padStart(2, '0');
    const yyyy = slashMatch[3];
    const iso = `${yyyy}-${mm}-${dd}`;
    const dt = new Date(`${iso}T00:00:00Z`);
    if (!Number.isNaN(dt.getTime()) && dt.toISOString().slice(0, 10) === iso) {
      return iso;
    }
  }

  return null;
}

function parseNonNegativeInt(value, fallback = null) {
  const str = cellText(value);
  if (!str) return fallback;
  const cleaned = str.replace(/[^\d.-]/g, '');
  const num = Number(cleaned);
  if (!Number.isFinite(num) || num < 0) return NaN;
  return Math.round(num);
}

/**
 * Buat file template .xlsx dinamis dengan dropdown kode cabang/produk & sheet referensi.
 */
async function generateTemplateWorkbook() {
  const [branchesRes, productsRes] = await Promise.all([
    pool.query(
      `SELECT branch_id, branch_name
       FROM branches
       WHERE is_active = TRUE
       ORDER BY branch_id`
    ),
    pool.query(
      `SELECT product_id, product_name, category_name, selling_price
       FROM products
       WHERE is_active = TRUE
       ORDER BY product_id`
    ),
  ]);

  const branches = branchesRes.rows;
  const products = productsRes.rows;

  const wb = new ExcelJS.Workbook();
  wb.creator = 'Kios Sumber Urip';
  wb.created = new Date();

  const sheet = wb.addWorksheet('Template Penjualan', {
    views: [{ state: 'frozen', ySplit: 1 }],
  });

  sheet.columns = [
    { header: 'tanggal_transaksi', key: 'tanggal_transaksi', width: 18 },
    { header: 'kode_cabang', key: 'kode_cabang', width: 16 },
    { header: 'kode_produk', key: 'kode_produk', width: 18 },
    { header: 'qty', key: 'qty', width: 10 },
    { header: 'no_nota', key: 'no_nota', width: 18 },
    { header: 'tipe_pelanggan', key: 'tipe_pelanggan', width: 16 },
    { header: 'kode_pelanggan', key: 'kode_pelanggan', width: 16 },
    { header: 'harga_satuan', key: 'harga_satuan', width: 16 },
    { header: 'diskon_rupiah', key: 'diskon_rupiah', width: 16 },
    { header: 'metode_pembayaran', key: 'metode_pembayaran', width: 18 },
  ];

  const headerRow = sheet.getRow(1);
  headerRow.font = { bold: true, color: { argb: 'FFFFFFFF' } };
  headerRow.fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: 'FF1E293B' },
  };
  headerRow.alignment = { vertical: 'middle', horizontal: 'center' };
  headerRow.height = 24;

  const sampleBranch = branches[0]?.branch_id || 'BR01';
  const sampleProduct = products[0]?.product_id || 'OLI-0001';
  const samplePrice = products[0]?.selling_price || 50000;
  const today = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Jakarta',
  }).format(new Date());

  sheet.addRow({
    tanggal_transaksi: today,
    kode_cabang: sampleBranch,
    kode_produk: sampleProduct,
    qty: 2,
    no_nota: 'NOTA-001',
    tipe_pelanggan: 'umum',
    kode_pelanggan: '',
    harga_satuan: samplePrice,
    diskon_rupiah: 0,
    metode_pembayaran: 'cash',
  });

  // Sheet 2: Referensi Data untuk lookup & dropdown
  const refSheet = wb.addWorksheet('Referensi Data');
  refSheet.columns = [
    { header: 'kode_cabang', key: 'branch_id', width: 14 },
    { header: 'nama_cabang', key: 'branch_name', width: 24 },
    { header: '', key: 'spacer', width: 4 },
    { header: 'kode_produk', key: 'product_id', width: 16 },
    { header: 'nama_produk', key: 'product_name', width: 42 },
    { header: 'kategori', key: 'category_name', width: 24 },
    { header: 'harga_jual', key: 'selling_price', width: 14 },
  ];

  const refHeader = refSheet.getRow(1);
  refHeader.font = { bold: true, color: { argb: 'FFFFFFFF' } };
  refHeader.fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: 'FF334155' },
  };

  const maxRows = Math.max(branches.length, products.length);
  for (let i = 0; i < maxRows; i += 1) {
    const b = branches[i];
    const p = products[i];
    refSheet.addRow({
      branch_id: b ? b.branch_id : '',
      branch_name: b ? b.branch_name : '',
      spacer: '',
      product_id: p ? p.product_id : '',
      product_name: p ? p.product_name : '',
      category_name: p ? p.category_name : '',
      selling_price: p ? Number(p.selling_price) : '',
    });
  }

  const branchEndRow = Math.max(2, branches.length + 1);
  const productEndRow = Math.max(2, products.length + 1);

  for (let rowIdx = 2; rowIdx <= 500; rowIdx += 1) {
    sheet.getCell(`B${rowIdx}`).dataValidation = {
      type: 'list',
      allowBlank: true,
      showErrorMessage: false,
      formulae: [`'Referensi Data'!$A$2:$A$${branchEndRow}`],
    };
    sheet.getCell(`C${rowIdx}`).dataValidation = {
      type: 'list',
      allowBlank: true,
      showErrorMessage: false,
      formulae: [`'Referensi Data'!$D$2:$D$${productEndRow}`],
    };
    sheet.getCell(`F${rowIdx}`).dataValidation = {
      type: 'list',
      allowBlank: true,
      showErrorMessage: false,
      formulae: ['"umum,rekanan,keluarga,pemerintah"'],
    };
    sheet.getCell(`J${rowIdx}`).dataValidation = {
      type: 'list',
      allowBlank: true,
      showErrorMessage: false,
      formulae: ['"cash,qris,transfer"'],
    };
  }

  return wb.xlsx.writeBuffer();
}

async function loadReferenceData(client = pool) {
  const [branchesRes, productsRes, costsRes, customersRes, inventoryRes] =
    await Promise.all([
      client.query(
        `SELECT branch_id, branch_name, is_active FROM branches`
      ),
      client.query(
        `SELECT product_id, product_name, category_name, selling_price, is_active FROM products`
      ),
      client.query(`SELECT product_id, cost_price FROM product_costs`),
      client.query(
        `SELECT customer_id, customer_type, customer_name, partner_fee_pct, is_active FROM customers`
      ),
      client.query(
        `SELECT branch_id, product_id, stock_qty FROM inventory`
      ),
    ]);

  const branchById = new Map();
  const branchByName = new Map();
  for (const b of branchesRes.rows) {
    branchById.set(String(b.branch_id).trim().toUpperCase(), b);
    branchByName.set(String(b.branch_name).trim().toLowerCase(), b);
  }

  const productById = new Map();
  const productByName = new Map();
  for (const p of productsRes.rows) {
    productById.set(String(p.product_id).trim().toUpperCase(), p);
    productByName.set(String(p.product_name).trim().toLowerCase(), p);
  }

  const costMap = new Map();
  for (const c of costsRes.rows) {
    costMap.set(c.product_id, Number(c.cost_price) || 0);
  }

  const customerMap = new Map();
  for (const cu of customersRes.rows) {
    customerMap.set(String(cu.customer_id).trim().toUpperCase(), cu);
  }

  const stockMap = new Map();
  for (const inv of inventoryRes.rows) {
    stockMap.set(`${inv.branch_id}::${inv.product_id}`, Number(inv.stock_qty) || 0);
  }

  return {
    branchById,
    branchByName,
    productById,
    productByName,
    costMap,
    customerMap,
    stockMap,
  };
}

/**
 * Parse dan saring baris .xlsx menjadi validRows & invalidRows (dry-run preview).
 */
async function previewSalesImport({ buffer, deductStock = true }) {
  if (!buffer || !buffer.length) {
    throw appError(400, 'EMPTY_FILE', 'File Excel kosong atau tidak ditemukan.');
  }

  const wb = new ExcelJS.Workbook();
  try {
    await wb.xlsx.load(buffer);
  } catch {
    throw appError(
      400,
      'INVALID_XLSX',
      'File tidak dapat dibaca sebagai format .xlsx yang valid.'
    );
  }

  const sheet =
    wb.getWorksheet('Template Penjualan') || wb.worksheets[0];
  if (!sheet || sheet.rowCount < 2) {
    throw appError(
      400,
      'NO_DATA_ROWS',
      'Sheet Excel tidak memiliki baris data untuk diimpor.'
    );
  }

  const headerRow = sheet.getRow(1);
  const colToField = new Map();
  headerRow.eachCell((cell, colNumber) => {
    const rawHeader = cellText(cell.value).toLowerCase().replace(/\s+/g, '_');
    const mapped = HEADER_ALIASES[rawHeader];
    if (mapped) {
      colToField.set(colNumber, mapped);
    }
  });

  const presentFields = new Set(colToField.values());
  const requiredFields = [
    'tanggal_transaksi',
    'kode_cabang',
    'kode_produk',
    'qty',
  ];
  const missingFields = requiredFields.filter((f) => !presentFields.has(f));
  if (missingFields.length > 0) {
    throw appError(
      400,
      'INVALID_HEADERS',
      `Kolom wajib tidak ditemukan di baris teratas: ${missingFields.join(', ')}`,
      { missingFields }
    );
  }

  const refs = await loadReferenceData();
  const stockRemaining = new Map(refs.stockMap);

  const validRows = [];
  const invalidRows = [];

  for (let r = 2; r <= sheet.rowCount; r += 1) {
    const row = sheet.getRow(r);
    const raw = {};
    let hasAnyValue = false;

    for (const [colIdx, field] of colToField.entries()) {
      const val = row.getCell(colIdx).value;
      const txt = cellText(val);
      if (txt !== '') hasAnyValue = true;
      raw[field] = val;
    }

    if (!hasAnyValue) continue;

    const errors = [];

    const transactionDate = parseExcelDate(raw.tanggal_transaksi);
    if (!transactionDate) {
      errors.push('Format tanggal_transaksi tidak valid (gunakan YYYY-MM-DD)');
    }

    const branchInput = cellText(raw.kode_cabang);
    const branch =
      refs.branchById.get(branchInput.toUpperCase()) ||
      refs.branchByName.get(branchInput.toLowerCase());
    if (!branchInput) {
      errors.push('kode_cabang wajib diisi');
    } else if (!branch) {
      errors.push(`Cabang "${branchInput}" tidak ditemukan`);
    } else if (!branch.is_active) {
      errors.push(`Cabang "${branch.branch_id}" tidak aktif`);
    }

    const productInput = cellText(raw.kode_produk);
    const product =
      refs.productById.get(productInput.toUpperCase()) ||
      refs.productByName.get(productInput.toLowerCase());
    if (!productInput) {
      errors.push('kode_produk wajib diisi');
    } else if (!product) {
      errors.push(`Produk "${productInput}" tidak ditemukan`);
    } else if (!product.is_active) {
      errors.push(`Produk "${product.product_id}" tidak aktif`);
    }

    const qtyParsed = parseNonNegativeInt(raw.qty, NaN);
    if (!Number.isInteger(qtyParsed) || qtyParsed <= 0) {
      errors.push('qty harus berupa angka bulat lebih dari 0');
    }

    const tipeInput = cellText(raw.tipe_pelanggan).toLowerCase() || 'umum';
    if (!ALLOWED_CUSTOMER_TYPES.has(tipeInput)) {
      errors.push(
        `tipe_pelanggan "${tipeInput}" tidak valid (umum/rekanan/keluarga/pemerintah)`
      );
    }

    const customerInput = cellText(raw.kode_pelanggan).toUpperCase();
    let customer = null;
    if (customerInput) {
      customer = refs.customerMap.get(customerInput);
      if (!customer) {
        errors.push(`kode_pelanggan "${customerInput}" tidak ditemukan`);
      }
    }

    const defaultPrice = product ? Number(product.selling_price) || 0 : 0;
    const unitPrice = parseNonNegativeInt(raw.harga_satuan, defaultPrice);
    if (Number.isNaN(unitPrice)) {
      errors.push('harga_satuan harus berupa angka >= 0');
    }

    const discount = parseNonNegativeInt(raw.diskon_rupiah, 0);
    if (Number.isNaN(discount)) {
      errors.push('diskon_rupiah harus berupa angka >= 0');
    }

    const grossLine =
      Number.isInteger(qtyParsed) && !Number.isNaN(unitPrice)
        ? qtyParsed * unitPrice
        : 0;
    if (!Number.isNaN(discount) && grossLine > 0 && discount > grossLine) {
      errors.push('diskon_rupiah melebihi total harga (qty x harga_satuan)');
    }

    const paymentInput = cellText(raw.metode_pembayaran).toLowerCase();
    const paymentMethod = paymentInput || null;
    if (paymentMethod && !ALLOWED_PAYMENT_METHODS.has(paymentMethod)) {
      errors.push(
        `metode_pembayaran "${paymentMethod}" tidak valid (cash/qris/transfer)`
      );
    }

    if (
      errors.length === 0 &&
      deductStock &&
      !isServiceCategoryName(product.category_name)
    ) {
      const key = `${branch.branch_id}::${product.product_id}`;
      const avail = stockRemaining.get(key) ?? 0;
      if (avail < qtyParsed) {
        errors.push(
          `Stok ${product.product_id} di ${branch.branch_id} tidak cukup (tersedia: ${avail}, butuh: ${qtyParsed})`
        );
      } else {
        stockRemaining.set(key, avail - qtyParsed);
      }
    }

    if (errors.length > 0) {
      invalidRows.push({
        rowNumber: r,
        raw: {
          tanggal_transaksi: cellText(raw.tanggal_transaksi),
          kode_cabang: branchInput,
          kode_produk: productInput,
          qty: cellText(raw.qty),
          no_nota: cellText(raw.no_nota),
        },
        errors,
      });
      continue;
    }

    const noNota = cellText(raw.no_nota);
    const subtotal = Math.max(0, grossLine - discount);
    const unitCost = refs.costMap.get(product.product_id) || 0;
    const costSubtotal = unitCost * qtyParsed;
    const profit = subtotal - costSubtotal;
    const discountPct =
      grossLine > 0 ? Math.round((discount / grossLine) * 10000) / 100 : 0;

    validRows.push({
      rowNumber: r,
      transactionDate,
      branchId: branch.branch_id,
      branchName: branch.branch_name,
      productId: product.product_id,
      productName: product.product_name,
      categoryName: product.category_name,
      qty: qtyParsed,
      noNota: noNota || null,
      customerType: tipeInput,
      customerId: customer ? customer.customer_id : null,
      unitPrice,
      discount,
      discountPct,
      grossAmount: grossLine,
      subtotal,
      costSubtotal,
      profit,
      paymentMethod,
    });
  }

  const groupKeys = new Set(
    validRows.map((row, idx) =>
      row.noNota
        ? `${row.branchId}::${row.transactionDate}::${row.noNota}`
        : `__row_${idx}`
    )
  );

  const totalNetAmount = validRows.reduce((sum, r) => sum + r.subtotal, 0);

  return {
    summary: {
      totalRows: validRows.length + invalidRows.length,
      validRowsCount: validRows.length,
      invalidRowsCount: invalidRows.length,
      estimatedTransactions: groupKeys.size,
      totalNetAmount,
      deductStock: Boolean(deductStock),
    },
    validRows,
    invalidRows,
  };
}

/**
 * Simpan baris valid hasil preview secara atomik ke PostgreSQL.
 */
async function confirmSalesImport({ rows, deductStock = true, user }) {
  if (!Array.isArray(rows) || rows.length === 0) {
    throw appError(
      400,
      'NO_VALID_ROWS',
      'Tidak ada baris valid untuk disimpan ke database.'
    );
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const refs = await loadReferenceData(client);

    // Kelompokkan berdasarkan (branchId, transactionDate, noNota) jika noNota ada.
    const groups = [];
    const groupMap = new Map();

    rows.forEach((row, idx) => {
      const noNota = row.noNota ? String(row.noNota).trim() : '';
      const key = noNota
        ? `${row.branchId}::${row.transactionDate}::${noNota}`
        : `__single_${idx}`;
      if (!groupMap.has(key)) {
        const g = {
          branchId: String(row.branchId).trim().toUpperCase(),
          transactionDate: String(row.transactionDate).trim(),
          customerType: row.customerType || 'umum',
          customerId: row.customerId || null,
          paymentMethod: row.paymentMethod || null,
          items: [],
        };
        groupMap.set(key, g);
        groups.push(g);
      }
      groupMap.get(key).items.push(row);
    });

    // Siapkan sequence counter per (branchId, dateCompact) dan detail_id global.
    const trxSeqCache = new Map();
    const { rows: maxDtlRows } = await client.query(
      `SELECT COALESCE(MAX(CAST(SUBSTRING(detail_id FROM 5) AS INTEGER)), 0) AS max_id
       FROM transaction_details`
    );
    let nextDetailSeq = (Number(maxDtlRows[0]?.max_id) || 0) + 1;

    let importedTransactions = 0;
    let importedItems = 0;
    let totalNetAmount = 0;

    for (const group of groups) {
      const branch = refs.branchById.get(group.branchId);
      if (!branch) {
        throw appError(
          400,
          'INVALID_BRANCH',
          `Cabang ${group.branchId} tidak ditemukan.`
        );
      }

      const dateCompact = group.transactionDate.replace(/-/g, '');
      const prefix = `TRX-${group.branchId}-${dateCompact}-`;
      if (!trxSeqCache.has(prefix)) {
        const { rows: trxRows } = await client.query(
          `SELECT transaction_id
           FROM transactions
           WHERE transaction_id LIKE $1
           ORDER BY transaction_id DESC
           LIMIT 1`,
          [`${prefix}%`]
        );
        let seq = 1;
        if (trxRows[0]) {
          const parsed = parseInt(
            trxRows[0].transaction_id.slice(prefix.length),
            10
          );
          if (!Number.isNaN(parsed)) seq = parsed + 1;
        }
        trxSeqCache.set(prefix, seq);
      }

      const seq = trxSeqCache.get(prefix);
      trxSeqCache.set(prefix, seq + 1);
      const transactionId = `${prefix}${String(seq).padStart(3, '0')}`;

      let totalItems = 0;
      let grossAmount = 0;
      let discountAmount = 0;
      let netAmount = 0;
      let totalCost = 0;

      const preparedDetails = [];

      for (const item of group.items) {
        const productId = String(item.productId).trim().toUpperCase();
        const product = refs.productById.get(productId);
        if (!product) {
          throw appError(
            400,
            'INVALID_PRODUCT',
            `Produk ${productId} tidak ditemukan.`
          );
        }

        const qty = Number(item.qty);
        const unitPrice = Number(item.unitPrice);
        const discount = Number(item.discount) || 0;
        const lineGross = qty * unitPrice;
        const subtotal = Math.max(0, lineGross - discount);
        const unitCost = refs.costMap.get(productId) || 0;
        const costSubtotal = unitCost * qty;
        const profit = subtotal - costSubtotal;
        const discountPct =
          lineGross > 0
            ? Math.round((discount / lineGross) * 10000) / 100
            : 0;

        totalItems += qty;
        grossAmount += lineGross;
        discountAmount += discount;
        netAmount += subtotal;
        totalCost += costSubtotal;

        const detailId = `DTL-${String(nextDetailSeq).padStart(6, '0')}`;
        nextDetailSeq += 1;

        preparedDetails.push({
          detailId,
          productId,
          categoryName: product.category_name,
          qty,
          unitPrice,
          discount,
          discountPct,
          subtotal,
          costSubtotal,
          profit,
        });
      }

      let otherCost = 0;
      if (group.customerType === 'rekanan' && group.customerId) {
        const cust = refs.customerMap.get(
          String(group.customerId).trim().toUpperCase()
        );
        const feePct = Number(cust?.partner_fee_pct) || 0;
        if (feePct > 0) {
          otherCost = Math.round(netAmount * feePct);
        }
      }

      const grossProfit = netAmount - totalCost - otherCost;
      const transactionType = mapTransactionType(group.customerType);

      await client.query(
        `INSERT INTO transactions (
          transaction_id, branch_id, customer_id, transaction_date,
          transaction_type, customer_type_snapshot, total_items,
          gross_amount, discount_amount, net_amount,
          total_cost, other_cost, gross_profit,
          payment_method, payment_amount, change_amount,
          status, data_source, created_by
        ) VALUES (
          $1, $2, $3, $4,
          $5, $6, $7,
          $8, $9, $10,
          $11, $12, $13,
          $14, $15, 0,
          'completed', 'excel_import', $16
        )`,
        [
          transactionId,
          group.branchId,
          group.customerId,
          group.transactionDate,
          transactionType,
          group.customerType,
          totalItems,
          grossAmount,
          discountAmount,
          netAmount,
          totalCost,
          otherCost,
          grossProfit,
          group.paymentMethod,
          group.paymentMethod ? netAmount : null,
          user?.userId || null,
        ]
      );

      for (const dtl of preparedDetails) {
        await client.query(
          `INSERT INTO transaction_details (
            detail_id, transaction_id, product_id, quantity,
            unit_price, discount, discount_pct_applied,
            subtotal, cost_subtotal, profit
          ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
          [
            dtl.detailId,
            transactionId,
            dtl.productId,
            dtl.qty,
            dtl.unitPrice,
            dtl.discount,
            dtl.discountPct,
            dtl.subtotal,
            dtl.costSubtotal,
            dtl.profit,
          ]
        );

        if (deductStock && !isServiceCategoryName(dtl.categoryName)) {
          const upd = await client.query(
            `UPDATE inventory
             SET stock_qty = stock_qty - $1, updated_at = NOW()
             WHERE branch_id = $2 AND product_id = $3 AND stock_qty >= $1
             RETURNING stock_qty`,
            [dtl.qty, group.branchId, dtl.productId]
          );
          if (upd.rowCount === 0) {
            throw appError(
              409,
              'INSUFFICIENT_STOCK',
              `Stok ${dtl.productId} di ${group.branchId} tidak mencukupi saat menyimpan.`
            );
          }

          await client.query(
            `INSERT INTO stock_movements (
              branch_id, product_id, qty_change, reason, reference_type, reference_id
            ) VALUES ($1, $2, $3, 'sale', 'excel_import', $4)`,
            [group.branchId, dtl.productId, -dtl.qty, transactionId]
          );
        }

        importedItems += 1;
      }

      importedTransactions += 1;
      totalNetAmount += netAmount;
    }

    await client.query('COMMIT');

    return {
      importedTransactions,
      importedItems,
      totalNetAmount,
      deductStock: Boolean(deductStock),
    };
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

module.exports = {
  generateTemplateWorkbook,
  previewSalesImport,
  confirmSalesImport,
};
