import { describe, it, expect, vi, beforeEach } from 'vitest';
import { fireEvent, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { mockBackendApi, renderApp, seedSession } from './testUtils';
import { apiClient } from '@/lib/api';

describe('Feature: Asisten Chatbot (UI & RBAC)', () => {
  it('Cashier: hides Ringkasan omzet prompt and closes on Escape', async () => {
    mockBackendApi({ role: 'cashier' });
    const user = userEvent.setup();
    seedSession('cashier');
    renderApp(['/pos']);

    await user.click(await screen.findByRole('button', { name: /buka asisten stok dan kasir/i }));
    const panel = screen.getByRole('region', { name: /asisten kios sumber urip/i });
    expect(within(panel).getByText(/asisten stok & kasir/i)).toBeInTheDocument();
    expect(
      within(panel).queryByRole('button', { name: /ringkasan omzet/i })
    ).not.toBeInTheDocument();

    await user.keyboard('{Escape}');
    expect(
      screen.queryByRole('region', { name: /asisten kios sumber urip/i })
    ).not.toBeInTheDocument();
  });

  it('Admin: shows quick prompts on admin dashboard', async () => {
    mockBackendApi({ role: 'admin' });
    const user = userEvent.setup();
    seedSession('admin');
    renderApp(['/admin/dashboard']);

    await user.click(await screen.findByRole('button', { name: /buka asisten stok dan kasir/i }));
    const panel = screen.getByRole('region', { name: /asisten kios sumber urip/i });
    expect(within(panel).getByRole('button', { name: /^stok$/i })).toBeInTheDocument();
    expect(within(panel).getByRole('button', { name: /^harga$/i })).toBeInTheDocument();
    expect(within(panel).getByRole('button', { name: /^diskon$/i })).toBeInTheDocument();
  });

  it('fills input from quick prompt or product suggestions without auto-sending until Enter/Kirim', async () => {
    mockBackendApi({ role: 'cashier' });
    const postSpy = vi.spyOn(apiClient, 'post');
    const user = userEvent.setup();
    seedSession('cashier');
    renderApp(['/pos']);

    await user.click(await screen.findByRole('button', { name: /buka asisten stok dan kasir/i }));
    const panel = screen.getByRole('region', { name: /asisten kios sumber urip/i });
    const input = within(panel).getByLabelText(/tulis pertanyaan untuk asisten/i);

    // 1. Klik pilihan awal hanya mengisi input, tidak langsung mengirim
    await user.click(within(panel).getByRole('button', { name: /^harga$/i }));
    expect(input).toHaveValue('harga');
    expect(postSpy).not.toHaveBeenCalled();

    // 2. Klik diskon -> tampilkan tipe pelanggan dulu, lalu produk
    await user.clear(input);
    await user.click(within(panel).getByRole('button', { name: /^diskon$/i }));
    expect(input).toHaveValue('diskon');
    expect(within(panel).getByRole('button', { name: /^rekanan$/i })).toBeInTheDocument();
    expect(within(panel).getByRole('button', { name: /^keluarga$/i })).toBeInTheDocument();
    expect(within(panel).getByRole('button', { name: /^pemerintah$/i })).toBeInTheDocument();

    await user.click(within(panel).getByRole('button', { name: /^rekanan$/i }));
    expect(input).toHaveValue('diskon rekanan');

    const productChip = within(panel)
      .getAllByRole('button')
      .find((b) => /oli|busi|aki|kampas|ban|jasa/i.test(b.textContent || ''));
    expect(productChip).toBeTruthy();
    await user.click(productChip);
    expect(input.value).toMatch(/^diskon rekanan /i);

    // 3. Ketik "stok" -> pilihan awal berganti menjadi rekomendasi produk
    await user.clear(input);
    await user.type(input, 'stok');
    expect(
      within(panel).queryByRole('button', { name: /aturan diskon rekanan/i })
    ).not.toBeInTheDocument();

    const suggestionBar = within(panel).getByLabelText(/saran pertanyaan/i);
    const initialProductButtons = within(suggestionBar).getAllByRole('button');
    expect(initialProductButtons.length).toBeGreaterThan(0);
    expect(initialProductButtons.length).toBeLessThanOrEqual(5);

    // 3. Lanjut ketik " oli" -> pilihan menyempit ke produk yang berawalan "oli"
    await user.type(input, ' oli');
    const oliButtons = within(suggestionBar).getAllByRole('button');
    expect(oliButtons.length).toBeGreaterThan(0);
    for (const btn of oliButtons) {
      expect(btn.textContent.toLowerCase()).toMatch(/(^|\s)oli/);
    }

    // 4. Klik salah satu saran produk -> melengkapi input tanpa mengirim
    const chosenProduct = oliButtons[0].textContent;
    await user.click(oliButtons[0]);
    expect(input).toHaveValue(`stok ${chosenProduct}`);
    expect(postSpy).not.toHaveBeenCalled();

    // 5. Tekan Enter -> baru terkirim
    await user.keyboard('{Enter}');
    expect(postSpy).toHaveBeenCalledWith('/conversations', {});
  });

  it('shows scroll-to-bottom indicator when scrolled up and hides it when clicked', async () => {
    mockBackendApi({ role: 'cashier' });
    const user = userEvent.setup();
    seedSession('cashier');
    renderApp(['/pos']);

    await user.click(await screen.findByRole('button', { name: /buka asisten stok dan kasir/i }));
    const panel = screen.getByRole('region', { name: /asisten kios sumber urip/i });
    const historyBox = within(panel).getByLabelText(/riwayat percakapan asisten/i);

    Object.defineProperty(historyBox, 'scrollHeight', { value: 600, configurable: true });
    Object.defineProperty(historyBox, 'clientHeight', { value: 288, configurable: true });
    Object.defineProperty(historyBox, 'scrollTop', {
      value: 100,
      writable: true,
      configurable: true,
    });

    fireEvent.scroll(historyBox);
    const scrollBtn = within(panel).getByRole('button', { name: /gulir ke bawah/i });
    expect(scrollBtn).toBeInTheDocument();

    await user.click(scrollBtn);
    expect(
      within(panel).queryByRole('button', { name: /gulir ke bawah/i })
    ).not.toBeInTheDocument();
    expect(historyBox.scrollTop).toBe(600);
  });
});

describe('Feature: Asisten Chatbot (API Mode)', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    localStorage.setItem('ksu_auth_token', 'fake-jwt-token');
    seedSession('admin');
  });

  function mockBootstrapGets(conversations = []) {
    return vi.spyOn(apiClient, 'get').mockImplementation(async (url) => {
      if (url === '/auth/me') {
        return {
          data: {
            data: {
              user_id: 'U-1',
              id: 'U-1',
              username: 'admin',
              full_name: 'Admin',
              role: 'admin',
              branch_id: 'BR01',
              active_branch_id: 'BR01',
            },
          },
        };
      }
      if (url === '/branches') {
        return {
          data: {
            data: [{ branch_id: 'BR01', branch_name: 'Kios Pusat', is_active: true }],
          },
        };
      }
      if (url === '/catalog/bootstrap') {
        return {
          data: {
            data: { categories: { master: [] }, products: [], services: [], inventory: [] },
          },
        };
      }
      if (url === '/discount-rules') {
        return { data: { data: { isActive: true, ratesByType: {} } } };
      }
      if (url === '/conversations') {
        return { data: { data: conversations } };
      }
      return { data: { data: [] } };
    });
  }

  it('creates conversation lazily, sends Idempotency-Key, and renders AE reply', async () => {
    const user = userEvent.setup();
    const getSpy = mockBootstrapGets([]);
    const postSpy = vi.spyOn(apiClient, 'post').mockImplementation(async (url) => {
      if (url === '/conversations') {
        return {
          data: {
            data: {
              conversationId: 'conv-123',
              branchId: 'BR01',
              title: 'Cek harga oli',
              messageCount: 0,
            },
          },
        };
      }
      if (url === '/conversations/conv-123/messages') {
        return {
          data: {
            data: {
              conversationId: 'conv-123',
              userMessage: {
                messageId: 'm-user-1',
                role: 'user',
                content: 'Cek harga oli',
                status: 'completed',
                createdAt: new Date().toISOString(),
              },
              assistantMessage: {
                messageId: 'm-ai-1',
                role: 'assistant',
                content: 'Harga Oli Enduro Rp 55.000',
                intent: 'product_price',
                status: 'completed',
                createdAt: new Date().toISOString(),
              },
            },
          },
        };
      }
      return { data: { data: {} } };
    });

    renderApp(['/pos']);
    await user.click(await screen.findByRole('button', { name: /buka asisten stok dan kasir/i }));
    const panel = screen.getByRole('region', { name: /asisten kios sumber urip/i });

    expect(getSpy).toHaveBeenCalledWith('/conversations', { params: { page: 1, limit: 10 } });

    fireEvent.change(within(panel).getByLabelText(/tulis pertanyaan untuk asisten/i), {
      target: { value: 'Cek harga oli' },
    });
    await user.click(within(panel).getByRole('button', { name: /kirim pertanyaan/i }));

    expect(await within(panel).findByText(/Harga Oli Enduro Rp 55\.000/i)).toBeInTheDocument();
    expect(postSpy).toHaveBeenCalledWith('/conversations', {});

    const msgCall = postSpy.mock.calls.find(([u]) => u === '/conversations/conv-123/messages');
    expect(msgCall).toBeTruthy();
    expect(msgCall[2]?.headers?.['Idempotency-Key']).toMatch(/^[0-9a-f-]{8,}$/i);
  });

  it('shows Coba Lagi on 504 timeout and retries successfully', async () => {
    const user = userEvent.setup();
    mockBootstrapGets([]);
    let msgAttempt = 0;

    const postSpy = vi.spyOn(apiClient, 'post').mockImplementation(async (url) => {
      if (url === '/conversations') {
        return {
          data: {
            data: {
              conversationId: 'conv-504',
              branchId: 'BR01',
              title: 'Cek stok aki',
              messageCount: 0,
            },
          },
        };
      }
      if (url === '/conversations/conv-504/messages') {
        msgAttempt += 1;
        if (msgAttempt === 1) {
          const err = new Error('Gateway Timeout');
          err.response = {
            status: 504,
            data: { error: { code: 'AI_TIMEOUT', message: 'Timeout' } },
          };
          throw err;
        }
        return {
          data: {
            data: {
              conversationId: 'conv-504',
              userMessage: {
                messageId: 'm-user-2',
                role: 'user',
                content: 'Cek stok aki',
                status: 'completed',
                createdAt: new Date().toISOString(),
              },
              assistantMessage: {
                messageId: 'm-ai-2',
                role: 'assistant',
                content: 'Stok Aki GS tersedia 8 unit.',
                intent: 'product_stock',
                status: 'completed',
                createdAt: new Date().toISOString(),
              },
            },
          },
        };
      }
      return { data: { data: {} } };
    });

    renderApp(['/pos']);
    await user.click(await screen.findByRole('button', { name: /buka asisten stok dan kasir/i }));
    const panel = screen.getByRole('region', { name: /asisten kios sumber urip/i });

    fireEvent.change(within(panel).getByLabelText(/tulis pertanyaan untuk asisten/i), {
      target: { value: 'Cek stok aki' },
    });
    await user.click(within(panel).getByRole('button', { name: /kirim pertanyaan/i }));

    const retryBtn = await within(panel).findByRole('button', { name: /coba lagi/i });
    expect(retryBtn).toBeInTheDocument();

    await user.click(retryBtn);
    expect(await within(panel).findByText(/Stok Aki GS tersedia 8 unit\./i)).toBeInTheDocument();

    const msgCalls = postSpy.mock.calls.filter(([u]) => u === '/conversations/conv-504/messages');
    expect(msgCalls).toHaveLength(2);
    expect(msgCalls[0][2]?.headers?.['Idempotency-Key']).toMatch(/^[0-9a-f-]{8,}$/i);
    expect(msgCalls[1][2]?.headers?.['Idempotency-Key']).toMatch(/^[0-9a-f-]{8,}$/i);
  });
});
