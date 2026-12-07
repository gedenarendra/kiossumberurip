import { describe, it, expect, vi, beforeEach } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderApp, seedSession } from './testUtils';

describe('Feature: Dasbor Analitik Admin', () => {
  beforeEach(() => {
    vi.stubEnv('VITE_USE_MOCK_API', 'true');
  });

  it('computes live metrics and filters by branch scope', async () => {
    const user = userEvent.setup();
    seedSession('admin');
    renderApp(['/admin/dashboard']);

    expect(screen.getByText('Rp920.000')).toBeInTheDocument();

    await user.selectOptions(screen.getByLabelText(/cakupan/i), '3');
    expect(screen.getAllByText('Rp290.000').length).toBeGreaterThanOrEqual(1);
  });
});
