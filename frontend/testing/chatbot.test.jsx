import { describe, it, expect, vi, beforeEach } from 'vitest';
import { fireEvent, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderApp, seedSession } from './testUtils';
import { apiClient } from '@/lib/api';

describe('Feature: Asisten Chatbot (Simulasi Lokal & RBAC)', () => {
  beforeEach(() => {
    vi.stubEnv('VITE_USE_MOCK_API', 'true');
  });

  it('Cashier: answers catalog & discount queries, hides Ringkasan omzet prompt, and blocks omzet queries', async () => {
    const user = userEvent.setup();
    seedSession('cashier');
    renderApp(['/pos']);

    await user.click(await screen.findByRole('button', { name: /buka asisten stok dan kasir/i }));
    const panel = screen.getByRole('region', { name: /asisten kios sumber urip/i });
    expect(within(panel).getByText(/asisten stok & kasir/i)).toBeInTheDocument();
    expect(within(panel).queryByRole('button', { name: /ringkasan omzet/i })).not.toBeInTheDocument();

    await user.click(within(panel).getByRole('button', { name: /aturan diskon rekanan/i }));
    expect(
      within(panel).getByText(/mitra rekanan: suku cadang 10%, jasa 0%/i)
    ).toBeInTheDocument();
    expect(
      within(panel).getByText(/keluarga: suku cadang 15%, jasa 10%/i)
    ).toBeInTheDocument();
    expect(
      within(panel).getByText(/pemerintahan: suku cadang 5%, jasa 5%/i)
    ).toBeInTheDocument();

    fireEvent.change(within(panel).getByLabelText(/tulis pertanyaan untuk asisten/i), {
      target: { value: 'harga busi' },
    });
    await user.click(within(panel).getByRole('button', { name: /kirim pertanyaan/i }));
    expect(within(panel).getByText(/Busi NGK CPR8EA-9/i)).toBeInTheDocument();

    // RBAC Security: cashier cannot query omzet/penjualan
    fireEvent.change(within(panel).getByLabelText(/tulis pertanyaan untuk asisten/i), {
      target: { value: 'berapa omzet penjualan?' },
    });
    await user.click(within(panel).getByRole('button', { name: /kirim pertanyaan/i }));
    expect(
      within(panel).getByText(/hanya dapat diakses oleh admin\/pemilik/i)
    ).toBeInTheDocument();

    await user.keyboard('{Escape}');
    expect(screen.queryByRole('region', { name: /asisten kios sumber urip/i })).not.toBeInTheDocument();
  });

  it('Admin: hides Ringkasan omzet quick prompt and still handles manual omzet query in mock mode', async () => {
    const user = userEvent.setup();
    seedSession('admin');
    renderApp(['/admin/dashboard']);

    await user.click(await screen.findByRole('button', { name: /buka asisten stok dan kasir/i }));
    const panel = screen.getByRole('region', { name: /asisten kios sumber urip/i });

    expect(within(panel).queryByRole('button', { name: /ringkasan omzet/i })).not.toBeInTheDocument();
    fireEvent.change(within(panel).getByLabelText(/tulis pertanyaan untuk asisten/i), {
      target: { value: 'ringkasan omzet' },
    });
    await user.click(within(panel).getByRole('button', { name: /kirim pertanyaan/i }));
    expect(within(panel).getByText(/total seluruh 3 cabang saat ini Rp920\.000/i)).toBeInTheDocument();
  });

  it('persists chat messages across page navigation within the same session', async () => {
    const user = userEvent.setup();
    seedSession('cashier');
    renderApp(['/pos']);

    await user.click(await screen.findByRole('button', { name: /buka asisten stok dan kasir/i }));
    const panel = screen.getByRole('region', { name: /asisten kios sumber urip/i });
    fireEvent.change(within(panel).getByLabelText(/tulis pertanyaan untuk asisten/i), {
      target: { value: 'harga busi' },
    });
    await user.click(within(panel).getByRole('button', { name: /kirim pertanyaan/i }));
    expect(within(panel).getByText(/Busi NGK CPR8EA-9/i)).toBeInTheDocument();

    await user.click(screen.getByRole('link', { name: /riwayat nota/i }));
    await user.click(await screen.findByRole('button', { name: /buka asisten stok dan kasir/i }));
    const reopenedPanel = screen.getByRole('region', { name: /asisten kios sumber urip/i });
    expect(within(reopenedPanel).getByText(/Busi NGK CPR8EA-9/i)).toBeInTheDocument();
  });

  it('shows scroll-to-bottom indicator when scrolled up and hides it when clicked', async () => {
    const user = userEvent.setup();
    seedSession('cashier');
    renderApp(['/pos']);

    await user.click(await screen.findByRole('button', { name: /buka asisten stok dan kasir/i }));
    const panel = screen.getByRole('region', { name: /asisten kios sumber urip/i });
    const historyBox = within(panel).getByLabelText(/riwayat percakapan asisten/i);

    Object.defineProperty(historyBox, 'scrollHeight', { value: 600, configurable: true });
    Object.defineProperty(historyBox, 'clientHeight', { value: 288, configurable: true });
    Object.defineProperty(historyBox, 'scrollTop', { value: 100, writable: true, configurable: true });

    fireEvent.scroll(historyBox);
    const scrollBtn = within(panel).getByRole('button', { name: /gulir ke bawah/i });
    expect(scrollBtn).toBeInTheDocument();

    await user.click(scrollBtn);
    expect(within(panel).queryByRole('button', { name: /gulir ke bawah/i })).not.toBeInTheDocument();
    expect(historyBox.scrollTop).toBe(600);
  });
});

describe('Feature: Asisten Chatbot (API Mode)', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.stubEnv('VITE_USE_MOCK_API', 'false');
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
