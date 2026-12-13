import { DEFAULT_DISCOUNT_RULE } from '@/data/appConfig';

const PAYMENT_TO_BACKEND = {
  Tunai: 'cash',
  QRIS: 'qris',
  Transfer: 'transfer',
};

const PAYMENT_FROM_BACKEND = {
  cash: 'Tunai',
  qris: 'QRIS',
  transfer: 'Transfer',
};

export function toBackendPaymentMethod(label) {
  return PAYMENT_TO_BACKEND[label] || String(label || 'cash').toLowerCase();
}

export function fromBackendPaymentMethod(code) {
  return PAYMENT_FROM_BACKEND[String(code || '').toLowerCase()] || code || 'Tunai';
}

export function toBackendCustomerType(type) {
  if (type === 'pemerintahan') return 'pemerintah';
  return type || 'umum';
}

function fromBackendCustomerType(type) {
  if (type === 'pemerintah') return 'pemerintahan';
  return type || 'umum';
}

export function mapBackendCategory(raw) {
  const name = raw.category_name || raw.name || '';
  const isService = name.toLowerCase().includes('jasa');
  return {
    id: name,
    name,
    isService,
    isActive: raw.is_active !== false && raw.isActive !== false,
    minDiscountPct: Number(raw.standard_discount_min_pct || 0),
    maxDiscountPct: Number(raw.standard_discount_max_pct || 0),
  };
}

export function mapBackendCustomer(raw) {
  return {
    id: raw.customerId || raw.customer_id,
    name: raw.customer_name || raw.customerName || '',
    customerType: fromBackendCustomerType(raw.customerType || raw.customer_type),
    phone: raw.phone || '',
    preferredBranchId: raw.preferredBranchId || raw.preferred_branch_id || null,
    partnerFeePct: Number(raw.partner_fee_pct ?? raw.partnerFeePct ?? 0),
    isActive: raw.is_active !== false,
  };
}

export function mapBackendCatalogItems(
  products = [],
  services = [],
  inventoryRows = [],
  costRows = []
) {
  const stockMap = new Map();
  for (const row of inventoryRows) {
    const productId = row.productId || row.product_id;
    const branchId = row.branchId || row.branch_id;
    if (!productId || !branchId) continue;
    if (!stockMap.has(productId)) stockMap.set(productId, {});
    stockMap.get(productId)[branchId] = Number(row.stockQty ?? row.stock_qty ?? 0);
  }

  const costMap = new Map();
  for (const row of costRows) {
    const productId = row.product_id || row.productId;
    if (!productId) continue;
    costMap.set(productId, Number(row.cost_price ?? row.costPrice ?? 0));
  }

  const mapRow = (raw, forcedService = false) => {
    const id = raw.product_id || raw.productId;
    const isService = Boolean(forcedService || raw.is_service || raw.isService);
    const categoryName = raw.category_name || raw.category || (isService ? 'Jasa' : 'Suku Cadang');
    const costPrice = costMap.has(id) ? costMap.get(id) : undefined;
    return {
      id,
      sku: id,
      name: raw.product_name || raw.productName || '',
      category: isService ? 'Jasa' : 'Suku Cadang',
      categoryName,
      unit: isService ? 'Layanan' : 'Pcs',
      price: Number(raw.selling_price ?? raw.sellingPrice ?? 0),
      ...(costPrice !== undefined ? { costPrice } : {}),
      minStock: Number(raw.minimum_stock ?? raw.minimumStock ?? 0),
      maxDiscountPct: Number(raw.discount_percentage ?? 0),
      isActive: raw.is_active !== false && raw.isActive !== false,
      isService,
      stockByBranch: isService ? {} : stockMap.get(id) || {},
    };
  };

  return [...products.map((p) => mapRow(p, false)), ...services.map((s) => mapRow(s, true))];
}

export function mapBackendDiscountRules(data) {
  if (!data || !Array.isArray(data.by_customer_type)) {
    return DEFAULT_DISCOUNT_RULE;
  }

  const ratesByType = { ...DEFAULT_DISCOUNT_RULE.ratesByType };
  for (const entry of data.by_customer_type) {
    const typeKey = fromBackendCustomerType(entry.customer_type);
    if (typeKey === 'umum') continue;
    const pct = Math.round(Number(entry.default_pct_of_limit ?? 0));
    ratesByType[typeKey] = {
      partsPercent: Math.min(25, Math.max(0, pct)),
      servicePercent: Math.min(25, Math.max(0, pct)),
    };
  }

  return {
    isActive: true,
    ratesByType,
    backendMeta: data,
  };
}

export function mapBackendTransaction(raw, branches = []) {
  const branchId = raw.branchId || raw.branch_id;
  const matchedBranch = branches.find((b) => String(b.id) === String(branchId));
  const totals = raw.totals || {};
  const subtotal = Number(raw.grossAmount ?? totals.grossAmount ?? 0);
  const discount = Number(
    raw.discountAmount ?? totals.totalDiscountAmount ?? totals.discountAmount ?? 0
  );
  const total = Number(
    raw.netAmount ?? totals.amountDue ?? totals.netAmount ?? subtotal - discount
  );

  return {
    id: raw.transactionId || raw.id,
    invoiceNumber: raw.transactionId || raw.invoiceNumber,
    branchId,
    branchName: raw.branchName || matchedBranch?.name || branchId,
    cashierName: raw.createdBy || 'Kasir',
    customerType: fromBackendCustomerType(raw.customerType),
    customerName: raw.customerName || 'Pelanggan Umum',
    paymentMethod: fromBackendPaymentMethod(raw.paymentMethod),
    items: Array.isArray(raw.items)
      ? raw.items.map((item) => ({
          itemId: item.productId,
          sku: item.productId,
          name: item.productName,
          category: item.categoryName,
          qty: Number(item.quantity ?? item.qty ?? 1),
          unitPrice: Number(item.unitPrice ?? 0),
          discountPctApplied:
            item.discountPctApplied !== undefined ? Number(item.discountPctApplied) : undefined,
          discountAmount:
            item.discountAmount !== undefined ? Number(item.discountAmount) : undefined,
          subtotal: Number(item.lineNet ?? item.lineGross ?? 0),
          costSubtotal: item.costSubtotal !== undefined ? Number(item.costSubtotal) : undefined,
          profit: item.profit !== undefined ? Number(item.profit) : undefined,
        }))
      : [],
    subtotal,
    discount,
    total,
    totalCost: totals.totalCost !== undefined ? Number(totals.totalCost) : undefined,
    grossProfit: totals.grossProfit !== undefined ? Number(totals.grossProfit) : undefined,
    partnerFeeAmount:
      totals.partnerFeeAmount !== undefined ? Number(totals.partnerFeeAmount) : undefined,
    discountReason: raw.discountReason || null,
    paidAmount: Number(raw.paymentAmount ?? totals.paymentAmount ?? total),
    changeAmount: Number(raw.changeAmount ?? totals.changeAmount ?? 0),
    status: raw.status === 'cancelled' ? 'Dibatalkan' : 'Selesai',
    createdAt: raw.createdAt || raw.transactionDate || new Date().toISOString(),
  };
}

export function mapBackendRestockDraft(raw, branches = []) {
  const branchId = raw.branchId ?? raw.branch_id;
  const matchedBranch = branches.find((b) => String(b.id) === String(branchId));
  return {
    id: raw.draftId ?? raw.draft_id,
    draftId: raw.draftId ?? raw.draft_id,
    branchId,
    branchName: matchedBranch?.name || branchId,
    itemId: raw.productId ?? raw.product_id,
    sku: raw.productId ?? raw.product_id,
    itemName: raw.productName ?? raw.product_name ?? '',
    qty: Number(raw.proposedQty ?? raw.proposed_qty ?? 0),
    supplier: raw.supplierName ?? raw.supplier_name ?? raw.supplier ?? 'Pemasok Terdaftar',
    note: '',
    status: raw.status || 'draft',
    createdAt: raw.createdAt || raw.created_at || new Date().toISOString(),
    updatedAt: raw.updatedAt || raw.updated_at || new Date().toISOString(),
  };
}
