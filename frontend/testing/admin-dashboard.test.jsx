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

  it('renders same-tab Eksplorasi Interaktif (DS) link with return_url', () => {
    seedSession('admin');
    renderApp(['/admin/dashboard']);

    const dsLink = screen.getByRole('link', { name: /eksplorasi interaktif/i });
    expect(dsLink).not.toHaveAttribute('target', '_blank');

    const hrefUrl = new URL(dsLink.getAttribute('href'));
    expect(hrefUrl.origin + hrefUrl.pathname).toBe(
      'https://sumber-urip-umkm-dashboard.streamlit.app/Eksplorasi_Interaktif'
    );
    expect(hrefUrl.searchParams.get('return_url')).toBe(window.location.href);
  });
});
