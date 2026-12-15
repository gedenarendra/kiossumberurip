import { describe, it, expect, vi, afterEach } from 'vitest';
import { apiClient, normalizeApiError } from '@/lib/api';
import {
  adjustInventoryApi,
  cancelTransactionApi,
  createBranchApi,
  createCategoryApi,
  createProductApi,
  receiveRestockDraftApi,
  updateBranchApi,
  updateCategoryApi,
  updateDiscountRuleApi,
  updateProductApi,
} from '@/services/api/backendServices';
import {
  fromBackendPaymentMethod,
  mapBackendCatalogItems,
  mapBackendDiscountRules,
  mapBackendRestockDraft,
  mapBackendTransaction,
  toBackendCustomerType,
  toBackendPaymentMethod,
} from '@/services/api/backendMappers';
import { calculateCartTotals } from '@/services/transaction/cartService';
import { mapBackendDashboardSummary } from '@/services/transaction/dashboardService';

describe('Backend API Contract Integration & Mappers', () => {
  it('normalizeApiError extracts nested backend error.code, error.message, and error.details', () => {
    const normalized = normalizeApiError({
      response: {
        status: 422,
        data: {
          success: false,
          error: {
            code: 'DISCOUNT_EXCEEDS_LIMIT',
            message: 'Diskon melebihi batas kategori.',
            details: [{ field: 'requestedDiscountPct', message: 'Maksimal 10%' }],
          },
        },
      },
    });

    expect(normalized).toMatchObject({
      statusCode: 422,
      code: 'DISCOUNT_EXCEEDS_LIMIT',
      message: 'Diskon melebihi batas kategori.',
      details: [{ field: 'requestedDiscountPct', message: 'Maksimal 10%' }],
      isNetworkError: false,
    });
  });

  it('maps backend products, services, inventory, discount rules, transactions, and restock drafts', () => {
    const items = mapBackendCatalogItems(
      [
        {
          product_id: 'ACC-0001',
          product_name: 'Busi NGK',
          category_name: 'Aksesoris',
          selling_price: 25000,
          minimum_stock: 5,
        },
      ],
      [
        {
          product_id: 'SVC-0001',
          product_name: 'Servis Ringan',
          category_name: 'Jasa servis',
          selling_price: 50000,
          is_service: true,
        },
      ],
      [{ branchId: 'BR01', productId: 'ACC-0001', stockQty: 12 }]
    );

    expect(items).toHaveLength(2);
    expect(items[0].stockByBranch.BR01).toBe(12);
    expect(items[1].category).toBe('Jasa');

    expect(toBackendPaymentMethod('Tunai')).toBe('cash');
    expect(fromBackendPaymentMethod('qris')).toBe('QRIS');
    expect(toBackendCustomerType('pemerintahan')).toBe('pemerintah');

    const rules = mapBackendDiscountRules({
      by_customer_type: [
        { customer_type: 'rekanan', default_pct_of_limit: 10 },
        { customer_type: 'pemerintah', default_pct_of_limit: 5 },
      ],
    });
    expect(rules.ratesByType.rekanan.partsPercent).toBe(10);
    expect(rules.ratesByType.pemerintahan.partsPercent).toBe(5);

    const trx = mapBackendTransaction(
      {
        transactionId: 'TRX-BR01-20261208-001',
        branchId: 'BR01',
        customerType: 'pemerintah',
        customerName: 'Dinas PU',
        paymentMethod: 'cash',
        totals: {
          grossAmount: 50000,
          totalDiscountAmount: 2500,
          amountDue: 47500,
          paymentAmount: 50000,
          changeAmount: 2500,
        },
        status: 'completed',
      },
      [{ id: 'BR01', name: 'Padang Kerta' }]
    );
    expect(trx.branchName).toBe('Padang Kerta');
    expect(trx.customerType).toBe('pemerintahan');
    expect(trx.total).toBe(47500);

    const draft = mapBackendRestockDraft(
      {
        draftId: 1,
        branchId: 'BR02',
        productId: 'BNC-0002',
        productName: 'GT Radial',
        proposedQty: 4,
        status: 'draft',
      },
      [{ id: 'BR02', name: 'Jalan Nenas' }]
    );
    expect(draft.branchName).toBe('Jalan Nenas');
    expect(draft.qty).toBe(4);
  });

  it('mapBackendDashboardSummary aggregates KPIs, branch breakdown, and stock alerts', () => {
    const mapped = mapBackendDashboardSummary(
      {
        kpi: { total_penjualan: 1500000, total_transaksi: 10 },
        penjualan_per_cabang_bulan: [
          {
            branch_id: 'BR01',
            branch_name: 'Padang Kerta',
            jumlah_transaksi: 6,
            total_penjualan: 900000,
          },
          {
            branch_id: 'BR02',
            branch_name: 'Jalan Nenas',
            jumlah_transaksi: 4,
            total_penjualan: 600000,
          },
        ],
        peringatan_stok_teratas: [
          {
            branch_id: 'BR02',
            branch_name: 'Jalan Nenas',
            product_id: 'BNC-0002',
            product_name: 'GT Radial',
            stok_sekarang: 0,
            minimum_stock: 1,
            risiko_stok: 'Kritis',
          },
        ],
      },
      [
        { id: 'BR01', name: 'Padang Kerta' },
        { id: 'BR02', name: 'Jalan Nenas' },
      ],
      'all'
    );

    expect(mapped.summary.totalRevenue).toBe(1500000);
    expect(mapped.summary.count).toBe(10);
    expect(mapped.summary.avg).toBe(150000);
    expect(mapped.summary.alerts).toHaveLength(1);
    expect(mapped.branchBreakdown[1].criticalCount).toBe(1);
  });

  it('mapBackendDashboardSummary falls back across variant KPI keys and branch totals', () => {
    const mapped = mapBackendDashboardSummary(
      {
        kpi: [{ total_omzet_rp: '2400000', jumlah_nota: '8' }],
        penjualan_per_cabang_bulan: [
          { cabang: 'Padang Kerta', jumlah_nota: 5, omzet_rp: 1500000 },
          { cabang: 'Jalan Nenas', jumlah_nota: 3, omzet_rp: 900000 },
        ],
      },
      [
        { id: 'BR01', name: 'Padang Kerta' },
        { id: 'BR02', name: 'Jalan Nenas' },
      ],
      'all'
    );

    expect(mapped.summary.totalRevenue).toBe(2400000);
    expect(mapped.summary.count).toBe(8);
    expect(mapped.summary.avg).toBe(300000);
    expect(mapped.branchBreakdown[0].revenue).toBe(1500000);
    expect(mapped.branchBreakdown[1].revenue).toBe(900000);

    const fallbackMapped = mapBackendDashboardSummary(
      {
        kpi: {},
        penjualan_per_kategori: [
          { category: 'Oli', total_penjualan_rp: 500000 },
          { category: 'Ban', total_penjualan_rp: 750000 },
        ],
      },
      [],
      'all'
    );
    expect(fallbackMapped.summary.totalRevenue).toBe(1250000);
  });

  it('maps product costs and admin transaction profit details', () => {
    const catalog = mapBackendCatalogItems(
      [{ product_id: 'ACC-0001', product_name: 'Busi NGK', selling_price: 25000 }],
      [],
      [],
      [{ product_id: 'ACC-0001', cost_price: 18000 }]
    );
    expect(catalog[0].costPrice).toBe(18000);

    const trxDetail = mapBackendTransaction(
      {
        transactionId: 'TRX-1',
        branchId: 'BR01',
        customerType: 'umum',
        paymentMethod: 'cash',
        discountReason: 'Pelanggan tetap',
        totals: {
          grossAmount: 50000,
          discountAmount: 2500,
          amountDue: 47500,
          totalCost: 36000,
          grossProfit: 11500,
          partnerFeeAmount: 0,
        },
        items: [],
      },
      [{ id: 'BR01', name: 'Padang Kerta' }]
    );
    expect(trxDetail.totalCost).toBe(36000);
    expect(trxDetail.grossProfit).toBe(11500);
    expect(trxDetail.discountReason).toBe('Pelanggan tetap');
  });

  describe('Write API Services (Inventory, Cancel, Restock Receive, Master Data)', () => {
    afterEach(() => {
      vi.restoreAllMocks();
    });

    it('calls adjustInventoryApi, cancelTransactionApi, and receiveRestockDraftApi with expected payloads', async () => {
      const postSpy = vi.spyOn(apiClient, 'post').mockResolvedValue({
        data: { success: true, data: { stockQty: 15, status: 'received' } },
      });

      await adjustInventoryApi({ branchId: 'BR01', productId: 'ACC-0001', delta: 2 });
      expect(postSpy).toHaveBeenCalledWith('/inventory/adjust', {
        branchId: 'BR01',
        productId: 'ACC-0001',
        reason: 'adjustment',
        delta: 2,
      });

      await cancelTransactionApi('TRX-BR01-001', 'Salah input');
      expect(postSpy).toHaveBeenCalledWith('/transactions/TRX-BR01-001/cancel', {
        reason: 'Salah input',
      });

      await receiveRestockDraftApi(12, { receivedQty: 5, note: 'Nota #12' });
      expect(postSpy).toHaveBeenCalledWith('/restock-drafts/12/receive', {
        receivedQty: 5,
        note: 'Nota #12',
      });
    });

    it('calls Master Data write APIs (discount rules, products, categories with URL encoding, and branches)', async () => {
      const putSpy = vi.spyOn(apiClient, 'put').mockResolvedValue({
        data: { success: true, data: { by_customer_type: [] } },
      });
      const postSpy = vi.spyOn(apiClient, 'post').mockResolvedValue({
        data: {
          success: true,
          data: { productId: 'ACC-0099', branchId: 'BR04', category_name: 'Oli' },
        },
      });
      const patchSpy = vi.spyOn(apiClient, 'patch').mockResolvedValue({
        data: {
          success: true,
          data: { productId: 'ACC-0001', branchId: 'BR04', category_name: 'Jasa servis' },
        },
      });

      await updateDiscountRuleApi({ isActive: true, ratesByType: {} });
      expect(putSpy).toHaveBeenCalledWith('/discount-rules', {
        isActive: true,
        ratesByType: {},
      });

      await createProductApi(
        { sku: 'ACC-0099', name: 'Busi Baru', category: 'Aksesoris', price: 25000, minStock: 5 },
        [{ id: 'BR01' }]
      );
      expect(postSpy).toHaveBeenCalledWith(
        '/products',
        expect.objectContaining({
          productId: 'ACC-0099',
          categoryName: 'Aksesoris',
          sellingPrice: 25000,
        })
      );

      await updateProductApi('ACC-0001', { categoryName: 'Aksesoris', price: 30000 });
      expect(patchSpy).toHaveBeenCalledWith('/products/ACC-0001', {
        categoryName: 'Aksesoris',
        sellingPrice: 30000,
      });

      await createCategoryApi({ name: 'Servis AC', isService: true });
      expect(postSpy).toHaveBeenCalledWith('/categories', { categoryName: 'Jasa Servis AC' });

      await updateCategoryApi('Jasa servis', { isActive: false });
      expect(patchSpy).toHaveBeenCalledWith('/categories/Jasa%20servis', { isActive: false });

      await createBranchApi({ name: 'Cabang 4', address: 'Jl. Baru' });
      expect(postSpy).toHaveBeenCalledWith('/branches', {
        branchName: 'Cabang 4',
        address: 'Jl. Baru',
      });

      await updateBranchApi('BR04', { isActive: false });
      expect(patchSpy).toHaveBeenCalledWith('/branches/BR04', { isActive: false });
    });
  });

  it('aligns frontend cart discount calculation with DS product.discount_percentage × multiplierByType', () => {
    const rule = mapBackendDiscountRules({
      by_customer_type: [
        { customer_type: 'umum', default_pct_of_limit: 0, rule_status: 'active' },
        { customer_type: 'rekanan', default_pct_of_limit: 100, rule_status: 'active' },
        { customer_type: 'keluarga', default_pct_of_limit: 100, rule_status: 'active' },
        { customer_type: 'pemerintah', default_pct_of_limit: 75, rule_status: 'active' },
      ],
    });

    const cart = [
      { itemId: 'OLI-1', category: 'Suku Cadang', unitPrice: 100000, maxDiscountPct: 12, qty: 1 },
      { itemId: 'KMP-1', category: 'Suku Cadang', unitPrice: 100000, maxDiscountPct: 20, qty: 1 },
    ];

    expect(calculateCartTotals(cart, 'umum', rule).discount).toBe(0);
    // rekanan: Oli 12% + Kampas capped 15% = 27.000
    expect(calculateCartTotals(cart, 'rekanan', rule).discount).toBe(27000);
    // keluarga: Oli 12% + Kampas 20% = 32.000
    expect(calculateCartTotals(cart, 'keluarga', rule).discount).toBe(32000);
    // pemerintah: 75% * 12% (9%) + 75% * 20% (15%) = 24.000
    expect(calculateCartTotals(cart, 'pemerintahan', rule).discount).toBe(24000);
  });
});
