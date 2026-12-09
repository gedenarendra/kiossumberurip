import { describe, it, expect, vi, beforeEach } from 'vitest';
import { fireEvent, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderApp, seedSession } from './testUtils';

describe('Feature: Draf Restock Pemasok', () => {
  beforeEach(() => {
    vi.stubEnv('VITE_USE_MOCK_API', 'true');
  });

  it('creates restock draft and adds stock when marked Diterima', async () => {
    const user = userEvent.setup();
    seedSession('admin');
    renderApp(['/admin/restock']);

    await user.selectOptions(await screen.findByLabelText(/cabang tujuan/i), '3');
    fireEvent.change(screen.getByLabelText(/jumlah pengadaan/i), { target: { value: '12' } });
    fireEvent.change(screen.getByLabelText(/nama pemasok/i), {
      target: { value: 'CV Bali Motor Parts' },
    });
    await user.click(await screen.findByRole('button', { name: /simpan draf restock/i }));

    const card = screen.getByText(/cv bali motor parts/i).closest('article');
    await user.click(within(card).getByRole('button', { name: /ajukan ke pemasok/i }));
    await user.click(within(card).getByRole('button', { name: /tandai diterima/i }));

    expect(screen.getByText(/ditambahkan/i)).toBeInTheDocument();
    expect(within(card).getByText('Diterima')).toBeInTheDocument();
  });

  it('Worst Case: rejects restock submission without supplier name', async () => {
    const user = userEvent.setup();
    seedSession('admin');
    renderApp(['/admin/restock']);

    await user.click(await screen.findByRole('button', { name: /simpan draf restock/i }));
    expect(screen.getByText(/nama pemasok wajib diisi/i)).toBeInTheDocument();
  });
});
