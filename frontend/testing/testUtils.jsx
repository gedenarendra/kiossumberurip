import { render } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { vi } from 'vitest';
import { ToastProvider } from '@/context/toast/ToastContext';
import { AuthProvider } from '@/context/auth/AuthContext';
import { AppRoutes } from '@/App';
import { apiClient } from '@/lib/api';

export const TEST_BRANCHES = [
  { id: 1, name: 'Sumber Urip 1 - Padang Kerta', address: 'Padang Kerta', isActive: true },
  { id: 2, name: 'Sumber Urip 2 - Jl. Nenas', address: 'Jl. Nenas', isActive: true },
  { id: 3, name: 'Sumber Urip 3 - Paye', address: 'Paye', isActive: true },
];

export const TEST_CATEGORIES = [
  {
    id: 'cat-1',
    name: 'Suku Cadang',
    isService: false,
    isActive: true,
    minDiscountPct: 0,
    maxDiscountPct: 15,
  },
  {
    id: 'cat-2',
    name: 'Jasa',
    isService: true,
    isActive: true,
    minDiscountPct: 0,
    maxDiscountPct: 15,
  },
];

export const TEST_ITEMS = [
  {
    id: 'OLI-MPX2-08',
    sku: 'OLI-MPX2-08',
    name: 'Oli Mesin AHM MPX2 0.8L',
    category: 'Suku Cadang',
    categoryName: 'Suku Cadang',
    unit: 'Pcs',
    price: 55000,
    minStock: 5,
    isService: false,
    isActive: true,
    stockByBranch: { 1: 12, 2: 8, 3: 2 },
  },
  {
    id: 'BUSI-NGK-C7',
    sku: 'BUSI-NGK-C7',
    name: 'Busi NGK CPR8EA-9',
    category: 'Suku Cadang',
    categoryName: 'Suku Cadang',
    unit: 'Pcs',
    price: 25000,
    minStock: 10,
    isService: false,
    isActive: true,
    stockByBranch: { 1: 18, 2: 6, 3: 15 },
  },
  {
    id: 'KAMPAS-VARIO',
    sku: 'KAMPAS-VARIO',
    name: 'Kampas Rem Depan Vario 125/150',
    category: 'Suku Cadang',
    categoryName: 'Suku Cadang',
    unit: 'Pcs',
    price: 65000,
    minStock: 4,
    isService: false,
    isActive: true,
    stockByBranch: { 1: 3, 2: 9, 3: 7 },
  },
  {
    id: 'SVC-RINGAN',
    sku: 'SVC-RINGAN',
    name: 'Jasa Servis Ringan & Tune Up',
    category: 'Jasa',
    categoryName: 'Jasa',
    unit: 'Layanan',
    price: 45000,
    minStock: 0,
    isService: true,
    isActive: true,
    stockByBranch: { 1: 999, 2: 999, 3: 999 },
  },
  {
    id: 'SVC-GANTI-OLI',
    sku: 'SVC-GANTI-OLI',
    name: 'Jasa Ganti Oli',
    category: 'Jasa',
    categoryName: 'Jasa',
    unit: 'Layanan',
    price: 15000,
    minStock: 0,
    isService: true,
    isActive: true,
    stockByBranch: { 1: 999, 2: 999, 3: 999 },
  },
];

export const TEST_TRANSACTIONS = [
  {
    id: 'trx-1',
    invoiceNumber: 'KSU-20261202-001',
    branchId: 1,
    branchName: 'Sumber Urip 1 - Padang Kerta',
    cashierName: 'Kasir 01',
    customerType: 'umum',
    customerName: 'Budi Santoso',
    paymentMethod: 'Tunai',
    items: [
      {
        itemId: 'OLI-MPX2-08',
        sku: 'OLI-MPX2-08',
        name: 'Oli Mesin AHM MPX2 0.8L',
        category: 'Suku Cadang',
        qty: 2,
        unitPrice: 55000,
        subtotal: 110000,
      },
    ],
    subtotal: 110000,
    discount: 0,
    total: 110000,
    paidAmount: 150000,
    changeAmount: 40000,
    status: 'Selesai',
    createdAt: '2026-12-02T09:15:00.000Z',
  },
  {
    id: 'trx-2',
    invoiceNumber: 'KSU-20261202-002',
    branchId: 2,
    branchName: 'Sumber Urip 2 - Jl. Nenas',
    cashierName: 'Kasir 02',
    customerType: 'rekanan',
    customerName: 'Bengkel Mitra Jaya',
    paymentMethod: 'QRIS',
    items: [
      {
        itemId: 'KAMPAS-VARIO',
        sku: 'KAMPAS-VARIO',
        name: 'Kampas Rem Depan Vario 125/150',
        category: 'Suku Cadang',
        qty: 4,
        unitPrice: 65000,
        subtotal: 260000,
      },
    ],
    subtotal: 260000,
    discount: 26000,
    total: 234000,
    paidAmount: 234000,
    changeAmount: 0,
    status: 'Selesai',
    createdAt: '2026-12-02T10:30:00.000Z',
  },
  {
    id: 'trx-3',
    invoiceNumber: 'KSU-20261202-003',
    branchId: 3,
    branchName: 'Sumber Urip 3 - Paye',
    cashierName: 'Kasir 03',
    customerType: 'umum',
    customerName: 'Pelanggan Umum',
    paymentMethod: 'Tunai',
    items: [
      {
        itemId: 'SVC-RINGAN',
        sku: 'SVC-RINGAN',
        name: 'Jasa Servis Ringan & Tune Up',
        category: 'Jasa',
        qty: 1,
        unitPrice: 45000,
        subtotal: 45000,
      },
    ],
    subtotal: 45000,
    discount: 0,
    total: 45000,
    paidAmount: 50000,
    changeAmount: 5000,
    status: 'Selesai',
    createdAt: '2026-12-02T11:00:00.000Z',
  },
];

export function seedSession(role = 'cashier') {
  const user =
    role === 'admin'
      ? {
          id: 2,
          name: 'Admin Sumber Urip',
          username: 'admin01',
          role: 'admin',
          defaultBranchId: 1,
        }
      : {
          id: 1,
          name: 'Kasir 01',
          username: 'kasir01',
          role: 'cashier',
          defaultBranchId: 1,
        };

  localStorage.setItem('ksu_access_token', `test-token-${role}`);
  localStorage.setItem('ksu_user', JSON.stringify(user));
  localStorage.setItem(
    'ksu_active_branch',
    JSON.stringify({
      id: 1,
      name: 'Sumber Urip 1 - Padang Kerta',
      address: 'Padang Kerta',
      isActive: true,
    })
  );
  localStorage.setItem('ksu_branches_cache_v1', JSON.stringify(TEST_BRANCHES));
}

export function mockBackendApi({
  role = 'cashier',
  branches = TEST_BRANCHES,
  categories = TEST_CATEGORIES,
  items = TEST_ITEMS,
  transactions = TEST_TRANSACTIONS,
  restocks = [],
} = {}) {
  const state = {
    branches: branches.map((b) => ({ ...b })),
    categories: categories.map((c) => ({ ...c })),
    items: items.map((i) => ({ ...i, stockByBranch: { ...(i.stockByBranch || {}) } })),
    transactions: transactions.map((t) => ({ ...t })),
    restocks: restocks.map((r) => ({ ...r })),
    discountRules: {
      by_customer_type: [
        { customer_type: 'rekanan', default_pct_of_limit: 10 },
        { customer_type: 'keluarga', default_pct_of_limit: 15 },
        { customer_type: 'pemerintah', default_pct_of_limit: 5 },
      ],
    },
    conversations: [],
    messagesByConv: {},
    idempotencyCache: new Map(),
  };

  const toBackendProducts = () =>
    state.items
      .filter((i) => i.category !== 'Jasa' && !i.isService)
      .map((i) => ({
        product_id: i.id,
        sku: i.sku,
        product_name: i.name,
        category_id: 'cat-1',
        category_name: i.categoryName || i.category,
        unit: i.unit,
        selling_price: i.price,
        minimum_stock: i.minStock,
        is_active: i.isActive,
      }));

  const toBackendServices = () =>
    state.items
      .filter((i) => i.category === 'Jasa' || i.isService)
      .map((i) => ({
        product_id: i.id,
        sku: i.sku,
        product_name: i.name,
        category_id: 'cat-2',
        category_name: i.categoryName || i.category,
        unit: i.unit,
        selling_price: i.price,
        is_active: i.isActive,
      }));

  const toBackendInventory = () => {
    const rows = [];
    for (const item of state.items) {
      if (item.category === 'Jasa' || item.isService) continue;
      for (const branch of state.branches) {
        rows.push({
          product_id: item.id,
          branch_id: String(branch.id),
          stock_qty: Number(item.stockByBranch?.[branch.id] ?? 0),
        });
      }
    }
    return rows;
  };

  const toBackendTransactions = () =>
    state.transactions.map((t) => ({
      transactionId: t.invoiceNumber || t.id,
      id: t.id,
      invoiceNumber: t.invoiceNumber,
      branchId: t.branchId,
      branchName: t.branchName,
      createdBy: t.cashierName,
      customerType: t.customerType === 'pemerintahan' ? 'pemerintah' : t.customerType,
      customerName: t.customerName,
      paymentMethod: String(t.paymentMethod || 'Tunai').toLowerCase(),
      items: (t.items || []).map((item) => ({
        productId: item.itemId || item.sku,
        productName: item.name,
        categoryName: item.category,
        quantity: item.qty,
        unitPrice: item.unitPrice,
        lineNet: item.subtotal,
      })),
      grossAmount: t.subtotal,
      discountAmount: t.discount,
      netAmount: t.total,
      paymentAmount: t.paidAmount,
      changeAmount: t.changeAmount,
      status: t.status === 'Dibatalkan' ? 'cancelled' : 'completed',
      createdAt: t.createdAt,
    }));

  const getSpy = vi.spyOn(apiClient, 'get').mockImplementation((url, config) => {
    if (url === '/auth/me') {
      const storedUser = JSON.parse(localStorage.getItem('ksu_user') || 'null');
      const effectiveRole = storedUser?.role || role;
      return Promise.resolve({
        data: {
          success: true,
          data: {
            user: {
              user_id: effectiveRole === 'admin' ? 2 : 1,
              username: effectiveRole === 'admin' ? 'admin01' : 'kasir01',
              full_name: effectiveRole === 'admin' ? 'Admin Sumber Urip' : 'Kasir 01',
              role: effectiveRole,
              active_branch_id: 1,
            },
          },
        },
      });
    }
    if (url === '/branches') {
      return Promise.resolve({
        data: {
          success: true,
          data: state.branches.map((b) => ({
            branch_id: b.id,
            branch_name: b.name,
            address: b.address,
            is_active: b.isActive,
          })),
        },
      });
    }
    if (url === '/catalog/bootstrap') {
      return Promise.resolve({
        data: {
          success: true,
          data: {
            categories: {
              master: state.categories.map((c) => ({
                category_id: c.id,
                category_name: c.name,
                is_service: c.isService,
                is_active: c.isActive,
                standard_discount_min_pct: c.minDiscountPct ?? 0,
                standard_discount_max_pct: c.maxDiscountPct ?? 15,
              })),
            },
            products: toBackendProducts(),
            services: toBackendServices(),
            inventory: toBackendInventory(),
          },
        },
      });
    }
    if (url === '/products') {
      const search = String(config?.params?.search || '')
        .trim()
        .toLowerCase();
      const cat = String(config?.params?.category || '').trim();
      const filtered = [...toBackendProducts(), ...toBackendServices()].filter(
        (p) =>
          (!cat || cat === 'Semua' || p.category_name === cat) &&
          (!search ||
            p.product_name.toLowerCase().includes(search) ||
            p.sku.toLowerCase().includes(search))
      );
      return Promise.resolve({ data: { success: true, data: filtered } });
    }
    if (url === '/products/costs' || url === '/customers') {
      return Promise.resolve({ data: { success: true, data: [] } });
    }
    if (url === '/inventory') {
      const bId = config?.params?.branchId ? String(config.params.branchId) : null;
      const rows = toBackendInventory().filter((r) => !bId || String(r.branch_id) === bId);
      return Promise.resolve({ data: { success: true, data: rows } });
    }
    if (url === '/discount-rules' || url === '/discounts/rules') {
      return Promise.resolve({ data: { success: true, data: state.discountRules } });
    }
    if (url === '/transactions') {
      return Promise.resolve({ data: { success: true, data: toBackendTransactions() } });
    }
    if (url.startsWith('/transactions/')) {
      const id = decodeURIComponent(url.split('/')[2]);
      const found = toBackendTransactions().find((t) => t.transactionId === id || t.id === id);
      return Promise.resolve({ data: { success: true, data: found || null } });
    }
    if (url === '/restock-drafts' || url === '/restocks') {
      return Promise.resolve({ data: { success: true, data: state.restocks } });
    }
    if (url === '/dashboard/summary') {
      const branchMap = new Map();
      for (const b of state.branches) {
        branchMap.set(String(b.id), {
          branch_id: String(b.id),
          branch_name: b.name,
          omzet: 0,
          transaksi: 0,
        });
      }
      let totalOmzet = 0;
      let totalTransaksi = 0;
      for (const t of state.transactions) {
        if (t.status === 'Dibatalkan') continue;
        totalOmzet += t.total;
        totalTransaksi += 1;
        const entry = branchMap.get(String(t.branchId));
        if (entry) {
          entry.omzet += t.total;
          entry.transaksi += 1;
        }
      }
      return Promise.resolve({
        data: {
          success: true,
          data: {
            kpi: [{ omzet: totalOmzet, transaksi: totalTransaksi }],
            penjualan_per_cabang_bulan: Array.from(branchMap.values()),
          },
          meta: {},
        },
      });
    }
    if (url === '/dashboard/restock-recommendations' || url === '/dashboard/demand-forecast') {
      return Promise.resolve({ data: { success: true, data: [], meta: {} } });
    }
    if (url === '/dashboard/analytics') {
      const from = config?.params?.from || '';
      const to = config?.params?.to || '';
      const toLocalDateStr = (iso) => {
        const d = new Date(iso);
        return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      };
      const scoped = state.transactions.filter((t) => {
        if (t.status === 'Dibatalkan') return false;
        const dateStr = toLocalDateStr(t.createdAt);
        if (from && dateStr < from) return false;
        if (to && dateStr > to) return false;
        return true;
      });
      const omzet = scoped.reduce((sum, t) => sum + Number(t.total || 0), 0);
      const diskon = scoped.reduce((sum, t) => sum + Number(t.discount || 0), 0);
      const gross = scoped.reduce((sum, t) => sum + Number(t.subtotal || 0), 0);
      const productTotals = new Map();
      const categoryTotals = new Map();
      for (const t of scoped) {
        for (const it of t.items || []) {
          productTotals.set(it.name, (productTotals.get(it.name) || 0) + Number(it.subtotal || 0));
          const cat = it.category || 'Suku Cadang';
          categoryTotals.set(cat, (categoryTotals.get(cat) || 0) + Number(it.subtotal || 0));
        }
      }
      return Promise.resolve({
        data: {
          success: true,
          data: {
            kpi: [{ omzet, laba: Math.round(omzet * 0.3), diskon, gross, transaksi: scoped.length }],
            mingguan: scoped.length > 0 ? [{ label: from || toLocalDateStr(new Date().toISOString()), omzet, laba: Math.round(omzet * 0.3) }] : [],
            kategori: Array.from(categoryTotals.entries()).map(([label, nilai]) => ({ label, nilai })),
            margin: [],
            produk: Array.from(productTotals.entries()).map(([label, nilai]) => ({ label, nilai })),
            hari: [],
            diskon: [],
            lewat: [{ jumlah: 0 }],
            cabang: state.branches.map((b) => ({ id: String(b.id), nama: b.address || b.name })),
            opsi: { kategori: state.categories.map((c) => c.name), tipe: ['umum', 'rekanan'] },
            stok: [],
            prediksi: [],
          },
        },
      });
    }
    if (url === '/conversations') {
      return Promise.resolve({
        data: { success: true, data: { conversations: state.conversations } },
      });
    }
    if (url.startsWith('/conversations/') && url.endsWith('/messages')) {
      const convId = url.split('/')[2];
      return Promise.resolve({
        data: { success: true, data: { messages: state.messagesByConv[convId] || [] } },
      });
    }
    return Promise.resolve({ data: { success: true, data: [] } });
  });

  const postSpy = vi.spyOn(apiClient, 'post').mockImplementation((url, body, config) => {
    if (url === '/discounts/calculate') {
      let grossAmount = 0;
      let partsAmount = 0;
      let serviceAmount = 0;
      for (const entry of body.items || []) {
        const item = state.items.find((i) => String(i.id) === String(entry.productId));
        if (!item) continue;
        const line = item.price * Number(entry.quantity || 1);
        grossAmount += line;
        if (item.category === 'Jasa' || item.isService) serviceAmount += line;
        else partsAmount += line;
      }
      const rateEntry = (state.discountRules.by_customer_type || []).find(
        (r) => r.customer_type === body.customerType
      );
      const pct = Number(rateEntry?.default_pct_of_limit ?? 0);
      const totalDiscountAmount = Math.round(
        (partsAmount + (body.customerType === 'rekanan' ? 0 : serviceAmount)) * (pct / 100)
      );
      return Promise.resolve({
        data: {
          success: true,
          data: {
            totals: {
              grossAmount,
              totalDiscountAmount,
              amountDue: Math.max(0, grossAmount - totalDiscountAmount),
              partnerFeeAmount: 0,
            },
          },
        },
      });
    }
    if (url === '/transactions') {
      const idemKey = config?.headers?.['Idempotency-Key'] || config?.headers?.['idempotency-key'];
      if (idemKey && state.idempotencyCache.has(idemKey)) {
        return Promise.resolve(state.idempotencyCache.get(idemKey));
      }

      const bId = Number(body.branchId) || 1;
      let gross = 0;
      let parts = 0;
      const lineItems = [];
      for (const entry of body.items || []) {
        const item = state.items.find((i) => String(i.id) === String(entry.productId));
        if (!item) continue;
        if (item.category !== 'Jasa' && !item.isService) {
          item.stockByBranch[bId] = Math.max(
            0,
            Number(item.stockByBranch[bId] ?? 0) - Number(entry.quantity)
          );
        }
        const sub = item.price * Number(entry.quantity);
        gross += sub;
        if (item.category !== 'Jasa' && !item.isService) parts += sub;
        lineItems.push({
          itemId: item.id,
          sku: item.sku,
          name: item.name,
          category: item.category,
          qty: Number(entry.quantity),
          unitPrice: item.price,
          subtotal: sub,
        });
      }
      const pct = body.customerType === 'rekanan' ? 10 : 0;
      const discount = Math.round(parts * (pct / 100));
      const total = Math.max(0, gross - discount);
      const branch = state.branches.find((b) => String(b.id) === String(bId));
      const paidAmount = Number(body.paymentAmount ?? body.paidAmount ?? total);
      const created = {
        id: `trx-${Date.now()}`,
        invoiceNumber: `KSU-TEST-${String(state.transactions.length + 1).padStart(3, '0')}`,
        branchId: bId,
        branchName: branch?.name || 'Cabang',
        cashierName: 'Kasir 01',
        customerType: body.customerType === 'pemerintah' ? 'pemerintahan' : body.customerType,
        customerName: body.customerName || 'Pelanggan Umum',
        paymentMethod: body.paymentMethod,
        items: lineItems,
        subtotal: gross,
        discount,
        total,
        paidAmount,
        changeAmount: Math.max(0, paidAmount - total),
        status: 'Selesai',
        createdAt: new Date().toISOString(),
      };
      state.transactions.unshift(created);
      const response = {
        data: {
          success: true,
          data: {
            transactionId: created.invoiceNumber,
            id: created.id,
            invoiceNumber: created.invoiceNumber,
            branchId: created.branchId,
            branchName: created.branchName,
            createdBy: created.cashierName,
            customerType: body.customerType,
            customerName: created.customerName,
            paymentMethod: String(created.paymentMethod || 'Tunai').toLowerCase(),
            items: created.items.map((it) => ({
              productId: it.itemId,
              productName: it.name,
              categoryName: it.category,
              quantity: it.qty,
              unitPrice: it.unitPrice,
              lineNet: it.subtotal,
            })),
            grossAmount: created.subtotal,
            discountAmount: created.discount,
            netAmount: created.total,
            paymentAmount: created.paidAmount,
            changeAmount: created.changeAmount,
            status: 'completed',
            createdAt: created.createdAt,
          },
        },
      };
      if (idemKey) {
        state.idempotencyCache.set(idemKey, response);
      }
      return Promise.resolve(response);
    }
    if (url.startsWith('/transactions/') && url.endsWith('/cancel')) {
      const id = decodeURIComponent(url.split('/')[2]);
      const trx = state.transactions.find((t) => t.id === id || t.invoiceNumber === id);
      if (trx) trx.status = 'Dibatalkan';
      return Promise.resolve({
        data: { success: true, data: { status: 'cancelled', restoredItems: [] } },
      });
    }
    if (url === '/inventory/adjust') {
      const item = state.items.find((i) => String(i.id) === String(body.productId));
      const bId = Number(body.branchId);
      const current = Number(item?.stockByBranch?.[bId] ?? 0);
      const nextQty =
        body.delta !== undefined
          ? Math.max(0, current + Number(body.delta))
          : Number(body.stockQty ?? current);
      if (item) item.stockByBranch[bId] = nextQty;
      return Promise.resolve({
        data: {
          success: true,
          data: { productId: body.productId, branchId: body.branchId, stockQty: nextQty },
        },
      });
    }
    if (url === '/products') {
      const sku = String(body.productId || body.sku || '')
        .trim()
        .toUpperCase();
      if (!sku || !body.productName) {
        return Promise.reject({
          statusCode: 400,
          message: 'SKU dan nama barang/jasa wajib diisi.',
        });
      }
      if (state.items.some((i) => i.sku.toUpperCase() === sku)) {
        return Promise.reject({ statusCode: 409, message: `SKU ${sku} sudah terdaftar.` });
      }
      const created = {
        id: sku,
        sku,
        name: String(body.productName).trim(),
        category: body.categoryName || 'Suku Cadang',
        categoryName: body.categoryName || 'Suku Cadang',
        unit: body.unit || 'Pcs',
        price: Number(body.sellingPrice),
        minStock: Number(body.minimumStock ?? 5),
        isService: false,
        isActive: true,
        stockByBranch: { 1: 10, 2: 10, 3: 10 },
      };
      state.items.unshift(created);
      return Promise.resolve({
        data: {
          success: true,
          data: {
            product_id: created.id,
            sku: created.sku,
            product_name: created.name,
            category_name: created.categoryName,
            unit: created.unit,
            selling_price: created.price,
            minimum_stock: created.minStock,
            is_active: true,
          },
        },
      });
    }
    if (url === '/categories') {
      const created = {
        id: `cat-${Date.now()}`,
        name: body.categoryName,
        isService: Boolean(body.isService),
        isActive: true,
      };
      state.categories.push(created);
      return Promise.resolve({
        data: {
          success: true,
          data: {
            category_id: created.id,
            category_name: created.name,
            is_service: created.isService,
            is_active: true,
          },
        },
      });
    }
    if (url === '/branches') {
      const nextId = state.branches.reduce((m, b) => Math.max(m, Number(b.id) || 0), 0) + 1;
      const created = { id: nextId, name: body.branchName, address: body.address, isActive: true };
      state.branches.push(created);
      return Promise.resolve({
        data: {
          success: true,
          data: {
            branch_id: created.id,
            branch_name: created.name,
            address: created.address,
            is_active: true,
          },
        },
      });
    }
    if (url === '/restock-drafts' || url === '/restocks') {
      const item = state.items.find((i) => String(i.id) === String(body.productId));
      const created = {
        draftId: `rst-${Date.now()}`,
        branchId: Number(body.branchId),
        productId: body.productId,
        productName: item?.name || 'Barang',
        proposedQty: Number(body.qtyRequested ?? body.proposedQty ?? 1),
        supplier: body.supplierName || 'Pemasok Terdaftar',
        status: 'draft',
        note: body.notes || '',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      state.restocks.unshift(created);
      return Promise.resolve({ data: { success: true, data: created } });
    }
    if (
      (url.startsWith('/restock-drafts/') || url.startsWith('/restocks/')) &&
      url.endsWith('/receive')
    ) {
      const id = decodeURIComponent(url.split('/')[2]);
      const draft = state.restocks.find((r) => r.draftId === id || r.id === id);
      if (draft) {
        draft.status = 'received';
        const item = state.items.find((i) => i.id === draft.productId);
        const nextStock = Number(item?.stockByBranch?.[draft.branchId] ?? 0) + draft.proposedQty;
        if (item) item.stockByBranch[draft.branchId] = nextStock;
        return Promise.resolve({
          data: {
            success: true,
            data: { ...draft, receivedQty: draft.proposedQty, stockQty: nextStock },
          },
        });
      }
    }
    if (url === '/conversations') {
      const conv = { conversationId: `conv-${Date.now()}`, title: 'Percakapan Baru' };
      state.conversations.unshift(conv);
      return Promise.resolve({ data: { success: true, data: conv } });
    }
    return Promise.resolve({ data: { success: true, data: {} } });
  });

  const patchSpy = vi.spyOn(apiClient, 'patch').mockImplementation((url, body) => {
    if (url === '/auth/active-branch') {
      const b = state.branches.find((br) => String(br.id) === String(body.branchId));
      return Promise.resolve({
        data: { success: true, data: { activeBranchId: b?.id || body.branchId } },
      });
    }
    if (url.startsWith('/products/')) {
      const id = decodeURIComponent(url.split('/')[2]);
      const item = state.items.find((i) => String(i.id) === String(id));
      if (item) {
        if (body.sellingPrice !== undefined) item.price = Number(body.sellingPrice);
        if (body.isActive !== undefined) item.isActive = Boolean(body.isActive);
      }
      return Promise.resolve({
        data: {
          success: true,
          data: {
            product_id: item?.id || id,
            sku: item?.sku,
            product_name: item?.name,
            category_name: item?.categoryName || item?.category,
            unit: item?.unit,
            selling_price: item?.price,
            minimum_stock: item?.minStock,
            is_active: item?.isActive,
          },
        },
      });
    }
    if (
      url.startsWith('/restock-drafts/') ||
      (url.startsWith('/restocks/') && url.endsWith('/status'))
    ) {
      const id = decodeURIComponent(url.split('/')[2]);
      const draft = state.restocks.find((r) => r.draftId === id || r.id === id);
      if (draft && body.status) draft.status = body.status;
      return Promise.resolve({
        data: { success: true, data: draft || { draftId: id, status: body.status } },
      });
    }
    return Promise.resolve({ data: { success: true, data: body } });
  });

  const putSpy = vi.spyOn(apiClient, 'put').mockImplementation((url, body) => {
    if (url === '/discount-rules' || url === '/discounts/rules') {
      const rates = body.ratesByType || {};
      state.discountRules = {
        by_customer_type: Object.entries(rates).map(([k, v]) => ({
          customer_type: k === 'pemerintahan' ? 'pemerintah' : k,
          default_pct_of_limit: Number(v.partsPercent ?? 0),
        })),
      };
      return Promise.resolve({ data: { success: true, data: state.discountRules } });
    }
    return Promise.resolve({ data: { success: true, data: body } });
  });

  const deleteSpy = vi.spyOn(apiClient, 'delete').mockResolvedValue({
    data: { success: true, data: {} },
  });

  return { state, getSpy, postSpy, patchSpy, putSpy, deleteSpy };
}

export function renderApp(initialEntries = ['/pos']) {
  return render(
    <MemoryRouter initialEntries={initialEntries}>
      <ToastProvider>
        <AuthProvider>
          <AppRoutes />
        </AuthProvider>
      </ToastProvider>
    </MemoryRouter>
  );
}
