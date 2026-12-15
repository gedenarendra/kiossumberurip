import { apiClient } from '@/lib/api';
import {
  mapBackendCatalogItems,
  mapBackendCategory,
  mapBackendDiscountRules,
  mapBackendRestockDraft,
  mapBackendTransaction,
  toBackendCustomerType,
  toBackendPaymentMethod,
} from '@/services/api/backendMappers';

export async function fetchProductsApi({ category, search, limit = 500, offset = 0, signal } = {}) {
  const params = { limit, offset };
  if (category && category !== 'Semua') params.category = category;
  if (search) params.search = search;
  const res = await apiClient.get('/products', { params, ...(signal ? { signal } : {}) });
  return res.data?.data || [];
}

export async function fetchStoreInitialData({ isAdmin, branches }) {
  const requests = [
    apiClient.get('/catalog/bootstrap', {
      params: {
        productLimit: 500,
        inventoryLimit: 500,
        includeInventory: true,
        ...(isAdmin ? { includeInactive: true } : {}),
      },
    }),
    apiClient.get('/discount-rules'),
    apiClient.get('/transactions', { params: { limit: 100 } }),
  ];

  if (isAdmin) {
    requests.push(apiClient.get('/restock-drafts', { params: { limit: 200 } }));
    requests.push(apiClient.get('/products/costs', { params: { limit: 500 } }));
  }

  const [bootRes, discRes, trxRes, restockRes, costRes] = await Promise.all(requests);

  const boot = bootRes.data?.data || {};
  const categories = (boot.categories?.master || []).map(mapBackendCategory);
  const items = mapBackendCatalogItems(
    boot.products || [],
    boot.services || [],
    boot.inventory || [],
    costRes?.data?.data || []
  );
  const discountRule = mapBackendDiscountRules(discRes.data?.data);
  const transactions = (trxRes.data?.data || []).map((t) => mapBackendTransaction(t, branches));
  const restockDrafts = restockRes
    ? (restockRes.data?.data || []).map((d) => mapBackendRestockDraft(d, branches))
    : [];

  return {
    categories,
    items,
    discountRule,
    transactions,
    restockDrafts,
  };
}

export async function fetchBranchInventoryApi(branchId) {
  const res = await apiClient.get('/inventory', {
    params: { limit: 500, ...(branchId ? { branchId } : {}) },
  });
  return res.data?.data || [];
}

export async function fetchBranchScopedData({ branchId, branches }) {
  const [inventoryRows, trxRes] = await Promise.all([
    fetchBranchInventoryApi(branchId),
    apiClient.get('/transactions', { params: { limit: 100 } }),
  ]);
  const transactions = (trxRes.data?.data || []).map((t) => mapBackendTransaction(t, branches));
  return { inventoryRows, transactions };
}

export async function adjustInventoryApi({
  branchId,
  productId,
  delta,
  stockQty,
  reason = 'adjustment',
  note,
}) {
  const body = {
    branchId: String(branchId),
    productId: String(productId),
    reason,
  };
  if (delta !== undefined) body.delta = Number(delta);
  if (stockQty !== undefined) body.stockQty = Number(stockQty);
  if (note) body.note = String(note);

  const res = await apiClient.post('/inventory/adjust', body);
  return res.data?.data || null;
}

export async function calculateDiscountsApi({ customerType, items, signal }) {
  const body = {
    customerType: toBackendCustomerType(customerType),
    items: (items || []).map((entry) => ({
      productId: String(entry.itemId),
      quantity: Number(entry.qty),
      ...(entry.requestedDiscountPct !== undefined && entry.requestedDiscountPct !== ''
        ? { requestedDiscountPct: Number(entry.requestedDiscountPct) }
        : {}),
    })),
  };

  const res = await apiClient.post('/discounts/calculate', body, signal ? { signal } : undefined);
  return res.data?.data || null;
}

export async function createTransactionApi(payload, branches) {
  const body = {
    branchId: String(payload.branchId),
    customerType: toBackendCustomerType(payload.customerType),
    items: (payload.cartItems || []).map((entry) => ({
      productId: String(entry.itemId),
      quantity: Number(entry.qty),
      ...(entry.requestedDiscountPct !== undefined && entry.requestedDiscountPct !== ''
        ? { requestedDiscountPct: Number(entry.requestedDiscountPct) }
        : {}),
    })),
    paymentMethod: toBackendPaymentMethod(payload.paymentMethod),
    paymentAmount: Number(payload.paidAmount),
  };
  if (payload.discountReason && String(payload.discountReason).trim()) {
    body.discountReason = String(payload.discountReason).trim();
  }

  const config = payload.idempotencyKey
    ? { headers: { 'Idempotency-Key': String(payload.idempotencyKey) } }
    : undefined;
  const res = await apiClient.post('/transactions', body, config);
  return mapBackendTransaction(res.data?.data || {}, branches);
}

export async function fetchTransactionDetailApi(transactionId, branches) {
  const res = await apiClient.get(`/transactions/${encodeURIComponent(transactionId)}`);
  return mapBackendTransaction(res.data?.data || {}, branches);
}

export async function cancelTransactionApi(transactionId, reason) {
  const body = reason && String(reason).trim() ? { reason: String(reason).trim() } : {};
  const res = await apiClient.post(
    `/transactions/${encodeURIComponent(transactionId)}/cancel`,
    body
  );
  return res.data?.data || null;
}

export async function fetchTransactionReceiptApi(transactionId, branches) {
  const res = await apiClient.get(`/transactions/${encodeURIComponent(transactionId)}/receipt`);
  return mapBackendTransaction(res.data?.data || {}, branches);
}

export async function createRestockDraftApi({ branchId, itemId, qty }, branches) {
  const res = await apiClient.post('/restock-drafts', {
    branchId: String(branchId),
    productId: String(itemId),
    proposedQty: Number(qty),
  });
  return mapBackendRestockDraft(res.data?.data || {}, branches);
}

export async function createRestockFromRecommendationsApi(
  { branchId, statusRestock = ['Habis'], skipExisting = true },
  branches
) {
  const res = await apiClient.post('/restock-drafts/from-recommendations', {
    ...(branchId ? { branchId: String(branchId) } : {}),
    statusRestock,
    skipExisting,
  });
  const payload = res.data?.data || {};
  return {
    created: (payload.created || []).map((d) => mapBackendRestockDraft(d, branches)),
    skippedCount: payload.skipped?.length || 0,
  };
}

export async function updateRestockDraftApi(draftId, updates, branches) {
  const res = await apiClient.patch(`/restock-drafts/${encodeURIComponent(draftId)}`, updates);
  return mapBackendRestockDraft(res.data?.data || {}, branches);
}

export async function receiveRestockDraftApi(draftId, { receivedQty, note } = {}, branches) {
  const body = {};
  if (receivedQty !== undefined && receivedQty !== null) {
    body.receivedQty = Number(receivedQty);
  }
  if (note && String(note).trim()) {
    body.note = String(note).trim();
  }
  const res = await apiClient.post(`/restock-drafts/${encodeURIComponent(draftId)}/receive`, body);
  const payload = res.data?.data || {};
  return {
    ...mapBackendRestockDraft(payload, branches),
    receivedQty: Number(payload.receivedQty ?? payload.proposedQty ?? 0),
    stockQty: payload.stockQty !== undefined ? Number(payload.stockQty) : undefined,
  };
}

export async function deleteRestockDraftApi(draftId) {
  const res = await apiClient.delete(`/restock-drafts/${encodeURIComponent(draftId)}`);
  return res.data?.data;
}

export async function updateDiscountRuleApi({ isActive, ratesByType }) {
  const res = await apiClient.put('/discount-rules', { isActive, ratesByType });
  return mapBackendDiscountRules(res.data?.data);
}

export async function createProductApi(payload, branches = []) {
  const res = await apiClient.post('/products', {
    productId: String(payload.sku || payload.productId || '')
      .trim()
      .toUpperCase(),
    productName: String(payload.name || payload.productName || '').trim(),
    categoryName: payload.categoryName || payload.category,
    sellingPrice: Number(payload.price ?? payload.sellingPrice ?? 0),
    minimumStock: Number(payload.minStock ?? payload.minimumStock ?? 0),
    initialStock: Number(payload.initialStock ?? 0),
    ...(payload.costPrice !== undefined ? { costPrice: Number(payload.costPrice) } : {}),
  });
  const created = res.data?.data || {};
  const isService = Boolean(created.isService || created.is_service);
  const initStock = Number(payload.initialStock ?? 0);
  const stockByBranch = {};
  if (!isService) {
    for (const b of branches) {
      stockByBranch[b.id] = initStock;
    }
  }
  return {
    id: created.productId || created.product_id,
    sku: created.productId || created.product_id,
    name: created.productName || created.product_name || '',
    category: isService ? 'Jasa' : 'Suku Cadang',
    categoryName: created.categoryName || created.category_name || '',
    unit: isService ? 'Layanan' : 'Pcs',
    price: Number(created.sellingPrice ?? created.selling_price ?? 0),
    minStock: Number(created.minimumStock ?? created.minimum_stock ?? 0),
    maxDiscountPct: Number(created.discount_percentage ?? 0),
    isActive: created.isActive !== false && created.is_active !== false,
    isService,
    stockByBranch,
  };
}

export async function updateProductApi(productId, updates) {
  const body = {};
  if (updates.name !== undefined) body.productName = String(updates.name).trim();
  if (updates.categoryName !== undefined || updates.category !== undefined) {
    body.categoryName = updates.categoryName || updates.category;
  }
  if (updates.price !== undefined) body.sellingPrice = Number(updates.price);
  if (updates.minStock !== undefined) body.minimumStock = Number(updates.minStock);
  if (updates.isActive !== undefined) body.isActive = Boolean(updates.isActive);
  if (updates.costPrice !== undefined) body.costPrice = Number(updates.costPrice);

  const res = await apiClient.patch(`/products/${encodeURIComponent(productId)}`, body);
  const updated = res.data?.data || {};
  const isService = Boolean(updated.isService || updated.is_service);
  return {
    id: updated.productId || updated.product_id || productId,
    sku: updated.productId || updated.product_id || productId,
    name: updated.productName || updated.product_name || '',
    category: isService ? 'Jasa' : 'Suku Cadang',
    categoryName: updated.categoryName || updated.category_name || '',
    unit: isService ? 'Layanan' : 'Pcs',
    price: Number(updated.sellingPrice ?? updated.selling_price ?? 0),
    minStock: Number(updated.minimumStock ?? updated.minimum_stock ?? 0),
    isActive: updated.isActive !== false && updated.is_active !== false,
    isService,
  };
}

export async function createCategoryApi({
  name,
  isService = false,
  standardDiscountMinPct,
  standardDiscountMaxPct,
}) {
  const categoryName =
    isService && !String(name).toLowerCase().includes('jasa')
      ? `Jasa ${String(name).trim()}`
      : String(name || '').trim();
  const body = { categoryName };
  if (standardDiscountMinPct !== undefined) {
    body.standardDiscountMinPct = Number(standardDiscountMinPct);
  }
  if (standardDiscountMaxPct !== undefined) {
    body.standardDiscountMaxPct = Number(standardDiscountMaxPct);
  }
  const res = await apiClient.post('/categories', body);
  return mapBackendCategory(res.data?.data || { category_name: categoryName });
}

export async function updateCategoryApi(categoryName, updates) {
  const res = await apiClient.patch(`/categories/${encodeURIComponent(categoryName)}`, updates);
  return mapBackendCategory(res.data?.data || { category_name: categoryName });
}

export async function createBranchApi({ name, address, phone }) {
  const res = await apiClient.post('/branches', {
    branchName: String(name || '').trim(),
    address: String(address || '').trim(),
    ...(phone ? { phone: String(phone).trim() } : {}),
  });
  const b = res.data?.data || {};
  return {
    id: b.branchId || b.branch_id,
    branchId: b.branchId || b.branch_id,
    branchNumericId: b.branchNumericId ?? null,
    name: b.branchName || b.branch_name || '',
    address: b.address || '',
    phone: b.phone || '',
    isActive: b.isActive !== false && b.is_active !== false,
  };
}

export async function updateBranchApi(branchId, updates) {
  const body = {};
  if (updates.name !== undefined) body.branchName = String(updates.name).trim();
  if (updates.address !== undefined) body.address = String(updates.address).trim();
  if (updates.phone !== undefined) body.phone = updates.phone;
  if (updates.isActive !== undefined) body.isActive = Boolean(updates.isActive);

  const res = await apiClient.patch(`/branches/${encodeURIComponent(branchId)}`, body);
  const b = res.data?.data || {};
  return {
    id: b.branchId || b.branch_id || branchId,
    branchId: b.branchId || b.branch_id || branchId,
    branchNumericId: b.branchNumericId ?? null,
    name: b.branchName || b.branch_name || '',
    address: b.address || '',
    phone: b.phone || '',
    isActive: b.isActive !== false && b.is_active !== false,
  };
}

export async function fetchDashboardSummaryApi() {
  const res = await apiClient.get('/dashboard/summary');
  return {
    summary: res.data?.data || null,
    meta: res.data?.meta || null,
  };
}

export async function fetchRestockRecommendationsApi(branchId) {
  const res = await apiClient.get('/dashboard/restock-recommendations', {
    params: branchId && branchId !== 'all' ? { branchId } : undefined,
  });
  return {
    rows: res.data?.data || [],
    meta: res.data?.meta || null,
  };
}

export async function fetchDemandForecastApi() {
  const res = await apiClient.get('/dashboard/demand-forecast');
  return {
    rows: res.data?.data || [],
    meta: res.data?.meta || null,
  };
}

export async function fetchDashboardAnalyticsApi(params, signal) {
  const res = await apiClient.get('/dashboard/analytics', {
    params,
    ...(signal ? { signal } : {}),
  });
  return res.data?.data || null;
}

export async function createConversationApi(title) {
  const res = await apiClient.post('/conversations', title ? { title: String(title).trim() } : {});
  return res.data?.data || null;
}

export async function listConversationsApi({ page = 1, limit = 10 } = {}) {
  const res = await apiClient.get('/conversations', { params: { page, limit } });
  return {
    conversations: Array.isArray(res.data?.data) ? res.data.data : [],
    pagination: res.data?.meta?.pagination || { page, limit, total: 0 },
  };
}

export async function fetchConversationMessagesApi(conversationId, { limit = 50 } = {}) {
  const res = await apiClient.get(`/conversations/${encodeURIComponent(conversationId)}/messages`, {
    params: { limit },
  });
  return res.data?.data?.messages || [];
}

export async function sendConversationMessageApi(
  conversationId,
  { message, customerType = 'umum', idempotencyKey }
) {
  const res = await apiClient.post(
    `/conversations/${encodeURIComponent(conversationId)}/messages`,
    { message, customerType },
    {
      headers: idempotencyKey ? { 'Idempotency-Key': idempotencyKey } : undefined,
    }
  );
  return res.data?.data || null;
}

export async function deleteConversationApi(conversationId) {
  const res = await apiClient.delete(`/conversations/${encodeURIComponent(conversationId)}`);
  return res.data?.data || { conversationId, deleted: true };
}

export async function downloadSalesImportTemplateApi() {
  const res = await apiClient.get('/transactions/import/template', {
    responseType: 'blob',
  });
  return new Blob([res.data], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
}

export async function previewSalesImportApi(file, deductStock = true, signal) {
  const formData = new globalThis.FormData();
  formData.append('file', file);
  formData.append('deductStock', String(deductStock));
  const res = await apiClient.post('/transactions/import/preview', formData, {
    headers: { 'Content-Type': undefined },
    timeout: 30000,
    ...(signal ? { signal } : {}),
  });
  return res.data?.data || null;
}

export async function confirmSalesImportApi(rows, deductStock = true, idempotencyKey) {
  const res = await apiClient.post(
    '/transactions/import/confirm',
    { rows, deductStock },
    {
      timeout: 60000,
      ...(idempotencyKey ? { headers: { 'Idempotency-Key': String(idempotencyKey) } } : {}),
    }
  );
  return res.data?.data || null;
}
