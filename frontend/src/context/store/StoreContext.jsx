import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { useAuth } from '@/context/auth/useAuth';
import { StoreContext } from '@/context/store/useStore';
import {
  createRestockFromRecommendationsApi,
  fetchBranchScopedData,
  fetchDashboardSummaryApi,
  fetchDemandForecastApi,
  fetchRestockRecommendationsApi,
  fetchStoreInitialData,
} from '@/services/api/backendServices';
import {
  addItemToCart,
  updateCartItemDiscount,
  updateCartItemQty,
} from '@/services/transaction/cartService';
import { editCategory } from '@/services/catalog/categoryBranchService';
import { setBranchStock } from '@/services/catalog/stockService';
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
} from '@/services/store/storeActions';
import { DEFAULT_DISCOUNT_RULE } from '@/data/appConfig';

const INITIAL_POS_CHECKOUT = {
  customerType: 'umum',
  customerName: '',
  paymentMethod: 'Tunai',
  paidAmountInput: '',
};

const INITIAL_DASHBOARD_ANALYTICS = {
  summary: null,
  disclaimer: '',
  restockRecommendations: [],
  demandForecast: [],
  loadedBranchId: null,
  isLoading: false,
};

export function StoreProvider({ children }) {
  const { user, branches, activeBranch } = useAuth();
  const currentUserKey = user ? `${user.id}:${user.role}` : null;
  const activeBranchId = activeBranch?.id ?? null;

  const [items, setItems] = useState([]);
  const [transactions, setTransactions] = useState([]);
  const [restockDrafts, setRestockDrafts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [discountRule, setDiscountRule] = useState(DEFAULT_DISCOUNT_RULE);
  const [cart, setCart] = useState([]);
  const [posCheckout, setPosCheckout] = useState(INITIAL_POS_CHECKOUT);
  const [dashboardAnalytics, setDashboardAnalytics] = useState(INITIAL_DASHBOARD_ANALYTICS);
  const [isSyncingBackend, setIsSyncingBackend] = useState(false);
  const [syncError, setSyncError] = useState(null);
  const dashboardReqIdRef = useRef(0);
  const bootstrapReqIdRef = useRef(0);
  const branchSyncReqIdRef = useRef(0);
  const prevActiveBranchIdRef = useRef(activeBranchId);
  const branchesRef = useRef(branches);
  const cartRef = useRef(cart);
  const itemsRef = useRef(items);

  useEffect(() => {
    branchesRef.current = branches;
  }, [branches]);
  useEffect(() => {
    cartRef.current = cart;
  }, [cart]);
  useEffect(() => {
    itemsRef.current = items;
  }, [items]);
  const prevUserKeyRef = useRef(currentUserKey);
  const dashboardAnalyticsRef = useRef(dashboardAnalytics);
  useEffect(() => {
    dashboardAnalyticsRef.current = dashboardAnalytics;
  }, [dashboardAnalytics]);

  // Reset cache analitik & error sinkronisasi saat logout atau berganti akun/role agar data sensitif tidak bocor.
  useEffect(() => {
    if (prevUserKeyRef.current !== currentUserKey) {
      prevUserKeyRef.current = currentUserKey;
      Promise.resolve().then(() => {
        setDashboardAnalytics(INITIAL_DASHBOARD_ANALYTICS);
        setSyncError(null);
      });
    }
  }, [currentUserKey]);

  const userRole = user?.role;

  const refreshStoreData = useCallback(async () => {
    if (!currentUserKey || !userRole) return null;

    const reqId = ++bootstrapReqIdRef.current;
    setIsSyncingBackend(true);
    setSyncError(null);
    try {
      const data = await fetchStoreInitialData({
        isAdmin: userRole === 'admin',
        branches: branchesRef.current,
      });
      if (reqId !== bootstrapReqIdRef.current) return null;
      if (data.categories.length > 0) setCategories(data.categories);
      if (data.items.length > 0) setItems(data.items);
      if (data.discountRule) setDiscountRule(data.discountRule);
      setTransactions(data.transactions);
      if (userRole === 'admin') {
        setRestockDrafts(data.restockDrafts);
      }
      return data;
    } catch (err) {
      if (reqId !== bootstrapReqIdRef.current) return null;
      const message = err?.message || 'Gagal memuat data awal dari backend.';
      setSyncError(message);
      console.warn('[StoreContext] Gagal memuat data awal dari backend:', message);
      return null;
    } finally {
      if (reqId === bootstrapReqIdRef.current) {
        setIsSyncingBackend(false);
      }
    }
  }, [currentUserKey, userRole]);

  useEffect(() => {
    if (!currentUserKey || !userRole) return undefined;
    const reqIdAtStart = bootstrapReqIdRef.current;
    Promise.resolve().then(() => {
      refreshStoreData();
    });
    return () => {
      if (bootstrapReqIdRef.current > reqIdAtStart) {
        bootstrapReqIdRef.current += 1;
      }
    };
  }, [currentUserKey, userRole, refreshStoreData]);

  // Saat Admin berpindah cabang aktif, refresh hanya endpoint sensitif cabang (/inventory & /transactions)
  // tanpa mengulang bootstrap katalog/diskon/pelanggan.
  useEffect(() => {
    if (!currentUserKey || !userRole || activeBranchId === null) {
      prevActiveBranchIdRef.current = activeBranchId;
      return undefined;
    }
    if (String(prevActiveBranchIdRef.current) === String(activeBranchId)) {
      return undefined;
    }
    prevActiveBranchIdRef.current = activeBranchId;

    const reqId = ++branchSyncReqIdRef.current;
    fetchBranchScopedData({
      branchId: activeBranchId,
      branches: branchesRef.current,
    })
      .then(({ inventoryRows, transactions: nextTransactions }) => {
        if (reqId !== branchSyncReqIdRef.current) return;
        if (Array.isArray(inventoryRows) && inventoryRows.length > 0) {
          setItems((prev) =>
            prev.map((item) => {
              const match = inventoryRows.find((r) => (r.productId || r.product_id) === item.id);
              if (!match) return item;
              return {
                ...item,
                stockByBranch: {
                  ...item.stockByBranch,
                  [activeBranchId]: Number(match.stockQty ?? match.stock_qty ?? 0),
                },
              };
            })
          );
        }
        if (Array.isArray(nextTransactions)) {
          setTransactions(nextTransactions);
        }
      })
      .catch(() => {
        // Pertahankan state terakhir jika sinkronisasi cabang di background gagal.
      });

    return () => {
      if (branchSyncReqIdRef.current === reqId) {
        branchSyncReqIdRef.current += 1;
      }
    };
  }, [activeBranchId, currentUserKey, userRole]);

  useEffect(() => {
    if (!Array.isArray(branches) || branches.length === 0) return undefined;
    let cancelled = false;
    Promise.resolve().then(() => {
      if (cancelled) return;
      setItems((prev) => {
        let changed = false;
        const next = prev.map((item) => {
          if (item.category === 'Jasa' || item.isService) return item;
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

  const loadDashboardAnalytics = useCallback(
    async (branchId = 'all', { force = false } = {}) => {
      if (!user || user.role !== 'admin') return null;
      const currentAnalytics = dashboardAnalyticsRef.current;
      if (!force && currentAnalytics.loadedBranchId === branchId && currentAnalytics.summary) {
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
          disclaimer: summaryRes.meta?.disclaimer || restockRes.meta?.disclaimer || '',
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
    [user]
  );

  const updatePosCheckout = useCallback((updates) => {
    setPosCheckout((prev) => ({ ...prev, ...updates }));
  }, []);

  const addToCart = useCallback((item, branchId, branchName) => {
    const nextCart = addItemToCart(cartRef.current, item, branchId, branchName);
    setCart(nextCart);
  }, []);

  const updateCartQty = useCallback((itemId, branchId, delta) => {
    const nextCart = updateCartItemQty(cartRef.current, itemsRef.current, itemId, branchId, delta);
    setCart(nextCart);
  }, []);

  const updateCartDiscount = useCallback((itemId, requestedDiscountPct) => {
    const nextCart = updateCartItemDiscount(cartRef.current, itemId, requestedDiscountPct);
    setCart(nextCart);
  }, []);

  const resetCartDiscounts = useCallback(() => {
    setCart((prev) =>
      prev.map((entry) => {
        if (entry.requestedDiscountPct === undefined) return entry;
        const next = { ...entry };
        delete next.requestedDiscountPct;
        return next;
      })
    );
  }, []);

  const removeFromCart = useCallback((itemId) => {
    setCart((prev) => prev.filter((c) => c.itemId !== itemId));
  }, []);

  // posCheckout ikut di-reset bersama cart saat ganti cabang atau checkout selesai
  // agar diskon tipe pelanggan dan uang bayar dari transaksi sebelumnya tidak terbawa.
  const clearCart = useCallback(() => {
    setCart([]);
    setPosCheckout(INITIAL_POS_CHECKOUT);
  }, []);

  const createTransaction = useCallback(async (payload) => {
    const res = await createTransactionAction({ branches: branchesRef.current, payload });
    setTransactions((prev) => [res.transaction, ...prev]);
    if (res.syncedItems) setItems(res.syncedItems);
    setCart([]);
    setPosCheckout(INITIAL_POS_CHECKOUT);
    return res.transaction;
  }, []);

  const hydrateTransactionDetail = useCallback(async (trx, isAdmin) => {
    const res = await hydrateTransactionDetailAction(trx, isAdmin, branchesRef.current);
    if (res.hydrated) {
      setTransactions((prev) =>
        prev.map((item) => (item.id === trx.id ? { ...item, ...res.transaction } : item))
      );
    }
    return res.transaction;
  }, []);

  const cancelTransaction = useCallback(async (transactionId, reason) => {
    const res = await cancelTransactionAction({
      branches: branchesRef.current,
      transactionId,
      reason,
    });
    setTransactions((prev) =>
      prev.map((t) => (t.id === transactionId ? { ...t, status: 'Dibatalkan' } : t))
    );
    if (res.restoredItems.length > 0 && res.feBranchId) {
      setItems((prev) => {
        let next = prev;
        for (const restored of res.restoredItems) {
          next = setBranchStock(
            next,
            restored.productId,
            res.feBranchId,
            Number(restored.stockQty ?? 0)
          );
        }
        return next;
      });
    }
    return res.result;
  }, []);

  const adjustBranchStock = useCallback(async (itemId, branchId, nextQty) => {
    const res = await adjustBranchStockAction(itemId, branchId, nextQty);
    setItems((prev) => setBranchStock(prev, itemId, branchId, res.resolvedQty));
    return res.resolvedQty;
  }, []);

  const stepItemStock = useCallback(async (itemId, branchId, delta) => {
    const res = await stepItemStockAction(itemId, branchId, delta);
    setItems((prev) => setBranchStock(prev, itemId, branchId, res.nextQty));
    return res.nextQty;
  }, []);

  const addCatalogItem = useCallback(async (payload) => {
    const res = await addCatalogItemAction(branchesRef.current, payload);
    setItems((prev) => [res.item, ...prev]);
    return res.item;
  }, []);

  const updateCatalogItem = useCallback(async (itemId, updates) => {
    const res = await updateCatalogItemAction(itemId, updates);
    setItems((prev) =>
      prev.map((item) => (item.id === itemId ? { ...item, ...res.updated } : item))
    );
    return res.updated;
  }, []);

  const addCategory = useCallback(async (payload) => {
    const res = await addCategoryAction(payload);
    setCategories((prev) => [...prev, res.category]);
    return res.category;
  }, []);

  const updateCategory = useCallback(async (categoryId, updates) => {
    const res = await updateCategoryAction(categoryId, updates);
    if (res.backendUpdated) {
      setCategories((prev) =>
        prev.map((c) => (c.id === categoryId ? { ...c, ...res.backendUpdated } : c))
      );
      return res.backendUpdated;
    }
    setCategories((prev) => editCategory(prev, categoryId, updates));
    return null;
  }, []);

  const updateDiscountRule = useCallback(async (ruleInput) => {
    const res = await updateDiscountRuleAction(ruleInput);
    setDiscountRule(res.rule);
    return res.rule;
  }, []);

  const createRestockDraft = useCallback(async (payload, branchList) => {
    const res = await createRestockDraftAction({
      branches: branchesRef.current,
      payload,
      branchList,
    });
    setRestockDrafts((prev) => [res.draft, ...prev]);
    return res.draft;
  }, []);

  const createRestockFromRecommendations = useCallback(async (options) => {
    const result = await createRestockFromRecommendationsApi(options, branchesRef.current);
    if (result.created.length > 0) {
      setRestockDrafts((prev) => [...result.created, ...prev]);
    }
    return result;
  }, []);

  const updateRestockStatus = useCallback(async (draftId, nextStatus) => {
    const res = await updateRestockStatusAction({
      branches: branchesRef.current,
      draftId,
      nextStatus,
    });
    setRestockDrafts((prev) => prev.map((d) => (d.id === draftId ? res.updated : d)));
    return res.updated;
  }, []);

  const receiveRestockDraft = useCallback(async (draftId, options = {}) => {
    const { received, feBranchId } = await receiveRestockDraftAction({
      branches: branchesRef.current,
      draftId,
      options,
    });
    setRestockDrafts((prev) => prev.map((d) => (d.id === draftId ? received : d)));
    if (feBranchId) {
      setItems((prev) => setBranchStock(prev, received.itemId, feBranchId, received.stockQty));
    }
    return received;
  }, []);

  const deleteRestockDraft = useCallback(async (draftId) => {
    await deleteRestockDraftAction(draftId);
    setRestockDrafts((prev) => prev.filter((d) => d.id !== draftId));
  }, []);

  const value = useMemo(
    () => ({
      items,
      transactions,
      restockDrafts,
      categories,
      discountRule,
      cart,
      posCheckout,
      dashboardAnalytics,
      isSyncingBackend,
      syncError,
      refreshStoreData,
      loadDashboardAnalytics,
      updatePosCheckout,
      addToCart,
      updateCartQty,
      updateCartDiscount,
      resetCartDiscounts,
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
    }),
    [
      items,
      transactions,
      restockDrafts,
      categories,
      discountRule,
      cart,
      posCheckout,
      dashboardAnalytics,
      isSyncingBackend,
      syncError,
      refreshStoreData,
      loadDashboardAnalytics,
      updatePosCheckout,
      addToCart,
      updateCartQty,
      updateCartDiscount,
      resetCartDiscounts,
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
    ]
  );

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}
