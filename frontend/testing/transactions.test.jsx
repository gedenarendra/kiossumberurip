import { describe, it, expect, vi, beforeEach } from 'vitest';
import { fireEvent, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderApp, seedSession } from './testUtils';

describe('Feature: Riwayat Nota', () => {
  beforeEach(() => {
    vi.stubEnv('VITE_USE_MOCK_API', 'true');
  });

  it('lists saved invoices, filters by search/branch scope, and opens receipt modal', async () => {
    const user = userEvent.setup();
    seedSession('admin');
    renderApp(['/transactions']);

    expect(screen.getByText('KSU-20261202-001')).toBeInTheDocument();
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

    // Admin cancels KSU-20261202-002
    await user.click(screen.getByRole('button', { name: /batalkan ksu-20261202-002/i }));
    expect(screen.getByText('Dibatalkan')).toBeInTheDocument();
  });
});
