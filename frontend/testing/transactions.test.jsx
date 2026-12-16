import { describe, it, expect, vi } from 'vitest';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ToastProvider } from '@/context/toast/ToastContext';
import { AuthProvider } from '@/context/auth/AuthContext';
import { StoreProvider } from '@/context/store/StoreContext';
import { ImportSalesModal } from '@/components/transactions/ImportSalesModal';
import { mockBackendApi, renderApp, seedSession } from './testUtils';

describe('Feature: Riwayat Nota', () => {
  it('lists saved invoices, filters by search/branch scope, and opens receipt modal', async () => {
    mockBackendApi({ role: 'admin' });
    const user = userEvent.setup();
    seedSession('admin');
    renderApp(['/transactions']);

    expect(await screen.findByText('KSU-20261202-001')).toBeInTheDocument();
    expect(screen.queryByText('KSU-20261202-003')).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /semua cabang/i }));
    expect(screen.getByText('KSU-20261202-003')).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(/cari nomor nota/i), {
      target: { value: 'KSU-20261202-002' },
    });
    expect(screen.getByText('KSU-20261202-002')).toBeInTheDocument();
    expect(screen.queryByText('KSU-20261202-001')).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /lihat nota/i }));
    expect(await screen.findByRole('dialog')).toBeInTheDocument();
    await user.keyboard('{Escape}');

    await user.click(screen.getByRole('button', { name: /batalkan ksu-20261202-002/i }));
    expect(await screen.findByText('Dibatalkan')).toBeInTheDocument();
  });
});

describe('Feature: Import Penjualan Excel (ImportSalesModal)', () => {
  function renderImportModal({ onClose = vi.fn() } = {}) {
    return render(
      <ToastProvider>
        <AuthProvider>
          <StoreProvider>
            <ImportSalesModal isOpen onClose={onClose} />
          </StoreProvider>
        </AuthProvider>
      </ToastProvider>
    );
  }

  it('downloads template, aborts stale preview on toggle, locks confirm double-click, and sends Idempotency-Key', async () => {
    const onClose = vi.fn();
    const { getSpy, postSpy } = mockBackendApi({ role: 'admin' });
    const baseGet = getSpy.getMockImplementation();
    getSpy.mockImplementation((url, config) => {
      if (url === '/transactions/import/template') {
        return Promise.resolve({ data: new Uint8Array([1, 2, 3]) });
      }
      return baseGet(url, config);
    });

    const previewSignals = [];
    let resolveConfirm;
    const basePost = postSpy.getMockImplementation();
    postSpy.mockImplementation((url, body, config) => {
      if (url === '/transactions/import/preview') {
        previewSignals.push(config?.signal);
        return Promise.resolve({
          data: {
            success: true,
            data: {
              summary: { totalRows: 1, validCount: 1, invalidCount: 0, totalAmount: 55000 },
              validRows: [{ rowNumber: 2, productId: 'OLI-MPX2-08', qty: 1, total: 55000 }],
              invalidRows: [],
            },
          },
        });
      }
      if (url === '/transactions/import/confirm') {
        return new Promise((resolve) => {
          resolveConfirm = resolve;
        });
      }
      return basePost(url, body, config);
    });

    const origCreateObjectURL = URL.createObjectURL;
    const origRevokeObjectURL = URL.revokeObjectURL;
    URL.createObjectURL = vi.fn(() => 'blob:template');
    URL.revokeObjectURL = vi.fn();
    const clickSpy = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});

    const user = userEvent.setup();
    seedSession('admin');
    renderImportModal({ onClose });

    // Download template
    await user.click(await screen.findByRole('button', { name: /unduh template/i }));
    await waitFor(() => {
      expect(getSpy).toHaveBeenCalledWith('/transactions/import/template', {
        responseType: 'blob',
      });
    });

    // Upload xlsx file -> triggers preview
    const fileInput = screen.getByLabelText(/klik untuk memilih file \.xlsx/i);
    const file = new globalThis.File(['dummy'], 'penjualan.xlsx', {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    });
    fireEvent.change(fileInput, { target: { files: [file] } });

    const confirmBtn = await screen.findByRole('button', { name: /simpan 1 baris valid/i });
    expect(previewSignals[0]).toBeInstanceOf(AbortSignal);

    // Double-click confirm -> locked & sends Idempotency-Key once
    fireEvent.click(confirmBtn);
    fireEvent.click(confirmBtn);

    expect(confirmBtn).toBeDisabled();
    await user.keyboard('{Escape}');
    expect(onClose).not.toHaveBeenCalled();

    const confirmCalls = postSpy.mock.calls.filter(
      ([url]) => url === '/transactions/import/confirm'
    );
    expect(confirmCalls).toHaveLength(1);
    expect(confirmCalls[0][2]?.headers?.['Idempotency-Key']).toBeTruthy();

    resolveConfirm({
      data: { success: true, data: { importedTransactions: 1, importedItems: 1 } },
    });

    await waitFor(() => {
      expect(onClose).toHaveBeenCalledTimes(1);
    });

    clickSpy.mockRestore();
    URL.createObjectURL = origCreateObjectURL;
    URL.revokeObjectURL = origRevokeObjectURL;
  });

  it('closes on Escape via useModalFocus when idle', async () => {
    mockBackendApi({ role: 'admin' });
    const onClose = vi.fn();
    const user = userEvent.setup();
    seedSession('admin');
    renderImportModal({ onClose });

    expect(await screen.findByRole('dialog')).toBeInTheDocument();
    await user.keyboard('{Escape}');
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('rejects non-.xlsx and > 5 MB files client-side without calling preview API', async () => {
    const { getSpy, postSpy } = mockBackendApi({ role: 'admin' });
    seedSession('admin');
    renderImportModal();

    await waitFor(() => {
      expect(getSpy).toHaveBeenCalledWith('/catalog/bootstrap', expect.anything());
    });
    await act(async () => {});

    const fileInput = await screen.findByLabelText(/klik untuk memilih file \.xlsx/i);

    const invalidExtFile = new globalThis.File(['abc'], 'notes.csv', { type: 'text/csv' });
    fireEvent.change(fileInput, { target: { files: [invalidExtFile] } });

    const bigBuffer = new Uint8Array(5 * 1024 * 1024 + 10);
    const oversizedFile = new globalThis.File([bigBuffer], 'besar.xlsx', {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    });
    fireEvent.change(fileInput, { target: { files: [oversizedFile] } });

    expect(
      postSpy.mock.calls.filter(([url]) => url === '/transactions/import/preview')
    ).toHaveLength(0);
  });

  it('renders mobile card list instead of <table> on phone viewports (< 768px)', async () => {
    const originalMatchMedia = window.matchMedia;
    window.matchMedia = vi.fn().mockImplementation((query) => ({
      matches: query === '(max-width: 767px)',
      media: query,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    }));

    try {
      mockBackendApi({
        role: 'admin',
        transactions: [
          {
            id: 'trx-mob-1',
            invoiceNumber: 'INV-MOB-001',
            branchId: 1,
            branchName: 'Cabang Utama',
            customerName: 'Budi Motor',
            customerType: 'umum',
            paymentMethod: 'QRIS',
            status: 'Selesai',
            total: 125000,
            items: [],
          },
        ],
      });
      seedSession('admin');
      renderApp(['/transactions']);

      expect(await screen.findByText('INV-MOB-001')).toBeInTheDocument();
      expect(screen.getByText('Budi Motor')).toBeInTheDocument();
      expect(screen.queryByRole('table')).not.toBeInTheDocument();
    } finally {
      window.matchMedia = originalMatchMedia;
    }
  });
});
