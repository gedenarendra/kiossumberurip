import { describe, it, expect, vi, beforeEach } from 'vitest';
import { fireEvent, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderApp, seedSession } from './testUtils';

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

  it('Admin: sees Ringkasan omzet prompt and receives multi-branch revenue summary', async () => {
    const user = userEvent.setup();
    seedSession('admin');
    renderApp(['/admin/dashboard']);

    await user.click(await screen.findByRole('button', { name: /buka asisten stok dan kasir/i }));
    const panel = screen.getByRole('region', { name: /asisten kios sumber urip/i });

    await user.click(within(panel).getByRole('button', { name: /ringkasan omzet/i }));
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
