import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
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

      if (url.startsWith('/api/v1/darwin/polytope')) {
        const parsed = new URL(url, 'http://localhost');
        const cap = Number(parsed.searchParams.get('capital') ?? 50000);
        return Promise.resolve({
          ok: true,
          status: 200,
          json: async () => ({
            success: true,
            data: {
              engine: 'frontier-alpha-polytope-oracle-v2',
              dryRun: true,
              source: 'live_prediction_markets',
              capitalUsd: cap,
              venues: {
                polymarket: { live: true, count: 40 },
                kalshi: { live: true, count: 40 },
              },
              matchedLiveNodeCount: 2,
              violationsBefore: 3,
              violationsAfter: 0,
              coherenceEdgeBps: 3340,
              crowdingR0Before: 0.3333,
              crowdingR0After: 0,
              verdict: 'ARBITRAGE_OPPORTUNITY_DRY_RUN',
              seal: {
                receiptId: 'polytope-9f8e7d6c-1111',
                payloadHash: 'abc123def456',
                signature: 'sigBase64Polytope==',
                publicKey: 'pubKeyBase64==',
                sealedAt: '2026-12-17T00:00:00.000Z',
                algorithm: 'Ed25519',
              },
            },
          }),
        });
      }

      if (url === '/api/v1/darwin/premortem' && init?.method === 'POST') {
        return Promise.resolve({
          ok: true,
          status: 200,
          json: async () => ({
            success: true,
            data: {
              engine: 'frontier-alpha-darwin-thymus-v2',
              dryRun: true,
              actionId: 'demo-chokepoint-rebalance-01',
              epitopeKey: 'portfolio::rebalance::crowded_clone',
              verdict: 'COMMIT_ALLOWED',
              sImmune: 0.724418,
              dKlUnseen: 0,
              cepAudit: {
                status: 'CERTIFIED',
                cepViolation: false,
              },
              seal: {
                receiptId: 'premortem-1a2b3c4d-2222',
                payloadHash: 'fed789cba012',
                signature: 'sigBase64PreMortem==',
                publicKey: 'pubKeyBase64==',
                sealedAt: '2026-12-17T00:00:00.000Z',
                algorithm: 'Ed25519',
              },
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

  it('re-fetches /api/v1/darwin/regime on capital preset switch with AbortController and updates allocations and haircut delta live', async () => {
    render(<DarwinImmunePanel />);

    await waitFor(() => {
      expect(screen.getByTestId('darwin-active-capital')).toHaveTextContent('$50,000');
    });

    // Plain-English regime verdict + haircut protection delta at $50K (40% = $20,000; 71.6% GLD = $14,320; 28.4% SHY = $5,680)
    expect(screen.getByTestId('darwin-plain-verdict')).toHaveTextContent(/defensive haircut/i);
    expect(screen.getByTestId('darwin-plain-verdict')).toHaveTextContent(/dryRun: true/i);
    const deltaChip = screen.getByTestId('haircut-protection-delta');
    expect(deltaChip).toHaveTextContent('$20,000 shifted to GLD/SHY');
    expect(deltaChip).toHaveTextContent('+$14,320 GLD / +$5,680 SHY at $50,000');

    expect(fetchMock).toHaveBeenCalledWith(
      '/api/v1/darwin/regime?capital=50000',
      expect.objectContaining({ signal: expect.any(AbortSignal) })
    );

    // Expand blotter to confirm share estimates and dollar allocations update live
    fireEvent.click(screen.getByRole('button', { name: /Dry-Run Paper Rebalance Blotter/i }));
    expect(screen.getByText('$20,200')).toBeInTheDocument();
    expect(screen.getByText('59.56')).toBeInTheDocument();

    // Switch to $100K preset -> delta doubles to $40,000 (+$28,640 GLD / +$11,360 SHY)
    fireEvent.click(screen.getByRole('button', { name: '$100K' }));
    await waitFor(() => {
      expect(screen.getByTestId('darwin-active-capital')).toHaveTextContent('$100,000');
    });
    expect(screen.getByTestId('haircut-protection-delta')).toHaveTextContent(
      '$40,000 shifted to GLD/SHY'
    );
    expect(screen.getByTestId('haircut-protection-delta')).toHaveTextContent(
      '+$28,640 GLD / +$11,360 SHY at $100,000'
    );
    expect(screen.getByText('$40,400')).toBeInTheDocument();
    expect(screen.getByText('119.13')).toBeInTheDocument();

    // Switch to $250K preset -> delta scales to $100,000 (+$71,600 GLD / +$28,400 SHY)
    fireEvent.click(screen.getByRole('button', { name: '$250K' }));
    await waitFor(() => {
      expect(screen.getByTestId('darwin-active-capital')).toHaveTextContent('$250,000');
    });
    expect(screen.getByTestId('haircut-protection-delta')).toHaveTextContent(
      '$100,000 shifted to GLD/SHY'
    );
    expect(screen.getByText('$101,000')).toBeInTheDocument();

    // Switch to $25K preset -> delta scales to $10,000
    fireEvent.click(screen.getByRole('button', { name: '$25K' }));
    await waitFor(() => {
      expect(screen.getByTestId('darwin-active-capital')).toHaveTextContent('$25,000');
    });
    expect(screen.getByTestId('haircut-protection-delta')).toHaveTextContent(
      '$10,000 shifted to GLD/SHY'
    );

    const firstSignal = fetchMock.mock.calls[0]?.[1]?.signal as AbortSignal;
    expect(firstSignal.aborted).toBe(true);
  });

  it('renders accessible inline glossary tooltips with aria-expanded and Escape dismissal', async () => {
    render(<DarwinImmunePanel />);

    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'HAR-RV' })).toBeInTheDocument();
    });

    const harBtn = screen.getByRole('button', { name: 'HAR-RV' });
    const bnBtn = screen.getByRole('button', { name: 'Kim-Jo B_n' });
    const fdrBtn = screen.getByRole('button', { name: 'BH-FDR' });
    const r0Btn = screen.getByRole('button', { name: 'Crowding R0=0' });

    expect(harBtn).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();

    // Open HAR-RV glossary popover
    fireEvent.click(harBtn);
    expect(harBtn).toHaveAttribute('aria-expanded', 'true');
    const harTooltip = screen.getByRole('tooltip');
    expect(harTooltip).toHaveTextContent(/Heterogeneous Autoregressive Realized Volatility/i);
    expect(harBtn).toHaveAttribute('aria-describedby', harTooltip.id);

    // Switching to Kim-Jo B_n closes HAR-RV and opens Kim-Jo B_n
    fireEvent.click(bnBtn);
    expect(harBtn).toHaveAttribute('aria-expanded', 'false');
    expect(bnBtn).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByRole('tooltip')).toHaveTextContent(/point-process burstiness/i);

    // Check BH-FDR and Crowding R0=0 tooltips
    fireEvent.click(fdrBtn);
    expect(screen.getByRole('tooltip')).toHaveTextContent(/Benjamini-Hochberg/i);
    fireEvent.click(r0Btn);
    expect(screen.getByRole('tooltip')).toHaveTextContent(/Greedy quarantine isolates weaker clones/i);

    // Pressing Escape dismisses active popover cleanly
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(r0Btn).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();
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

  it('runs live BH-FDR + Crowding R0 presets, renders plain-English summary, and emits aria-live toast', async () => {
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

    const plainSummary = screen.getByTestId('falsification-plain-summary');
    expect(plainSummary).toHaveTextContent(/2 of 3 orthogonal signals survived BH-FDR gating/i);
    expect(plainSummary).toHaveTextContent(/1 synthetic Dead-Salmon decoy blocked/i);
    expect(plainSummary).toHaveTextContent(/driving residual R0 from 1\.25 to 0\.00/i);

    const toast = screen.getByTestId('darwin-inline-toast');
    expect(toast).toHaveTextContent(/Falsification complete \(Crowded Clone R0=1\.25 -> 0\): VERIFIED/i);

    expect(screen.getByText(/QUARANTINED: power_grid_clone/i)).toBeInTheDocument();

    // Switch to Dead-Salmon Noise preset and run
    fireEvent.click(screen.getByRole('button', { name: 'Dead-Salmon Noise' }));
    fireEvent.click(screen.getByRole('button', { name: /Run Falsification Gate/i }));

    await waitFor(() => {
      const telemetry = screen.getByTestId('falsification-telemetry');
      expect(telemetry).toHaveTextContent('DEAD_SALMON_BLOCKED');
      expect(telemetry).toHaveTextContent('0 passed / 4 rejected');
    });
    expect(screen.getByTestId('falsification-plain-summary')).toHaveTextContent(
      /0 of 4 candidate signals survived BH-FDR gating/i
    );

    // Switch to Orthogonal Alpha preset and run
    fireEvent.click(screen.getByRole('button', { name: 'Orthogonal Alpha' }));
    fireEvent.click(screen.getByRole('button', { name: /Run Falsification Gate/i }));

    await waitFor(() => {
      const telemetry = screen.getByTestId('falsification-telemetry');
      expect(telemetry).toHaveTextContent('VERIFIED');
      expect(telemetry).toHaveTextContent('3 passed / 0 rejected');
      expect(telemetry).toHaveTextContent('R0 0.00 -> 0.00');
    });
    expect(screen.getByTestId('falsification-plain-summary')).toHaveTextContent(
      /3 of 3 orthogonal signals survived BH-FDR gating/i
    );

    const postCalls = fetchMock.mock.calls.filter(
      ([url, init]) => url === '/api/v1/darwin/falsify' && init?.method === 'POST'
    );
    expect(postCalls).toHaveLength(3);
  });

  it('supports sleeve filtering, column sorting, tabular nowrap cells, Copy JSON toast, and darwin.metaventionsai.com link', async () => {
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
    const table = screen.getByRole('table');

    const getVisibleRowTickers = () => {
      const rows = within(table).getAllByTestId(/^blotter-row-/);
      return rows.map((row) => row.getAttribute('data-testid')?.replace('blotter-row-', ''));
    };

    // Default sort is Weight % descending -> GLD first (40.4%), SHY second (11.4%), KTOS last (2.9%)
    expect(getVisibleRowTickers()[0]).toBe('GLD');
    expect(getVisibleRowTickers()[1]).toBe('SHY');
    expect(getVisibleRowTickers()[9]).toBe('KTOS');

    // Verify whitespace-nowrap tabular-nums on numeric cells
    const gldRow = within(table).getByTestId('blotter-row-GLD');
    const gldCells = within(gldRow).getAllByRole('cell');
    expect(gldCells[2].className).toContain('whitespace-nowrap');
    expect(gldCells[2].className).toContain('tabular-nums');
    expect(gldCells[3].className).toContain('whitespace-nowrap');
    expect(gldCells[4].className).toContain('whitespace-nowrap');
    expect(gldCells[5].className).toContain('whitespace-nowrap');

    // Filter to Core Equity (6 rows: FIX, CLS, VRT, EQT, BE, KTOS)
    fireEvent.click(screen.getByRole('button', { name: /Core Equity \(6\)/i }));
    expect(getVisibleRowTickers()).toEqual(['FIX', 'CLS', 'VRT', 'EQT', 'BE', 'KTOS']);

    // Filter to Defensive Reserve (4 rows: GLD, SHY, XLU, XLE)
    fireEvent.click(screen.getByRole('button', { name: /Defensive Reserve \(4\)/i }));
    expect(getVisibleRowTickers()).toEqual(['GLD', 'SHY', 'XLU', 'XLE']);

    // Sort by Ticker ascending (GLD, SHY, XLE, XLU) then descending (XLU, XLE, SHY, GLD)
    const tickerSortBtn = within(table).getByRole('button', { name: /Ticker/i });
    fireEvent.click(tickerSortBtn);
    expect(getVisibleRowTickers()).toEqual(['GLD', 'SHY', 'XLE', 'XLU']);
    fireEvent.click(tickerSortBtn);
    expect(getVisibleRowTickers()).toEqual(['XLU', 'XLE', 'SHY', 'GLD']);

    // Sort by Target USD descending (GLD $20,200 first) then ascending (XLE $4,110 first)
    const usdSortBtn = within(table).getByRole('button', { name: /Target USD/i });
    fireEvent.click(usdSortBtn);
    expect(getVisibleRowTickers()).toEqual(['GLD', 'SHY', 'XLU', 'XLE']);
    fireEvent.click(usdSortBtn);
    expect(getVisibleRowTickers()).toEqual(['XLE', 'XLU', 'SHY', 'GLD']);

    // Reset filter to All (10)
    fireEvent.click(screen.getByRole('button', { name: /All \(10\)/i }));
    expect(getVisibleRowTickers()).toHaveLength(10);

    // Copy Rebalance JSON + verify aria-live toast confirmation
    fireEvent.click(screen.getByRole('button', { name: /Copy Rebalance JSON/i }));
    await waitFor(() => {
      expect(writeTextMock).toHaveBeenCalledTimes(1);
    });
    expect(screen.getByTestId('darwin-inline-toast')).toHaveTextContent(
      /Copied dryRun:true Rebalance JSON \(10 positions, \$50,000\)/i
    );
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

  it('renders PreMortem & Polytope Seal status strip, runs both live sealed actions, and links to darwin.metaventionsai.com/#frontier-v2', async () => {
    render(<DarwinImmunePanel />);

    await waitFor(() => {
      expect(screen.getByTestId('premortem-polytope-seal-strip')).toBeInTheDocument();
    });

    const frontierV2Link = screen.getByRole('link', { name: /Open Frontier v2 Lab/i });
    expect(frontierV2Link).toHaveAttribute(
      'href',
      'https://darwin.metaventionsai.com/#frontier-v2'
    );

    fireEvent.click(screen.getByRole('button', { name: /Scan Live Polytope/i }));
    await waitFor(() => {
      const card = screen.getByTestId('polytope-seal-card');
      expect(card).toHaveTextContent('PM live 40');
      expect(card).toHaveTextContent('Kalshi live 40');
      expect(card).toHaveTextContent('Breaches 3 -> 0 (3340 bps)');
      expect(card).toHaveTextContent('Ed25519 polytope');
    });

    fireEvent.click(screen.getByRole('button', { name: /Run PreMortem Seal/i }));
    await waitFor(() => {
      const card = screen.getByTestId('premortem-seal-card');
      expect(card).toHaveTextContent('COMMIT_ALLOWED');
      expect(card).toHaveTextContent('S_immune +0.724');
      expect(card).toHaveTextContent('CEP CERTIFIED');
      expect(card).toHaveTextContent('Ed25519 premorte');
    });
  });

  it('contains zero em dashes in source and rendered UI', async () => {
    expect(darwinPanelSource).not.toContain('\u2014');

    const { container } = render(<DarwinImmunePanel />);
    await waitFor(() => {
      expect(screen.getByTestId('phase2b-svg-gauge')).toBeInTheDocument();
    });
    fireEvent.click(screen.getByRole('button', { name: 'HAR-RV' }));
    fireEvent.click(screen.getByRole('button', { name: /Dry-Run Paper Rebalance Blotter/i }));
    expect(container.textContent ?? '').not.toContain('\u2014');
  });
});
