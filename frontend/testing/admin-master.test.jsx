import { describe, it, expect, vi, beforeEach } from 'vitest';
import { fireEvent, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { INITIAL_ITEMS } from '@/data/mockData';
import { renderApp, seedSession } from './testUtils';

describe('Feature: Master Data Katalog', () => {
  beforeEach(() => {
    vi.stubEnv('VITE_USE_MOCK_API', 'true');
  });

  it('adds new catalog item, edits existing item, and toggles active status', async () => {
    const user = userEvent.setup();
    seedSession('admin');
    renderApp(['/admin/master']);

    fireEvent.change(screen.getByLabelText(/kode sku/i), { target: { value: 'OLI-YAM-08' } });
    fireEvent.change(screen.getByLabelText(/nama barang \/ jasa/i), {
      target: { value: 'Oli Yamalube Matic 0.8L' },
    });
    fireEvent.change(screen.getByLabelText(/harga jual/i), { target: { value: '52000' } });
    await user.click(screen.getByRole('button', { name: /simpan ke katalog/i }));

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

    await user.click(screen.getByRole('button', { name: /simpan ke katalog/i }));
    expect(screen.getByText(/sku dan nama barang\/jasa wajib diisi/i)).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(/kode sku/i), { target: { value: 'OLI-MPX2-08' } });
    fireEvent.change(screen.getByLabelText(/nama barang \/ jasa/i), { target: { value: 'Duplikat' } });
    fireEvent.change(screen.getByLabelText(/harga jual/i), { target: { value: '10000' } });
    await user.click(screen.getByRole('button', { name: /simpan ke katalog/i }));
    expect(screen.getByText(/sku oli-mpx2-08 sudah terdaftar/i)).toBeInTheDocument();
  });

  it('Best Case: manages Branches, Categories, and Discount Rules tabs', async () => {
    const user = userEvent.setup();
    seedSession('admin');
    renderApp(['/admin/master']);

    // Branches tab
    await user.click(screen.getByRole('tab', { name: 'Cabang' }));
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
    seedSession('admin');
    renderApp(['/admin/master']);

    const total = INITIAL_ITEMS.length;
    const page2End = Math.min(14, total);
    const page2Count = page2End - 7;

    expect(screen.getByText(new RegExp(`menampilkan 1–7 dari ${total} item katalog`, 'i'))).toBeInTheDocument();
    const tbody = screen.getByRole('table').querySelector('tbody');
    expect(within(tbody).getAllByRole('row')).toHaveLength(7);

    await user.click(screen.getByRole('button', { name: /berikutnya/i }));
    expect(
      screen.getByText(new RegExp(`menampilkan 8–${page2End} dari ${total} item katalog`, 'i'))
    ).toBeInTheDocument();
    expect(within(tbody).getAllByRole('row')).toHaveLength(page2Count);

    await user.click(screen.getByRole('button', { name: /sebelumnya/i }));
    expect(screen.getByText(new RegExp(`menampilkan 1–7 dari ${total} item katalog`, 'i'))).toBeInTheDocument();
    expect(within(tbody).getAllByRole('row')).toHaveLength(7);
  });
});
