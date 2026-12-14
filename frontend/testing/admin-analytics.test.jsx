import { describe, it, expect, vi, beforeEach } from 'vitest';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { mockBackendApi, renderApp, seedSession } from './testUtils';

vi.mock('recharts', async (importOriginal) => {
  const actual = await importOriginal();
  return {
    ...actual,
    ResponsiveContainer: ({ children }) => <div data-testid="recharts-responsive">{children}</div>,
  };
});

function buildAnalyticsPayload() {
  return {
    kpi: [
      {
        omzet: 1500000,
        laba: 450000,
        diskon: 75000,
        gross: 1575000,
        transaksi: 12,
      },
    ],
    mingguan: [
      { label: '2026-01-05', omzet: 700000, laba: 210000 },
      { label: '2026-01-12', omzet: 800000, laba: 240000 },
    ],
    kategori: [
      { label: 'Oli', nilai: 900000 },
      { label: 'Ban', nilai: 600000 },
    ],
    margin: [
      { label: 'Oli', nilai: 32.5 },
      { label: 'Ban', nilai: 25.0 },
    ],
    produk: [
      { label: 'Oli MPX2', nilai: 500000 },
      { label: 'Ban Luar', nilai: 400000 },
    ],
    hari: [
      { dow: 1, nilai: 4 },
      { dow: 6, nilai: 8 },
    ],
    diskon: [{ label: 'rekanan', nilai: 8.5 }],
    lewat: [{ jumlah: 0 }],
    cabang: [
      { id: 'BR01', nama: 'Padang Kerta' },
      { id: 'BR02', nama: 'Jalan Nenas' },
    ],
    opsi: {
      kategori: ['Ban', 'Oli'],
      tipe: ['rekanan', 'umum'],
    },
    stok: [
      {
        cabang: 'Padang Kerta',
        produk: 'Oli MPX2',
        status: 'Restock segera',
        stok: 2,
        rop: 6,
        pesan: 10,
      },
    ],
    prediksi: [
      { label: '2026-01-05', aktual: 20, prediksi: 18 },
      { label: '2026-01-12', aktual: null, prediksi: 22 },
    ],
  };
}

describe('Feature: Admin Analytics Page (/admin/analytics)', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('initializes default date range (Jan 1 to today), handles filter reset, and switches tabs', async () => {
    const user = userEvent.setup();
    const today = new Date();
    const expectedFrom = `${today.getFullYear()}-01-01`;
    const expectedTo = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;

    const { getSpy } = mockBackendApi({ role: 'admin' });
    const baseGet = getSpy.getMockImplementation();
    getSpy.mockImplementation((url, config) => {
      if (url === '/dashboard/analytics') {
        return Promise.resolve({
          data: { success: true, data: buildAnalyticsPayload() },
        });
      }
      return baseGet(url, config);
    });

    seedSession('admin');
    renderApp(['/admin/analytics']);

    const fromInput = await screen.findByLabelText(/dari tanggal/i);
    const toInput = screen.getByLabelText(/sampai tanggal/i);
    expect(fromInput).toHaveValue(expectedFrom);
    expect(toInput).toHaveValue(expectedTo);

    // Reset button is hidden while filter matches initial defaults
    expect(screen.queryByRole('button', { name: /reset/i })).not.toBeInTheDocument();

    await waitFor(() => {
      expect(screen.getByText('Rp1.500.000')).toBeInTheDocument();
    });

    expect(getSpy).toHaveBeenCalledWith(
      '/dashboard/analytics',
      expect.objectContaining({
        params: {
          from: expectedFrom,
          to: expectedTo,
          branch: '',
          category: '',
          type: '',
        },
        signal: expect.any(AbortSignal),
      })
    );

    // Changing branch reveals Reset button and triggers new fetch
    await user.selectOptions(screen.getByLabelText(/filter cabang/i), 'BR01');
    const resetBtn = screen.getByRole('button', { name: /reset/i });
    expect(resetBtn).toBeInTheDocument();

    await user.click(resetBtn);
    expect(screen.getByLabelText(/filter cabang/i)).toHaveValue('');
    expect(screen.queryByRole('button', { name: /reset/i })).not.toBeInTheDocument();

    // Switch to Stok & Restock tab
    await user.click(screen.getByRole('tab', { name: /stok & restock/i }));
    expect(screen.getByText('Oli MPX2')).toBeInTheDocument();
    expect(screen.getByText('Restock segera')).toBeInTheDocument();

    // Switch to Prediksi tab
    await user.click(screen.getByRole('tab', { name: /prediksi/i }));
    expect(screen.getByText(/perkiraan unit terjual minggu 2026-01-12/i)).toBeInTheDocument();
  });

  it('renders error alert when analytics API fails and neutralizes CSV formula injection', async () => {
    const user = userEvent.setup();
    let analyticsCallCount = 0;
    const payload = buildAnalyticsPayload();
    payload.stok = [
      {
        cabang: '=CMD()',
        produk: '+SUM(A1:A2)',
        status: 'Habis',
        stok: 0,
        rop: 5,
        pesan: 10,
      },
    ];

    const { getSpy } = mockBackendApi({ role: 'admin' });
    const baseGet = getSpy.getMockImplementation();
    getSpy.mockImplementation((url, config) => {
      if (url === '/dashboard/analytics') {
        analyticsCallCount += 1;
        if (analyticsCallCount === 1) {
          return Promise.reject(new Error('Server analitik offline'));
        }
        return Promise.resolve({
          data: { success: true, data: payload },
        });
      }
      return baseGet(url, config);
    });

    seedSession('admin');
    renderApp(['/admin/analytics']);

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent(/server analitik offline/i);

    await user.click(screen.getByRole('button', { name: /perbarui/i }));
    await user.click(await screen.findByRole('tab', { name: /stok & restock/i }));

    let capturedCsv = '';
    const origBlob = globalThis.Blob;
    globalThis.Blob = class MockBlob {
      constructor(parts) {
        capturedCsv = parts.join('');
      }
    };
    const origCreateObjectURL = URL.createObjectURL;
    const origRevokeObjectURL = URL.revokeObjectURL;
    URL.createObjectURL = vi.fn(() => 'blob:mock');
    URL.revokeObjectURL = vi.fn();
    const clickSpy = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});

    await user.click(screen.getByRole('button', { name: /unduh csv/i }));

    expect(capturedCsv).toContain(`"'=CMD()"`);
    expect(capturedCsv).toContain(`"'+SUM(A1:A2)"`);

    clickSpy.mockRestore();
    globalThis.Blob = origBlob;
    URL.createObjectURL = origCreateObjectURL;
    URL.revokeObjectURL = origRevokeObjectURL;
  });

  it('detects a newly created POS invoice in Admin Analytics when filtered by its creation date range', async () => {
    mockBackendApi({ role: 'admin' });
    const user = userEvent.setup();
    seedSession('admin');
    renderApp(['/pos']);

    // 1. Create a new invoice in /pos (2x Oli Mesin AHM MPX2 0.8L = Rp110.000)
    const oliRow = (await screen.findByText('Oli Mesin AHM MPX2 0.8L')).closest('li');
    await user.click(within(oliRow).getByRole('button', { name: /tambah/i }));
    await user.click(screen.getByLabelText(/tambah jumlah oli mesin ahm mpx2/i));

    fireEvent.change(screen.getByLabelText(/uang bayar/i), { target: { value: '110000' } });
    await user.click(screen.getByRole('button', { name: /simpan & cetak nota/i }));
    await user.click(
      within(await screen.findByRole('dialog')).getByRole('button', { name: /ya, buat nota/i })
    );

    expect(await screen.findByText('Nota Transaksi')).toBeInTheDocument();
    await user.keyboard('{Escape}');
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });

    // 2. Navigate to /admin/analytics and filter to today's date range (creation date)
    await user.click(screen.getByRole('link', { name: /analitik lanjutan/i }));

    const today = new Date();
    const todayStr = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
    const fromInput = await screen.findByLabelText(/dari tanggal/i);
    const toInput = screen.getByLabelText(/sampai tanggal/i);

    fireEvent.change(fromInput, { target: { value: todayStr } });
    fireEvent.change(toInput, { target: { value: todayStr } });

    expect((await screen.findAllByText('Rp110.000')).length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText('Oli Mesin AHM MPX2 0.8L')).toBeInTheDocument();
    expect(screen.getAllByText('1').length).toBeGreaterThanOrEqual(1);

    // 3. Filter to a date range outside today's creation date -> new invoice is excluded
    fireEvent.change(fromInput, { target: { value: '2026-01-01' } });
    fireEvent.change(toInput, { target: { value: '2026-01-02' } });

    await waitFor(() => {
      expect(screen.queryByText('Oli Mesin AHM MPX2 0.8L')).not.toBeInTheDocument();
    });
    expect(await screen.findByText(/belum ada data transaksi/i)).toBeInTheDocument();
  });
});
