import { isMockApiEnabled } from "@/services/auth/sessionHelpers";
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
} from "@/services/api/backendServices";
import { createCatalogItem, editCatalogItem } from "@/services/catalog/itemService";
import { createCategory, editCategory } from "@/services/catalog/categoryBranchService";
import { normalizeDiscountRule } from "@/services/catalog/discountService";
import { setBranchStock, stepBranchStock } from "@/services/catalog/stockService";
import { advanceRestockDraft, buildRestockDraft } from "@/services/restock/restockService";
import { cancelTransactionById, processTransaction } from "@/services/transaction/transactionService";

function resolveFrontendBranchId(branches, backendBranchId) {
  const matched = (branches || []).find(
    (b) =>
      String(b.id) === String(backendBranchId) ||
      String(b.branchId) === String(backendBranchId) ||
      String(b.branchNumericId) === String(backendBranchId),
  );
  return matched ? matched.id : backendBranchId;
}

export async function createTransactionAction({ items, transactions, branches, discountRule, payload }) {
  if (!isMockApiEnabled()) {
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
    return { isMock: false, transaction: created, syncedItems };
  }

  const { transaction, nextItems, nextTransactions } = processTransaction(
    items,
    transactions,
    payload,
    discountRule,
  );
  return { isMock: true, transaction, nextItems, nextTransactions };
}

export async function hydrateTransactionDetailAction(trx, isAdmin, branches) {
  const needsItems = !Array.isArray(trx.items) || trx.items.length === 0;
  const needsAdminProfit = isAdmin && trx.grossProfit === undefined;
  if (isMockApiEnabled() || (!needsItems && !needsAdminProfit)) {
    return { hydrated: false, transaction: trx };
  }
  const detailed = isAdmin
    ? await fetchTransactionDetailApi(trx.id, branches)
    : await fetchTransactionReceiptApi(trx.id, branches);
  return { hydrated: true, transaction: detailed };
}

export async function cancelTransactionAction({ items, transactions, branches, transactionId, reason }) {
  if (!isMockApiEnabled()) {
    const result = await cancelTransactionApi(transactionId, reason);
    const restoredItems = Array.isArray(result?.restoredItems) ? result.restoredItems : [];
    const feBranchId =
      restoredItems.length > 0 && result?.branchId
        ? resolveFrontendBranchId(branches, result.branchId)
        : null;
    return { isMock: false, result, restoredItems, feBranchId };
  }
  const { cancelled, nextItems, nextTransactions } = cancelTransactionById(
    items,
    transactions,
    transactionId,
  );
  return { isMock: true, cancelled, nextItems, nextTransactions };
}

export async function adjustBranchStockAction(items, itemId, branchId, nextQty) {
  if (!isMockApiEnabled()) {
    const updated = await adjustInventoryApi({ branchId, productId: itemId, stockQty: nextQty });
    const resolvedQty = Number(updated?.stockQty ?? updated?.stock_qty ?? nextQty);
    return { isMock: false, resolvedQty };
  }
  return { isMock: true, resolvedQty: nextQty, nextItems: setBranchStock(items, itemId, branchId, nextQty) };
}

export async function stepItemStockAction(items, itemId, branchId, delta) {
  if (!isMockApiEnabled()) {
    const updated = await adjustInventoryApi({ branchId, productId: itemId, delta });
    const nextQty = Number(updated?.stockQty ?? updated?.stock_qty ?? 0);
    return { isMock: false, nextQty };
  }
  return { isMock: true, ...stepBranchStock(items, itemId, branchId, delta) };
}

export async function addCatalogItemAction(items, branches, payload) {
  if (!isMockApiEnabled()) {
    const created = await createProductApi(payload, branches);
    return { isMock: false, item: created };
  }
  const { newItem, nextItems } = createCatalogItem(items, payload);
  return { isMock: true, item: newItem, nextItems };
}

export async function updateCatalogItemAction(items, itemId, updates) {
  if (!isMockApiEnabled()) {
    const updated = await updateProductApi(itemId, updates);
    return { isMock: false, updated };
  }
  return { isMock: true, nextItems: editCatalogItem(items, itemId, updates) };
}

export async function addCategoryAction(categories, payload) {
  if (!isMockApiEnabled()) {
    const created = await createCategoryApi(payload);
    return { isMock: false, category: created };
  }
  const { newCategory, nextCategories } = createCategory(categories, payload);
  return { isMock: true, category: newCategory, nextCategories };
}

export async function updateCategoryAction(categories, categoryId, updates) {
  if (!isMockApiEnabled()) {
    const hasBackendFields =
      updates.standardDiscountMinPct !== undefined ||
      updates.standardDiscountMaxPct !== undefined ||
      updates.discountRuleSource !== undefined ||
      updates.isActive !== undefined;
    if (hasBackendFields) {
      const updated = await updateCategoryApi(categoryId, updates);
      return { isMock: false, backendUpdated: updated };
    }
    return { isMock: false, backendUpdated: null };
  }
  return { isMock: true, nextCategories: editCategory(categories, categoryId, updates) };
}

export async function updateDiscountRuleAction(ruleInput) {
  const normalized = normalizeDiscountRule(ruleInput);
  if (!isMockApiEnabled()) {
    const updated = await updateDiscountRuleApi(normalized);
    return { isMock: false, rule: updated };
  }
  return { isMock: true, rule: normalized };
}

export async function createRestockDraftAction({ items, restockDrafts, branches, payload, branchList }) {
  const targetBranches = branchList || branches;
  if (!isMockApiEnabled()) {
    const created = await createRestockDraftApi(payload, targetBranches);
    return { isMock: false, draft: created };
  }
  const { draft, nextDrafts } = buildRestockDraft(items, restockDrafts, payload, targetBranches);
  return { isMock: true, draft, nextDrafts };
}

export async function updateRestockStatusAction({ items, restockDrafts, branches, draftId, nextStatus }) {
  if (!isMockApiEnabled()) {
    const updated = await updateRestockDraftApi(draftId, { status: nextStatus }, branches);
    return { isMock: false, updated };
  }
  return { isMock: true, ...advanceRestockDraft(items, restockDrafts, draftId, nextStatus) };
}

export async function receiveRestockDraftAction({ branches, draftId, options = {} }) {
  const received = await receiveRestockDraftApi(draftId, options, branches);
  const feBranchId =
    received.stockQty !== undefined && received.branchId && received.itemId
      ? resolveFrontendBranchId(branches, received.branchId)
      : null;
  return { received, feBranchId };
}

export async function deleteRestockDraftAction(restockDrafts, draftId) {
  if (!isMockApiEnabled()) {
    await deleteRestockDraftApi(draftId);
    return { isMock: false };
  }
  return { isMock: true, nextDrafts: restockDrafts.filter((d) => d.id !== draftId) };
}
