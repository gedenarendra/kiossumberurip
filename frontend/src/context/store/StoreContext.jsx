import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { useAuth } from "@/context/auth/AuthContext";
import { isMockApiEnabled } from "@/services/auth/sessionHelpers";
import {
  createRestockFromRecommendationsApi,
  fetchDashboardSummaryApi,
  fetchDemandForecastApi,
  fetchRestockRecommendationsApi,
  fetchStoreInitialData,
} from "@/services/api/backendServices";
import {
  addItemToCart,
  updateCartItemQty,
} from "@/services/transaction/cartService";
import { editCategory } from "@/services/catalog/categoryBranchService";
import { setBranchStock } from "@/services/catalog/stockService";
import { createWelcomeMessage } from "@/services/chatbot/chatbotService";
import {
  addCatalogItemAction,
  addCategoryAction,
  adjustBranchStockAction,
  cancelTransactionAction,
  createRestockDraftAction,
  createTransactionAction,
  deleteRestockDraftAction,
  hydrateTransactionDetailAction,
  receiveRestockDraftAction,
  stepItemStockAction,
  updateCatalogItemAction,
  updateCategoryAction,
  updateDiscountRuleAction,
  updateRestockStatusAction,
} from "@/services/store/storeActions";
import { DEFAULT_DISCOUNT_RULE } from "@/data/appConfig";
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

export function StoreProvider({ children }) {
  const { user, branches, activeBranch } = useAuth();
  const currentUserKey = user ? `${user.id}:${user.role}` : null;
  const activeBranchId = activeBranch?.id;

  const [items, setItems] = useState(() =>
    isMockApiEnabled()
      ? loadStoreJson(STORE_STORAGE_KEYS.items, STORE_INITIAL_DATA.items)
      : [],
  );
  const [transactions, setTransactions] = useState(() =>
    isMockApiEnabled()
      ? loadStoreJson(
          STORE_STORAGE_KEYS.transactions,
          STORE_INITIAL_DATA.transactions,
        )
      : [],
  );
  const [restockDrafts, setRestockDrafts] = useState(() =>
    isMockApiEnabled()
      ? loadStoreJson(
          STORE_STORAGE_KEYS.restocks,
          STORE_INITIAL_DATA.restockDrafts,
        )
      : [],
  );
  const [categories, setCategories] = useState(() =>
    isMockApiEnabled()
      ? loadStoreJson(
          STORE_STORAGE_KEYS.categories,
          STORE_INITIAL_DATA.categories,
        )
      : [],
  );
  const [discountRule, setDiscountRule] = useState(() =>
    isMockApiEnabled() ? loadInitialDiscountRule() : DEFAULT_DISCOUNT_RULE,
  );
  const [customers, setCustomers] = useState([]);
  const [cart, setCart] = useState([]);
  const [posCheckout, setPosCheckout] = useState(INITIAL_POS_CHECKOUT);
  const [chatMessages, setChatMessages] = useState(() => [
    createWelcomeMessage(user?.role),
  ]);
  const [dashboardAnalytics, setDashboardAnalytics] = useState(
    INITIAL_DASHBOARD_ANALYTICS,
  );
  const [isSyncingBackend, setIsSyncingBackend] = useState(false);
  const dashboardReqIdRef = useRef(0);
  const branchesRef = useRef(branches);

  useEffect(() => {
    branchesRef.current = branches;
  }, [branches]);
  const prevUserKeyRef = useRef(currentUserKey);
  const dashboardAnalyticsRef = useRef(dashboardAnalytics);
  useEffect(() => {
    dashboardAnalyticsRef.current = dashboardAnalytics;
  }, [dashboardAnalytics]);

  // Reset riwayat chat & cache analitik otomatis saat logout atau berganti akun/role agar data sensitif tidak bocor.
  useEffect(() => {
    if (prevUserKeyRef.current !== currentUserKey) {
      prevUserKeyRef.current = currentUserKey;
      Promise.resolve().then(() => {
        setChatMessages([createWelcomeMessage(user?.role)]);
        setDashboardAnalytics(INITIAL_DASHBOARD_ANALYTICS);
      });
    }
  }, [currentUserKey, user?.role]);

  const userRole = user?.role;

  useEffect(() => {
    if (isMockApiEnabled() || !currentUserKey || !userRole) return undefined;

    let cancelled = false;
    Promise.resolve().then(() => {
      if (!cancelled) setIsSyncingBackend(true);
    });
    fetchStoreInitialData({
      isAdmin: userRole === "admin",
      branches: branchesRef.current,
    })
      .then((data) => {
        if (cancelled) return;
        if (data.categories.length > 0) setCategories(data.categories);
        if (data.items.length > 0) setItems(data.items);
        if (data.discountRule) setDiscountRule(data.discountRule);
        if (Array.isArray(data.customers)) setCustomers(data.customers);
        setTransactions(data.transactions);
        if (userRole === "admin") {
          setRestockDrafts(data.restockDrafts);
        }
      })
      .catch((err) => {
        console.warn(
          "[StoreContext] Gagal memuat data awal dari backend:",
          err?.message || err,
        );
      })
      .finally(() => {
        if (!cancelled) setIsSyncingBackend(false);
      });

    return () => {
      cancelled = true;
    };
  }, [currentUserKey, activeBranchId, userRole]);

  useEffect(() => {
    if (!Array.isArray(branches) || branches.length === 0) return undefined;
    let cancelled = false;
    Promise.resolve().then(() => {
      if (cancelled) return;
      setItems((prev) => {
        let changed = false;
        const next = prev.map((item) => {
          if (item.category === "Jasa" || item.isService) return item;
          const stockMap = item.stockByBranch || {};
          let itemChanged = false;
          let nextStockMap = stockMap;
          for (const b of branches) {
            if (stockMap[b.id] === undefined) {
              if (!itemChanged) {
                nextStockMap = { ...stockMap };
                itemChanged = true;
              }
              nextStockMap[b.id] = 0;
            }
          }
          if (!itemChanged) return item;
          changed = true;
          return { ...item, stockByBranch: nextStockMap };
        });
        return changed ? next : prev;
      });
    });
    return () => {
      cancelled = true;
    };
  }, [branches]);

  const appendChatMessages = (userText, assistantText) => {
    const now = Date.now();
    setChatMessages((prev) => [
      ...prev,
      { id: `u-${now}`, sender: "user", text: userText },
      { id: `a-${now + 1}`, sender: "assistant", text: assistantText },
    ]);
  };

  const loadDashboardAnalytics = useCallback(
    async (branchId = "all", { force = false } = {}) => {
      if (isMockApiEnabled() || !user || user.role !== "admin") return null;
      const currentAnalytics = dashboardAnalyticsRef.current;
      if (
        !force &&
        currentAnalytics.loadedBranchId === branchId &&
        currentAnalytics.summary
      ) {
        return currentAnalytics;
      }

      const reqId = ++dashboardReqIdRef.current;
      setDashboardAnalytics((prev) => ({ ...prev, isLoading: true }));
      try {
        const [summaryRes, restockRes, forecastRes] = await Promise.all([
          fetchDashboardSummaryApi(),
          fetchRestockRecommendationsApi(branchId),
          fetchDemandForecastApi(),
        ]);
        if (reqId !== dashboardReqIdRef.current) return null;
        const next = {
          summary: summaryRes.summary,
          disclaimer:
            summaryRes.meta?.disclaimer || restockRes.meta?.disclaimer || "",
          restockRecommendations: restockRes.rows,
          demandForecast: forecastRes.rows,
          loadedBranchId: branchId,
          isLoading: false,
        };
        setDashboardAnalytics(next);
        return next;
      } catch (err) {
        if (reqId !== dashboardReqIdRef.current) return null;
        setDashboardAnalytics((prev) => ({ ...prev, isLoading: false }));
        throw err;
      }
    },
    [user],
  );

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
    const res = await createTransactionAction({ items, transactions, branches, discountRule, payload });
    if (!res.isMock) {
      setTransactions((prev) => [res.transaction, ...prev]);
      if (res.syncedItems) setItems(res.syncedItems);
    } else {
      saveItems(res.nextItems);
      saveTransactions(res.nextTransactions);
    }
    setCart([]);
    setPosCheckout(INITIAL_POS_CHECKOUT);
    return res.transaction;
  };

  const hydrateTransactionDetail = useCallback(
    async (trx, isAdmin) => {
      const res = await hydrateTransactionDetailAction(trx, isAdmin, branches);
      if (res.hydrated) {
        setTransactions((prev) =>
          prev.map((item) => (item.id === trx.id ? { ...item, ...res.transaction } : item)),
        );
      }
      return res.transaction;
    },
    [branches],
  );

  const cancelTransaction = async (transactionId, reason) => {
    const res = await cancelTransactionAction({ items, transactions, branches, transactionId, reason });
    if (!res.isMock) {
      setTransactions((prev) =>
        prev.map((t) => (t.id === transactionId ? { ...t, status: "Dibatalkan" } : t)),
      );
      if (res.restoredItems.length > 0 && res.feBranchId) {
        setItems((prev) => {
          let next = prev;
          for (const restored of res.restoredItems) {
            next = setBranchStock(next, restored.productId, res.feBranchId, Number(restored.stockQty ?? 0));
          }
          return next;
        });
      }
      return res.result;
    }
    saveItems(res.nextItems);
    saveTransactions(res.nextTransactions);
    return res.cancelled;
  };

  const adjustBranchStock = async (itemId, branchId, nextQty) => {
    const res = await adjustBranchStockAction(items, itemId, branchId, nextQty);
    if (!res.isMock) {
      setItems((prev) => setBranchStock(prev, itemId, branchId, res.resolvedQty));
    } else {
      saveItems(res.nextItems);
    }
    return res.resolvedQty;
  };

  const stepItemStock = async (itemId, branchId, delta) => {
    const res = await stepItemStockAction(items, itemId, branchId, delta);
    if (!res.isMock) {
      setItems((prev) => setBranchStock(prev, itemId, branchId, res.nextQty));
    } else {
      saveItems(res.nextItems);
    }
    return res.nextQty;
  };

  const addCatalogItem = async (payload) => {
    const res = await addCatalogItemAction(items, branches, payload);
    if (!res.isMock) {
      setItems((prev) => [res.item, ...prev]);
    } else {
      saveItems(res.nextItems);
    }
    return res.item;
  };

  const updateCatalogItem = async (itemId, updates) => {
    const res = await updateCatalogItemAction(items, itemId, updates);
    if (!res.isMock) {
      setItems((prev) => prev.map((item) => (item.id === itemId ? { ...item, ...res.updated } : item)));
      return res.updated;
    }
    saveItems(res.nextItems);
    return null;
  };

  const addCategory = async (payload) => {
    const res = await addCategoryAction(categories, payload);
    if (!res.isMock) {
      setCategories((prev) => [...prev, res.category]);
    } else {
      saveCategories(res.nextCategories);
    }
    return res.category;
  };

  const updateCategory = async (categoryId, updates) => {
    const res = await updateCategoryAction(categories, categoryId, updates);
    if (!res.isMock) {
      if (res.backendUpdated) {
        setCategories((prev) => prev.map((c) => (c.id === categoryId ? { ...c, ...res.backendUpdated } : c)));
        return res.backendUpdated;
      }
      setCategories((prev) => editCategory(prev, categoryId, updates));
      return null;
    }
    saveCategories(res.nextCategories);
    return null;
  };

  const updateDiscountRule = async (ruleInput) => {
    const res = await updateDiscountRuleAction(ruleInput);
    if (!res.isMock) {
      setDiscountRule(res.rule);
    } else {
      saveDiscountRule(res.rule);
    }
    return res.rule;
  };

  const createRestockDraft = async (payload, branchList) => {
    const res = await createRestockDraftAction({ items, restockDrafts, branches, payload, branchList });
    if (!res.isMock) {
      setRestockDrafts((prev) => [res.draft, ...prev]);
    } else {
      saveRestocks(res.nextDrafts);
    }
    return res.draft;
  };

  const createRestockFromRecommendations = async (options) => {
    const result = await createRestockFromRecommendationsApi(options, branches);
    if (result.created.length > 0) {
      setRestockDrafts((prev) => [...result.created, ...prev]);
    }
    return result;
  };

  const updateRestockStatus = async (draftId, nextStatus) => {
    const res = await updateRestockStatusAction({ items, restockDrafts, branches, draftId, nextStatus });
    if (!res.isMock) {
      setRestockDrafts((prev) => prev.map((d) => (d.id === draftId ? res.updated : d)));
      return res.updated;
    }
    if (res.nextItems !== items) saveItems(res.nextItems);
    saveRestocks(res.nextDrafts);
    return null;
  };

  const receiveRestockDraft = async (draftId, options = {}) => {
    if (!isMockApiEnabled()) {
      const { received, feBranchId } = await receiveRestockDraftAction({ branches, draftId, options });
      setRestockDrafts((prev) => prev.map((d) => (d.id === draftId ? received : d)));
      if (feBranchId) {
        setItems((prev) => setBranchStock(prev, received.itemId, feBranchId, received.stockQty));
      }
      return received;
    }

    return updateRestockStatus(draftId, "Diterima");
  };

  const deleteRestockDraft = async (draftId) => {
    const res = await deleteRestockDraftAction(restockDrafts, draftId);
    if (!res.isMock) {
      setRestockDrafts((prev) => prev.filter((d) => d.id !== draftId));
      return;
    }
    saveRestocks(res.nextDrafts);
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

  const value = useMemo(
    () => ({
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
      hydrateTransactionDetail,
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
      receiveRestockDraft,
      deleteRestockDraft,
      resetMockData,
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [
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
      loadDashboardAnalytics,
    ],
  );

  return (
    <StoreContext.Provider value={value}>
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
