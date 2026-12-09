import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { apiClient } from '@/lib/api';
import { AuthProvider } from '@/context/auth/AuthContext';
import { StoreProvider, useStore } from '@/context/store/StoreContext';
import { renderApp, seedSession } from './testUtils';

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

describe('Feature: Dasbor Analitik Admin', () => {
  beforeEach(() => {
    vi.stubEnv('VITE_USE_MOCK_API', 'true');
  });

  it('computes live metrics and filters by branch scope', async () => {
    const user = userEvent.setup();
    seedSession('admin');
    renderApp(['/admin/dashboard']);

    expect(await screen.findByText('Rp920.000')).toBeInTheDocument();

    await user.selectOptions(screen.getByLabelText(/cabang aktif/i), '3');
    const scopeSelect = screen.getByLabelText(/cakupan/i);
    expect(scopeSelect.querySelectorAll('option')).toHaveLength(2);
    await user.selectOptions(scopeSelect, 'active');
    expect(screen.getAllByText('Rp290.000').length).toBeGreaterThanOrEqual(1);
  });

  it('ignores stale loadDashboardAnalytics responses when a newer request finishes first', async () => {
    vi.stubEnv('VITE_USE_MOCK_API', 'false');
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
            data: { user: { user_id: 1, username: 'admin', full_name: 'Admin', role: 'admin', active_branch_id: 'BR01' } },
          },
        });
      }
      if (url === '/branches') {
        return Promise.resolve({
          data: { success: true, data: [{ branch_id: 'BR01', branch_name: 'Padang Kerta', is_active: true }] },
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
});
