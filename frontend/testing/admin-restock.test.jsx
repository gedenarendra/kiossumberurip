import { describe, it, expect } from 'vitest';
import { fireEvent, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { mockBackendApi, renderApp, seedSession } from './testUtils';

describe('Feature: Draf Restock Pemasok', () => {
  it('creates restock draft and adds stock when marked Diterima', async () => {
    mockBackendApi({ role: 'admin' });
    const user = userEvent.setup();
    seedSession('admin');
    renderApp(['/admin/restock']);

    await screen.findByRole('option', { name: /oli mesin ahm mpx2 0\.8l/i });
    await user.selectOptions(screen.getByLabelText(/cabang tujuan/i), '3');
    fireEvent.change(screen.getByLabelText(/jumlah pengadaan/i), { target: { value: '12' } });
    fireEvent.change(screen.getByLabelText(/nama pemasok/i), {
      target: { value: 'CV Bali Motor Parts' },
    });
    await user.click(await screen.findByRole('button', { name: /simpan draf restock/i }));

    const card = (await screen.findByText(/pemasok: pemasok terdaftar/i)).closest('article');
    await user.click(within(card).getByRole('button', { name: /setujui/i }));
    await user.click(await within(card).findByRole('button', { name: /tandai diterima/i }));

    expect(await screen.findByText(/ditambahkan/i)).toBeInTheDocument();
    expect(within(card).getByText('received')).toBeInTheDocument();
  });

  it('Worst Case: handles backend rejection when creating restock draft', async () => {
    const { postSpy } = mockBackendApi({ role: 'admin' });
    const basePost = postSpy.getMockImplementation();
    postSpy.mockImplementation((url, body, config) => {
      if (url === '/restock-drafts') {
        return Promise.reject(new Error('Jumlah pengadaan tidak valid.'));
      }
      return basePost(url, body, config);
    });
    const user = userEvent.setup();
    seedSession('admin');
    renderApp(['/admin/restock']);

    await user.click(await screen.findByRole('button', { name: /simpan draf restock/i }));
    expect(await screen.findByText(/jumlah pengadaan tidak valid/i)).toBeInTheDocument();
  });
});
