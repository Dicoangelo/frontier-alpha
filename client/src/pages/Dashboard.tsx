import { useEffect, useState, useCallback } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { Plus, Zap, ArrowRightLeft } from 'lucide-react';
import { useQuotes } from '@/hooks/useQuotes';
import { useAuthStore } from '@/stores/authStore';
import { supabase } from '@/lib/supabase';
import { PortfolioOverview } from '@/components/portfolio/PortfolioOverview';
import { PositionList } from '@/components/portfolio/PositionList';
import { FactorExposures } from '@/components/factors/FactorExposures';
import { RiskMetrics } from '@/components/risk/RiskMetrics';
import { CognitiveInsight } from '@/components/explainer/CognitiveInsight';
import { FactorDeltas } from '@/components/explainer/FactorDeltas';
import { EquityCurve } from '@/components/charts/EquityCurve';
import { WeightAllocation } from '@/components/portfolio/WeightAllocation';
import { SkeletonDashboard } from '@/components/shared/Skeleton';
import { EmptyPortfolio, DataLoadError } from '@/components/shared/EmptyState';
import { PullToRefresh } from '@/components/shared/PullToRefresh';
import { MarketStatusStrip } from '@/components/dashboard/MarketStatusStrip';
import { DashZone } from '@/components/dashboard/DashZone';
import { BoundaryCoreRadarStrip } from '@/components/dashboard/BoundaryCoreRadarStrip';
import { getDisplayName } from '@/lib/getDisplayName';
import { type DataSource, EMPTY, wrapReal } from '@/lib/dataSource';
import { DEMO_HOLDINGS, DEMO_CASH, DEMO_FACTORS } from '@/lib/demoFixtures';
import { aggregatePortfolioFactors } from '@/lib/aggregateFactors';
import { useFeedStatus } from '@/hooks/useFeedStatus';

// Types
interface Position {
  symbol: string;
  shares: number;
  weight: number;
  costBasis: number;
  currentPrice: number;
  unrealizedPnL: number;
}

interface Portfolio {
  id: string;
  name: string;
  positions: Position[];
  cash: number;
  totalValue: number;
  currency: string;
}

interface FactorExposure {
  factor: string;
  exposure: number;
  tStat: number;
  confidence: number;
  contribution: number;
}

interface RiskMetricsData {
  sharpeRatio: number;
  volatility: number;
  maxDrawdown: number;
  beta: number;
  var95: number;
  cvar95: number;
}

// Default empty state
const EMPTY_PORTFOLIO: Portfolio = {
  id: '',
  name: 'Loading...',
  positions: [],
  cash: 0,
  totalValue: 0,
  currency: 'USD',
};

const EMPTY_FACTORS: FactorExposure[] = [];

// EMPTY_METRICS removed v1.3.2: calculateMetrics() now returns null when
// data is too sparse, and the caller wraps in EMPTY (DataSource discriminated
// union) instead of seeding zeros that looked real to the user.

// Greeting based on time of day
function getGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

// API functions
//
// v1.3.0: previously read `localStorage.getItem('supabase_token')` which is
// the wrong key. Supabase JS stores the token under `sb-{projectRef}-auth-token`.
// Also gates unauthenticated visitors directly to paper-demo holdings so guest
// loads never fire a doomed 401 request to `/api/v1/portfolio`.
async function fetchPortfolio(): Promise<Portfolio | null> {
  const session = useAuthStore.getState().session;
  if (!session?.access_token) {
    return getDemoPortfolio();
  }

  let signedIn = true;
  try {
    const { data: sessionData } = await supabase.auth.getSession();
    const token = sessionData.session?.access_token ?? session.access_token;
    signedIn = Boolean(token);
    if (!token) {
      return getDemoPortfolio();
    }
    const response = await fetch('/api/v1/portfolio', {
      headers: {
        'Authorization': `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
    });

    if (!response.ok) {
      if (response.status === 401) {
        return null;
      }
      throw new Error(`Portfolio fetch failed: ${response.status}`);
    }

    const json = await response.json();
    // Server returns { success, data: { positions, cash, totalValue, ... }, meta }.
    // Unwrap the envelope with fallbacks for legacy shapes.
    return (json.data || json.portfolio || json) as Portfolio;
  } catch (error) {
    console.error('Failed to fetch portfolio:', error);
    // A signed-in user whose fetch failed (404 on a fresh account, 5xx, network)
    // must never see demo fixture holdings under a LIVE badge. Return null so
    // the caller renders the honest empty state.
    return signedIn ? null : getDemoPortfolio();
  }
}

async function fetchFactors(symbols: string[]): Promise<FactorExposure[]> {
  if (symbols.length === 0) return [];

  try {
    const response = await fetch(`/api/v1/portfolio/factors/${symbols.join(',')}`);
    if (!response.ok) {
      throw new Error(`Factor fetch failed: ${response.status}`);
    }

    const json: unknown = await response.json();

    // The server wraps the per-symbol map in { success, data }. Indexing the
    // envelope by symbol (the previous code) silently yielded nothing, which
    // blanked Factor Exposures, Risk Metrics and the AI Insight for every
    // visitor. `aggregatePortfolioFactors` unwraps and folds to a portfolio-
    // level top-10 (average across holdings, ranked by |exposure|).
    return aggregatePortfolioFactors(json, symbols);
  } catch (error) {
    console.error('Failed to fetch factors:', error);
    // Demo factors are for the anonymous preview only. A signed-in user whose
    // factor fetch failed gets an honest empty card, never fixture numbers.
    return useAuthStore.getState().session ? [] : getDemoFactors();
  }
}

/**
 * Compute Risk Metrics, or `null` when factor data is too sparse to derive
 * an honest answer. v1.3.2: previously fell back to vol=0.18 / beta=1.0
 * defaults when factors were missing, which surfaced "Sharpe 0.28 ·
 * Drawdown -27%" looking like real numbers for a fresh single-position
 * account whose factors hadn't been computed yet. Now the caller wraps the
 * result in `EMPTY` instead, and the RiskMetrics component shows its
 * insufficient-data placeholder.
 */
function calculateMetrics(portfolio: Portfolio, factors: FactorExposure[]): RiskMetricsData | null {
  // Calculate metrics from portfolio and factors
  const positions = portfolio.positions;

  if (positions.length === 0) {
    return null;
  }

  // Need both market AND volatility factors to compute honest metrics.
  // Without them we would be inventing values, so show the empty state instead.
  const marketFactor = factors.find(f => f.factor === 'market');
  const volFactor = factors.find(f => f.factor === 'volatility');
  if (!marketFactor || !volFactor) {
    return null;
  }

  const beta = marketFactor.exposure;
  const volatility = volFactor.contribution;

  // Sharpe ratio estimate
  const expectedReturn = 0.10 + (beta - 1) * 0.05;  // Simple CAPM estimate
  const riskFreeRate = 0.05;  // 5% risk-free
  const sharpeRatio = volatility > 0 ? (expectedReturn - riskFreeRate) / volatility : 0;

  // VaR and CVaR (95%)
  const var95 = volatility * 1.645 / Math.sqrt(252);  // Daily VaR
  const cvar95 = volatility * 2.063 / Math.sqrt(252);  // Daily CVaR (assuming normal)

  // Max drawdown estimate from volatility
  const maxDrawdown = -Math.min(0.5, volatility * 1.5);

  return {
    sharpeRatio: Math.round(sharpeRatio * 100) / 100,
    volatility: Math.round(volatility * 1000) / 1000,
    maxDrawdown: Math.round(maxDrawdown * 1000) / 1000,
    beta: Math.round(beta * 100) / 100,
    var95: Math.round(var95 * 10000) / 10000,
    cvar95: Math.round(cvar95 * 10000) / 10000,
  };
}

// Generate cognitive insight from factors
function generateInsight(factors: FactorExposure[]): string {
  if (factors.length === 0) {
    return 'Connect your portfolio to see factor analysis and insights.';
  }

  const insights: string[] = [];

  // Find dominant factors
  const topFactor = factors[0];
  if (topFactor) {
    const direction = topFactor.exposure > 0 ? 'positive' : 'negative';
    insights.push(
      `Your portfolio has ${direction} ${topFactor.factor.replace('_', ' ')} exposure (${topFactor.exposure.toFixed(2)}).`
    );
  }

  // Momentum insight
  const momentum = factors.find(f => f.factor.includes('momentum'));
  if (momentum && Math.abs(momentum.exposure) > 0.5) {
    insights.push(
      momentum.exposure > 0
        ? 'Strong momentum exposure performs well in trending markets but may underperform during reversals.'
        : 'Negative momentum exposure suggests contrarian positioning.'
    );
  }

  // Quality insight
  const quality = factors.find(f => ['roe', 'roa', 'gross_margin'].includes(f.factor));
  if (quality && quality.exposure > 0.5) {
    insights.push('High quality exposure provides downside protection during market stress.');
  }

  // Sector concentration
  const sectorFactors = factors.filter(f => f.factor.startsWith('sector_') && f.exposure > 0.5);
  if (sectorFactors.length === 1) {
    const sector = sectorFactors[0].factor.replace('sector_', '').replace('_', ' ');
    insights.push(`Consider diversifying beyond ${sector} to reduce sector concentration.`);
  }

  return insights.slice(0, 3).join(' ');
}

// Demo data for unauthenticated users, sourced from the shared golden-state
// fixtures with totalValue and weights strictly derived from holdings + cash
// so Portfolio Overview, Weight Allocation, and Holdings always match to the dollar.
function computePortfolioTotals(positions: Position[], cash: number): {
  positions: Position[];
  totalValue: number;
} {
  const safeCash = Math.max(0, cash);
  const positionsTotal = positions.reduce((sum, p) => sum + p.shares * p.currentPrice, 0);
  const totalValue = positionsTotal + safeCash;
  const normalizedPositions = positions.map((p) => ({
    ...p,
    weight: totalValue > 0 ? (p.shares * p.currentPrice) / totalValue : 0,
  }));
  return { positions: normalizedPositions, totalValue };
}

function getDemoPortfolio(): Portfolio {
  const { positions, totalValue } = computePortfolioTotals(
    DEMO_HOLDINGS.map((h) => ({ ...h })),
    DEMO_CASH
  );
  return {
    id: 'demo',
    name: 'Demo Portfolio',
    positions,
    cash: DEMO_CASH,
    totalValue,
    currency: 'USD',
  };
}

function getDemoFactors(): FactorExposure[] {
  return DEMO_FACTORS.map((f) => ({ ...f }));
}

// Quick action pill component
function QuickAction({ to, icon, label }: { to: string; icon: React.ReactNode; label: string }) {
  return (
    <Link
      to={to}
      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium
        bg-[var(--color-bg-tertiary)] text-[var(--color-text-secondary)]
        border border-[var(--color-border-light)]
        hover:border-[var(--color-accent)] hover:text-[var(--color-accent-text)]
        transition-[border-color,color,background-color] duration-200 animate-press"
    >
      {icon}
      {label}
    </Link>
  );
}

export function Dashboard() {
  const navigate = useNavigate();
  const user = useAuthStore((s) => s.user);
  const session = useAuthStore((s) => s.session);
  const [portfolio, setPortfolio] = useState<Portfolio>(EMPTY_PORTFOLIO);
  const [factors, setFactors] = useState<FactorExposure[]>(EMPTY_FACTORS);
  const [metrics, setMetrics] = useState<DataSource<RiskMetricsData>>(EMPTY);
  const [insight, setInsight] = useState<string>('Loading portfolio data...');
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [contentVisible, setContentVisible] = useState(false);

  // Real-time quote streaming via useQuotes hook
  const symbols = portfolio.positions.map(p => p.symbol);
  const { quotes, isConnected, lastUpdate } = useQuotes(symbols);
  const feed = useFeedStatus();

  // Fetch portfolio data
  const loadPortfolioData = useCallback(async () => {
    setIsLoading(true);
    setError(null);

    try {
      // Fetch portfolio
      let portfolioData = await fetchPortfolio();
      // v1.3.1: read auth state from authStore (already hydrated via US-003
      // isReady gate before this hook fires).
      const isAuthenticated = Boolean(useAuthStore.getState().session);

      // If empty portfolio, seed from imported_symbols (welcome handoff)
      // or analyze_symbols (raw landing flow). Authenticated users with no
      // positions see the empty state, never synthesized demo numbers.
      // Unauthenticated visitors fall back to the demo portfolio so the
      // dashboard remains a useful preview surface.
      if (!portfolioData || !portfolioData.positions || portfolioData.positions.length === 0) {
        const stored =
          localStorage.getItem('imported_symbols') ||
          localStorage.getItem('analyze_symbols');
        if (stored) {
          try {
            const symbols: string[] = JSON.parse(stored);
            if (Array.isArray(symbols) && symbols.length > 0) {
              const weight = 1 / symbols.length;
              portfolioData = {
                id: 'demo',
                name: 'Demo Portfolio',
                positions: symbols.map(s => ({
                  symbol: s,
                  shares: 100,
                  weight,
                  costBasis: 100,
                  currentPrice: 100,
                  unrealizedPnL: 0,
                })),
                cash: 10000,
                totalValue: symbols.length * 100 * 100 + 10000,
                currency: 'USD',
              };
            }
          } catch { /* ignore parse errors */ }
        }
        if (
          (!portfolioData || portfolioData.positions.length === 0) &&
          !isAuthenticated
        ) {
          portfolioData = getDemoPortfolio();
        }
        if (!portfolioData) {
          portfolioData = {
            ...EMPTY_PORTFOLIO,
            id: 'user',
            name: 'My Portfolio',
          };
        }
      }

      if (portfolioData.positions.length > 0) {
        const normalized = computePortfolioTotals(portfolioData.positions, portfolioData.cash);
        portfolioData = {
          ...portfolioData,
          positions: normalized.positions,
          totalValue: normalized.totalValue,
        };
      }

      setPortfolio(portfolioData);

      // Fetch factors for portfolio symbols
      const symbols = portfolioData.positions.map(p => p.symbol);
      const factorData = await fetchFactors(symbols);
      setFactors(factorData);

      // Calculate metrics: wrap as `empty` when there are no positions
      // OR when factor data is too sparse to derive honest values.
      // calculateMetrics now returns null in both cases (v1.3.2). Otherwise
      // wrap as `real`.
      const metricsData = calculateMetrics(portfolioData, factorData);
      setMetrics(metricsData ? wrapReal(metricsData) : EMPTY);

      // Generate insight
      const insightText = generateInsight(factorData);
      setInsight(insightText);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load portfolio');
      // Demo fallback is for UNAUTHENTICATED preview only. An authenticated
      // user whose portfolio fetch errored must see the honest error/empty state.
      if (useAuthStore.getState().session) {
        setPortfolio({ ...EMPTY_PORTFOLIO, id: 'user', name: 'My Portfolio' });
        setFactors(EMPTY_FACTORS);
      } else {
        setPortfolio(getDemoPortfolio());
        setFactors(getDemoFactors());
      }
      setMetrics(EMPTY);
    } finally {
      setIsLoading(false);
      // Trigger fade-in after a tick to allow DOM paint
      requestAnimationFrame(() => setContentVisible(true));
    }
  }, []);

  // Load portfolio data on mount
  useEffect(() => {
    loadPortfolioData();
  }, [loadPortfolioData]);

  // Update position prices when quotes change
  useEffect(() => {
    if (quotes.size === 0) return;

    setPortfolio(prev => {
      let totalValue = prev.cash;
      const updatedPositions = prev.positions.map(pos => {
        const quote = quotes.get(pos.symbol);
        if (quote) {
          const currentPrice = quote.last;
          const positionValue = pos.shares * currentPrice;
          totalValue += positionValue;
          return {
            ...pos,
            currentPrice,
            unrealizedPnL: (currentPrice - pos.costBasis) * pos.shares,
          };
        }
        totalValue += pos.shares * pos.currentPrice;
        return pos;
      });

      // Recalculate weights
      const positionsWithWeights = updatedPositions.map(pos => ({
        ...pos,
        weight: totalValue > 0 ? (pos.shares * pos.currentPrice) / totalValue : 0,
      }));

      return {
        ...prev,
        positions: positionsWithWeights,
        totalValue,
      };
    });
  }, [quotes]);

  // Show skeleton while loading. Render inside the SAME PullToRefresh +
  // pt-6 chrome the loaded view uses, so the only thing that swaps is
  // skeleton-shimmer -> content within identically-sized boxes.
  if (isLoading) {
    return (
      <div className="min-h-screen">
        <SkeletonDashboard />
      </div>
    );
  }

  // Show error state with retry
  if (error) {
    return (
      <div className="min-h-[400px] flex items-center justify-center animate-fade-in">
        <DataLoadError onRetry={loadPortfolioData} error={error} />
      </div>
    );
  }

  const today = new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });

  const isDemo = !session || portfolio.id === 'demo';
  const displayTotalValue =
    portfolio.positions.length > 0
      ? portfolio.positions.reduce((sum, p) => sum + p.shares * p.currentPrice, 0) + portfolio.cash
      : portfolio.totalValue;
  const displayPortfolio: Portfolio = {
    ...portfolio,
    totalValue: displayTotalValue,
  };

  // Show empty state if no positions. Keep the greeting + quick actions row
  // visible above so the page never feels blank, but hide every card that
  // would otherwise render synthesized numbers.
  if (portfolio.positions.length === 0 && portfolio.id !== 'demo') {
    return (
      <PullToRefresh onRefresh={loadPortfolioData} className="min-h-screen">
        <div
          className="space-y-6 transition-opacity duration-300 ease-out pt-6"
          style={{ opacity: contentVisible ? 1 : 0 }}
        >
          {/* Hero Header: Greeting + Quick Actions (kept visible per US-005) */}
          <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4 animate-fade-in-up" style={{ animationFillMode: 'both' }}>
            <div>
              <div className="flex items-center gap-2.5 flex-wrap">
                <h1 className="text-2xl lg:text-3xl font-bold">
                  <span className="text-gradient-brand">{getGreeting()}</span>
                  <span className="text-[var(--color-text)]">, {getDisplayName(user?.email)}</span>
                </h1>
                {!session && (
                  <div className="inline-flex items-center gap-2">
                    <span
                      data-testid="paper-demo-badge"
                      className="mono text-[10px] font-semibold tracking-[0.18em] uppercase px-2 py-0.5 rounded-full border border-amber-500/40 bg-amber-500/10 text-[var(--color-warning)]"
                    >
                      Paper Demo
                    </span>
                    <Link
                      to="/login"
                      className="mono text-[10px] font-semibold tracking-[0.16em] uppercase px-2.5 py-0.5 rounded-full border border-[var(--color-border)] text-[var(--color-accent-text)] hover:border-[var(--color-accent)] hover:bg-[var(--color-accent-light)] transition-colors"
                    >
                      Sign In
                    </Link>
                  </div>
                )}
              </div>
              <p className="text-sm text-[var(--color-text-muted)] mt-1">{today}</p>
              <div className="flex items-center gap-2 mt-3 flex-wrap">
                <QuickAction to="/portfolio" icon={<Plus className="w-3 h-3" />} label="Add Position" />
                <QuickAction to="/optimize" icon={<Zap className="w-3 h-3" />} label="Optimize" />
                <QuickAction to="/trade" icon={<ArrowRightLeft className="w-3 h-3" />} label="Trade" />
              </div>
            </div>
          </div>

          <BoundaryCoreRadarStrip />

          <div className="animate-fade-in-up" style={{ animationDelay: '50ms', animationFillMode: 'both' }}>
            <EmptyPortfolio onAddPosition={() => navigate('/portfolio')} />
          </div>
        </div>
      </PullToRefresh>
    );
  }

  return (
    <PullToRefresh onRefresh={loadPortfolioData} className="min-h-screen">
      <MarketStatusStrip
        isConnected={isConnected}
        lastUpdate={lastUpdate ? lastUpdate.getTime() : null}
      />
      <div
        className="space-y-6 transition-opacity duration-300 ease-out pt-6"
        style={{ opacity: contentVisible ? 1 : 0 }}
        data-testid="visual-dashboard-ready"
      >

        {/* Hero Header: Greeting + Paper Demo badge + Quick Actions + Live Status */}
        <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4 animate-fade-in-up" style={{ animationFillMode: 'both' }}>
          <div>
            <div className="flex items-center gap-2.5 flex-wrap">
              <h1 className="text-2xl lg:text-3xl font-bold">
                <span className="text-gradient-brand">{getGreeting()}</span>
                <span className="text-[var(--color-text)]">, {getDisplayName(user?.email)}</span>
              </h1>
              {!session && (
                <div className="inline-flex items-center gap-2">
                  <span
                    data-testid="paper-demo-badge"
                    className="mono text-[10px] font-semibold tracking-[0.18em] uppercase px-2 py-0.5 rounded-full border border-amber-500/40 bg-amber-500/10 text-[var(--color-warning)]"
                  >
                    Paper Demo
                  </span>
                  <Link
                    to="/login"
                    className="mono text-[10px] font-semibold tracking-[0.16em] uppercase px-2.5 py-0.5 rounded-full border border-[var(--color-border)] text-[var(--color-accent-text)] hover:border-[var(--color-accent)] hover:bg-[var(--color-accent-light)] transition-colors"
                  >
                    Sign In
                  </Link>
                </div>
              )}
            </div>
            <p className="text-sm text-[var(--color-text-muted)] mt-1">{today}</p>
            {/* Quick action pills */}
            <div className="flex items-center gap-2 mt-3 flex-wrap">
              <QuickAction to="/portfolio" icon={<Plus className="w-3 h-3" />} label="Add Position" />
              <QuickAction to="/optimize" icon={<Zap className="w-3 h-3" />} label="Optimize" />
              <QuickAction to="/trade" icon={<ArrowRightLeft className="w-3 h-3" />} label="Trade" />
            </div>
          </div>

          {/* Live status pill (glass morphism) */}
          <div
            className="glass-slab rounded-full px-4 py-2 flex items-center gap-2 self-start flex-shrink-0 min-w-[168px] h-9"
          >
            <span
              className={`inline-block w-2 h-2 rounded-full transition-colors duration-300 ${
                isConnected
                  ? 'bg-[var(--color-positive)] animate-pulse-green'
                  : 'bg-[var(--color-text-muted)]'
              }`}
            />
            <span
              className={`text-xs font-medium transition-colors duration-300 inline-block w-[56px] ${feed.tone === 'live' ? 'text-[var(--color-positive)]' : feed.tone === 'delayed' ? 'text-[var(--color-warning)]' : 'text-[var(--color-text-muted)]'}`}
              title={feed.aria}
            >
              {feed.label}
            </span>
            <span
              className="text-xs text-[var(--color-text-muted)] border-l border-[var(--color-border-light)] pl-2 ml-0.5 tabular-nums inline-block min-w-[64px]"
              aria-live="off"
            >
              {lastUpdate
                ? lastUpdate.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })
                : ' '}
            </span>
          </div>
        </div>

        {/* Live BoundaryCore v0.5.0 Spectral Contagion & Factor Crowding strip */}
        <BoundaryCoreRadarStrip />

        {/* Primary zone: portfolio value + equity curve (7/12) and holdings + weights (5/12) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-5 animate-fade-in-up" style={{ animationDelay: '50ms', animationFillMode: 'both' }}>
          <DashZone
            id="overview"
            title="Portfolio Overview"
            subtitle="Total value · PnL · Allocation"
            weight="primary"
            className="lg:col-span-7"
          >
            <div data-tour="portfolio-overview" className="min-h-[260px]">
              <PortfolioOverview portfolio={displayPortfolio} isDemo={isDemo} />
            </div>
            {/* min-h reserves canvas + chrome so EquityCurve's ResizeObserver cannot reflow neighbors. */}
            <div data-tour="equity-curve" className="mt-5 min-h-[420px]">
              <EquityCurve portfolioValue={displayTotalValue} />
            </div>
          </DashZone>

          {/* Secondary zone: positions + weights */}
          <DashZone
            id="allocation"
            title="Holdings & Weights"
            subtitle="Positions · Allocation"
            weight="secondary"
            className="lg:col-span-5"
          >
            {/* WeightAllocation donut SVG */}
            <div data-tour="weight-allocation" className="min-h-[260px]">
              <WeightAllocation
                positions={displayPortfolio.positions}
                totalValue={displayTotalValue}
                cash={displayPortfolio.cash}
              />
            </div>
            <div data-tour="positions" className="mt-5 min-h-[260px]">
              <PositionList positions={displayPortfolio.positions} quotes={quotes} compact />
            </div>
          </DashZone>
        </div>

        {/* Tertiary zone: collapsible analytics */}
        <DashZone
          id="analytics"
          title="Analytics & Insight"
          subtitle="Factor exposures · Risk · Cognitive explainer"
          weight="tertiary"
          collapsible
          className="animate-fade-in-up"
        >
          {/* Tertiary tiles: match skeleton min-h so async cognitive-insight
              fetch cannot push the page footer when it lands. */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            <div data-tour="factors" className="min-h-[280px]">
              <FactorExposures factors={factors} insight={insight} />
            </div>
            <div data-tour="risk-metrics" className="min-h-[280px]">
              <RiskMetrics metrics={metrics} />
            </div>
            {/* CognitiveInsight + FactorDeltas (DASH3-005) share the third
                column. FactorDeltas is intentionally a sibling to the GPT-4o
                explainer so the user reads "what's currently happening" and
                "what changed" in the same visual zone. */}
            <div className="space-y-5">
              <div data-tour="cognitive-insight" className="min-h-[280px]">
                <CognitiveInsight symbols={portfolio.positions.map((p) => p.symbol)} factors={factors} />
              </div>
              <div data-tour="factor-deltas" className="min-h-[280px]">
                <FactorDeltas
                  portfolioId={portfolio.id}
                  symbols={portfolio.positions.map((p) => p.symbol)}
                />
              </div>
            </div>
          </div>
        </DashZone>
      </div>
    </PullToRefresh>
  );
}
