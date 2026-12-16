/**
 * FRONTIER ALPHA - Anomaly Matrix Phase 2B Volatility-Burstiness Regime Engine
 *
 * Implements second-moment multiscale HAR-RV realized volatility and Kim-Jo (2016)
 * finite-sample point-process shock burstiness (B_n) over strictly causal train-calibrated
 * q90 extreme-shock thresholds (zero look-ahead), paired with the orthogonal 9-position
 * Darwin-Immune Chokepoint Barbell universe.
 */

export interface ChokepointHoldingSpec {
  ticker: string;
  baseWeight: number;
  tier: 'MACRO_HEDGE' | 'CORE_STACK' | 'TIER_1' | 'TIER_4';
  theme: string;
  resolvable: number;
  cadence: 'weekly' | 'monthly' | 'quarterly' | 'event-driven';
}

export interface Phase2BRegimeOptions {
  /** Target annualized portfolio volatility for continuous scaling (default: 0.22). */
  volTarget?: number;
  /** Kim-Jo B_n shock-clustering threshold triggering defensive haircut (default: 0.16). */
  bnThreshold?: number;
  /** Minimum 21-day q90 shock density required alongside B_n to trigger haircut (default: 0.14). */
  minShockDensity?: number;
  /** Fraction of calibration history used strictly causally for q90 thresholds (default: 0.60). */
  calibrationSplit?: number;
  /** Share of defensive reserve allocated to GLD vs SHY T-bills (default: 0.716). */
  defensiveGoldShare?: number;
}

export interface Phase2BRegimeReport {
  q90SpyAbsReturn: number;
  q90VixAbsReturn: number;
  currentHarVolPct: number;
  currentBurstinessBn: number;
  shockDensity21d: number;
  recentShockCount126d: number;
  status: 'RISK_ON_VOL_MANAGED' | 'DEFENSIVE_HAIRCUT';
  grossEquityScale: number;
  defensiveReserveScale: number;
  defensiveGoldShare: number;
  defensiveTbillShare: number;
  observations: number;
}

export const DEFAULT_CHOKEPOINT_BARBELL: ReadonlyArray<ChokepointHoldingSpec> = [
  {
    ticker: 'GLD',
    baseWeight: 0.196,
    tier: 'MACRO_HEDGE',
    theme: 'Sovereign Monetary & Tail Hedge (Gold)',
    resolvable: 0.9,
    cadence: 'weekly',
  },
  {
    ticker: 'XLU',
    baseWeight: 0.163,
    tier: 'MACRO_HEDGE',
    theme: 'Regulated Power Grid Utilities',
    resolvable: 0.85,
    cadence: 'weekly',
  },
  {
    ticker: 'XLE',
    baseWeight: 0.137,
    tier: 'MACRO_HEDGE',
    theme: 'Integrated Energy Cash-Flow Anchor',
    resolvable: 0.85,
    cadence: 'weekly',
  },
  {
    ticker: 'FIX',
    baseWeight: 0.135,
    tier: 'TIER_1',
    theme: 'Data Center MEP Construction',
    resolvable: 0.76,
    cadence: 'weekly',
  },
  {
    ticker: 'CLS',
    baseWeight: 0.101,
    tier: 'CORE_STACK',
    theme: 'Hyperscale Optical/Switch EMS',
    resolvable: 0.72,
    cadence: 'monthly',
  },
  {
    ticker: 'VRT',
    baseWeight: 0.09,
    tier: 'CORE_STACK',
    theme: 'Data Center Thermal & Power',
    resolvable: 0.78,
    cadence: 'weekly',
  },
  {
    ticker: 'EQT',
    baseWeight: 0.079,
    tier: 'TIER_4',
    theme: 'Appalachian Bridge Gas for AI Power',
    resolvable: 0.74,
    cadence: 'monthly',
  },
  {
    ticker: 'BE',
    baseWeight: 0.051,
    tier: 'CORE_STACK',
    theme: 'Behind-the-Meter Fuel Cells',
    resolvable: 0.65,
    cadence: 'monthly',
  },
  {
    ticker: 'KTOS',
    baseWeight: 0.048,
    tier: 'TIER_4',
    theme: 'Attritable Unmanned Defense Systems',
    resolvable: 0.64,
    cadence: 'monthly',
  },
];

/**
 * Finite-sample Kim-Jo (2016) point-process burstiness B_n in [-1, 1].
 * -1 indicates strictly periodic arrivals; 0 indicates Poisson/memoryless; > 0 indicates clustered bursts.
 */
export function kimJoBurstiness(intervals: number[]): number {
  const clean = intervals.filter((v) => Number.isFinite(v) && v > 0);
  const n = clean.length;
  if (n < 3) return 0;

  const meanT = clean.reduce((s, v) => s + v, 0) / n;
  if (meanT <= 1e-12) return 0;

  const varT = clean.reduce((s, v) => s + (v - meanT) * (v - meanT), 0) / (n - 1);
  const r = Math.sqrt(varT) / meanT;
  const sqrtNPlus = Math.sqrt(n + 1);
  const sqrtNMinus = Math.sqrt(n - 1);
  const num = sqrtNPlus * r - sqrtNMinus;
  const den = (sqrtNPlus - 2) * r + sqrtNMinus;
  if (Math.abs(den) < 1e-12) return 0;

  return Math.max(-1, Math.min(1, num / den));
}

function quantileSorted(sortedAsc: number[], q: number): number {
  if (sortedAsc.length === 0) return 0;
  const idx = Math.max(0, Math.min(sortedAsc.length - 1, Math.floor(q * (sortedAsc.length - 1))));
  return sortedAsc[idx];
}

/**
 * Convert ordered price closes into simple daily returns.
 */
export function closesToReturns(closes: number[]): number[] {
  const out: number[] = [];
  for (let i = 1; i < closes.length; i++) {
    const prev = closes[i - 1];
    const curr = closes[i];
    if (Number.isFinite(prev) && Number.isFinite(curr) && prev > 0) {
      out.push(curr / prev - 1);
    }
  }
  return out;
}

/**
 * Compute Phase 2B multiscale HAR-RV volatility and causal Kim-Jo B_n regime state.
 */
export function computePhase2BRegime(
  spyReturns: number[],
  vixReturns: number[] = [],
  options: Phase2BRegimeOptions = {}
): Phase2BRegimeReport {
  const volTarget = options.volTarget ?? 0.22;
  const bnThreshold = options.bnThreshold ?? 0.16;
  const minShockDensity = options.minShockDensity ?? 0.14;
  const calibrationSplit = Math.max(0.3, Math.min(0.85, options.calibrationSplit ?? 0.6));
  const defensiveGoldShare = Math.max(0, Math.min(1, options.defensiveGoldShare ?? 0.716));

  const cleanSpy = spyReturns.filter((v) => Number.isFinite(v));
  const n = cleanSpy.length;
  const cleanVix = vixReturns.length >= n
    ? vixReturns.slice(vixReturns.length - n).filter((v) => Number.isFinite(v))
    : [];

  if (n < 20) {
    return {
      q90SpyAbsReturn: 0.017,
      q90VixAbsReturn: 0.098,
      currentHarVolPct: 16.0,
      currentBurstinessBn: 0,
      shockDensity21d: 0,
      recentShockCount126d: 0,
      status: 'RISK_ON_VOL_MANAGED',
      grossEquityScale: 1,
      defensiveReserveScale: 0,
      defensiveGoldShare,
      defensiveTbillShare: Number((1 - defensiveGoldShare).toFixed(3)),
      observations: n,
    };
  }

  const absSpy = cleanSpy.map((r) => Math.abs(r));
  const absVix = cleanVix.length === n ? cleanVix.map((r) => Math.abs(r)) : [];

  // Strictly causal calibration slice for q90 extreme-shock thresholds
  const calEnd = Math.max(20, Math.floor(n * calibrationSplit));
  const q90Spy = quantileSorted([...absSpy.slice(0, calEnd)].sort((a, b) => a - b), 0.9);
  const q90Vix = absVix.length === n
    ? quantileSorted([...absVix.slice(0, calEnd)].sort((a, b) => a - b), 0.9)
    : 0.098;

  // Multiscale trailing HAR-RV volatility: [v1, mean4, mean16, mean64]
  const meanTail = (arr: number[], window: number): number => {
    const start = Math.max(0, arr.length - window);
    const slice = arr.slice(start);
    return slice.reduce((s, v) => s + v, 0) / Math.max(1, slice.length);
  };
  const v1 = absSpy[n - 1];
  const v4 = meanTail(absSpy, 4);
  const v16 = meanTail(absSpy, 16);
  const v64 = meanTail(absSpy, 64);
  const blend = 0.15 * v1 + 0.30 * v4 + 0.35 * v16 + 0.20 * v64;
  const currentHarVol = Math.max(0.06, blend * Math.sqrt(Math.PI / 2) * Math.sqrt(252));

  // Extreme-shock arrival indices in trailing 126 trading days
  const shockWindowStart = Math.max(0, n - 126);
  const shockIndices: number[] = [];
  for (let i = shockWindowStart; i < n; i++) {
    const isSpyShock = absSpy[i] >= q90Spy;
    const isVixShock = absVix.length === n && absVix[i] >= q90Vix;
    if (isSpyShock || isVixShock) {
      shockIndices.push(i);
    }
  }

  const recent21Start = Math.max(0, n - 21);
  const shocks21 = shockIndices.filter((idx) => idx >= recent21Start).length;
  const shockDensity21d = shocks21 / Math.min(21, n);

  const intervals: number[] = [];
  for (let i = 1; i < shockIndices.length; i++) {
    intervals.push(shockIndices[i] - shockIndices[i - 1]);
  }
  const currentBn = kimJoBurstiness(intervals);

  const isDefensive = currentBn > bnThreshold && shockDensity21d >= minShockDensity;
  const estPortfolioVol = Math.max(0.12, currentHarVol * 1.35);
  let grossScale = Math.min(1.0, Math.max(0.35, volTarget / estPortfolioVol));
  if (isDefensive) {
    grossScale = Math.max(0.35, grossScale * 0.85);
  }
  const grossEquityScale = Number(grossScale.toFixed(3));
  const defensiveReserveScale = Number((1 - grossEquityScale).toFixed(3));

  return {
    q90SpyAbsReturn: Number(q90Spy.toFixed(5)),
    q90VixAbsReturn: Number(q90Vix.toFixed(5)),
    currentHarVolPct: Number((currentHarVol * 100).toFixed(2)),
    currentBurstinessBn: Number(currentBn.toFixed(4)),
    shockDensity21d: Number(shockDensity21d.toFixed(3)),
    recentShockCount126d: shockIndices.length,
    status: isDefensive ? 'DEFENSIVE_HAIRCUT' : 'RISK_ON_VOL_MANAGED',
    grossEquityScale,
    defensiveReserveScale,
    defensiveGoldShare: Number(defensiveGoldShare.toFixed(3)),
    defensiveTbillShare: Number((1 - defensiveGoldShare).toFixed(3)),
    observations: n,
  };
}
