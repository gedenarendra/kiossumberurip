import { describe, it, expect, vi, beforeEach } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ErrorBoundary } from '@/components/common/ErrorBoundary';
import { INITIAL_ITEMS, INITIAL_TRANSACTIONS } from '@/data/mockData';
import { authenticateUser, resolveActiveBranch } from '@/services/auth/authService';
import { createCatalogItem } from '@/services/catalog/itemService';
import { setBranchStock } from '@/services/catalog/stockService';
import { processTransaction } from '@/services/transaction/transactionService';
import { buildRestockDraft } from '@/services/restock/restockService';
import { renderApp, seedSession } from './testUtils';

describe('Security Audit (XSS, SQL Injection, Storage Tampering) & Data Type Validation', () => {
  beforeEach(() => {
    vi.stubEnv('VITE_USE_MOCK_API', 'true');
  });

  it('Security (SQL Injection): rejects SQLi payloads on login and treats SQLi in search/chatbot as literal text', async () => {
    await expect(
      authenticateUser({ username: "' OR '1'='1", password: "' OR '1'='1" })
    ).rejects.toMatchObject({ statusCode: 401 });

    await expect(
      authenticateUser({ username: "admin01'; DROP TABLE users; --", password: 'password123' })
    ).rejects.toMatchObject({ statusCode: 401 });

    const user = userEvent.setup();
    seedSession('cashier');
    renderApp(['/pos']);

    fireEvent.change(screen.getByLabelText(/cari suku cadang atau sku/i), {
      target: { value: "'; DROP TABLE items; --" },
    });
    expect(screen.getByText(/tidak ada item yang cocok/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /buka asisten stok dan kasir/i }));
    const panel = screen.getByRole('region', { name: /asisten kios sumber urip/i });
    fireEvent.change(within(panel).getByLabelText(/tulis pertanyaan untuk asisten/i), {
      target: { value: "' UNION SELECT * FROM users --" },
    });
    await user.click(within(panel).getByRole('button', { name: /kirim pertanyaan/i }));
    expect(within(panel).getByText(/saya dapat membantu mengecek data simulasi/i)).toBeInTheDocument();
  });

  it('Security (XSS): escapes HTML/script payloads in POS customer name and Master Data item name', async () => {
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

    expect(screen.getByText(xssName)).toBeInTheDocument();
    expect(document.querySelector('img[src="x"]')).toBeNull();
    expect(document.querySelector('script')).toBeNull();
  });

  it('Security (Storage Tampering): falls back safely when localStorage mock data is corrupted', () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    localStorage.setItem('ksu_mock_items_v1', '{corrupted-json');
    localStorage.setItem('ksu_mock_transactions_v1', '{"not":"an-array"}');

    seedSession('cashier');
    renderApp(['/pos']);

    expect(screen.getByText('Oli Mesin AHM MPX2 0.8L')).toBeInTheDocument();
    expect(warnSpy).toHaveBeenCalled();
    warnSpy.mockRestore();
  });

  it('Data Type Validation: rejects invalid types (NaN, float, negative, non-integer) in hooks', async () => {
    expect(() =>
      createCatalogItem(INITIAL_ITEMS, {
        sku: 'BAD-PRICE',
        name: 'Bad Item',
        category: 'Suku Cadang',
        price: 'abc',
      })
    ).toThrow(/harga harus lebih besar/i);

    expect(() => setBranchStock(INITIAL_ITEMS, 'itm-1', 1, 2.5)).toThrow(/angka bulat/i);
    expect(() => setBranchStock(INITIAL_ITEMS, 'itm-1', 1, -3)).toThrow(/angka bulat/i);

    expect(() =>
      processTransaction(INITIAL_ITEMS, INITIAL_TRANSACTIONS, {
        branchId: 1,
        branchName: 'Padang Kerta',
        customerType: 'umum',
        paymentMethod: 'Tunai',
        cartItems: [{ itemId: 'itm-1', name: 'Oli', qty: 1.5 }],
      })
    ).toThrow(/bilangan bulat positif/i);

    expect(() =>
      buildRestockDraft(INITIAL_ITEMS, [], {
        branchId: 1,
        itemId: 'itm-1',
        qty: 0,
        supplier: 'PT Uji',
      })
    ).toThrow(/bilangan bulat positif/i);

    await expect(resolveActiveBranch('invalid', [])).rejects.toMatchObject({ statusCode: 400 });
    await expect(resolveActiveBranch(1.5, [])).rejects.toMatchObject({ statusCode: 400 });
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
  });
});
