import { describe, it, expect } from 'vitest';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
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

  it('locks Simpan Draf Restock and per-draft action buttons (Setujui/Pesan/Hapus) while in flight', async () => {
    let resolveCreate;
    let resolvePatch;
    const { postSpy, patchSpy } = mockBackendApi({ role: 'admin' });
    const basePost = postSpy.getMockImplementation();
    postSpy.mockImplementation((url, body, config) => {
      if (url === '/restock-drafts') {
        return new Promise((resolve) => {
          resolveCreate = () => resolve(basePost(url, body, config));
        });
      }
      return basePost(url, body, config);
    });
    const basePatch = patchSpy.getMockImplementation();
    patchSpy.mockImplementation((url, body, config) => {
      if (url.startsWith('/restock-drafts/')) {
        return new Promise((resolve) => {
          resolvePatch = () => resolve(basePatch(url, body, config));
        });
      }
      return basePatch(url, body, config);
    });

    seedSession('admin');
    renderApp(['/admin/restock']);

    await screen.findByRole('option', { name: /oli mesin ahm mpx2 0\.8l/i });
    const submitBtn = screen.getByRole('button', { name: /simpan draf restock/i });
    fireEvent.click(submitBtn);
    fireEvent.click(submitBtn);

    const savingBtn = await screen.findByRole('button', { name: /menyimpan/i });
    expect(savingBtn).toBeDisabled();
    expect(postSpy.mock.calls.filter(([url]) => url === '/restock-drafts')).toHaveLength(1);

    resolveCreate();
    const card = (await screen.findByText(/pemasok: pemasok terdaftar/i)).closest('article');
    const approveBtn = within(card).getByRole('button', { name: /setujui/i });
    const orderBtn = within(card).getByRole('button', { name: /pesan/i });
    const deleteBtn = within(card).getByRole('button', { name: /hapus/i });

    fireEvent.click(approveBtn);
    fireEvent.click(approveBtn);

    expect(await within(card).findByRole('button', { name: /menyimpan/i })).toBeDisabled();
    expect(orderBtn).toBeDisabled();
    expect(deleteBtn).toBeDisabled();
    expect(patchSpy.mock.calls.filter(([url]) => url.startsWith('/restock-drafts/'))).toHaveLength(
      1
    );

    resolvePatch();
    expect(await within(card).findByText('approved')).toBeInTheDocument();
  });

  it('submits first loaded sparepart as effectiveItemId and locks Buat Draf Otomatis on double click', async () => {
    let resolveGenerate;
    const { postSpy } = mockBackendApi({ role: 'admin' });
    const basePost = postSpy.getMockImplementation();
    postSpy.mockImplementation((url, body, config) => {
      if (url === '/restock-drafts/from-recommendations') {
        return new Promise((resolve) => {
          resolveGenerate = () =>
            resolve({ data: { success: true, data: { created: [], skipped: [] } } });
        });
      }
      return basePost(url, body, config);
    });

    seedSession('admin');
    renderApp(['/admin/restock']);

    await screen.findByRole('option', { name: /oli mesin ahm mpx2 0\.8l/i });
    // Submit immediately without touching the select dropdown -> should send effectiveItemId
    fireEvent.click(screen.getByRole('button', { name: /simpan draf restock/i }));
    await waitFor(() => {
      const createCalls = postSpy.mock.calls.filter(([url]) => url === '/restock-drafts');
      expect(createCalls).toHaveLength(1);
      expect(createCalls[0][1].productId).toBe('OLI-MPX2-08');
    });

    const autoBtn = screen.getByRole('button', { name: /buat draf otomatis/i });
    fireEvent.click(autoBtn);
    fireEvent.click(autoBtn);
    expect(autoBtn).toBeDisabled();
    expect(
      postSpy.mock.calls.filter(([url]) => url === '/restock-drafts/from-recommendations')
    ).toHaveLength(1);

    resolveGenerate();
    await waitFor(() => {
      expect(autoBtn).not.toBeDisabled();
    });
  });
});
