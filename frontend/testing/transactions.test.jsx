import { describe, it, expect } from 'vitest';
import { fireEvent, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { mockBackendApi, renderApp, seedSession } from './testUtils';

describe('Feature: Riwayat Nota', () => {
  it('lists saved invoices, filters by search/branch scope, and opens receipt modal', async () => {
    mockBackendApi({ role: 'admin' });
    const user = userEvent.setup();
    seedSession('admin');
    renderApp(['/transactions']);

    expect(await screen.findByText('KSU-20261202-001')).toBeInTheDocument();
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

    await user.click(screen.getByRole('button', { name: /batalkan ksu-20261202-002/i }));
    expect(await screen.findByText('Dibatalkan')).toBeInTheDocument();
  });
});
