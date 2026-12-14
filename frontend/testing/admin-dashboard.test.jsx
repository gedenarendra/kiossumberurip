import { describe, it, expect, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { apiClient } from '@/lib/api';
import { AuthProvider } from '@/context/auth/AuthContext';
import { StoreProvider } from '@/context/store/StoreContext';
import { useStore } from '@/context/store/useStore';
import { mockBackendApi, renderApp, seedSession } from './testUtils';

function AnalyticsRaceHarness() {
  const { dashboardAnalytics, loadDashboardAnalytics } = useStore();
  return (
    <div>
      <button type="button" onClick={() => loadDashboardAnalytics('all')}>
        Load All
      </button>
      <button type="button" onClick={() => loadDashboardAnalytics('BR01')}>
        Load BR01
      </button>
      <span data-testid="loaded-branch">{dashboardAnalytics.loadedBranchId || 'none'}</span>
    </div>
  );
}

function SyncHarness() {
  const { items, syncError, refreshStoreData } = useStore();
  return (
    <div>
      <span data-testid="items-count">{items.length}</span>
      <span data-testid="sync-error">{syncError || 'none'}</span>
      <button type="button" onClick={() => refreshStoreData()}>
        Retry Sync
      </button>
    </div>
  );
}

describe('Feature: Dasbor Analitik Admin', () => {
  it('computes live metrics and filters by branch scope', async () => {
    mockBackendApi({ role: 'admin' });
    const user = userEvent.setup();
    seedSession('admin');
    renderApp(['/admin/dashboard']);

    expect(await screen.findByText('Rp389.000')).toBeInTheDocument();

    await user.selectOptions(screen.getByLabelText(/cabang aktif/i), '3');
    const scopeSelect = screen.getByLabelText(/cakupan/i);
    expect(scopeSelect.querySelectorAll('option')).toHaveLength(2);
    await user.selectOptions(scopeSelect, 'active');
    expect((await screen.findAllByText('Rp45.000')).length).toBeGreaterThanOrEqual(1);
  });

  it('ignores stale loadDashboardAnalytics responses when a newer request finishes first', async () => {
    seedSession('admin');
    localStorage.setItem('ksu_auth_token', 'fake-token');
    const user = userEvent.setup();

    let resolveAllRec;
    const allRecPromise = new Promise((resolve) => {
      resolveAllRec = resolve;
    });

    vi.spyOn(apiClient, 'get').mockImplementation((url, config) => {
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
      if (url === '/dashboard/restock-recommendations' && !config?.params?.branchId) {
        return allRecPromise;
      }
      return Promise.resolve({ data: { success: true, data: [], meta: {} } });
    });

    render(
      <AuthProvider>
        <StoreProvider>
          <AnalyticsRaceHarness />
        </StoreProvider>
      </AuthProvider>
    );

    await waitFor(() => {
      expect(apiClient.get).toHaveBeenCalledWith('/auth/me');
    });

    await user.click(screen.getByRole('button', { name: 'Load All' }));
    await user.click(screen.getByRole('button', { name: 'Load BR01' }));

    await waitFor(() => {
      expect(screen.getByTestId('loaded-branch')).toHaveTextContent('BR01');
    });

    resolveAllRec({ data: { success: true, data: [{ product_id: 'OLD' }], meta: {} } });
    await Promise.resolve();

    expect(screen.getByTestId('loaded-branch')).toHaveTextContent('BR01');
    vi.restoreAllMocks();
  });

  it('does not refetch bootstrap data when admin switches active branch', async () => {
    const { getSpy } = mockBackendApi({ role: 'admin' });
    const user = userEvent.setup();
    seedSession('admin');
    renderApp(['/admin/dashboard']);

    expect(await screen.findByText('Rp389.000')).toBeInTheDocument();
    const bootstrapCountBefore = getSpy.mock.calls.filter(
      ([url]) => url === '/catalog/bootstrap'
    ).length;
    expect(bootstrapCountBefore).toBe(1);

    await user.selectOptions(screen.getByLabelText(/cabang aktif/i), '3');
    await waitFor(() => {
      expect(screen.getByLabelText(/cabang aktif/i)).toHaveValue('3');
    });

    const bootstrapCountAfter = getSpy.mock.calls.filter(
      ([url]) => url === '/catalog/bootstrap'
    ).length;
    expect(bootstrapCountAfter).toBe(1);
    const inventoryCalls = getSpy.mock.calls.filter(([url]) => url === '/inventory');
    expect(inventoryCalls).toHaveLength(1);
    expect(inventoryCalls[0][1]?.params?.branchId).toBe(3);
  });

  it('exposes syncError when bootstrap fails and recovers via refreshStoreData', async () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { getSpy } = mockBackendApi({ role: 'admin' });
    const baseGet = getSpy.getMockImplementation();
    let shouldFail = true;
    getSpy.mockImplementation((url, config) => {
      if (url === '/catalog/bootstrap' && shouldFail) {
        return Promise.reject(new Error('Koneksi backend terputus'));
      }
      return baseGet(url, config);
    });

    const user = userEvent.setup();
    seedSession('admin');
    render(
      <AuthProvider>
        <StoreProvider>
          <SyncHarness />
        </StoreProvider>
      </AuthProvider>
    );

    await waitFor(() => {
      expect(screen.getByTestId('sync-error')).toHaveTextContent('Koneksi backend terputus');
    });
    expect(screen.getByTestId('items-count')).toHaveTextContent('0');

    shouldFail = false;
    await user.click(screen.getByRole('button', { name: 'Retry Sync' }));

    await waitFor(() => {
      expect(screen.getByTestId('sync-error')).toHaveTextContent('none');
      expect(Number(screen.getByTestId('items-count').textContent)).toBeGreaterThan(0);
    });
    warnSpy.mockRestore();
  });

  it('renders retry banner in Layout when bootstrap fails and clears it on Coba Lagi', async () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { getSpy } = mockBackendApi({ role: 'admin' });
    const baseGet = getSpy.getMockImplementation();
    let shouldFail = true;
    getSpy.mockImplementation((url, config) => {
      if (url === '/catalog/bootstrap' && shouldFail) {
        return Promise.reject(new Error('Server tidak merespons'));
      }
      return baseGet(url, config);
    });

    const user = userEvent.setup();
    seedSession('admin');
    renderApp(['/admin/dashboard']);

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent(/gagal memuat data dari server: server tidak merespons/i);

    shouldFail = false;
    await user.click(screen.getByRole('button', { name: /coba lagi/i }));

    await waitFor(() => {
      expect(screen.queryByText(/gagal memuat data dari server/i)).not.toBeInTheDocument();
    });
    warnSpy.mockRestore();
  });
});
