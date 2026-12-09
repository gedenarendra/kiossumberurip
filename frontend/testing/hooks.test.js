import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
  INITIAL_CATEGORIES,
  INITIAL_DISCOUNT_RULE,
  INITIAL_ITEMS,
  INITIAL_RESTOCK_DRAFTS,
  INITIAL_TRANSACTIONS,
} from '@/data/mockData';
import {
  DEFAULT_BRANCHES,
  getNavItemsForRole,
  sanitizeStoredUser,
} from '@/services/auth/sessionHelpers';
import { authenticateUser, resolveActiveBranch } from '@/services/auth/authService';
import {
  filterInventorySpareparts,
  getStockRiskStatus,
  setBranchStock,
  stepBranchStock,
} from '@/services/catalog/stockService';
import { createCatalogItem, editCatalogItem } from '@/services/catalog/itemService';
import {
  createBranch,
  createCategory,
  editBranch,
  editCategory,
} from '@/services/catalog/categoryBranchService';
import { normalizeDiscountRule } from '@/services/catalog/discountService';
import {
  addItemToCart,
  calculateCartTotals,
  filterPosItems,
  getDiscountRatesForCustomer,
  updateCartItemQty,
} from '@/services/transaction/cartService';
import {
  cancelTransactionById,
  filterTransactions,
  processTransaction,
} from '@/services/transaction/transactionService';
import {
  computeBranchBreakdown,
  computeDashboardSummary,
} from '@/services/transaction/dashboardService';
import { advanceRestockDraft, buildRestockDraft } from '@/services/restock/restockService';
import { generateChatbotReply } from '@/services/chatbot/chatbotService';

describe('Hooks: Best Case, Edge Case, Worst Case & Data Validation', () => {
  beforeEach(() => {
    vi.stubEnv('VITE_USE_MOCK_API', 'true');
  });

  it('authHooks: best/worst/edge cases for auth, branch switch, and role nav', async () => {
    expect(sanitizeStoredUser(null)).toBeNull();
    expect(sanitizeStoredUser({ role: 'superadmin' })).toBeNull();
    expect(getNavItemsForRole('cashier').map((n) => n.key)).toEqual(['pos', 'transactions']);
    expect(getNavItemsForRole('admin')).toHaveLength(7);

    const session = await authenticateUser({ username: 'kasir01', password: 'password123' });
    expect(session.user.role).toBe('cashier');

    await expect(authenticateUser({ username: '', password: '' })).rejects.toMatchObject({
      statusCode: 400,
    });
    await expect(resolveActiveBranch(999, DEFAULT_BRANCHES)).rejects.toMatchObject({
      statusCode: 404,
    });
  });

  it('catalogHooks: best/edge/worst cases for risk, CRUD, filtering, and stock clamping', () => {
    expect(getStockRiskStatus(2, 10, 'Suku Cadang')).toBe('kritis');
    expect(getStockRiskStatus(8, 10, 'Suku Cadang')).toBe('waspada');
    expect(getStockRiskStatus(20, 10, 'Suku Cadang')).toBe('aman');
    expect(getStockRiskStatus(0, 0, 'Jasa')).toBe('aman');

    const { newItem, nextItems } = createCatalogItem(INITIAL_ITEMS, {
      sku: 'test-sku',
      name: 'Test Oli',
      category: 'Suku Cadang',
      unit: 'Botol',
      price: 50000,
      minStock: 5,
      initialStock: 10,
    });
    expect(newItem.sku).toBe('TEST-SKU');

    // Worst case: duplicate SKU on create & edit
    expect(() =>
      createCatalogItem(nextItems, {
        sku: 'TEST-SKU',
        name: 'Duplicate',
        category: 'Suku Cadang',
        price: 10000,
      })
    ).toThrow(/sudah terdaftar/i);

    const edited = editCatalogItem(nextItems, newItem.id, { price: 60000 });
    expect(edited.find((i) => i.id === newItem.id).price).toBe(60000);

    // Edge case: stepBranchStock clamps at 0 (never negative)
    const zeroed = setBranchStock(edited, newItem.id, 1, 0);
    const { nextQty } = stepBranchStock(zeroed, newItem.id, 1, -1);
    expect(nextQty).toBe(0);

    const filtered = filterInventorySpareparts(INITIAL_ITEMS, DEFAULT_BRANCHES, {
      search: 'oli',
      riskFilter: 'kritis',
    });
    expect(filtered.some((i) => i.sku === 'OLI-MPX2-08')).toBe(true);
  });

  it('transactionHooks: best/edge/worst cases for cart, checkout, filtering, and dashboard', () => {
    // Edge case: Jasa has 0 stock check failure even if stockByBranch is 0
    const serviceItem = INITIAL_ITEMS.find((i) => i.category === 'Jasa');
    const cartWithService = addItemToCart([], serviceItem, 1, 'Padang Kerta');
    expect(cartWithService).toHaveLength(1);

    // Worst case: adding item with 0 stock throws
    const zeroStockItem = {
      ...INITIAL_ITEMS[0],
      stockByBranch: { 1: 0, 2: 0, 3: 0 },
    };
    expect(() => addItemToCart([], zeroStockItem, 1, 'Padang Kerta')).toThrow(/sedang habis/i);

    // Worst case: decrementing qty to 0 removes item from cart
    const updatedCart = updateCartItemQty(cartWithService, INITIAL_ITEMS, serviceItem.id, 1, -1);
    expect(updatedCart).toHaveLength(0);

    // Worst case: checkout empty cart throws
    expect(() =>
      processTransaction(INITIAL_ITEMS, INITIAL_TRANSACTIONS, {
        branchId: 1,
        branchName: 'Padang Kerta',
        customerType: 'umum',
        paymentMethod: 'Tunai',
        cartItems: [],
      })
    ).toThrow(/masih kosong/i);

    // Best case: partner discount only on Suku Cadang + paidAmount/changeAmount
    const cart = [
      { itemId: 'itm-1', name: 'Oli', category: 'Suku Cadang', unitPrice: 58000, qty: 2 },
      { itemId: 'itm-9', name: 'Jasa', category: 'Jasa', unitPrice: 15000, qty: 1 },
    ];
    expect(calculateCartTotals(cart, 'rekanan', INITIAL_DISCOUNT_RULE)).toEqual({
      subtotal: 131000,
      discount: 11600,
      partsDiscount: 11600,
      serviceDiscount: 0,
      total: 119400,
    });
    expect(calculateCartTotals(cart, 'keluarga', INITIAL_DISCOUNT_RULE)).toEqual({
      subtotal: 131000,
      discount: 18900,
      partsDiscount: 17400,
      serviceDiscount: 1500,
      total: 112100,
    });
    expect(calculateCartTotals(cart, 'pemerintahan', INITIAL_DISCOUNT_RULE)).toEqual({
      subtotal: 131000,
      discount: 6550,
      partsDiscount: 5800,
      serviceDiscount: 750,
      total: 124450,
    });
    expect(calculateCartTotals(cart, 'umum', INITIAL_DISCOUNT_RULE).discount).toBe(0);
    expect(getDiscountRatesForCustomer('keluarga', INITIAL_DISCOUNT_RULE)).toEqual({
      partsPercent: 15,
      servicePercent: 10,
    });

    // Worst case: Tunai with paidAmount < total throws
    expect(() =>
      processTransaction(INITIAL_ITEMS, INITIAL_TRANSACTIONS, {
        branchId: 1,
        branchName: 'Sumber Urip 1 - Padang Kerta',
        cashierName: 'Kasir 01',
        customerType: 'rekanan',
        paymentMethod: 'Tunai',
        paidAmount: 50000,
        cartItems: cart,
      })
    ).toThrow(/uang bayar tunai tidak boleh kurang/i);

    const { transaction, nextItems, nextTransactions } = processTransaction(
      INITIAL_ITEMS,
      INITIAL_TRANSACTIONS,
      {
        branchId: 1,
        branchName: 'Sumber Urip 1 - Padang Kerta',
        cashierName: 'Kasir 01',
        customerType: 'rekanan',
        customerName: 'Bengkel Sinar',
        paymentMethod: 'Tunai',
        paidAmount: 150000,
        cartItems: cart,
      }
    );
    expect(transaction.total).toBe(119400);
    expect(transaction.paidAmount).toBe(150000);
    expect(transaction.changeAmount).toBe(30600);
    expect(nextItems.find((i) => i.id === 'itm-1').stockByBranch[1]).toBe(22);

    // Cancel transaction restores stock and excludes from dashboard revenue
    const { cancelled, nextItems: restoredItems, nextTransactions: afterCancel } =
      cancelTransactionById(nextItems, nextTransactions, transaction.id);
    expect(cancelled.status).toBe('Dibatalkan');
    expect(restoredItems.find((i) => i.id === 'itm-1').stockByBranch[1]).toBe(24);
    expect(
      computeDashboardSummary(afterCancel, restoredItems, DEFAULT_BRANCHES).totalRevenue
    ).toBe(920000);

    // Master Data helpers: category, branch, discount rule
    const { nextCategories } = createCategory(INITIAL_CATEGORIES, { name: 'Aksesoris' });
    expect(editCategory(nextCategories, 'cat-1', { isActive: false })[0].isActive).toBe(false);
    const { nextBranches } = createBranch(DEFAULT_BRANCHES, {
      name: 'Sumber Urip 4',
      address: 'Denpasar',
    });
    expect(editBranch(nextBranches, 1, { address: 'Padang Kerta Baru' })[0].address).toBe(
      'Padang Kerta Baru'
    );
    expect(
      normalizeDiscountRule({
        isActive: true,
        ratesByType: {
          rekanan: { partsPercent: 25, servicePercent: 25 },
          keluarga: { partsPercent: 100, servicePercent: 50 },
          pemerintahan: { partsPercent: 25, servicePercent: 10 },
        },
      }).ratesByType
    ).toEqual({
      rekanan: { partsPercent: 25, servicePercent: 25 },
      keluarga: { partsPercent: 100, servicePercent: 50 },
      pemerintahan: { partsPercent: 25, servicePercent: 10 },
    });
    expect(() =>
      normalizeDiscountRule({
        isActive: true,
        ratesByType: {
          rekanan: { partsPercent: 26, servicePercent: 0 },
          keluarga: { partsPercent: 15, servicePercent: 10 },
          pemerintahan: { partsPercent: 5, servicePercent: 5 },
        },
      })
    ).toThrow(/mitra rekanan harus antara 0% hingga 25%/i);
    expect(() =>
      normalizeDiscountRule({
        isActive: true,
        ratesByType: {
          rekanan: { partsPercent: 10, servicePercent: 0 },
          keluarga: { partsPercent: 15, servicePercent: 10 },
          pemerintahan: { partsPercent: 0, servicePercent: 30 },
        },
      })
    ).toThrow(/pemerintahan harus antara 0% hingga 25%/i);

    expect(filterPosItems(INITIAL_ITEMS, { search: 'OLI-MPX2', category: 'Suku Cadang' })).toHaveLength(1);
    expect(filterTransactions(INITIAL_TRANSACTIONS, { branchScope: 'all', search: '003' })).toHaveLength(1);

    // Edge case: branch with 0 transactions returns avg 0
    const emptySummary = computeDashboardSummary([], INITIAL_ITEMS, DEFAULT_BRANCHES, '1');
    expect(emptySummary.avg).toBe(0);
    expect(computeBranchBreakdown(DEFAULT_BRANCHES, INITIAL_TRANSACTIONS, INITIAL_ITEMS)).toHaveLength(3);
  });

  it('restockHooks & chatbotHooks: best/edge/worst cases', () => {
    expect(() =>
      buildRestockDraft(INITIAL_ITEMS, INITIAL_RESTOCK_DRAFTS, {
        branchId: 3,
        itemId: 'itm-1',
        qty: 5,
        supplier: '   ',
      })
    ).toThrow(/nama pemasok wajib diisi/i);

    const { draft, nextDrafts } = buildRestockDraft(INITIAL_ITEMS, INITIAL_RESTOCK_DRAFTS, {
      branchId: 3,
      itemId: 'itm-1',
      qty: 10,
      supplier: 'PT Pemasok Bali',
      note: 'Urgent',
    });
    const { nextItems } = advanceRestockDraft(INITIAL_ITEMS, nextDrafts, draft.id, 'Diterima');
    expect(nextItems.find((i) => i.id === 'itm-1').stockByBranch[3]).toBe(13);

    // Chatbot edge case: empty query & critical stock check
    expect(
      generateChatbotReply('   ', {
        items: INITIAL_ITEMS,
        transactions: INITIAL_TRANSACTIONS,
        branches: DEFAULT_BRANCHES,
        activeBranch: DEFAULT_BRANCHES[0],
      })
    ).toMatch(/silakan ketik pertanyaan/i);
  });
});
