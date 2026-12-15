import { describe, it, expect, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ErrorBoundary } from '@/components/common/ErrorBoundary';
import { apiClient } from '@/lib/api';
import { authenticateUser, resolveActiveBranch } from '@/services/auth/authService';
import { setBranchStock } from '@/services/catalog/stockService';
import { normalizeDiscountRule } from '@/services/catalog/discountService';
import { mockBackendApi, renderApp, seedSession, TEST_ITEMS } from './testUtils';

describe('Security Audit (XSS, SQL Injection, Storage Tampering) & Data Type Validation', () => {
  it('Security (SQL Injection): rejects SQLi payloads on login and treats SQLi in search/chatbot as literal text', async () => {
    vi.spyOn(apiClient, 'post').mockRejectedValue({
      statusCode: 401,
      message: 'Username atau password salah.',
    });

    await expect(
      authenticateUser({ username: "' OR '1'='1", password: "' OR '1'='1" })
    ).rejects.toMatchObject({ statusCode: 401 });

    await expect(
      authenticateUser({ username: "admin01'; DROP TABLE users; --", password: 'password123' })
    ).rejects.toMatchObject({ statusCode: 401 });

    mockBackendApi({ role: 'cashier' });
    const user = userEvent.setup();
    seedSession('cashier');
    renderApp(['/pos']);

    fireEvent.change(await screen.findByLabelText(/cari suku cadang atau sku/i), {
      target: { value: "'; DROP TABLE items; --" },
    });
    expect(screen.getByText(/tidak ada item yang cocok/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /buka asisten stok dan kasir/i }));
    const panel = screen.getByRole('region', { name: /asisten kios sumber urip/i });
    const input = within(panel).getByLabelText(/tulis pertanyaan untuk asisten/i);
    fireEvent.change(input, {
      target: { value: "' UNION SELECT * FROM users --" },
    });
    expect(input).toHaveValue("' UNION SELECT * FROM users --");
  });

  it('Security (XSS): escapes HTML/script payloads in Master Data item name', async () => {
    mockBackendApi({ role: 'admin' });
    const user = userEvent.setup();
    seedSession('admin');
    renderApp(['/admin/master']);

    const xssName = `<img src=x onerror="alert('xss')"> Kampas`;
    fireEvent.change(await screen.findByLabelText(/kode sku/i), { target: { value: 'XSS-001' } });
    fireEvent.change(screen.getByLabelText(/nama barang \/ jasa/i), {
      target: { value: xssName },
    });
    fireEvent.change(screen.getByLabelText(/harga jual/i), { target: { value: '35000' } });
    await user.click(screen.getByRole('button', { name: /simpan ke katalog/i }));

    expect(await screen.findByText(xssName)).toBeInTheDocument();
    expect(document.querySelector('img[src="x"]')).toBeNull();
    expect(document.querySelector('script')).toBeNull();
  });

  it('Security (Storage Tampering): falls back safely when localStorage session/branch cache is corrupted', async () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    mockBackendApi({ role: 'cashier' });
    seedSession('cashier');
    localStorage.setItem('ksu_branches_cache_v1', '{corrupted-json');
    localStorage.setItem('ksu_active_branch', '{corrupted-branch');

    renderApp(['/pos']);

    expect(await screen.findByText('Oli Mesin AHM MPX2 0.8L')).toBeInTheDocument();
    expect(warnSpy).toHaveBeenCalled();
    warnSpy.mockRestore();
  });

  it('Data Type Validation: rejects invalid types (NaN, float, negative, non-integer) in services', async () => {
    expect(() =>
      normalizeDiscountRule({
        isActive: true,
        ratesByType: { rekanan: { partsPercent: 120, servicePercent: 0 } },
      })
    ).toThrow(/antara 0% hingga 100%/i);

    expect(() => setBranchStock(TEST_ITEMS, 'OLI-MPX2-08', 1, 2.5)).toThrow(/angka bulat/i);
    expect(() => setBranchStock(TEST_ITEMS, 'OLI-MPX2-08', 1, -3)).toThrow(/angka bulat/i);

    await expect(resolveActiveBranch('', [])).rejects.toMatchObject({ statusCode: 400 });
    await expect(resolveActiveBranch(null, [])).rejects.toMatchObject({ statusCode: 400 });
  });

  it('Security (ErrorBoundary): hides raw error.message in production mode and shows it only in DEV', () => {
    const errSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    function BrokenChild() {
      throw new Error('Internal SQL connection string leaked');
    }

    vi.stubEnv('DEV', false);
    const { unmount } = render(
      <ErrorBoundary>
        <BrokenChild />
      </ErrorBoundary>
    );
    expect(screen.getByRole('alert')).toHaveTextContent(/terjadi kendala saat memuat tampilan/i);
    expect(screen.queryByText(/internal sql connection string leaked/i)).not.toBeInTheDocument();
    unmount();

    vi.stubEnv('DEV', true);
    render(
      <ErrorBoundary>
        <BrokenChild />
      </ErrorBoundary>
    );
    expect(screen.getByText('Internal SQL connection string leaked')).toBeInTheDocument();
    errSpy.mockRestore();
    vi.unstubAllEnvs();
  });
});
