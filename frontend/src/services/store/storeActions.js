import {
  adjustInventoryApi,
  cancelTransactionApi,
  createCategoryApi,
  createProductApi,
  createRestockDraftApi,
  createTransactionApi,
  deleteRestockDraftApi,
  fetchBranchInventoryApi,
  fetchTransactionDetailApi,
  fetchTransactionReceiptApi,
  receiveRestockDraftApi,
  updateCategoryApi,
  updateDiscountRuleApi,
  updateProductApi,
  updateRestockDraftApi,
} from '@/services/api/backendServices';
import { normalizeDiscountRule } from '@/services/catalog/discountService';

function resolveFrontendBranchId(branches, backendBranchId) {
  const matched = (branches || []).find(
    (b) =>
      String(b.id) === String(backendBranchId) ||
      String(b.branchId) === String(backendBranchId) ||
      String(b.branchNumericId) === String(backendBranchId)
  );
  return matched ? matched.id : backendBranchId;
}

export async function createTransactionAction({ branches, payload }) {
  const created = await createTransactionApi(payload, branches);
  let syncedItems = null;
  try {
    const invRows = await fetchBranchInventoryApi(payload.branchId);
    syncedItems = (prevItems) =>
      prevItems.map((item) => {
        const match = invRows.find((r) => (r.productId || r.product_id) === item.id);
        if (!match) return item;
        return {
          ...item,
          stockByBranch: {
            ...item.stockByBranch,
            [payload.branchId]: Number(match.stockQty ?? match.stock_qty ?? 0),
          },
        };
      });
  } catch {
    // Ignore inventory refresh failure after successful checkout
  }
  return { transaction: created, syncedItems };
}

export async function hydrateTransactionDetailAction(trx, isAdmin, branches) {
  const needsItems = !Array.isArray(trx.items) || trx.items.length === 0;
  const needsAdminProfit = isAdmin && trx.grossProfit === undefined;
  if (!needsItems && !needsAdminProfit) {
    return { hydrated: false, transaction: trx };
  }
  const detailed = isAdmin
    ? await fetchTransactionDetailApi(trx.id, branches)
    : await fetchTransactionReceiptApi(trx.id, branches);
  return { hydrated: true, transaction: detailed };
}

export async function cancelTransactionAction({ branches, transactionId, reason }) {
  const result = await cancelTransactionApi(transactionId, reason);
  const restoredItems = Array.isArray(result?.restoredItems) ? result.restoredItems : [];
  const feBranchId =
    restoredItems.length > 0 && result?.branchId
      ? resolveFrontendBranchId(branches, result.branchId)
      : null;
  return { result, restoredItems, feBranchId };
}

export async function adjustBranchStockAction(itemId, branchId, nextQty) {
  const updated = await adjustInventoryApi({ branchId, productId: itemId, stockQty: nextQty });
  const resolvedQty = Number(updated?.stockQty ?? updated?.stock_qty ?? nextQty);
  return { resolvedQty };
}

export async function stepItemStockAction(itemId, branchId, delta) {
  const updated = await adjustInventoryApi({ branchId, productId: itemId, delta });
  const nextQty = Number(updated?.stockQty ?? updated?.stock_qty ?? 0);
  return { nextQty };
}

export async function addCatalogItemAction(branches, payload) {
  const created = await createProductApi(payload, branches);
  return { item: created };
}

export async function updateCatalogItemAction(itemId, updates) {
  const updated = await updateProductApi(itemId, updates);
  return { updated };
}

export async function addCategoryAction(payload) {
  const created = await createCategoryApi(payload);
  return { category: created };
}

export async function updateCategoryAction(categoryId, updates) {
  const hasBackendFields =
    updates.standardDiscountMinPct !== undefined ||
    updates.standardDiscountMaxPct !== undefined ||
    updates.discountRuleSource !== undefined ||
    updates.isActive !== undefined;
  if (hasBackendFields) {
    const updated = await updateCategoryApi(categoryId, updates);
    return { backendUpdated: updated };
  }
  return { backendUpdated: null };
}

export async function updateDiscountRuleAction(ruleInput) {
  const normalized = normalizeDiscountRule(ruleInput);
  const updated = await updateDiscountRuleApi(normalized);
  return { rule: updated };
}

export async function createRestockDraftAction({ branches, payload, branchList }) {
  const targetBranches = branchList || branches;
  const created = await createRestockDraftApi(payload, targetBranches);
  return { draft: created };
}

export async function updateRestockStatusAction({ branches, draftId, nextStatus }) {
  const updated = await updateRestockDraftApi(draftId, { status: nextStatus }, branches);
  return { updated };
}

export async function receiveRestockDraftAction({ branches, draftId, options = {} }) {
  const received = await receiveRestockDraftApi(draftId, options, branches);
  const feBranchId =
    received.stockQty !== undefined && received.branchId && received.itemId
      ? resolveFrontendBranchId(branches, received.branchId)
      : null;
  return { received, feBranchId };
}

export async function deleteRestockDraftAction(draftId) {
  await deleteRestockDraftApi(draftId);
}
