import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { DarwinImmunePanel, type DarwinRegimePayload } from './DarwinImmunePanel';
import darwinPanelSource from './DarwinImmunePanel.tsx?raw';

function makeRegimePayload(capitalUsd: number): DarwinRegimePayload {
  const holdingsSpec = [
    { ticker: 'GLD', tier: 'MACRO_HEDGE', theme: 'Sovereign Monetary & Tail Hedge (Gold)', cadence: 'weekly', weight: 0.404, price: 339.13 },
    { ticker: 'XLU', tier: 'MACRO_HEDGE', theme: 'Regulated Power Grid Utilities', cadence: 'weekly', weight: 0.0978, price: 42.15 },
    { ticker: 'XLE', tier: 'MACRO_HEDGE', theme: 'Integrated Energy Cash-Flow Anchor', cadence: 'weekly', weight: 0.0822, price: 58.28 },
    { ticker: 'FIX', tier: 'TIER_1', theme: 'Data Center MEP Construction', cadence: 'weekly', weight: 0.081, price: 1091.75 },
    { ticker: 'CLS', tier: 'CORE_STACK', theme: 'Hyperscale Optical/Switch EMS', cadence: 'monthly', weight: 0.0606, price: 201.17 },
    { ticker: 'VRT', tier: 'CORE_STACK', theme: 'Data Center Thermal & Power', cadence: 'weekly', weight: 0.054, price: 170.58 },
    { ticker: 'EQT', tier: 'TIER_4', theme: 'Appalachian Bridge Gas for AI Power', cadence: 'monthly', weight: 0.0474, price: 48.63 },
    { ticker: 'BE', tier: 'CORE_STACK', theme: 'Behind-the-Meter Fuel Cells', cadence: 'monthly', weight: 0.0306, price: 176.65 },
    { ticker: 'KTOS', tier: 'TIER_4', theme: 'Attritable Unmanned Defense Systems', cadence: 'monthly', weight: 0.0288, price: 32.59 },
    { ticker: 'SHY', tier: 'MACRO_HEDGE', theme: '1-3Y US Treasury Volatility Buffer (Phase 2B Reserve)', cadence: 'weekly', weight: 0.1136, price: 81.5 },
  ];

  const holdings = holdingsSpec.map((item) => {
    const allocatedUsd = Math.round(capitalUsd * item.weight);
    return {
      ticker: item.ticker,
      tier: item.tier,
      theme: item.theme,
      cadence: item.cadence,
      regimeAdjustedWeight: item.weight,
      allocatedUsd,
      lastPrice: item.price,
      estShares: Number((allocatedUsd / item.price).toFixed(2)),
    };
  });

  return {
    engine: 'frontier-alpha-darwin-v1',
    asOfDate: '2026-12-15',
    dataSource: 'live_market_data',
    capitalUsd,
    regime: {
      q90SpyAbsReturn: 0.01218,
      q90VixAbsReturn: 0.098,
      currentHarVolPct: 23.08,
      currentBurstinessBn: 0.3065,
      shockDensity21d: 0.381,
      recentShockCount126d: 22,
      status: 'DEFENSIVE_HAIRCUT',
      grossEquityScale: 0.6,
      defensiveReserveScale: 0.4,
      defensiveGoldShare: 0.716,
      defensiveTbillShare: 0.284,
      observations: 364,
    },
    crowding: {
      threshold: 0.75,
      r0: 0,
      crowdedPairs: [],
    },
    falsificationSummary: {
      verdict: 'DEAD_SALMON_BLOCKED',
      alpha: 0.05,
      decoyPassed: false,
      passedFactors: [],
      quarantinedCrowdedFactors: [],
      crowdingR0Before: 0,
      crowdingR0After: 0,
    },
    holdings,
    paperOrderPreview: holdings.map((h) => ({
      symbol: h.ticker,
      side: 'buy',
      notionalUsd: h.allocatedUsd,
      estShares: h.estShares ?? null,
      targetWeight: h.regimeAdjustedWeight,
      dryRun: true,
    })),
  };
}

describe('DarwinImmunePanel', () => {
  const fetchMock = vi.fn();
  const writeTextMock = vi.fn();

  beforeEach(() => {
    fetchMock.mockReset();
    writeTextMock.mockReset();
    writeTextMock.mockResolvedValue(undefined);

    vi.stubGlobal('fetch', fetchMock);
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText: writeTextMock },
    });

    fetchMock.mockImplementation((input: RequestInfo | URL, init?: RequestInit) => {
      const url = typeof input === 'string' ? input : input.toString();

      if (url.startsWith('/api/v1/darwin/regime')) {
        const parsed = new URL(url, 'http://localhost');
        const cap = Number(parsed.searchParams.get('capital') ?? 50000);
        return Promise.resolve({
          ok: true,
          status: 200,
          json: async () => ({ success: true, data: makeRegimePayload(cap) }),
        });
      }

      if (url === '/api/v1/darwin/falsify' && init?.method === 'POST') {
        const body = JSON.parse(String(init.body ?? '{}')) as {
          adjustments?: Record<string, number>;
        };
        const keys = Object.keys(body.adjustments ?? {});

        if (keys.includes('power_grid_clone')) {
          return Promise.resolve({
            ok: true,
            status: 200,
            json: async () => ({
              success: true,
              data: {
                alpha: 0.05,
                permutations: 200,
                seed: 42,
                baselineDriftRemoved: 0.126667,
                passedFactors: ['power_grid_lead', 'gold_tail_hedge'],
                rejectedFactors: ['power_grid_clone'],
                quarantinedCrowdedFactors: [
                  {
                    factor: 'power_grid_clone',
                    cloneOf: 'power_grid_lead',
                    correlation: 0.9891,
                  },
                ],
                crowdingR0Before: 1.25,
                crowdingR0After: 0,
                decoyPassed: false,
                verdict: 'VERIFIED',
              },
            }),
          });
        }

        if (keys.includes('gld_monetary_hedge')) {
          return Promise.resolve({
            ok: true,
            status: 200,
            json: async () => ({
              success: true,
              data: {
                alpha: 0.05,
                permutations: 200,
                seed: 42,
                baselineDriftRemoved: 0.123333,
                passedFactors: [
                  'gld_monetary_hedge',
                  'dc_thermal_chokepoint',
                  'optical_switch_ems',
                ],
                rejectedFactors: [],
                quarantinedCrowdedFactors: [],
                crowdingR0Before: 0,
                crowdingR0After: 0,
                decoyPassed: false,
                verdict: 'VERIFIED',
              },
            }),
          });
        }

        return Promise.resolve({
          ok: true,
          status: 200,
          json: async () => ({
            success: true,
            data: {
              alpha: 0.05,
              permutations: 200,
              seed: 42,
              baselineDriftRemoved: -0.0005,
              passedFactors: [],
              rejectedFactors: ['noise_alpha_1', 'noise_alpha_2', 'noise_alpha_3', 'noise_alpha_4'],
              quarantinedCrowdedFactors: [],
              crowdingR0Before: 0,
              crowdingR0After: 0,
              decoyPassed: false,
              verdict: 'DEAD_SALMON_BLOCKED',
            },
          }),
        });
      }

      return Promise.reject(new Error(`Unexpected fetch URL: ${url}`));
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('re-fetches /api/v1/darwin/regime on capital preset switch with AbortController and updates allocations live', async () => {
    render(<DarwinImmunePanel />);

    await waitFor(() => {
      expect(screen.getByTestId('darwin-active-capital')).toHaveTextContent('$50,000');
    });

    expect(fetchMock).toHaveBeenCalledWith(
      '/api/v1/darwin/regime?capital=50000',
      expect.objectContaining({ signal: expect.any(AbortSignal) })
    );

    // Expand blotter to confirm share estimates and dollar allocations update live
    fireEvent.click(screen.getByRole('button', { name: /Dry-Run Paper Rebalance Blotter/i }));
    expect(screen.getByText('$20,200')).toBeInTheDocument();
    expect(screen.getByText('59.56')).toBeInTheDocument();

    // Switch to $100K preset
    fireEvent.click(screen.getByRole('button', { name: '$100K' }));
    await waitFor(() => {
      expect(screen.getByTestId('darwin-active-capital')).toHaveTextContent('$100,000');
    });
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/v1/darwin/regime?capital=100000',
      expect.objectContaining({ signal: expect.any(AbortSignal) })
    );
    expect(screen.getByText('$40,400')).toBeInTheDocument();
    expect(screen.getByText('119.13')).toBeInTheDocument();

    // Switch to $250K preset
    fireEvent.click(screen.getByRole('button', { name: '$250K' }));
    await waitFor(() => {
      expect(screen.getByTestId('darwin-active-capital')).toHaveTextContent('$250,000');
    });
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/v1/darwin/regime?capital=250000',
      expect.objectContaining({ signal: expect.any(AbortSignal) })
    );
    expect(screen.getByText('$101,000')).toBeInTheDocument();

    // Verify AbortController cleans up in-flight requests on unmount
    const firstSignal = fetchMock.mock.calls[0]?.[1]?.signal as AbortSignal;
    expect(firstSignal.aborted).toBe(true);
  });

  it('renders Phase 2B dual-metric SVG gauge, regime badge, effective bets, and gross equity bar', async () => {
    render(<DarwinImmunePanel />);

    await waitFor(() => {
      expect(screen.getByTestId('phase2b-svg-gauge')).toBeInTheDocument();
    });

    const svg = screen.getByTestId('phase2b-svg-gauge');
    expect(svg.tagName.toLowerCase()).toBe('svg');
    expect(svg.textContent).toContain('23.08%');
    expect(svg.textContent).toContain('+0.3065');
    expect(svg.textContent).toContain('q90');

    expect(screen.getByTestId('darwin-regime-badge')).toHaveTextContent('DEFENSIVE_HAIRCUT');
    expect(screen.getByText('2.82')).toBeInTheDocument();
    expect(screen.getByText(/vs 1\.74 baseline/i)).toBeInTheDocument();

    const exposureBar = screen.getByRole('progressbar', { name: /Target gross equity exposure/i });
    expect(exposureBar).toHaveAttribute('aria-valuenow', '60');
  });

  it('runs live BH-FDR + Crowding R0 falsification presets via POST /api/v1/darwin/falsify', async () => {
    render(<DarwinImmunePanel />);

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /Run Falsification Gate/i })).toBeInTheDocument();
    });

    // Run default Crowded Clone preset (R0=1.25 -> 0)
    fireEvent.click(screen.getByRole('button', { name: /Run Falsification Gate/i }));

    await waitFor(() => {
      const telemetry = screen.getByTestId('falsification-telemetry');
      expect(telemetry).toHaveTextContent('VERIFIED');
      expect(telemetry).toHaveTextContent('2 passed / 1 rejected');
      expect(telemetry).toHaveTextContent('decoyPassed: false');
      expect(telemetry).toHaveTextContent('R0 1.25 -> 0.00');
    });

    expect(screen.getByText(/QUARANTINED: power_grid_clone/i)).toBeInTheDocument();

    // Switch to Dead-Salmon Noise preset and run
    fireEvent.click(screen.getByRole('button', { name: 'Dead-Salmon Noise' }));
    fireEvent.click(screen.getByRole('button', { name: /Run Falsification Gate/i }));

    await waitFor(() => {
      const telemetry = screen.getByTestId('falsification-telemetry');
      expect(telemetry).toHaveTextContent('DEAD_SALMON_BLOCKED');
      expect(telemetry).toHaveTextContent('0 passed / 4 rejected');
      expect(telemetry).toHaveTextContent('decoyPassed: false');
    });

    // Switch to Orthogonal Alpha preset and run
    fireEvent.click(screen.getByRole('button', { name: 'Orthogonal Alpha' }));
    fireEvent.click(screen.getByRole('button', { name: /Run Falsification Gate/i }));

    await waitFor(() => {
      const telemetry = screen.getByTestId('falsification-telemetry');
      expect(telemetry).toHaveTextContent('VERIFIED');
      expect(telemetry).toHaveTextContent('3 passed / 0 rejected');
      expect(telemetry).toHaveTextContent('R0 0.00 -> 0.00');
    });

    const postCalls = fetchMock.mock.calls.filter(
      ([url, init]) => url === '/api/v1/darwin/falsify' && init?.method === 'POST'
    );
    expect(postCalls).toHaveLength(3);
  });

  it('toggles collapsible dry-run rebalance blotter, copies dryRun:true JSON, and links to darwin.metaventionsai.com', async () => {
    render(<DarwinImmunePanel />);

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /Dry-Run Paper Rebalance Blotter/i })).toBeInTheDocument();
    });

    const toggleBtn = screen.getByRole('button', { name: /Dry-Run Paper Rebalance Blotter/i });
    expect(toggleBtn).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByRole('table')).not.toBeInTheDocument();

    // Expand blotter
    fireEvent.click(toggleBtn);
    expect(toggleBtn).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByRole('table')).toBeInTheDocument();

    // Check 9 chokepoint tickers + spot/dollars/shares + dryRun:true notice
    for (const ticker of ['GLD', 'XLU', 'XLE', 'FIX', 'CLS', 'VRT', 'EQT', 'BE', 'KTOS']) {
      expect(screen.getByText(ticker)).toBeInTheDocument();
    }
    expect(screen.getByText(/Zero live brokerage orders are transmitted/i)).toBeInTheDocument();

    // Copy Rebalance JSON
    fireEvent.click(screen.getByRole('button', { name: /Copy Rebalance JSON/i }));
    await waitFor(() => {
      expect(writeTextMock).toHaveBeenCalledTimes(1);
    });
    const copiedPayload = JSON.parse(writeTextMock.mock.calls[0][0] as string) as {
      dryRun: boolean;
      capitalUsd: number;
      orders: Array<{ dryRun: boolean; symbol: string }>;
    };
    expect(copiedPayload.dryRun).toBe(true);
    expect(copiedPayload.capitalUsd).toBe(50000);
    expect(copiedPayload.orders.every((o) => o.dryRun === true)).toBe(true);

    // Check external link to darwin.metaventionsai.com
    const darwinLinks = screen
      .getAllByRole('link')
      .filter((el) => el.getAttribute('href') === 'https://darwin.metaventionsai.com');
    expect(darwinLinks.length).toBeGreaterThanOrEqual(1);

    // Collapse blotter again
    fireEvent.click(toggleBtn);
    expect(toggleBtn).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
  });

  it('contains zero em dashes in source and rendered UI', async () => {
    expect(darwinPanelSource).not.toContain('\u2014');

    const { container } = render(<DarwinImmunePanel />);
    await waitFor(() => {
      expect(screen.getByTestId('phase2b-svg-gauge')).toBeInTheDocument();
    });
    fireEvent.click(screen.getByRole('button', { name: /Dry-Run Paper Rebalance Blotter/i }));
    expect(container.textContent ?? '').not.toContain('\u2014');
  });
});
