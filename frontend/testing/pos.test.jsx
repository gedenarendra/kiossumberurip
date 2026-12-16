import { describe, it, expect, vi, beforeEach } from 'vitest';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { apiClient } from '@/lib/api';
import { mockBackendApi, renderApp, seedSession, TEST_ITEMS } from './testUtils';

describe('Feature: Kasir (POS) & Panduan', () => {
  it('filters catalog, handles empty search, applies 10% partner discount on parts only, saves receipt, and deducts branch stock', async () => {
    mockBackendApi({ role: 'cashier' });
    const user = userEvent.setup();
    seedSession('cashier');
    renderApp(['/pos']);

    expect(await screen.findByText('Stok: 12 Pcs')).toBeInTheDocument();

    const searchInput = screen.getByLabelText(/cari suku cadang atau sku/i);
    fireEvent.change(searchInput, { target: { value: 'TIDAK-ADA-ITEM' } });
    expect(screen.getByText(/tidak ada item yang cocok/i)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /tampilkan semua item/i }));
    expect(screen.getByText('Oli Mesin AHM MPX2 0.8L')).toBeInTheDocument();

    const oliRow = screen.getByText('Oli Mesin AHM MPX2 0.8L').closest('li');
    await user.click(within(oliRow).getByRole('button', { name: /tambah/i }));

    const jasaRow = screen.getByText('Jasa Servis Ringan & Tune Up').closest('li');
    await user.click(within(jasaRow).getByRole('button', { name: /tambah/i }));

    await user.click(screen.getByLabelText(/tambah jumlah oli mesin ahm mpx2/i));

    await user.click(screen.getByRole('button', { name: /mitra rekanan/i }));
    expect(await screen.findByText('-Rp11.000')).toBeInTheDocument();
    expect(screen.getAllByText('Rp144.000').length).toBeGreaterThanOrEqual(1);

    expect(screen.queryByLabelText(/pelanggan terdaftar/i)).not.toBeInTheDocument();
    fireEvent.change(screen.getByLabelText(/nama pelanggan/i), {
      target: { value: 'Bengkel Sinar' },
    });
    fireEvent.change(screen.getByLabelText(/uang bayar/i), {
      target: { value: '144000' },
    });
    await user.click(screen.getByRole('button', { name: /simpan & cetak nota/i }));

    const confirmDialog = await screen.findByRole('dialog');
    expect(within(confirmDialog).getByText(/yakin ingin membuat nota/i)).toBeInTheDocument();
    await user.click(within(confirmDialog).getByRole('button', { name: /batal/i }));
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });

    await user.click(screen.getByRole('button', { name: /simpan & cetak nota/i }));
    const confirmDialog2 = await screen.findByRole('dialog');
    await user.click(within(confirmDialog2).getByRole('button', { name: /ya, buat nota/i }));

    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText('Nota Transaksi')).toBeInTheDocument();
    expect(within(dialog).getAllByText('Rp144.000').length).toBeGreaterThanOrEqual(1);

    await user.keyboard('{Escape}');
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });

    const jasaTab = screen.getByRole('tab', { name: 'Jasa' });
    await user.click(jasaTab);
    expect(jasaTab).toHaveAttribute('aria-selected', 'true');
    expect(await screen.findByText('Jasa Servis Ringan & Tune Up')).toBeInTheDocument();
    expect(screen.queryByText('Oli Mesin AHM MPX2 0.8L')).not.toBeInTheDocument();

    const semuaTab = screen.getByRole('tab', { name: 'Semua' });
    await user.click(semuaTab);
    expect(semuaTab).toHaveAttribute('aria-selected', 'true');
    expect(await screen.findByText('Stok: 10 Pcs')).toBeInTheDocument();
    expect(screen.queryByLabelText(/cabang aktif/i)).not.toBeInTheDocument();
  });

  it('Worst Case & Edge Case: blocks exceeding branch stock and clears cart when admin switches branches', async () => {
    mockBackendApi({ role: 'admin' });
    const user = userEvent.setup();
    seedSession('admin');
    renderApp(['/pos']);

    await user.selectOptions(await screen.findByLabelText(/cabang aktif/i), '3');
    const oliRow = (await screen.findByText('Oli Mesin AHM MPX2 0.8L')).closest('li');
    await user.click(within(oliRow).getByRole('button', { name: /tambah/i }));

    const plusBtn = screen.getByLabelText(/tambah jumlah oli mesin ahm mpx2/i);
    await user.click(plusBtn);
    await user.click(plusBtn);
    expect(await screen.findByText(/stok tersedia hanya 2/i)).toBeInTheDocument();

    await user.selectOptions(screen.getByLabelText(/cabang aktif/i), '1');
    expect(screen.getByText(/keranjang masih kosong/i)).toBeInTheDocument();
  });

  it('opens guide modal from header and closes with Escape', async () => {
    mockBackendApi({ role: 'cashier' });
    const user = userEvent.setup();
    seedSession('cashier');
    renderApp(['/pos']);

    await user.click(await screen.findByLabelText(/panduan penggunaan/i));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText(/panduan penggunaan singkat/i)).toBeInTheDocument();
    expect(
      within(dialog).queryByRole('button', { name: /reset data simulasi/i })
    ).not.toBeInTheDocument();

    await user.keyboard('{Escape}');
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });
  });

  it('paginates category filter tabs at 4 per page with left/right arrow buttons when > 4 tabs', async () => {
    mockBackendApi({
      role: 'cashier',
      items: TEST_ITEMS,
      categories: [
        { id: 'c1', name: 'Oli', isService: false, isActive: true },
        { id: 'c2', name: 'Ban', isService: false, isActive: true },
        { id: 'c3', name: 'Aki', isService: false, isActive: true },
        { id: 'c4', name: 'Busi', isService: false, isActive: true },
        { id: 'c5', name: 'Jasa', isService: true, isActive: true },
      ],
    });
    const user = userEvent.setup();
    seedSession('cashier');
    renderApp(['/pos']);

    expect(await screen.findByRole('tab', { name: 'Aki' })).toBeInTheDocument();
    const tablist = screen.getByRole('tablist', { name: /filter kategori/i });
    expect(within(tablist).getAllByRole('tab')).toHaveLength(4);
    expect(within(tablist).getByRole('tab', { name: 'Semua' })).toBeInTheDocument();
    expect(within(tablist).queryByRole('tab', { name: 'Jasa' })).not.toBeInTheDocument();

    const prevCat = screen.getByRole('button', { name: /kategori sebelumnya/i });
    const nextCat = screen.getByRole('button', { name: /kategori berikutnya/i });
    expect(prevCat).toBeDisabled();
    expect(nextCat).not.toBeDisabled();

    await user.click(nextCat);
    expect(within(tablist).getByRole('tab', { name: 'Busi' })).toBeInTheDocument();
    expect(within(tablist).getByRole('tab', { name: 'Jasa' })).toBeInTheDocument();
    expect(nextCat).toBeDisabled();

    await user.click(prevCat);
    expect(within(tablist).getByRole('tab', { name: 'Semua' })).toBeInTheDocument();
  });

  it('shows role-specific guide content for Cashier vs Admin', async () => {
    mockBackendApi({ role: 'cashier', items: TEST_ITEMS });
    const user = userEvent.setup();
    seedSession('cashier');
    const firstRender = renderApp(['/pos']);

    await user.click(await screen.findByRole('button', { name: /panduan penggunaan/i }));
    let dialog = screen.getByRole('dialog');
    expect(within(dialog).getByText(/peran: kasir/i)).toBeInTheDocument();
    expect(within(dialog).getByText(/cabang otomatis terkunci/i)).toBeInTheDocument();
    expect(within(dialog).queryByText(/master data:/i)).not.toBeInTheDocument();
    expect(within(dialog).queryByText(/inventaris 3 cabang/i)).not.toBeInTheDocument();

    firstRender.unmount();

    mockBackendApi({ role: 'admin', items: TEST_ITEMS });
    seedSession('admin');
    renderApp(['/pos']);

    await user.click(await screen.findByRole('button', { name: /panduan penggunaan/i }));
    dialog = screen.getByRole('dialog');
    expect(within(dialog).getByText(/peran: admin \/ pemilik/i)).toBeInTheDocument();
    expect(within(dialog).getByText(/dasbor & analitik lanjutan/i)).toBeInTheDocument();
    expect(within(dialog).getByText(/inventaris 3 cabang & draf restock/i)).toBeInTheDocument();
    expect(within(dialog).getByText(/master data:/i)).toBeInTheDocument();
  });
});

describe('Feature: Idempotency & Loading Lock saat Pembuatan Nota', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    localStorage.setItem('ksu_auth_token', 'fake-token');
    seedSession('cashier');
  });

  function mockPosBootstrap() {
    vi.spyOn(apiClient, 'get').mockImplementation(async (url) => {
      if (url === '/auth/me') {
        return {
          data: {
            data: {
              user: {
                user_id: 1,
                username: 'kasir01',
                full_name: 'Kasir 01',
                role: 'cashier',
                active_branch_id: 1,
              },
            },
          },
        };
      }
      if (url === '/branches') {
        return {
          data: {
            data: [{ branch_id: 1, branch_name: 'Sumber Urip 1 - Padang Kerta', is_active: true }],
          },
        };
      }
      if (url === '/catalog/bootstrap') {
        return {
          data: {
            data: {
              categories: {
                master: [
                  {
                    category_id: 'cat-1',
                    category_name: 'Suku Cadang',
                    is_service: false,
                    is_active: true,
                  },
                ],
              },
              products: [
                {
                  product_id: 'OLI-MPX2-08',
                  product_name: 'Oli Mesin AHM MPX2 0.8L',
                  category_name: 'Suku Cadang',
                  selling_price: 58000,
                  minimum_stock: 5,
                  is_active: true,
                },
              ],
              services: [],
              inventory: [{ product_id: 'OLI-MPX2-08', branch_id: '1', stock_qty: 24 }],
            },
          },
        };
      }
      if (url === '/discount-rules') {
        return { data: { data: { by_customer_type: [] } } };
      }
      if (url === '/inventory') {
        return { data: { data: [{ product_id: 'OLI-MPX2-08', branch_id: '1', stock_qty: 23 }] } };
      }
      return { data: { data: [] } };
    });
  }

  it('locks confirm modal with isLoading, blocks Escape/double-click, and sends Idempotency-Key once', async () => {
    mockPosBootstrap();
    let resolveTransaction;
    const postSpy = vi.spyOn(apiClient, 'post').mockImplementation(async (url) => {
      if (url === '/discounts/calculate') {
        return {
          data: {
            data: {
              totals: {
                grossAmount: 58000,
                totalDiscountAmount: 0,
                amountDue: 58000,
                partnerFeeAmount: 0,
              },
            },
          },
        };
      }
      if (url === '/transactions') {
        return new Promise((resolve) => {
          resolveTransaction = resolve;
        });
      }
      return { data: { data: {} } };
    });

    const user = userEvent.setup();
    renderApp(['/pos']);

    const oliRow = (await screen.findByText('Oli Mesin AHM MPX2 0.8L')).closest('li');
    await user.click(within(oliRow).getByRole('button', { name: /tambah/i }));
    fireEvent.change(screen.getByLabelText(/uang bayar/i), { target: { value: '60000' } });
    await user.click(screen.getByRole('button', { name: /simpan & cetak nota/i }));

    const dialog = await screen.findByRole('dialog');
    const confirmBtn = within(dialog).getByRole('button', { name: /ya, buat nota/i });
    const cancelBtn = within(dialog).getByRole('button', { name: /batal/i });

    // Rapid double click
    fireEvent.click(confirmBtn);
    fireEvent.click(confirmBtn);

    const loadingBtn = await within(dialog).findByRole('button', { name: /menyimpan/i });
    expect(loadingBtn).toBeDisabled();
    expect(cancelBtn).toBeDisabled();
    expect(dialog).toHaveAttribute('aria-busy', 'true');

    // Escape should not close modal while loading
    await user.keyboard('{Escape}');
    expect(screen.getByRole('dialog')).toBeInTheDocument();

    const trxCalls = postSpy.mock.calls.filter(([url]) => url === '/transactions');
    expect(trxCalls).toHaveLength(1);
    expect(trxCalls[0][2]?.headers?.['Idempotency-Key']).toMatch(/^[0-9a-z-]+$/i);

    resolveTransaction({
      data: {
        data: {
          transactionId: 'KSU-20261213-001',
          branchId: '1',
          customerType: 'umum',
          paymentMethod: 'cash',
          grossAmount: 58000,
          discountAmount: 0,
          netAmount: 58000,
          paymentAmount: 60000,
          changeAmount: 2000,
          status: 'completed',
          items: [],
        },
      },
    });

    expect(await screen.findByText('Nota Transaksi')).toBeInTheDocument();
  });

  it('reuses the exact same Idempotency-Key when retrying after a failed transaction request', async () => {
    mockPosBootstrap();
    let attempt = 0;
    const postSpy = vi.spyOn(apiClient, 'post').mockImplementation(async (url) => {
      if (url === '/discounts/calculate') {
        return {
          data: {
            data: {
              totals: {
                grossAmount: 58000,
                totalDiscountAmount: 0,
                amountDue: 58000,
                partnerFeeAmount: 0,
              },
            },
          },
        };
      }
      if (url === '/transactions') {
        attempt += 1;
        if (attempt === 1) {
          throw new Error('Jaringan timeout');
        }
        return {
          data: {
            data: {
              transactionId: 'KSU-20261213-002',
              branchId: '1',
              customerType: 'umum',
              paymentMethod: 'cash',
              grossAmount: 58000,
              discountAmount: 0,
              netAmount: 58000,
              paymentAmount: 60000,
              changeAmount: 2000,
              status: 'completed',
              items: [],
            },
          },
        };
      }
      return { data: { data: {} } };
    });

    const user = userEvent.setup();
    renderApp(['/pos']);

    const oliRow = (await screen.findByText('Oli Mesin AHM MPX2 0.8L')).closest('li');
    await user.click(within(oliRow).getByRole('button', { name: /tambah/i }));
    fireEvent.change(screen.getByLabelText(/uang bayar/i), { target: { value: '60000' } });

    // First attempt fails
    await user.click(screen.getByRole('button', { name: /simpan & cetak nota/i }));
    await user.click(
      within(await screen.findByRole('dialog')).getByRole('button', { name: /ya, buat nota/i })
    );
    expect(await screen.findByText(/jaringan timeout/i)).toBeInTheDocument();

    // Retry without changing cart/payment
    await user.click(screen.getByRole('button', { name: /simpan & cetak nota/i }));
    await user.click(
      within(await screen.findByRole('dialog')).getByRole('button', { name: /ya, buat nota/i })
    );
    expect(await screen.findByText('Nota Transaksi')).toBeInTheDocument();

    const trxCalls = postSpy.mock.calls.filter(([url]) => url === '/transactions');
    expect(trxCalls).toHaveLength(2);
    const firstKey = trxCalls[0][2]?.headers?.['Idempotency-Key'];
    const secondKey = trxCalls[1][2]?.headers?.['Idempotency-Key'];
    expect(firstKey).toBeTruthy();
    expect(secondKey).toBe(firstKey);
  });
});
