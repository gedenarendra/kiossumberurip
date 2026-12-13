import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { ToastProvider } from '@/context/toast/ToastContext';
import { AuthProvider } from '@/context/auth/AuthContext';
import { AppRoutes } from '@/App';
import { formatRupiah, getStockRiskBadgeClass } from '@/lib/utils';
import { normalizeApiError } from '@/lib/api';
import { mockBackendApi } from './testUtils';

function renderWithRouter(initialEntries = ['/login']) {
  return render(
    <MemoryRouter initialEntries={initialEntries}>
      <ToastProvider>
        <AuthProvider>
          <AppRoutes />
        </AuthProvider>
      </ToastProvider>
    </MemoryRouter>
  );
}

describe('Foundation: Data Type, Validation & Utility Tests', () => {
  it('formats integer Rupiah safely and handles invalid/NaN values', () => {
    expect(formatRupiah(75000)).toBe('Rp75.000');
    expect(formatRupiah(0)).toBe('Rp0');
    expect(formatRupiah(-5000)).toBe('-Rp5.000');
    expect(formatRupiah(NaN)).toBe('Rp0');
    expect(formatRupiah('abc')).toBe('Rp0');
  });

  it('maps stock risk status to expected red/amber/emerald classes', () => {
    expect(getStockRiskBadgeClass('kritis')).toContain('bg-red-50');
    expect(getStockRiskBadgeClass('waspada')).toContain('bg-amber-50');
    expect(getStockRiskBadgeClass('aman')).toContain('bg-emerald-50');
  });

  it('normalizes HTTP error status codes (400, 401, 403, 409, 502) and network errors', () => {
    expect(normalizeApiError({ response: { status: 409, data: {} } }).statusCode).toBe(409);
    expect(normalizeApiError({ response: { status: 502, data: {} } }).message).toContain('AI');
    expect(normalizeApiError({}).isNetworkError).toBe(true);
  });
});

describe('Auth & RBAC: Best Case, Worst Case, and Security Audit', () => {
  beforeEach(() => {
    const { postSpy } = mockBackendApi();
    const basePost = postSpy.getMockImplementation();
    postSpy.mockImplementation((url, body, config) => {
      if (url === '/auth/login') {
        if (body.username === 'kasir01' && body.password === 'password123') {
          return Promise.resolve({
            data: {
              success: true,
              data: {
                token: 'jwt-cashier',
                user: {
                  user_id: 1,
                  username: 'kasir01',
                  full_name: 'Kasir 01',
                  role: 'cashier',
                  active_branch_id: 1,
                },
              },
            },
          });
        }
        if (body.username === 'admin01' && body.password === 'password123') {
          return Promise.resolve({
            data: {
              success: true,
              data: {
                token: 'jwt-admin',
                user: {
                  user_id: 2,
                  username: 'admin01',
                  full_name: 'Admin Sumber Urip',
                  role: 'admin',
                  active_branch_id: 1,
                },
              },
            },
          });
        }
        return Promise.reject({ statusCode: 401, message: 'Username atau password salah.' });
      }
      return basePost(url, body, config);
    });
  });

  it('Best Case: logs in as cashier and redirects to /pos with active branch', async () => {
    const user = userEvent.setup();
    renderWithRouter(['/login']);

    await user.type(screen.getByLabelText(/username/i), 'kasir01');
    await user.type(screen.getByLabelText(/password/i), 'password123');
    await user.click(screen.getByRole('button', { name: /masuk sekarang/i }));

    await waitFor(() => {
      expect(screen.getByText(/kasir \(pos\) bengkel/i)).toBeInTheDocument();
    });
    expect(screen.getByText(/cabang aktif:/i)).toBeInTheDocument();
  });

  it('Best Case: logs in as admin and redirects to /admin/dashboard', async () => {
    const user = userEvent.setup();
    renderWithRouter(['/login']);

    await user.type(screen.getByLabelText(/username/i), 'admin01');
    await user.type(screen.getByLabelText(/password/i), 'password123');
    await user.click(screen.getByRole('button', { name: /masuk sekarang/i }));

    await waitFor(() => {
      expect(screen.getByText(/dasbor analitik admin/i)).toBeInTheDocument();
    });
  });

  it('Worst Case: rejects empty username/password with clear validation alert', async () => {
    const user = userEvent.setup();
    renderWithRouter(['/login']);

    await user.click(screen.getByRole('button', { name: /masuk sekarang/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      /username dan password wajib diisi/i
    );
  });

  it('Worst Case: shows error alert on wrong credentials', async () => {
    const user = userEvent.setup();
    renderWithRouter(['/login']);

    await user.type(screen.getByLabelText(/username/i), 'kasir01');
    await user.type(screen.getByLabelText(/password/i), 'salahpassword');
    await user.click(screen.getByRole('button', { name: /masuk sekarang/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent(/username atau password salah/i);
  });

  it('Security Audit (RBAC): blocks cashier from accessing /admin/dashboard and redirects to /pos', async () => {
    localStorage.setItem('ksu_access_token', 'mock-token');
    localStorage.setItem(
      'ksu_user',
      JSON.stringify({
        id: 1,
        name: 'Kasir 01',
        username: 'kasir01',
        role: 'cashier',
        defaultBranchId: 1,
      })
    );

    renderWithRouter(['/admin/dashboard']);

    await waitFor(() => {
      expect(screen.getByText(/kasir \(pos\) bengkel/i)).toBeInTheDocument();
    });
    expect(screen.queryByText(/dasbor analitik admin/i)).not.toBeInTheDocument();
  });

  it('Security Audit: rejects tampered/invalid role in localStorage and forces /login', async () => {
    localStorage.setItem('ksu_access_token', 'mock-token');
    localStorage.setItem(
      'ksu_user',
      JSON.stringify({
        id: 99,
        name: 'Hacker',
        username: 'hacker',
        role: 'superadmin',
      })
    );

    renderWithRouter(['/admin/dashboard']);

    await waitFor(() => {
      expect(screen.getByText(/masuk ke sistem/i)).toBeInTheDocument();
    });
  });
});
