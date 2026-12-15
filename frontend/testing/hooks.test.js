import { describe, it, expect, vi } from 'vitest';
import { apiClient } from '@/lib/api';
import { DEFAULT_DISCOUNT_RULE } from '@/data/appConfig';
import { getNavItemsForRole, sanitizeStoredUser } from '@/services/auth/sessionHelpers';
import { authenticateUser, resolveActiveBranch } from '@/services/auth/authService';
import {
  computeStockRiskCounts,
  filterInventorySpareparts,
  getStockRiskStatus,
  setBranchStock,
} from '@/services/catalog/stockService';
import { getDefaultUnitForCategory, isServiceCategory } from '@/services/catalog/itemService';
import { editCategory } from '@/services/catalog/categoryBranchService';
import {
  normalizeDiscountRule,
  validateCategoryDiscountLimits,
} from '@/services/catalog/discountService';
import {
  addItemToCart,
  calculateCartTotals,
  computePaymentSummary,
  filterPosItems,
  getCatalogItemMeta,
  getDiscountRatesForCustomer,
  updateCartItemQty,
  validatePosCheckout,
} from '@/services/transaction/cartService';
import { filterTransactions } from '@/services/transaction/transactionService';
import {
  computeBranchBreakdown,
  computeDashboardSummary,
} from '@/services/transaction/dashboardService';
import { filterSparepartItems, getRestockActionFlags } from '@/services/restock/restockService';
import { mapConversationMessageToUi } from '@/services/chatbot/chatbotService';
import { TEST_BRANCHES, TEST_CATEGORIES, TEST_ITEMS, TEST_TRANSACTIONS } from './testUtils';

describe('Services: Best Case, Edge Case, Worst Case & Data Validation', () => {
  it('authService & sessionHelpers: best/worst/edge cases for auth, branch switch, and role nav', async () => {
    expect(sanitizeStoredUser(null)).toBeNull();
    expect(sanitizeStoredUser({ role: 'superadmin' })).toBeNull();
    expect(getNavItemsForRole('cashier').map((n) => n.key)).toEqual(['pos', 'transactions']);
    expect(getNavItemsForRole('admin')).toHaveLength(7);

    vi.spyOn(apiClient, 'post').mockResolvedValueOnce({
      data: {
        data: {
          token: 'jwt-123',
          user: {
            user_id: 1,
            username: 'kasir01',
            full_name: 'Kasir 01',
            role: 'cashier',
            active_branch_id: 1,
          },
        },
      },
    });
    vi.spyOn(apiClient, 'get').mockResolvedValueOnce({
      data: { data: [{ branch_id: 1, branch_name: 'Padang Kerta', is_active: true }] },
    });

    const session = await authenticateUser({ username: 'kasir01', password: 'password123' });
    expect(session.user.role).toBe('cashier');
    expect(session.accessToken).toBe('jwt-123');

    await expect(authenticateUser({ username: '', password: '' })).rejects.toMatchObject({
      statusCode: 400,
    });
    await expect(resolveActiveBranch('', TEST_BRANCHES)).rejects.toMatchObject({
      statusCode: 400,
    });
  });

  it('stockService & itemService: risk, filtering, category helpers, and stock validation', () => {
    expect(getStockRiskStatus(2, 10, 'Suku Cadang')).toBe('kritis');
    expect(getStockRiskStatus(8, 10, 'Suku Cadang')).toBe('waspada');
    expect(getStockRiskStatus(20, 10, 'Suku Cadang')).toBe('aman');
    expect(getStockRiskStatus(0, 0, 'Jasa')).toBe('aman');

    expect(() => setBranchStock(TEST_ITEMS, 'OLI-MPX2-08', 1, -1)).toThrow(/angka bulat/i);
    const updated = setBranchStock(TEST_ITEMS, 'OLI-MPX2-08', 1, 0);
    expect(updated.find((i) => i.id === 'OLI-MPX2-08').stockByBranch[1]).toBe(0);

    const filtered = filterInventorySpareparts(TEST_ITEMS, TEST_BRANCHES, {
      search: 'oli',
      riskFilter: 'kritis',
    });
    expect(filtered.some((i) => i.sku === 'OLI-MPX2-08')).toBe(true);

    const counts = computeStockRiskCounts(TEST_ITEMS, TEST_BRANCHES);
    expect(counts.kritis).toBeGreaterThanOrEqual(1);
    expect(isServiceCategory('Jasa', TEST_CATEGORIES)).toBe(true);
    expect(getDefaultUnitForCategory('Suku Cadang', TEST_CATEGORIES)).toBe('Pcs');
  });

  it('cartService, transactionService, & dashboardService: cart, discounts, filtering, and metrics', () => {
    const serviceItem = TEST_ITEMS.find((i) => i.category === 'Jasa');
    const cartWithService = addItemToCart([], serviceItem, 1, 'Padang Kerta');
    expect(cartWithService).toHaveLength(1);

    const zeroStockItem = {
      ...TEST_ITEMS[0],
      stockByBranch: { 1: 0, 2: 0, 3: 0 },
    };
    expect(() => addItemToCart([], zeroStockItem, 1, 'Padang Kerta')).toThrow(/stok .* habis/i);

    const oliItem = TEST_ITEMS[0];
    let cart = addItemToCart([], oliItem, 1, 'Padang Kerta');
    cart = addItemToCart(cart, serviceItem, 1, 'Padang Kerta');
    expect(() => updateCartItemQty(cart, [oliItem, serviceItem], oliItem.id, 1, 999)).toThrow(
      /stok tersedia hanya 12/i
    );

    const totals = calculateCartTotals(cart, 'rekanan', DEFAULT_DISCOUNT_RULE);
    expect(totals.subtotal).toBe(100000);
    expect(totals.partsDiscount).toBe(5500);
    expect(totals.serviceDiscount).toBe(0);
    expect(totals.total).toBe(94500);

    const payment = computePaymentSummary({
      paymentMethod: 'Tunai',
      paidAmountInput: '50000',
      total: 94500,
      cartLength: 2,
    });
    expect(payment.isCashShort).toBe(true);
    expect(payment.shortfallAmount).toBe(44500);
    expect(
      validatePosCheckout({
        cartLength: 2,
        paymentMethod: 'Tunai',
        paidAmountInput: '50000',
        total: 94500,
      })
    ).toMatch(/kurang dari total/i);

    const meta = getCatalogItemMeta(
      oliItem,
      1,
      getDiscountRatesForCustomer('rekanan', DEFAULT_DISCOUNT_RULE)
    );
    expect(meta.itemDiscountRate).toBe(10);
    expect(meta.discountedPrice).toBe(49500);

    expect(filterPosItems(TEST_ITEMS, { search: 'nonexistent-xyz', category: 'Semua' })).toEqual(
      []
    );
    expect(
      filterTransactions(TEST_TRANSACTIONS, {
        branchScope: 'active',
        activeBranchId: 2,
        search: '',
      })
    ).toHaveLength(1);
    expect(
      filterTransactions(TEST_TRANSACTIONS, {
        branchScope: 'active',
        activeBranchId: '2',
        search: '',
      })
    ).toHaveLength(1);

    const summary = computeDashboardSummary(TEST_TRANSACTIONS, TEST_ITEMS, TEST_BRANCHES, 'all');
    expect(summary.count).toBe(3);
    expect(
      computeDashboardSummary(TEST_TRANSACTIONS, TEST_ITEMS, TEST_BRANCHES, '3').totalRevenue
    ).toBe(45000);
    expect(computeBranchBreakdown(TEST_BRANCHES, TEST_TRANSACTIONS, TEST_ITEMS)).toHaveLength(3);
  });

  it('discountService, categoryBranchService, restockService, & chatbotService', () => {
    expect(() =>
      normalizeDiscountRule({
        isActive: true,
        ratesByType: { rekanan: { partsPercent: 120, servicePercent: 0 } },
      })
    ).toThrow(/antara 0% hingga 100%/i);
    expect(validateCategoryDiscountLimits(20, 10)).toMatch(/0%–100%/i);

    const editedCats = editCategory(TEST_CATEGORIES, 'cat-1', { name: 'Sparepart Utama' });
    expect(editedCats.find((c) => c.id === 'cat-1').name).toBe('Sparepart Utama');

    expect(filterSparepartItems(TEST_ITEMS).every((i) => !i.isService)).toBe(true);
    expect(getRestockActionFlags('draft')).toMatchObject({ canApprove: true, canDelete: true });
    expect(getRestockActionFlags('ordered')).toMatchObject({ canReceiveApi: true });

    const uiMsg = mapConversationMessageToUi({
      messageId: 'm-1',
      role: 'assistant',
      content: 'Halo!',
      status: 'completed',
    });
    expect(uiMsg).toMatchObject({ id: 'm-1', sender: 'assistant', text: 'Halo!' });
  });
});
