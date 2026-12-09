import { createContext, useContext, useEffect, useState } from "react";
import { useAuth } from "@/context/auth/AuthContext";
import { isMockApiEnabled } from "@/hooks/auth/sessionHelpers";
import {
  adjustInventoryApi,
  createRestockDraftApi,
  createRestockFromRecommendationsApi,
  createTransactionApi,
  deleteRestockDraftApi,
  fetchBranchInventoryApi,
  fetchDashboardSummaryApi,
  fetchDemandForecastApi,
  fetchRestockRecommendationsApi,
  fetchStoreInitialData,
  updateRestockDraftApi,
} from "@/hooks/api/backendServices";
import { addItemToCart, updateCartItemQty } from "@/hooks/transaction/cartHooks";
import { cancelTransactionById, processTransaction } from "@/hooks/transaction/transactionService";
import { createCatalogItem, editCatalogItem } from "@/hooks/catalog/itemHooks";
import { createCategory, editCategory } from "@/hooks/catalog/categoryBranchHooks";
import { normalizeDiscountRule } from "@/hooks/catalog/discountHooks";
import { setBranchStock, stepBranchStock } from "@/hooks/catalog/stockHooks";
import { advanceRestockDraft, buildRestockDraft } from "@/hooks/restock/restockHooks";
import {
  INITIAL_POS_CHECKOUT,
  STORE_INITIAL_DATA,
  STORE_STORAGE_KEYS,
  loadInitialDiscountRule,
  loadStoreJson,
  saveStoreJson,
} from "@/context/store/storeStorage";

const StoreContext = createContext(null);

const INITIAL_DASHBOARD_ANALYTICS = {
  summary: null,
  disclaimer: "",
  restockRecommendations: [],
  demandForecast: [],
  loadedBranchId: null,
  isLoading: false,
};

function createWelcomeMessage(role) {
  const isAdmin = role === 'admin';
  return {
    id: 'welcome',
    sender: 'assistant',
    text: isAdmin
      ? 'Halo. Tanyakan harga suku cadang, cek stok cabang, aturan diskon pelanggan, atau ringkasan omzet.'
      : 'Halo. Tanyakan harga suku cadang, cek stok cabang, atau aturan diskon pelanggan.',
  };
}

export function StoreProvider({ children }) {
  const { user, branches, activeBranch } = useAuth();
  const currentUserKey = user ? `${user.id}:${user.role}` : null;
  const activeBranchId = activeBranch?.id;

  const [items, setItems] = useState(() =>
    loadStoreJson(STORE_STORAGE_KEYS.items, STORE_INITIAL_DATA.items),
  );
  const [transactions, setTransactions] = useState(() =>
    loadStoreJson(
      STORE_STORAGE_KEYS.transactions,
      STORE_INITIAL_DATA.transactions,
    ),
  );
  const [restockDrafts, setRestockDrafts] = useState(() =>
    loadStoreJson(
      STORE_STORAGE_KEYS.restocks,
      STORE_INITIAL_DATA.restockDrafts,
    ),
  );
  const [categories, setCategories] = useState(() =>
    loadStoreJson(STORE_STORAGE_KEYS.categories, STORE_INITIAL_DATA.categories),
  );
  const [discountRule, setDiscountRule] = useState(loadInitialDiscountRule);
  const [customers, setCustomers] = useState([]);
  const [cart, setCart] = useState([]);
  const [posCheckout, setPosCheckout] = useState(INITIAL_POS_CHECKOUT);
  const [prevChatUserKey, setPrevChatUserKey] = useState(currentUserKey);
  const [chatMessages, setChatMessages] = useState(() => [createWelcomeMessage(user?.role)]);
  const [dashboardAnalytics, setDashboardAnalytics] = useState(INITIAL_DASHBOARD_ANALYTICS);
  const [isSyncingBackend, setIsSyncingBackend] = useState(false);

  // Reset riwayat chat & cache analitik otomatis saat logout atau berganti akun/role agar data sensitif tidak bocor.
  if (currentUserKey !== prevChatUserKey) {
    setPrevChatUserKey(currentUserKey);
    setChatMessages([createWelcomeMessage(user?.role)]);
    setDashboardAnalytics(INITIAL_DASHBOARD_ANALYTICS);
  }

  useEffect(() => {
    if (isMockApiEnabled() || !user) return undefined;

    let cancelled = false;
    setIsSyncingBackend(true);
    fetchStoreInitialData({
      isAdmin: user.role === "admin",
      activeBranchId,
      branches,
    })
      .then((data) => {
        if (cancelled) return;
        if (data.categories.length > 0) setCategories(data.categories);
        if (data.items.length > 0) setItems(data.items);
        if (data.discountRule) setDiscountRule(data.discountRule);
        if (Array.isArray(data.customers)) setCustomers(data.customers);
        setTransactions(data.transactions);
        if (user.role === "admin") {
          setRestockDrafts(data.restockDrafts);
        }
      })
      .catch((err) => {
        console.warn("[StoreContext] Gagal memuat data awal dari backend:", err?.message || err);
      })
      .finally(() => {
        if (!cancelled) setIsSyncingBackend(false);
      });

    return () => {
      cancelled = true;
    };
  }, [currentUserKey, activeBranchId]);

  const appendChatMessages = (userText, assistantText) => {
    const now = Date.now();
    setChatMessages((prev) => [
      ...prev,
      { id: `u-${now}`, sender: 'user', text: userText },
      { id: `a-${now + 1}`, sender: 'assistant', text: assistantText },
    ]);
  };

  const loadDashboardAnalytics = async (branchId = "all", { force = false } = {}) => {
    if (isMockApiEnabled() || !user || user.role !== "admin") return null;
    if (
      !force &&
      dashboardAnalytics.loadedBranchId === branchId &&
      dashboardAnalytics.summary
    ) {
      return dashboardAnalytics;
    }

    setDashboardAnalytics((prev) => ({ ...prev, isLoading: true }));
    try {
      const [summaryRes, restockRes, forecastRes] = await Promise.all([
        fetchDashboardSummaryApi(),
        fetchRestockRecommendationsApi(branchId),
        fetchDemandForecastApi(),
      ]);
      const next = {
        summary: summaryRes.summary,
        disclaimer: summaryRes.meta?.disclaimer || restockRes.meta?.disclaimer || "",
        restockRecommendations: restockRes.rows,
        demandForecast: forecastRes.rows,
        loadedBranchId: branchId,
        isLoading: false,
      };
      setDashboardAnalytics(next);
      return next;
    } catch (err) {
      setDashboardAnalytics((prev) => ({ ...prev, isLoading: false }));
      throw err;
    }
  };

  const updatePosCheckout = (updates) => {
    setPosCheckout((prev) => ({ ...prev, ...updates }));
  };

  const saveItems = (next) => {
    setItems(next);
    saveStoreJson(STORE_STORAGE_KEYS.items, next);
  };

  const saveTransactions = (next) => {
    setTransactions(next);
    saveStoreJson(STORE_STORAGE_KEYS.transactions, next);
  };

  const saveRestocks = (next) => {
    setRestockDrafts(next);
    saveStoreJson(STORE_STORAGE_KEYS.restocks, next);
  };

  const saveCategories = (next) => {
    setCategories(next);
    saveStoreJson(STORE_STORAGE_KEYS.categories, next);
  };

  const saveDiscountRule = (next) => {
    setDiscountRule(next);
    saveStoreJson(STORE_STORAGE_KEYS.discountRule, next);
  };

  const addToCart = (item, branchId, branchName) => {
    const nextCart = addItemToCart(cart, item, branchId, branchName);
    setCart(nextCart);
  };

  const updateCartQty = (itemId, branchId, delta) => {
    const nextCart = updateCartItemQty(cart, items, itemId, branchId, delta);
    setCart(nextCart);
  };

  const removeFromCart = (itemId) => {
    setCart((prev) => prev.filter((c) => c.itemId !== itemId));
  };

  // posCheckout ikut di-reset bersama cart saat ganti cabang atau checkout selesai
  // agar diskon tipe pelanggan dan uang bayar dari transaksi sebelumnya tidak terbawa.
  const clearCart = () => {
    setCart([]);
    setPosCheckout(INITIAL_POS_CHECKOUT);
    setChatMessages([createWelcomeMessage(user?.role)]);
  };

  const createTransaction = async (payload) => {
    if (!isMockApiEnabled()) {
      const created = await createTransactionApi(payload, branches);
      setTransactions((prev) => [created, ...prev]);
      try {
        const invRows = await fetchBranchInventoryApi(payload.branchId);
        setItems((prevItems) =>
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
          }),
        );
      } catch {
        // Ignore inventory refresh failure after successful checkout
      }
      setCart([]);
      setPosCheckout(INITIAL_POS_CHECKOUT);
      return created;
    }

    const { transaction, nextItems, nextTransactions } = processTransaction(
      items,
      transactions,
      payload,
      discountRule,
    );
    saveItems(nextItems);
    saveTransactions(nextTransactions);
    setCart([]);
    setPosCheckout(INITIAL_POS_CHECKOUT);
    return transaction;
  };

  const cancelTransaction = (transactionId) => {
    const { cancelled, nextItems, nextTransactions } = cancelTransactionById(
      items,
      transactions,
      transactionId,
    );
    saveItems(nextItems);
    saveTransactions(nextTransactions);
    return cancelled;
  };

  const adjustBranchStock = async (itemId, branchId, nextQty) => {
    if (!isMockApiEnabled()) {
      const updated = await adjustInventoryApi({
        branchId,
        productId: itemId,
        stockQty: nextQty,
      });
      const resolvedQty = Number(updated?.stockQty ?? updated?.stock_qty ?? nextQty);
      setItems((prev) => setBranchStock(prev, itemId, branchId, resolvedQty));
      return resolvedQty;
    }

    saveItems(setBranchStock(items, itemId, branchId, nextQty));
    return nextQty;
  };

  const stepItemStock = async (itemId, branchId, delta) => {
    if (!isMockApiEnabled()) {
      const updated = await adjustInventoryApi({
        branchId,
        productId: itemId,
        delta,
      });
      const nextQty = Number(updated?.stockQty ?? updated?.stock_qty ?? 0);
      setItems((prev) => setBranchStock(prev, itemId, branchId, nextQty));
      return nextQty;
    }

    const { nextQty, nextItems } = stepBranchStock(
      items,
      itemId,
      branchId,
      delta,
    );
    saveItems(nextItems);
    return nextQty;
  };

  const addCatalogItem = (payload) => {
    const { newItem, nextItems } = createCatalogItem(items, payload);
    saveItems(nextItems);
    return newItem;
  };

  const updateCatalogItem = (itemId, updates) => {
    saveItems(editCatalogItem(items, itemId, updates));
  };

  const addCategory = (payload) => {
    const { newCategory, nextCategories } = createCategory(categories, payload);
    saveCategories(nextCategories);
    return newCategory;
  };

  const updateCategory = (categoryId, updates) => {
    saveCategories(editCategory(categories, categoryId, updates));
  };

  const updateDiscountRule = (ruleInput) => {
    const normalized = normalizeDiscountRule(ruleInput);
    saveDiscountRule(normalized);
    return normalized;
  };

  const createRestockDraft = async (payload, branchList) => {
    if (!isMockApiEnabled()) {
      const created = await createRestockDraftApi(payload, branchList || branches);
      setRestockDrafts((prev) => [created, ...prev]);
      return created;
    }
    const { draft, nextDrafts } = buildRestockDraft(
      items,
      restockDrafts,
      payload,
      branchList || branches,
    );
    saveRestocks(nextDrafts);
    return draft;
  };

  const createRestockFromRecommendations = async (options) => {
    const result = await createRestockFromRecommendationsApi(options, branches);
    if (result.created.length > 0) {
      setRestockDrafts((prev) => [...result.created, ...prev]);
    }
    return result;
  };

  const updateRestockStatus = async (draftId, nextStatus) => {
    if (!isMockApiEnabled()) {
      const updated = await updateRestockDraftApi(draftId, { status: nextStatus }, branches);
      setRestockDrafts((prev) => prev.map((d) => (d.id === draftId ? updated : d)));
      return updated;
    }
    const { nextItems, nextDrafts } = advanceRestockDraft(
      items,
      restockDrafts,
      draftId,
      nextStatus,
    );
    if (nextItems !== items) saveItems(nextItems);
    saveRestocks(nextDrafts);
    return null;
  };

  const deleteRestockDraft = async (draftId) => {
    if (!isMockApiEnabled()) {
      await deleteRestockDraftApi(draftId);
      setRestockDrafts((prev) => prev.filter((d) => d.id !== draftId));
      return;
    }
    saveRestocks(restockDrafts.filter((d) => d.id !== draftId));
  };

  const resetMockData = () => {
    saveItems(STORE_INITIAL_DATA.items);
    saveTransactions(STORE_INITIAL_DATA.transactions);
    saveRestocks(STORE_INITIAL_DATA.restockDrafts);
    saveCategories(STORE_INITIAL_DATA.categories);
    saveDiscountRule(STORE_INITIAL_DATA.discountRule);
    setCart([]);
    setPosCheckout(INITIAL_POS_CHECKOUT);
    setChatMessages([createWelcomeMessage(user?.role)]);
  };

  return (
    <StoreContext.Provider
      value={{
        items,
        transactions,
        restockDrafts,
        categories,
        discountRule,
        customers,
        cart,
        posCheckout,
        chatMessages,
        dashboardAnalytics,
        isSyncingBackend,
        appendChatMessages,
        loadDashboardAnalytics,
        updatePosCheckout,
        addToCart,
        updateCartQty,
        removeFromCart,
        clearCart,
        createTransaction,
        cancelTransaction,
        adjustBranchStock,
        stepItemStock,
        addCatalogItem,
        updateCatalogItem,
        addCategory,
        updateCategory,
        updateDiscountRule,
        createRestockDraft,
        createRestockFromRecommendations,
        updateRestockStatus,
        deleteRestockDraft,
        resetMockData,
      }}
    >
      {children}
    </StoreContext.Provider>
  );
}

export function useStore() {
  const ctx = useContext(StoreContext);
  if (!ctx) {
    throw new Error("useStore must be used within StoreProvider");
  }
  return ctx;
}
