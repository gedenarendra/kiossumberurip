import { describe, it, expect, vi, beforeEach } from 'vitest';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { INITIAL_ITEMS } from '@/data/mockData';
import { renderApp, seedSession } from './testUtils';

describe('Feature: Inventaris 3 Cabang', () => {
  beforeEach(() => {
    vi.stubEnv('VITE_USE_MOCK_API', 'true');
  });

  it('filters by risk status and adjusts branch stock', async () => {
    const user = userEvent.setup();
    seedSession('admin');
    renderApp(['/admin/inventory']);

    await user.selectOptions(await screen.findByLabelText(/cabang aktif/i), '3');
    await user.click(screen.getByRole('button', { name: 'kritis' }));
    expect(screen.getByText('Oli Mesin AHM MPX2 0.8L')).toBeInTheDocument();

    const plusBtn = screen.getByLabelText(/tambah stok oli mesin ahm mpx2 0\.8l di paye/i);
    await user.click(plusBtn);
    expect(screen.getByText(/diperbarui menjadi 4 botol/i)).toBeInTheDocument();
  });

  it('paginates spareparts to 7 items per page with Sebelumnya/Berikutnya and page buttons', async () => {
    const user = userEvent.setup();
    seedSession('admin');

    const baseSpareparts = INITIAL_ITEMS.filter((i) => i.category !== 'Jasa');
    const extraSpareparts = Array.from({ length: 9 - baseSpareparts.length }, (_, idx) => ({
      id: `itm-extra-${idx + 1}`,
      sku: `EXT-00${idx + 1}`,
      name: `Suku Cadang Ekstra ${idx + 1}`,
      category: 'Suku Cadang',
      unit: 'Pcs',
      price: 15000,
      minStock: 3,
      isActive: true,
      stockByBranch: { 1: 10, 2: 10, 3: 10 },
    }));
    localStorage.setItem('ksu_mock_items_v1', JSON.stringify([...INITIAL_ITEMS, ...extraSpareparts]));

    renderApp(['/admin/inventory']);

    expect(await screen.findByText(/menampilkan 1–7 dari 9 suku cadang/i)).toBeInTheDocument();
    const tbody = screen.getByRole('table').querySelector('tbody');
    expect(within(tbody).getAllByRole('row')).toHaveLength(7);

    const prevBtn = screen.getByRole('button', { name: /sebelumnya/i });
    const nextBtn = screen.getByRole('button', { name: /berikutnya/i });
    expect(prevBtn).toBeDisabled();
    expect(nextBtn).not.toBeDisabled();

    await user.click(screen.getByRole('button', { name: 'Halaman 2' }));
    expect(screen.getByText(/menampilkan 8–9 dari 9 suku cadang/i)).toBeInTheDocument();
    expect(within(tbody).getAllByRole('row')).toHaveLength(2);
    expect(nextBtn).toBeDisabled();

    await user.click(prevBtn);
    expect(await screen.findByText(/menampilkan 1–7 dari 9 suku cadang/i)).toBeInTheDocument();
    expect(within(tbody).getAllByRole('row')).toHaveLength(7);
  });

  it('filters risk summary counts and table columns by active navbar branch', async () => {
    const user = userEvent.setup();
    seedSession('admin');
    renderApp(['/admin/inventory']);

    const navbarBranchSelect = await screen.findByLabelText(/cabang aktif/i);
    await user.selectOptions(navbarBranchSelect, '3');

    const table = screen.getByRole('table');
    expect(within(table).getByRole('columnheader', { name: /paye/i })).toBeInTheDocument();
    expect(within(table).queryByRole('columnheader', { name: /padang kerta/i })).not.toBeInTheDocument();
    expect(within(table).queryByRole('columnheader', { name: /jl\. nenas/i })).not.toBeInTheDocument();

    const sparepartsCount = INITIAL_ITEMS.filter((i) => i.category !== 'Jasa').length;
    const slotTexts = screen.getAllByText(/\d+ Slot/).map((el) => Number.parseInt(el.textContent, 10));
    const totalSlots = slotTexts.reduce((sum, n) => sum + n, 0);
    expect(totalSlots).toBe(sparepartsCount);
  });
});
