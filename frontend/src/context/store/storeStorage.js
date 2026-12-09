import {
  INITIAL_CATEGORIES,
  INITIAL_DISCOUNT_RULE,
  INITIAL_ITEMS,
  INITIAL_RESTOCK_DRAFTS,
  INITIAL_TRANSACTIONS,
} from "@/data/mockData";

export const STORE_STORAGE_KEYS = {
  items: "ksu_mock_items_v1",
  transactions: "ksu_mock_transactions_v1",
  restocks: "ksu_mock_restocks_v1",
  categories: "ksu_mock_categories_v1",
  discountRule: "ksu_mock_discount_rule_v1",
};

export const INITIAL_POS_CHECKOUT = {
  customerId: "",
  customerType: "umum",
  customerName: "",
  paymentMethod: "Tunai",
  paidAmountInput: "",
};

export function loadStoreJson(key, fallback, isObject = false) {
  try {
    const rawStoredJson = localStorage.getItem(key);
    if (!rawStoredJson) return fallback;
    const parsed = JSON.parse(rawStoredJson);
    if (isObject) {
      return parsed && typeof parsed === "object" && !Array.isArray(parsed)
        ? parsed
        : fallback;
    }
    return Array.isArray(parsed) ? parsed : fallback;
  } catch (err) {
    console.warn(`[StoreContext] Gagal membaca ${key} dari localStorage:`, err);
    return fallback;
  }
}

export function saveStoreJson(key, value) {
  localStorage.setItem(key, JSON.stringify(value));
}

export function loadInitialDiscountRule() {
  const stored = loadStoreJson(
    STORE_STORAGE_KEYS.discountRule,
    INITIAL_DISCOUNT_RULE,
    true,
  );
  return stored?.ratesByType ? stored : INITIAL_DISCOUNT_RULE;
}

export const STORE_INITIAL_DATA = {
  items: INITIAL_ITEMS,
  transactions: INITIAL_TRANSACTIONS,
  restockDrafts: INITIAL_RESTOCK_DRAFTS,
  categories: INITIAL_CATEGORIES,
  discountRule: INITIAL_DISCOUNT_RULE,
};
