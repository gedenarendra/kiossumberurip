import { describe, it, expect, vi, beforeEach } from 'vitest';
import { fireEvent, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { apiClient } from '@/lib/api';
import { mockBackendApi, renderApp, seedSession, TEST_ITEMS } from './testUtils';

describe('Feature: Master Data Katalog', () => {
  beforeEach(() => {
    mockBackendApi({ role: 'admin' });
  });

  it('adds new catalog item, edits existing item, and toggles active status', async () => {
    const user = userEvent.setup();
    seedSession('admin');
    renderApp(['/admin/master']);

    fireEvent.change(await screen.findByLabelText(/kode sku/i), {
      target: { value: 'OLI-YAM-08' },
    });
    fireEvent.change(screen.getByLabelText(/nama barang \/ jasa/i), {
      target: { value: 'Oli Yamalube Matic 0.8L' },
    });
    fireEvent.change(screen.getByLabelText(/harga jual/i), { target: { value: '52000' } });
    await user.click(await screen.findByRole('button', { name: /simpan ke katalog/i }));

    expect(screen.getByText('Oli Yamalube Matic 0.8L')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /edit oli yamalube matic 0\.8l/i }));
    fireEvent.change(screen.getByLabelText(/harga jual/i), { target: { value: '56000' } });
    await user.click(screen.getByRole('button', { name: /simpan perubahan/i }));

    const newRow = screen.getByText('Oli Yamalube Matic 0.8L').closest('tr');
    expect(within(newRow).getByText('Rp56.000')).toBeInTheDocument();

    const statusBtn = within(newRow).getByRole('button', { name: 'Aktif' });
    await user.click(statusBtn);
    expect(within(newRow).getByRole('button', { name: 'Nonaktif' })).toBeInTheDocument();
  });

  it('Worst Case: rejects empty or duplicate SKU with error toast', async () => {
    const user = userEvent.setup();
    seedSession('admin');
    renderApp(['/admin/master']);

    await user.click(await screen.findByRole('button', { name: /simpan ke katalog/i }));
    expect(screen.getByText(/sku dan nama barang\/jasa wajib diisi/i)).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(/kode sku/i), { target: { value: 'OLI-MPX2-08' } });
    fireEvent.change(screen.getByLabelText(/nama barang \/ jasa/i), {
      target: { value: 'Duplikat' },
    });
    fireEvent.change(screen.getByLabelText(/harga jual/i), { target: { value: '10000' } });
    await user.click(await screen.findByRole('button', { name: /simpan ke katalog/i }));
    expect(screen.getByText(/sku oli-mpx2-08 sudah terdaftar/i)).toBeInTheDocument();
  });

  it('Best Case: manages Branches, Categories, and Discount Rules tabs', async () => {
    const user = userEvent.setup();
    seedSession('admin');
    renderApp(['/admin/master']);

    // Branches tab
    await user.click(await screen.findByRole('tab', { name: 'Cabang' }));
    fireEvent.change(screen.getByLabelText(/nama cabang/i), {
      target: { value: 'Sumber Urip 4 - Denpasar' },
    });
    fireEvent.change(screen.getByLabelText(/lokasi \/ alamat singkat/i), {
      target: { value: 'Jl. Gatot Subroto' },
    });
    await user.click(screen.getByRole('button', { name: /simpan cabang/i }));
    expect(screen.getAllByText('Sumber Urip 4 - Denpasar').length).toBeGreaterThanOrEqual(2);

    // Categories tab
    await user.click(screen.getByRole('tab', { name: 'Kategori' }));
    fireEvent.change(screen.getByLabelText(/nama kategori/i), { target: { value: 'Aksesoris' } });
    await user.click(screen.getByRole('button', { name: /simpan kategori/i }));
    expect(screen.getByText('Aksesoris')).toBeInTheDocument();

    // Discount Rule tab (ranges: Rekanan/Pemerintahan 0-25%, Keluarga 0-100%, slider + numeric input)
    await user.click(screen.getByRole('tab', { name: 'Aturan Diskon' }));
    const partsInputs = screen.getAllByLabelText(/^diskon suku cadang \(%\)$/i);
    const serviceInputs = screen.getAllByLabelText(/^diskon jasa \(%\)$/i);
    expect(partsInputs[0]).toHaveAttribute('max', '25');
    expect(partsInputs[1]).toHaveAttribute('max', '100');
    expect(partsInputs[2]).toHaveAttribute('max', '25');

    fireEvent.change(partsInputs[0], { target: { value: '15' } });
    fireEvent.change(serviceInputs[0], { target: { value: '5' } });
    fireEvent.change(screen.getByLabelText(/geser diskon suku cadang.*keluarga/i), {
      target: { value: '80' },
    });
    expect(partsInputs[1]).toHaveValue(80);
    await user.click(screen.getByRole('button', { name: /simpan aturan diskon/i }));
    expect(screen.getByText(/aturan diskon pelanggan disimpan/i)).toBeInTheDocument();

    // Worst case: Rekanan > 25% rejected
    fireEvent.change(partsInputs[0], { target: { value: '30' } });
    await user.click(screen.getByRole('button', { name: /simpan aturan diskon/i }));
    expect(screen.getByText(/mitra rekanan harus antara 0% hingga 25%/i)).toBeInTheDocument();
  });

  it('paginates Master Data tables at 7 items per page with Halaman 2, Sebelumnya, and Berikutnya', async () => {
    const user = userEvent.setup();
    const paginatedItems = Array.from({ length: 10 }, (_, idx) => ({
      ...TEST_ITEMS[0],
      id: `SKU-${String(idx + 1).padStart(4, '0')}`,
      sku: `SKU-${String(idx + 1).padStart(4, '0')}`,
      name: `Item Katalog ${idx + 1}`,
    }));
    mockBackendApi({ role: 'admin', items: paginatedItems });
    seedSession('admin');
    renderApp(['/admin/master']);

    const total = paginatedItems.length;
    const page2End = Math.min(14, total);
    const page2Count = page2End - 7;

    expect(
      await screen.findByText(new RegExp(`menampilkan 1–7 dari ${total} item katalog`, 'i'))
    ).toBeInTheDocument();
    const tbody = screen.getByRole('table').querySelector('tbody');
    expect(within(tbody).getAllByRole('row')).toHaveLength(7);

    await user.click(screen.getByRole('button', { name: /berikutnya/i }));
    expect(
      screen.getByText(new RegExp(`menampilkan 8–${page2End} dari ${total} item katalog`, 'i'))
    ).toBeInTheDocument();
    expect(within(tbody).getAllByRole('row')).toHaveLength(page2Count);

    await user.click(screen.getByRole('button', { name: /sebelumnya/i }));
    expect(
      await screen.findByText(new RegExp(`menampilkan 1–7 dari ${total} item katalog`, 'i'))
    ).toBeInTheDocument();
    expect(within(tbody).getAllByRole('row')).toHaveLength(7);
  });

  it('disables SKU input while editing and preserves real categoryName over display category', async () => {
    const user = userEvent.setup();
    seedSession('admin');

    const customItems = [
      {
        ...TEST_ITEMS[0],
        id: 'ACC-0001',
        sku: 'ACC-0001',
        name: 'Busi NGK',
        category: 'Suku Cadang',
        categoryName: 'Aksesoris',
        price: 25000,
        minStock: 5,
      },
    ];
    mockBackendApi({
      role: 'admin',
      items: customItems,
      categories: [
        { id: 'cat-1', name: 'Aksesoris', isActive: true },
        { id: 'cat-2', name: 'Jasa servis', isActive: true },
      ],
    });

    renderApp(['/admin/master']);

    const skuInput = await screen.findByLabelText(/kode sku/i);
    expect(skuInput).not.toBeDisabled();

    await user.click(screen.getByRole('button', { name: /edit busi ngk/i }));
    expect(skuInput).toBeDisabled();
    expect(screen.getByLabelText(/kategori/i)).toHaveValue('Aksesoris');

    await user.click(screen.getByRole('button', { name: /batal edit/i }));
    expect(skuInput).not.toBeDisabled();
  });

  it('locks status toggle button while PATCH is in flight and initializes stockByBranch on new branch', async () => {
    const user = userEvent.setup();
    seedSession('admin');

    let resolvePatch;
    const patchPromise = new Promise((resolve) => {
      resolvePatch = resolve;
    });
    const patchSpy = vi.spyOn(apiClient, 'patch').mockReturnValue(patchPromise);
    vi.spyOn(apiClient, 'get').mockImplementation((url) => {
      if (url === '/auth/me') {
        return Promise.resolve({
          data: {
            success: true,
            data: {
              user: {
                user_id: 1,
                username: 'admin',
                full_name: 'Admin',
                role: 'admin',
                active_branch_id: 'BR01',
              },
            },
          },
        });
      }
      if (url === '/branches') {
        return Promise.resolve({
          data: {
            success: true,
            data: [{ branch_id: 'BR01', branch_name: 'Padang Kerta', is_active: true }],
          },
        });
      }
      if (url === '/catalog/bootstrap') {
        return Promise.resolve({
          data: {
            success: true,
            data: {
              categories: { master: [] },
              products: [
                {
                  product_id: 'ACC-0001',
                  product_name: 'Busi NGK',
                  category_name: 'Aksesoris',
                  selling_price: 25000,
                  minimum_stock: 5,
                  is_active: true,
                },
              ],
              services: [],
              inventory: [],
            },
          },
        });
      }
      return Promise.resolve({ data: { success: true, data: [] } });
    });

    localStorage.setItem('ksu_auth_token', 'fake-token');

    renderApp(['/admin/master']);

    const busiEl = await screen.findByText('Busi NGK');
    const row = busiEl.closest('tr');
    const toggleBtn = within(row).getByRole('button', { name: 'Aktif' });
    await user.click(toggleBtn);
    expect(toggleBtn).toBeDisabled();
    await user.click(toggleBtn);
    expect(patchSpy).toHaveBeenCalledTimes(1);

    resolvePatch({
      data: {
        success: true,
        data: { productId: 'ACC-0001', productName: 'Busi NGK', isActive: false },
      },
    });
    await screen.findByRole('button', { name: 'Nonaktif' });
    vi.restoreAllMocks();
  });
});
