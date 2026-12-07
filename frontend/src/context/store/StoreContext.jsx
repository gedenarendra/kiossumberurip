import { createContext, useContext, useState } from "react";
import { useAuth } from "@/context/auth/AuthContext";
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
  const { user } = useAuth();
  const currentUserKey = user ? `${user.id}:${user.role}` : null;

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
  const [cart, setCart] = useState([]);
  const [posCheckout, setPosCheckout] = useState(INITIAL_POS_CHECKOUT);
  const [prevChatUserKey, setPrevChatUserKey] = useState(currentUserKey);
  const [chatMessages, setChatMessages] = useState(() => [createWelcomeMessage(user?.role)]);

  // Reset riwayat chat otomatis saat logout atau berganti akun/role agar data sensitif tidak bocor.
  if (currentUserKey !== prevChatUserKey) {
    setPrevChatUserKey(currentUserKey);
    setChatMessages([createWelcomeMessage(user?.role)]);
  }

  const appendChatMessages = (userText, assistantText) => {
    const now = Date.now();
    setChatMessages((prev) => [
      ...prev,
      { id: `u-${now}`, sender: 'user', text: userText },
      { id: `a-${now + 1}`, sender: 'assistant', text: assistantText },
    ]);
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

  const createTransaction = (payload) => {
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

  const adjustBranchStock = (itemId, branchId, nextQty) => {
    saveItems(setBranchStock(items, itemId, branchId, nextQty));
  };

  const stepItemStock = (itemId, branchId, delta) => {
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

  const createRestockDraft = (payload, branches) => {
    const { draft, nextDrafts } = buildRestockDraft(
      items,
      restockDrafts,
      payload,
      branches,
    );
    saveRestocks(nextDrafts);
    return draft;
  };

  const updateRestockStatus = (draftId, nextStatus) => {
    const { nextItems, nextDrafts } = advanceRestockDraft(
      items,
      restockDrafts,
      draftId,
      nextStatus,
    );
    if (nextItems !== items) saveItems(nextItems);
    saveRestocks(nextDrafts);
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
        cart,
        posCheckout,
        chatMessages,
        appendChatMessages,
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
        updateRestockStatus,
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
