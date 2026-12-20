import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { BoundaryCoreRadarStrip } from './BoundaryCoreRadarStrip';

describe('BoundaryCoreRadarStrip', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('renders live spectral metrics, inline SVG chart, and /boundary CTA', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        success: true,
        data: {
          verdict: 'WATCH',
          presetLabel: 'AI Stack Contagion',
          dimensions: { factors: 5, observations: 120 },
          spectralMetrics: {
            eRank: 3.7162,
            cSpec: 0.2009,
            mpLambdaPlus: 1.44,
            mpExcursionRatio: 1.6471,
            lambda1: 2.3718,
            eigenvalues: [2.37, 1.12, 0.78, 0.45, 0.28],
          },
          rmsSpreadIllusion: {
            leadTimeBarsBeforeVolSpike: 24,
          },
        },
        meta: { pqcReservedAlg: 'ML-DSA-65' },
      }),
    } as Response);

    render(
      <MemoryRouter>
        <BoundaryCoreRadarStrip />
      </MemoryRouter>
    );

    expect(await screen.findByText('3.72')).toBeInTheDocument();
    expect(screen.getByText('ERANK')).toHaveClass('whitespace-nowrap');
    expect(screen.getByText('C_SPEC')).toHaveClass('whitespace-nowrap');
    expect(screen.getByText('MP RATIO')).toHaveClass('whitespace-nowrap');
    expect(screen.getByText('LEAD')).toHaveClass('whitespace-nowrap');
    expect(screen.getByText('0.2009')).toBeInTheDocument();
    expect(screen.getByText('1.65x')).toBeInTheDocument();
    expect(screen.getByText('+24 bars')).toBeInTheDocument();
    expect(screen.getByText('Watch')).toBeInTheDocument();
    expect(screen.getByText(/Ed25519 \+ ML-DSA-65/i)).toBeInTheDocument();
    expect(
      screen.getByRole('img', { name: /eigenvalue spectrum/i })
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /open spectral radar/i })).toHaveAttribute(
      'href',
      '/boundary'
    );
  });

  it('degrades gracefully when radar endpoint is offline', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce({
      ok: false,
      status: 503,
    } as Response);

    render(
      <MemoryRouter>
        <BoundaryCoreRadarStrip />
      </MemoryRouter>
    );

    expect(await screen.findByText(/radar endpoint offline/i)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /open spectral radar/i })).toHaveAttribute(
      'href',
      '/boundary'
    );
  });
});
