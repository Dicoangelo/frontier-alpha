import { describe, it, expect, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { WeightAllocation } from './WeightAllocation';
import { PositionList } from './PositionList';

vi.mock('@/stores/themeStore', () => ({
  useThemeStore: (selector: (s: { resolved: string }) => unknown) =>
    selector({ resolved: 'dark' }),
}));

vi.mock('@/api/quotes', () => ({
  quotesApi: {
    getHistoricalPrices: vi.fn(() => Promise.resolve(null)),
  },
}));

const SAMPLE_POSITIONS = [
  { symbol: 'NVDA', shares: 50, weight: 0.3, costBasis: 450, currentPrice: 520, unrealizedPnL: 3500 },
  { symbol: 'AAPL', shares: 100, weight: 0.23, costBasis: 175, currentPrice: 195, unrealizedPnL: 2000 },
  { symbol: 'MSFT', shares: 30, weight: 0.15, costBasis: 380, currentPrice: 415, unrealizedPnL: 1050 },
  { symbol: 'AMZN', shares: 40, weight: 0.1, costBasis: 180, currentPrice: 205, unrealizedPnL: 1000 },
  { symbol: 'GOOGL', shares: 25, weight: 0.05, costBasis: 140, currentPrice: 165, unrealizedPnL: 625 },
];

describe('WeightAllocation consistency and legend', () => {
  it('renders exact dollar total matching holdings + cash and full untruncated tickers', () => {
    // 26000 + 19500 + 12450 + 8200 + 4125 + 15000 = 85275
    render(
      <WeightAllocation
        positions={SAMPLE_POSITIONS}
        totalValue={125000}
        cash={15000}
      />
    );

    expect(screen.getByText('$85,275')).toBeInTheDocument();
    expect(screen.queryByText('$125k')).not.toBeInTheDocument();

    for (const ticker of ['NVDA', 'AAPL', 'MSFT', 'AMZN', 'GOOGL', 'CASH']) {
      expect(screen.getByText(ticker)).toBeInTheDocument();
    }
  });

  it('updates center value when live prices change instead of staying frozen', async () => {
    const { rerender } = render(
      <WeightAllocation
        positions={SAMPLE_POSITIONS}
        totalValue={85275}
        cash={15000}
      />
    );
    expect(screen.getByText('$85,275')).toBeInTheDocument();

    const updatedPositions = SAMPLE_POSITIONS.map((p) =>
      p.symbol === 'NVDA' ? { ...p, currentPrice: 555.28 } : p
    );
    // +50 * (555.28 - 520) = +1764 => 87,039
    rerender(
      <WeightAllocation
        positions={updatedPositions}
        totalValue={87039}
        cash={15000}
      />
    );

    await waitFor(
      () => {
        expect(screen.getByText('$87,039')).toBeInTheDocument();
      },
      { timeout: 2000 }
    );
  });
});

describe('PositionList compact mode', () => {
  it('renders the 4 compact columns without clipping tickers', () => {
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={qc}>
        <PositionList positions={SAMPLE_POSITIONS} compact />
      </QueryClientProvider>
    );

    const table = screen.getByRole('table');
    const headers = within(table).getAllByRole('columnheader');
    expect(headers).toHaveLength(4);
    expect(headers.map((h) => h.textContent?.replace(/[↕↑↓]/g, '').trim())).toEqual([
      'Symbol',
      'Shares',
      'Price',
      'Weight',
    ]);
    expect(within(table).getByText('$520.00')).toBeInTheDocument();
    expect(within(table).getByText('AAPL')).toBeInTheDocument();
  });
});
