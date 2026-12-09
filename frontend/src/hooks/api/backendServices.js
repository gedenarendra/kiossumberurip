import { apiClient } from '@/lib/api';
import {
  mapBackendCatalogItems,
  mapBackendCategory,
  mapBackendCustomer,
  mapBackendDiscountRules,
  mapBackendRestockDraft,
  mapBackendTransaction,
  toBackendCustomerType,
  toBackendPaymentMethod,
} from '@/hooks/api/backendMappers';

export async function fetchHealthApi() {
  const res = await apiClient.get('/health');
  return res.data?.data || null;
}

export async function fetchCustomersApi({ search, customerType, limit = 100, offset = 0 } = {}) {
  const params = { limit, offset };
  if (search) params.search = search;
  if (customerType) params.customerType = toBackendCustomerType(customerType);
  const res = await apiClient.get('/customers', { params });
  return (res.data?.data || []).map(mapBackendCustomer);
}

export async function fetchProductsApi({ category, search, limit = 500, offset = 0 } = {}) {
  const params = { limit, offset };
  if (category && category !== 'Semua') params.category = category;
  if (search) params.search = search;
  const res = await apiClient.get('/products', { params });
  return res.data?.data || [];
}

export async function fetchProductCostsApi({ limit = 500, offset = 0 } = {}) {
  const res = await apiClient.get('/products/costs', { params: { limit, offset } });
  return res.data?.data || [];
}

export async function fetchStoreInitialData({ isAdmin, activeBranchId, branches }) {
  const requests = [
    apiClient.get('/categories'),
    apiClient.get('/products', { params: { limit: 500 } }),
    apiClient.get('/services', { params: { limit: 500 } }),
    apiClient.get('/inventory', {
      params: {
        limit: 500,
        ...(activeBranchId ? { branchId: activeBranchId } : {}),
      },
    }),
    apiClient.get('/discount-rules'),
    apiClient.get('/transactions', { params: { limit: 100 } }),
    apiClient.get('/customers', { params: { limit: 200 } }),
  ];

  if (isAdmin) {
    requests.push(apiClient.get('/restock-drafts', { params: { limit: 200 } }));
    requests.push(apiClient.get('/products/costs', { params: { limit: 500 } }));
  }

  const [catRes, prodRes, svcRes, invRes, discRes, trxRes, custRes, restockRes, costRes] =
    await Promise.all(requests);

  const categories = (catRes.data?.data || []).map(mapBackendCategory);
  const items = mapBackendCatalogItems(
    prodRes.data?.data || [],
    svcRes.data?.data || [],
    invRes.data?.data || [],
    costRes?.data?.data || []
  );
  const discountRule = mapBackendDiscountRules(discRes.data?.data);
  const transactions = (trxRes.data?.data || []).map((t) => mapBackendTransaction(t, branches));
  const customers = (custRes.data?.data || []).map(mapBackendCustomer);
  const restockDrafts = restockRes
    ? (restockRes.data?.data || []).map((d) => mapBackendRestockDraft(d, branches))
    : [];

  return {
    categories,
    items,
    discountRule,
    transactions,
    customers,
    restockDrafts,
  };
}

export async function fetchBranchInventoryApi(branchId) {
  const res = await apiClient.get('/inventory', {
    params: { limit: 500, ...(branchId ? { branchId } : {}) },
  });
  return res.data?.data || [];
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

export async function calculateDiscountsApi({ customerType, customerId, items }) {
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
  if (customerId) {
    body.customerId = customerId;
  }

  const res = await apiClient.post('/discounts/calculate', body);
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
  if (payload.customerId) {
    body.customerId = payload.customerId;
  }
  if (payload.discountReason && String(payload.discountReason).trim()) {
    body.discountReason = String(payload.discountReason).trim();
  }

  const res = await apiClient.post('/transactions', body);
  return mapBackendTransaction(res.data?.data || {}, branches);
}

export async function fetchTransactionDetailApi(transactionId, branches) {
  const res = await apiClient.get(`/transactions/${encodeURIComponent(transactionId)}`);
  return mapBackendTransaction(res.data?.data || {}, branches);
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

export async function deleteRestockDraftApi(draftId) {
  const res = await apiClient.delete(`/restock-drafts/${encodeURIComponent(draftId)}`);
  return res.data?.data;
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
