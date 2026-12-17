import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  ExternalLink,
  FlaskConical,
  Info,
  KeyRound,
  Radar,
  RefreshCw,
  ShieldCheck,
  X,
} from 'lucide-react';

export interface DarwinHolding {
  ticker: string;
  tier: string;
  theme: string;
  cadence: string;
  resolvable?: number;
  baseWeight?: number;
  regimeAdjustedWeight: number;
  allocatedUsd: number;
  lastPrice: number | null;
  estShares?: number | null;
  annVolPct?: number | null;
}

export interface PaperOrderPreviewItem {
  symbol: string;
  side: 'buy' | 'sell';
  notionalUsd: number;
  estShares: number | null;
  targetWeight: number;
  dryRun: boolean;
}

export interface DarwinRegimePayload {
  engine?: string;
  asOfDate: string;
  dataSource: string;
  capitalUsd: number;
  regime: {
    q90SpyAbsReturn?: number;
    q90VixAbsReturn?: number;
    currentHarVolPct: number;
    currentBurstinessBn: number;
    shockDensity21d: number;
    recentShockCount126d?: number;
    status: 'RISK_ON_VOL_MANAGED' | 'DEFENSIVE_HAIRCUT';
    grossEquityScale: number;
    defensiveReserveScale: number;
    defensiveGoldShare?: number;
    defensiveTbillShare?: number;
    observations?: number;
  };
  crowding: {
    threshold: number;
    r0: number;
    crowdedPairs: Array<{ a: string; b: string; correlation: number }>;
  };
  falsificationSummary: {
    verdict: string;
    alpha: number;
    decoyPassed: boolean;
    passedFactors: string[];
    quarantinedCrowdedFactors?: Array<{
      factor: string;
      cloneOf: string;
      correlation: number;
    }>;
    crowdingR0Before: number;
    crowdingR0After: number;
  };
  holdings: DarwinHolding[];
  paperOrderPreview?: PaperOrderPreviewItem[];
}

export interface FalsificationApiReport {
  alpha: number;
  permutations: number;
  seed: number;
  baselineDriftRemoved: number;
  passedFactors: string[];
  rejectedFactors: string[];
  quarantinedCrowdedFactors: Array<{
    factor: string;
    cloneOf: string;
    correlation: number;
  }>;
  crowdingR0Before: number;
  crowdingR0After: number;
  decoyPassed: boolean;
  verdict: 'VERIFIED' | 'DEAD_SALMON_BLOCKED' | string;
}

export interface Ed25519SealSnippet {
  receiptId: string;
  payloadHash: string;
  signature: string;
  publicKey: string;
  sealedAt: string;
  algorithm?: string;
}

export interface PolytopeApiReport {
  engine: string;
  dryRun: boolean;
  source: 'live_prediction_markets' | 'verified_fallback_snapshot' | string;
  capitalUsd: number;
  venues: {
    polymarket: { live: boolean; count: number };
    kalshi: { live: boolean; count: number };
  };
  matchedLiveNodeCount: number;
  violationsBefore: number;
  violationsAfter: number;
  coherenceEdgeBps: number;
  crowdingR0Before: number;
  crowdingR0After: number;
  verdict: string;
  seal: Ed25519SealSnippet;
}

export interface PreMortemApiReport {
  engine: string;
  dryRun: boolean;
  actionId: string;
  epitopeKey: string;
  verdict: 'COMMIT_ALLOWED' | 'VETOED_PRE_EXECUTION' | 'QUARANTINE_VERIFIER' | string;
  sImmune: number;
  dKlUnseen: number;
  cepAudit: {
    status: string;
    cepViolation: boolean;
  };
  seal: Ed25519SealSnippet;
}

type FalsificationPresetId = 'dead-salmon' | 'crowded-clone' | 'orthogonal-alpha';
type GlossaryTermId = 'har-rv' | 'kim-jo-bn' | 'bh-fdr' | 'crowding-r0';
type SleeveFilter = 'all' | 'core-equity' | 'defensive-reserve';
type BlotterSortKey = 'weight' | 'allocatedUsd' | 'ticker';
type SortDirection = 'asc' | 'desc';

interface GlossaryEntry {
  id: GlossaryTermId;
  label: string;
  definition: string;
}

interface FalsificationPreset {
  id: FalsificationPresetId;
  label: string;
  summary: string;
  payload: {
    adjustments: Record<string, number>;
    factorSeries: Record<string, number[]>;
    alpha: number;
    permutations: number;
    seed: number;
    centerScores: boolean;
    enableCrowdingQuarantine: boolean;
    crowdingCorrCap: number;
  };
}

interface ToastNotification {
  id: number;
  tone: 'success' | 'info' | 'warning';
  message: string;
}

const CAPITAL_PRESETS: ReadonlyArray<{ label: string; value: number }> = [
  { label: '$25K', value: 25000 },
  { label: '$50K', value: 50000 },
  { label: '$100K', value: 100000 },
  { label: '$250K', value: 250000 },
];

const GLOSSARY_ENTRIES: ReadonlyArray<GlossaryEntry> = [
  {
    id: 'har-rv',
    label: 'HAR-RV',
    definition:
      'Heterogeneous Autoregressive Realized Volatility blends 1d, 4d, 16d, and 64d trailing shocks to scale equity exposure smoothly with zero look-ahead.',
  },
  {
    id: 'kim-jo-bn',
    label: 'Kim-Jo B_n',
    definition:
      'Finite-sample point-process burstiness index (-1 periodic, 0 Poisson, +1 clustered bursts). Values above +0.16 alongside high 21d shock density trigger a defensive haircut.',
  },
  {
    id: 'bh-fdr',
    label: 'BH-FDR',
    definition:
      'Benjamini-Hochberg False Discovery Rate step-up correction combined with sign-flip permutations and a zero-signal Dead-Salmon decoy control at alpha = 0.05.',
  },
  {
    id: 'crowding-r0',
    label: 'Crowding R0=0',
    definition:
      'Epidemiological crowding index counting correlated clone pairs above correlation cap r. Greedy quarantine isolates weaker clones until residual R0 drops to 0.00.',
  },
];

const SLEEVE_FILTERS: ReadonlyArray<{ id: SleeveFilter; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'core-equity', label: 'Core Equity' },
  { id: 'defensive-reserve', label: 'Defensive Reserve' },
];

const DARWIN_DECK_URL = 'https://darwin.metaventionsai.com';
const DARWIN_FRONTIER_V2_URL = 'https://darwin.metaventionsai.com/#frontier-v2';
const EFFECTIVE_BETS_DARWIN = 2.82;
const EFFECTIVE_BETS_BASELINE = 1.74;
const BN_DEFENSIVE_THRESHOLD = 0.16;

const FOCUS_RING_CLASS =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400/85 focus-visible:ring-offset-1 focus-visible:ring-offset-black';

const FALSIFICATION_PRESETS: ReadonlyArray<FalsificationPreset> = [
  {
    id: 'dead-salmon',
    label: 'Dead-Salmon Noise',
    summary: '4 zero-mean alternating noise streams checked against BH-FDR and synthetic decoy null.',
    payload: {
      adjustments: {
        noise_alpha_1: 0.002,
        noise_alpha_2: -0.003,
        noise_alpha_3: 0.001,
        noise_alpha_4: -0.002,
      },
      factorSeries: {
        noise_alpha_1: [0.012, -0.011, 0.009, -0.01, 0.013, -0.012, 0.008, -0.009, 0.011, -0.01, 0.01, -0.011],
        noise_alpha_2: [-0.014, 0.015, -0.012, 0.011, -0.013, 0.014, -0.01, 0.012, -0.011, 0.01, -0.012, 0.011],
        noise_alpha_3: [0.008, -0.009, 0.011, -0.012, 0.007, -0.008, 0.01, -0.009, 0.009, -0.01, 0.008, -0.007],
        noise_alpha_4: [-0.01, 0.009, -0.008, 0.011, -0.012, 0.01, -0.009, 0.008, -0.011, 0.012, -0.009, 0.01],
      },
      alpha: 0.05,
      permutations: 200,
      seed: 42,
      centerScores: true,
      enableCrowdingQuarantine: true,
      crowdingCorrCap: 0.75,
    },
  },
  {
    id: 'crowded-clone',
    label: 'Crowded Clone R0=1.25 -> 0',
    summary: 'Correlated clone pair triggers Crowding Quarantine (r > 0.75) to drive R0 from 1.25 down to 0.',
    payload: {
      adjustments: {
        power_grid_lead: 0.14,
        power_grid_clone: 0.13,
        gold_tail_hedge: 0.11,
      },
      factorSeries: {
        power_grid_lead: [0.032, 0.028, 0.041, 0.035, 0.029, 0.044, 0.031, 0.038, 0.027, 0.042, 0.033, 0.039],
        power_grid_clone: [0.031, 0.026, 0.04, 0.035, 0.027, 0.043, 0.03, 0.037, 0.028, 0.041, 0.032, 0.037],
        gold_tail_hedge: [0.036, 0.021, 0.018, 0.042, 0.039, 0.016, 0.037, 0.02, 0.043, 0.019, 0.038, 0.022],
      },
      alpha: 0.05,
      permutations: 200,
      seed: 42,
      centerScores: true,
      enableCrowdingQuarantine: true,
      crowdingCorrCap: 0.75,
    },
  },
  {
    id: 'orthogonal-alpha',
    label: 'Orthogonal Alpha',
    summary: '3 uncorrelated chokepoint factors pass BH-FDR with zero crowding clones and decoy blocked.',
    payload: {
      adjustments: {
        gld_monetary_hedge: 0.14,
        dc_thermal_chokepoint: 0.12,
        optical_switch_ems: 0.11,
      },
      factorSeries: {
        gld_monetary_hedge: [0.042, 0.018, 0.041, 0.019, 0.043, 0.017, 0.04, 0.02, 0.044, 0.018, 0.041, 0.019],
        dc_thermal_chokepoint: [0.022, 0.024, 0.046, 0.045, 0.021, 0.023, 0.047, 0.044, 0.02, 0.025, 0.048, 0.043],
        optical_switch_ems: [0.045, 0.044, 0.043, 0.02, 0.019, 0.021, 0.046, 0.045, 0.044, 0.018, 0.02, 0.022],
      },
      alpha: 0.05,
      permutations: 200,
      seed: 42,
      centerScores: true,
      enableCrowdingQuarantine: true,
      crowdingCorrCap: 0.75,
    },
  },
];

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

function formatUsd(val: number): string {
  return `$${Math.round(val).toLocaleString('en-US')}`;
}

function formatShares(holding: DarwinHolding): string {
  if (typeof holding.estShares === 'number' && Number.isFinite(holding.estShares)) {
    return holding.estShares.toFixed(2);
  }
  if (holding.lastPrice !== null && holding.lastPrice > 0) {
    return (holding.allocatedUsd / holding.lastPrice).toFixed(2);
  }
  return '-';
}

function isDefensiveSleeveHolding(holding: DarwinHolding): boolean {
  return holding.tier === 'MACRO_HEDGE' || holding.ticker === 'SHY';
}

function sleeveChipClass(tier: string): string {
  switch (tier) {
    case 'MACRO_HEDGE':
      return 'border-amber-400/35 bg-amber-500/15 text-amber-200';
    case 'CORE_STACK':
      return 'border-purple-400/40 bg-purple-500/15 text-purple-200';
    case 'TIER_1':
      return 'border-sky-400/40 bg-sky-500/15 text-sky-200';
    case 'TIER_4':
      return 'border-teal-400/40 bg-teal-500/15 text-teal-200';
    default:
      return 'border-white/15 bg-white/10 text-gray-200';
  }
}

function formatSleeveLabel(tier: string): string {
  return tier.replace(/_/g, ' ');
}

function buildPlainEnglishRegimeVerdict(
  status: 'RISK_ON_VOL_MANAGED' | 'DEFENSIVE_HAIRCUT',
  harVolPct: number,
  burstinessBn: number,
  grossPct: number,
  reservePct: number
): string {
  const bnLabel = `${burstinessBn >= 0 ? '+' : ''}${burstinessBn.toFixed(2)}`;
  if (status === 'DEFENSIVE_HAIRCUT') {
    return `HAR-RV vol (${harVolPct.toFixed(1)}%) and clustered shock burstiness (B_n ${bnLabel}) trigger a defensive haircut: cap equity at ${grossPct}% and park ${reservePct}% in GLD/SHY reserve (dryRun: true).`;
  }
  if (reservePct > 0) {
    return `Shock burstiness remains contained (B_n ${bnLabel}) while HAR-RV (${harVolPct.toFixed(1)}%) guides continuous vol scaling: hold ${grossPct}% equity and ${reservePct}% GLD/SHY cushion (dryRun: true).`;
  }
  return `Volatility (${harVolPct.toFixed(1)}%) and shock burstiness (B_n ${bnLabel}) remain calm: maintain full 100% Chokepoint Barbell equity sizing (dryRun: true).`;
}

function buildPlainEnglishFalsificationSummary(params: {
  verdict: string;
  passedCount: number;
  rejectedCount: number;
  decoyPassed: boolean;
  r0Before: number;
  r0After: number;
  quarantinedCount: number;
}): string {
  const totalTested = params.passedCount + params.rejectedCount;
  const decoyPhrase = params.decoyPassed
    ? 'Synthetic Dead-Salmon decoy leaked (gate halted).'
    : '1 synthetic Dead-Salmon decoy blocked (0 false discoveries).';

  let crowdingPhrase: string;
  if (params.r0Before > 0 && params.r0After === 0) {
    crowdingPhrase = `Crowding Quarantine isolated ${params.quarantinedCount} correlated clone${params.quarantinedCount === 1 ? '' : 's'}, driving residual R0 from ${params.r0Before.toFixed(2)} to 0.00.`;
  } else if (params.r0After === 0) {
    crowdingPhrase = 'Zero correlated clone pairs exceeded cap (crowding R0 held at 0.00).';
  } else {
    crowdingPhrase = `Residual crowding R0 stands at ${params.r0After.toFixed(2)} (from ${params.r0Before.toFixed(2)}).`;
  }

  if (params.verdict === 'VERIFIED' && params.passedCount > 0) {
    return `${params.passedCount} of ${totalTested} orthogonal signal${params.passedCount === 1 ? '' : 's'} survived BH-FDR gating. ${decoyPhrase} ${crowdingPhrase}`;
  }
  return `0 of ${totalTested} candidate signals survived BH-FDR gating (blocked as noise). ${decoyPhrase} ${crowdingPhrase}`;
}

interface Phase2BGaugeProps {
  harVolPct: number;
  q90SpyAbsReturn?: number;
  burstinessBn: number;
  shockDensity21d: number;
  recentShockCount126d?: number;
  isDefensive: boolean;
}

function Phase2BDualMetricGauge({
  harVolPct,
  q90SpyAbsReturn,
  burstinessBn,
  shockDensity21d,
  recentShockCount126d,
  isDefensive,
}: Phase2BGaugeProps) {
  const q90Daily = q90SpyAbsReturn ?? 0.012;
  const q90AnnualizedVolPct = Number((q90Daily * Math.sqrt(252) * 100).toFixed(1));
  const maxVol = Math.max(40, Math.ceil(Math.max(harVolPct, q90AnnualizedVolPct) / 5) * 5 + 5);

  const trackX = 16;
  const trackW = 492;

  const volRatio = clamp(harVolPct / maxVol, 0, 1);
  const q90Ratio = clamp(q90AnnualizedVolPct / maxVol, 0, 1);
  const volBarW = Math.max(4, volRatio * trackW);
  const q90X = trackX + q90Ratio * trackW;
  const volAboveQ90 = harVolPct >= q90AnnualizedVolPct;

  const bnClamped = clamp(burstinessBn, -1, 1);
  const bnZeroX = trackX + trackW * 0.5;
  const bnThresholdX = trackX + ((BN_DEFENSIVE_THRESHOLD + 1) / 2) * trackW;
  const bnValueX = trackX + ((bnClamped + 1) / 2) * trackW;
  const bnBarX = Math.min(bnZeroX, bnValueX);
  const bnBarW = Math.max(3, Math.abs(bnValueX - bnZeroX));
  const bnTriggered = burstinessBn > BN_DEFENSIVE_THRESHOLD;

  return (
    <div
      className="rounded-xl p-4 border"
      style={{
        background: 'rgba(5, 5, 8, 0.72)',
        borderColor: 'rgba(255, 255, 255, 0.09)',
      }}
    >
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
        <p className="mono text-[10px] tracking-[0.22em] uppercase text-gray-400">
          Phase 2B Dual-Metric Telemetry Gauge
        </p>
        <div className="flex flex-wrap items-center gap-3 mono text-[10px] text-gray-400 tabular-nums">
          <span>
            21d Shock Density:{' '}
            <strong className="text-gray-200">{(shockDensity21d * 100).toFixed(1)}%</strong>
          </span>
          {typeof recentShockCount126d === 'number' && (
            <span>
              126d Shocks: <strong className="text-gray-200">{recentShockCount126d}</strong>
            </span>
          )}
        </div>
      </div>

      <svg
        viewBox="0 0 640 162"
        className="w-full h-auto block"
        role="img"
        aria-label={`Phase 2B Dual-Metric Gauge: HAR-RV annualized volatility ${harVolPct.toFixed(2)}% versus q90 shock threshold ${q90AnnualizedVolPct.toFixed(1)}%, and Kim-Jo burstiness index ${burstinessBn.toFixed(4)}`}
        data-testid="phase2b-svg-gauge"
      >
        <title>Phase 2B HAR-RV Annualized Volatility and Kim-Jo Burstiness Gauge</title>
        <defs>
          <linearGradient id="darwin-har-grad" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="var(--brand-amethyst)" />
            <stop offset="65%" stopColor="var(--brand-cyan)" />
            <stop offset="100%" stopColor="var(--brand-teal)" />
          </linearGradient>
          <linearGradient id="darwin-har-alert" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="var(--brand-amethyst)" />
            <stop offset="70%" stopColor="var(--brand-magenta)" />
            <stop offset="100%" stopColor="var(--chart-accent)" />
          </linearGradient>
          <linearGradient id="darwin-bn-burst" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="var(--brand-amethyst)" />
            <stop offset="100%" stopColor="var(--chart-accent)" />
          </linearGradient>
          <linearGradient id="darwin-bn-calm" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="var(--brand-cyan)" />
            <stop offset="100%" stopColor="var(--brand-teal)" />
          </linearGradient>
        </defs>

        {/* Track 1: HAR-RV Annualized Vol vs q90 Shock Threshold */}
        <text
          x={trackX}
          y="16"
          fill="rgb(209, 213, 219)"
          fontSize="11"
          fontFamily="var(--font-mono)"
          letterSpacing="0.08em"
        >
          HAR-RV ANNUALIZED VOL vs q90 SHOCK ({q90AnnualizedVolPct.toFixed(1)}% / |r| {(q90Daily * 100).toFixed(2)}%)
        </text>
        <text
          x="624"
          y="16"
          textAnchor="end"
          fill={volAboveQ90 ? 'var(--chart-accent)' : 'var(--brand-cyan)'}
          fontSize="13"
          fontWeight="700"
          fontFamily="var(--font-mono)"
        >
          {harVolPct.toFixed(2)}%
        </text>

        <rect
          x={trackX}
          y="26"
          width={trackW}
          height="18"
          rx="9"
          fill="rgba(255, 255, 255, 0.06)"
          stroke="rgba(255, 255, 255, 0.1)"
          strokeWidth="1"
        />
        <rect
          x={q90X}
          y="27"
          width={Math.max(0, trackX + trackW - q90X)}
          height="16"
          rx="6"
          fill="rgba(251, 191, 36, 0.12)"
        />
        <rect
          x={trackX}
          y="27"
          width={volBarW}
          height="16"
          rx="8"
          fill={volAboveQ90 ? 'url(#darwin-har-alert)' : 'url(#darwin-har-grad)'}
        />
        <line
          x1={q90X}
          y1="21"
          x2={q90X}
          y2="49"
          stroke="var(--brand-gold)"
          strokeWidth="2"
          strokeDasharray="3 2"
        />
        <circle
          cx={trackX + volBarW}
          cy="35"
          r="5"
          fill="rgb(243, 244, 246)"
          stroke={volAboveQ90 ? 'var(--chart-accent)' : 'var(--brand-cyan)'}
          strokeWidth="2"
        />
        <text x={trackX} y="62" fill="rgb(156, 163, 175)" fontSize="10" fontFamily="var(--font-mono)">
          0%
        </text>
        <text
          x={q90X}
          y="62"
          textAnchor="middle"
          fill="var(--brand-gold)"
          fontSize="10"
          fontFamily="var(--font-mono)"
        >
          q90 {q90AnnualizedVolPct.toFixed(1)}%
        </text>
        <text
          x={trackX + trackW}
          y="62"
          textAnchor="end"
          fill="rgb(156, 163, 175)"
          fontSize="10"
          fontFamily="var(--font-mono)"
        >
          {maxVol}%
        </text>
        <text
          x="624"
          y="40"
          textAnchor="end"
          fill="rgb(156, 163, 175)"
          fontSize="10"
          fontFamily="var(--font-mono)"
        >
          {volAboveQ90 ? 'ABOVE q90' : 'BELOW q90'}
        </text>

        <line
          x1={trackX}
          y1="78"
          x2="624"
          y2="78"
          stroke="rgba(255, 255, 255, 0.07)"
          strokeWidth="1"
        />

        {/* Track 2: Kim-Jo B_n Burstiness Index (-1 to +1) */}
        <text
          x={trackX}
          y="98"
          fill="rgb(209, 213, 219)"
          fontSize="11"
          fontFamily="var(--font-mono)"
          letterSpacing="0.08em"
        >
          KIM-JO BURSTINESS INDEX B_n (-1 PERIODIC TO +1 CLUSTERED)
        </text>
        <text
          x="624"
          y="98"
          textAnchor="end"
          fill={bnTriggered ? 'var(--chart-accent)' : 'var(--brand-cyan)'}
          fontSize="13"
          fontWeight="700"
          fontFamily="var(--font-mono)"
        >
          {burstinessBn >= 0 ? '+' : ''}
          {burstinessBn.toFixed(4)}
        </text>

        <rect
          x={trackX}
          y="108"
          width={trackW}
          height="18"
          rx="9"
          fill="rgba(255, 255, 255, 0.06)"
          stroke="rgba(255, 255, 255, 0.1)"
          strokeWidth="1"
        />
        <rect
          x={bnThresholdX}
          y="109"
          width={Math.max(0, trackX + trackW - bnThresholdX)}
          height="16"
          rx="6"
          fill="rgba(168, 85, 247, 0.18)"
        />
        <rect
          x={bnBarX}
          y="109"
          width={bnBarW}
          height="16"
          rx="5"
          fill={burstinessBn >= 0 ? 'url(#darwin-bn-burst)' : 'url(#darwin-bn-calm)'}
        />
        <line
          x1={bnZeroX}
          y1="104"
          x2={bnZeroX}
          y2="130"
          stroke="rgba(255, 255, 255, 0.35)"
          strokeWidth="1.5"
        />
        <line
          x1={bnThresholdX}
          y1="103"
          x2={bnThresholdX}
          y2="131"
          stroke="var(--brand-magenta)"
          strokeWidth="2"
          strokeDasharray="3 2"
        />
        <circle
          cx={bnValueX}
          cy="117"
          r="5.5"
          fill="rgb(243, 244, 246)"
          stroke={isDefensive || bnTriggered ? 'var(--brand-magenta)' : 'var(--brand-cyan)'}
          strokeWidth="2"
        />

        <text x={trackX} y="146" fill="rgb(156, 163, 175)" fontSize="10" fontFamily="var(--font-mono)">
          -1.0 Periodic
        </text>
        <text
          x={bnZeroX}
          y="146"
          textAnchor="middle"
          fill="rgb(156, 163, 175)"
          fontSize="10"
          fontFamily="var(--font-mono)"
        >
          0.0 Poisson
        </text>
        <text
          x={bnThresholdX + 4}
          y="146"
          fill="var(--brand-magenta)"
          fontSize="10"
          fontFamily="var(--font-mono)"
        >
          +0.16 Gate
        </text>
        <text
          x={trackX + trackW}
          y="146"
          textAnchor="end"
          fill="rgb(156, 163, 175)"
          fontSize="10"
          fontFamily="var(--font-mono)"
        >
          +1.0 Burst
        </text>
        <text
          x="624"
          y="122"
          textAnchor="end"
          fill="rgb(156, 163, 175)"
          fontSize="10"
          fontFamily="var(--font-mono)"
        >
          {bnTriggered ? 'CLUSTERED' : 'DISPERSED'}
        </text>
      </svg>
    </div>
  );
}

export function DarwinImmunePanel() {
  const [capital, setCapital] = useState<number>(50000);
  const [data, setData] = useState<DarwinRegimePayload | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [isUpdatingCapital, setIsUpdatingCapital] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const [selectedPreset, setSelectedPreset] = useState<FalsificationPresetId>('crowded-clone');
  const [falsifyRunning, setFalsifyRunning] = useState<boolean>(false);
  const [falsifyResult, setFalsifyResult] = useState<FalsificationApiReport | null>(null);
  const [falsifyError, setFalsifyError] = useState<string | null>(null);
  const [lastPresetRan, setLastPresetRan] = useState<string | null>(null);

  const [openGlossary, setOpenGlossary] = useState<GlossaryTermId | null>(null);

  const [blotterOpen, setBlotterOpen] = useState<boolean>(false);
  const [sleeveFilter, setSleeveFilter] = useState<SleeveFilter>('all');
  const [sortKey, setSortKey] = useState<BlotterSortKey>('weight');
  const [sortDir, setSortDir] = useState<SortDirection>('desc');
  const [copiedJson, setCopiedJson] = useState<boolean>(false);
  const [toast, setToast] = useState<ToastNotification | null>(null);

  const [polytopeRunning, setPolytopeRunning] = useState<boolean>(false);
  const [polytopeResult, setPolytopeResult] = useState<PolytopeApiReport | null>(null);
  const [polytopeError, setPolytopeError] = useState<string | null>(null);

  const [premortemRunning, setPremortemRunning] = useState<boolean>(false);
  const [premortemResult, setPremortemResult] = useState<PreMortemApiReport | null>(null);
  const [premortemError, setPremortemError] = useState<string | null>(null);

  const falsifyAbortRef = useRef<AbortController | null>(null);
  const polytopeAbortRef = useRef<AbortController | null>(null);
  const premortemAbortRef = useRef<AbortController | null>(null);
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const toastCounterRef = useRef<number>(0);
  const glossaryContainerRef = useRef<HTMLDivElement | null>(null);

  const pushToast = (message: string, tone: ToastNotification['tone'] = 'success') => {
    toastCounterRef.current += 1;
    setToast({ id: toastCounterRef.current, tone, message });
    if (toastTimerRef.current) {
      clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = setTimeout(() => {
      setToast(null);
    }, 3600);
  };

  useEffect(() => {
    const controller = new AbortController();

    fetch(`/api/v1/darwin/regime?capital=${capital}`, { signal: controller.signal })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(`HTTP ${r.status}`))))
      .then((json: { success?: boolean; data?: DarwinRegimePayload }) => {
        if (controller.signal.aborted) return;
        if (json.success && json.data) {
          setData(json.data);
          setError(null);
        } else {
          setError('Live Darwin regime unavailable');
        }
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted) return;
        if (err instanceof Error && err.name === 'AbortError') return;
        setError('Live Darwin regime unavailable');
      })
      .finally(() => {
        if (controller.signal.aborted) return;
        setLoading(false);
        setIsUpdatingCapital(false);
      });

    return () => controller.abort();
  }, [capital]);

  useEffect(() => {
    if (!openGlossary) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpenGlossary(null);
      }
    };
    const handlePointerDown = (event: MouseEvent) => {
      if (
        glossaryContainerRef.current &&
        event.target instanceof Node &&
        !glossaryContainerRef.current.contains(event.target)
      ) {
        setOpenGlossary(null);
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    document.addEventListener('mousedown', handlePointerDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('mousedown', handlePointerDown);
    };
  }, [openGlossary]);

  useEffect(() => {
    return () => {
      falsifyAbortRef.current?.abort();
      polytopeAbortRef.current?.abort();
      premortemAbortRef.current?.abort();
      if (copyTimerRef.current) {
        clearTimeout(copyTimerRef.current);
      }
      if (toastTimerRef.current) {
        clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  const holdings = data?.holdings;
  const filteredAndSortedHoldings = useMemo(() => {
    if (!holdings) return [];
    const filtered = holdings.filter((h) => {
      if (sleeveFilter === 'core-equity') return !isDefensiveSleeveHolding(h);
      if (sleeveFilter === 'defensive-reserve') return isDefensiveSleeveHolding(h);
      return true;
    });

    return [...filtered].sort((a, b) => {
      let cmp = 0;
      if (sortKey === 'ticker') {
        cmp = a.ticker.localeCompare(b.ticker);
      } else if (sortKey === 'allocatedUsd') {
        cmp = a.allocatedUsd - b.allocatedUsd;
      } else {
        cmp = a.regimeAdjustedWeight - b.regimeAdjustedWeight;
      }
      return sortDir === 'asc' ? cmp : -cmp;
    });
  }, [holdings, sleeveFilter, sortKey, sortDir]);

  const handleSelectCapital = (nextCapital: number) => {
    if (nextCapital === capital) return;
    setIsUpdatingCapital(true);
    setCapital(nextCapital);
  };

  const handleToggleSort = (nextKey: BlotterSortKey) => {
    if (sortKey === nextKey) {
      setSortDir((prev) => (prev === 'desc' ? 'asc' : 'desc'));
      return;
    }
    setSortKey(nextKey);
    setSortDir(nextKey === 'ticker' ? 'asc' : 'desc');
  };

  const activePreset =
    FALSIFICATION_PRESETS.find((preset) => preset.id === selectedPreset) ?? FALSIFICATION_PRESETS[0];

  const handleRunFalsification = async () => {
    falsifyAbortRef.current?.abort();
    const controller = new AbortController();
    falsifyAbortRef.current = controller;

    setFalsifyRunning(true);
    setFalsifyError(null);

    try {
      const response = await fetch('/api/v1/darwin/falsify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(activePreset.payload),
        signal: controller.signal,
      });

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }

      const json = (await response.json()) as {
        success?: boolean;
        data?: FalsificationApiReport;
        error?: { message?: string };
      };

      if (controller.signal.aborted) return;

      if (json.success && json.data) {
        setFalsifyResult(json.data);
        setLastPresetRan(activePreset.label);
        pushToast(
          `Falsification complete (${activePreset.label}): ${json.data.verdict} (${json.data.passedFactors.length} passed, ${json.data.rejectedFactors.length} rejected, R0 ${json.data.crowdingR0Before.toFixed(2)} -> ${json.data.crowdingR0After.toFixed(2)}).`,
          json.data.verdict === 'VERIFIED' ? 'success' : 'warning'
        );
      } else {
        setFalsifyError(json.error?.message ?? 'Falsification gate returned invalid payload');
      }
    } catch (err: unknown) {
      if (controller.signal.aborted) return;
      if (err instanceof Error && err.name === 'AbortError') return;
      setFalsifyError('Failed to execute live BH-FDR falsification gate');
    } finally {
      if (!controller.signal.aborted) {
        setFalsifyRunning(false);
      }
    }
  };

  const handleScanPolytope = async () => {
    polytopeAbortRef.current?.abort();
    const controller = new AbortController();
    polytopeAbortRef.current = controller;

    setPolytopeRunning(true);
    setPolytopeError(null);

    try {
      const response = await fetch(`/api/v1/darwin/polytope?capital=${capital}`, {
        signal: controller.signal,
      });
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }
      const json = (await response.json()) as {
        success?: boolean;
        data?: PolytopeApiReport;
        error?: { message?: string };
      };
      if (controller.signal.aborted) return;

      if (json.success && json.data) {
        setPolytopeResult(json.data);
        pushToast(
          `POLYTOPE-ORACLE sealed (${json.data.violationsBefore} -> ${json.data.violationsAfter} breaches, ${json.data.coherenceEdgeBps.toFixed(0)} bps, Ed25519 ${json.data.seal.receiptId.slice(0, 8)}).`,
          'success'
        );
      } else {
        setPolytopeError(json.error?.message ?? 'Polytope scan returned invalid payload');
      }
    } catch (err: unknown) {
      if (controller.signal.aborted) return;
      if (err instanceof Error && err.name === 'AbortError') return;
      setPolytopeError('Failed to run live POLYTOPE-ORACLE scan');
    } finally {
      if (!controller.signal.aborted) {
        setPolytopeRunning(false);
      }
    }
  };

  const handleRunPreMortem = async () => {
    premortemAbortRef.current?.abort();
    const controller = new AbortController();
    premortemAbortRef.current = controller;

    setPremortemRunning(true);
    setPremortemError(null);

    try {
      const response = await fetch('/api/v1/darwin/premortem', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
        signal: controller.signal,
      });
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }
      const json = (await response.json()) as {
        success?: boolean;
        data?: PreMortemApiReport;
        error?: { message?: string };
      };
      if (controller.signal.aborted) return;

      if (json.success && json.data) {
        setPremortemResult(json.data);
        pushToast(
          `DARWIN-THYMUS PreMortem sealed: ${json.data.verdict} (S_immune ${json.data.sImmune >= 0 ? '+' : ''}${json.data.sImmune.toFixed(3)}, Ed25519 ${json.data.seal.receiptId.slice(0, 8)}).`,
          json.data.verdict === 'COMMIT_ALLOWED' ? 'success' : 'warning'
        );
      } else {
        setPremortemError(json.error?.message ?? 'PreMortem gate returned invalid payload');
      }
    } catch (err: unknown) {
      if (controller.signal.aborted) return;
      if (err instanceof Error && err.name === 'AbortError') return;
      setPremortemError('Failed to execute live DARWIN-THYMUS PreMortem gate');
    } finally {
      if (!controller.signal.aborted) {
        setPremortemRunning(false);
      }
    }
  };

  const buildRebalanceJson = (payload: DarwinRegimePayload): string => {
    const orders: PaperOrderPreviewItem[] =
      payload.paperOrderPreview && payload.paperOrderPreview.length > 0
        ? payload.paperOrderPreview.map((item) => ({
            ...item,
            dryRun: true,
          }))
        : payload.holdings.map((h) => ({
            symbol: h.ticker,
            side: 'buy',
            notionalUsd: h.allocatedUsd,
            estShares:
              typeof h.estShares === 'number'
                ? h.estShares
                : h.lastPrice !== null && h.lastPrice > 0
                  ? Number((h.allocatedUsd / h.lastPrice).toFixed(2))
                  : null,
            targetWeight: h.regimeAdjustedWeight,
            dryRun: true,
          }));

    return JSON.stringify(
      {
        engine: payload.engine ?? 'frontier-alpha-darwin-v1',
        asOfDate: payload.asOfDate,
        capitalUsd: payload.capitalUsd,
        regimeStatus: payload.regime.status,
        grossEquityScale: payload.regime.grossEquityScale,
        defensiveReserveScale: payload.regime.defensiveReserveScale,
        dryRun: true,
        notice: 'Read-only dry-run paper rebalance blotter. No live brokerage orders executed.',
        orders,
      },
      null,
      2
    );
  };

  const handleCopyRebalanceJson = async () => {
    if (!data) return;
    const text = buildRebalanceJson(data);
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
      }
      setCopiedJson(true);
      pushToast(
        `Copied dryRun:true Rebalance JSON (${data.holdings.length} positions, ${formatUsd(data.capitalUsd)}) to clipboard.`,
        'success'
      );
      if (copyTimerRef.current) {
        clearTimeout(copyTimerRef.current);
      }
      copyTimerRef.current = setTimeout(() => {
        setCopiedJson(false);
      }, 2000);
    } catch {
      setCopiedJson(false);
      pushToast('Clipboard unavailable. Expand blotter to inspect dryRun:true sizing.', 'warning');
    }
  };

  if (loading && !data) {
    return (
      <div
        className="relative overflow-hidden rounded-xl border p-5"
        style={{
          background: 'linear-gradient(180deg, rgba(16, 17, 27, 0.92) 0%, rgba(5, 5, 8, 0.96) 100%)',
          borderColor: 'rgba(255, 255, 255, 0.09)',
        }}
      >
        <div className="sovereign-bar absolute inset-x-0 top-0" aria-hidden="true" />
        <p className="mono text-xs uppercase tracking-[0.22em] text-gray-400">
          Loading Darwin-Immune Phase 2B Regime...
        </p>
      </div>
    );
  }

  if (error && !data) {
    return (
      <div
        className="relative overflow-hidden rounded-xl border p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
        style={{
          background: 'linear-gradient(180deg, rgba(16, 17, 27, 0.92) 0%, rgba(5, 5, 8, 0.96) 100%)',
          borderColor: 'rgba(255, 255, 255, 0.09)',
        }}
      >
        <div className="sovereign-bar absolute inset-x-0 top-0" aria-hidden="true" />
        <div>
          <p className="text-sm font-semibold text-gray-100">
            Darwin-Immune Falsification &amp; Burstiness Gate
          </p>
          <p className="text-xs text-gray-400 mt-1">{error}</p>
        </div>
        <a
          href={DARWIN_DECK_URL}
          target="_blank"
          rel="noreferrer"
          className={`px-3 py-1.5 rounded-lg text-xs font-semibold border text-gray-100 hover:border-purple-400/50 transition-colors motion-reduce:transition-none inline-flex items-center gap-1.5 self-start sm:self-auto ${FOCUS_RING_CLASS}`}
          style={{
            borderColor: 'rgba(255, 255, 255, 0.14)',
            background: 'rgba(16, 17, 27, 0.82)',
          }}
        >
          <span>Open Darwin Deck</span>
          <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
        </a>
      </div>
    );
  }

  if (!data) return null;

  const isDefensive = data.regime.status === 'DEFENSIVE_HAIRCUT';
  const grossPct = Math.round(data.regime.grossEquityScale * 100);
  const reservePct = Math.max(0, 100 - grossPct);
  const grossDollars = Math.round(data.capitalUsd * data.regime.grossEquityScale);
  const protectionDeltaUsd = Math.max(0, Math.round(data.capitalUsd * data.regime.defensiveReserveScale));
  const goldRatio = data.regime.defensiveGoldShare ?? 0.716;
  const goldSharePct = Math.round(goldRatio * 100);
  const tbillSharePct = Math.max(0, 100 - goldSharePct);
  const protectionGoldUsd = Math.round(protectionDeltaUsd * goldRatio);
  const protectionShyUsd = Math.max(0, protectionDeltaUsd - protectionGoldUsd);

  const plainEnglishVerdict = buildPlainEnglishRegimeVerdict(
    data.regime.status,
    data.regime.currentHarVolPct,
    data.regime.currentBurstinessBn,
    grossPct,
    reservePct
  );

  const coreHoldingsCount = data.holdings.filter((h) => h.ticker !== 'SHY').length;
  const hasShyReserve = data.holdings.some((h) => h.ticker === 'SHY');
  const coreEquityFilterCount = data.holdings.filter((h) => !isDefensiveSleeveHolding(h)).length;
  const defensiveFilterCount = data.holdings.filter((h) => isDefensiveSleeveHolding(h)).length;

  const visibleWeightPct = filteredAndSortedHoldings.reduce(
    (sum, h) => sum + h.regimeAdjustedWeight * 100,
    0
  );
  const visibleDollars = filteredAndSortedHoldings.reduce((sum, h) => sum + h.allocatedUsd, 0);

  const displayedVerdict = falsifyResult ? falsifyResult.verdict : data.falsificationSummary.verdict;
  const displayedDecoyPassed = falsifyResult
    ? falsifyResult.decoyPassed
    : data.falsificationSummary.decoyPassed;
  const displayedPassedCount = falsifyResult
    ? falsifyResult.passedFactors.length
    : data.falsificationSummary.passedFactors.length;
  const displayedRejectedCount = falsifyResult
    ? falsifyResult.rejectedFactors.length
    : Math.max(0, data.holdings.length - data.falsificationSummary.passedFactors.length);
  const displayedR0Before = falsifyResult
    ? falsifyResult.crowdingR0Before
    : data.falsificationSummary.crowdingR0Before;
  const displayedR0After = falsifyResult
    ? falsifyResult.crowdingR0After
    : data.falsificationSummary.crowdingR0After;
  const displayedQuarantined = falsifyResult
    ? falsifyResult.quarantinedCrowdedFactors
    : (data.falsificationSummary.quarantinedCrowdedFactors ?? []);
  const displayedPassedFactors = falsifyResult
    ? falsifyResult.passedFactors
    : data.falsificationSummary.passedFactors;

  const plainFalsificationSummary = buildPlainEnglishFalsificationSummary({
    verdict: displayedVerdict,
    passedCount: displayedPassedCount,
    rejectedCount: displayedRejectedCount,
    decoyPassed: displayedDecoyPassed,
    r0Before: displayedR0Before,
    r0After: displayedR0After,
    quarantinedCount: displayedQuarantined.length,
  });

  const renderSortIcon = (key: BlotterSortKey) => {
    if (sortKey !== key) {
      return <ArrowUpDown className="w-3 h-3 text-gray-500" aria-hidden="true" />;
    }
    return sortDir === 'asc' ? (
      <ArrowUp className="w-3 h-3 text-sky-300" aria-hidden="true" />
    ) : (
      <ArrowDown className="w-3 h-3 text-sky-300" aria-hidden="true" />
    );
  };

  const getAriaSort = (key: BlotterSortKey): 'ascending' | 'descending' | 'none' => {
    if (sortKey !== key) return 'none';
    return sortDir === 'asc' ? 'ascending' : 'descending';
  };

  return (
    <section
      aria-label="Darwin-Immune Phase 2B Command Panel"
      className="relative overflow-hidden rounded-xl border p-5 space-y-5 text-gray-100"
      style={{
        background:
          'radial-gradient(ellipse 70% 50% at 15% 0%, rgba(168, 85, 247, 0.14) 0%, transparent 65%), radial-gradient(ellipse 60% 45% at 90% 10%, rgba(56, 189, 248, 0.1) 0%, transparent 60%), linear-gradient(180deg, rgba(16, 17, 27, 0.94) 0%, rgba(5, 5, 8, 0.98) 100%)',
        borderColor: 'rgba(255, 255, 255, 0.09)',
        boxShadow: '0 18px 48px -24px rgba(123, 44, 255, 0.45)',
      }}
    >
      <div className="sovereign-bar absolute inset-x-0 top-0" aria-hidden="true" />

      {/* Top Command Bar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-start sm:items-center gap-3">
          <div
            className="w-10 h-10 rounded-xl bg-[image:var(--gradient-sovereign)] flex items-center justify-center shrink-0"
            style={{ boxShadow: '0 8px 24px -8px rgba(168, 85, 247, 0.7)' }}
          >
            <ShieldCheck className="w-5 h-5 text-white" aria-hidden="true" />
          </div>
          <div>
            <p className="mono text-[10px] tracking-[0.26em] uppercase text-gray-400">
              Black Amethyst Gate · As of {data.asOfDate} · {data.dataSource}
            </p>
            <h3 className="text-base sm:text-lg font-semibold text-gray-100">
              Darwin-Immune Phase 2B Burstiness &amp; Crowding Quarantine (R0)
            </h3>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span
            data-testid="darwin-regime-badge"
            className={`mono text-[10px] font-semibold uppercase tracking-[0.18em] px-3 py-1 rounded-full border inline-flex items-center gap-1.5 ${
              isDefensive
                ? 'border-amber-400/45 bg-amber-500/15 text-amber-200'
                : 'border-emerald-400/45 bg-emerald-500/15 text-emerald-200'
            }`}
          >
            <span
              className={`w-1.5 h-1.5 rounded-full ${
                isDefensive ? 'bg-amber-300' : 'bg-emerald-300'
              }`}
              aria-hidden="true"
            />
            {data.regime.status}
          </span>

          <a
            href={DARWIN_DECK_URL}
            target="_blank"
            rel="noreferrer"
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold border text-gray-100 hover:border-sky-400/50 hover:text-sky-200 transition-colors motion-reduce:transition-none inline-flex items-center gap-1.5 ${FOCUS_RING_CLASS}`}
            style={{
              borderColor: 'rgba(255, 255, 255, 0.12)',
              background: 'rgba(16, 17, 27, 0.82)',
            }}
          >
            <Activity className="w-3.5 h-3.5 text-sky-300" aria-hidden="true" />
            <span>235-Agent Deck</span>
            <ExternalLink className="w-3 h-3 text-gray-400" aria-hidden="true" />
          </a>
        </div>
      </div>

      {/* Plain-English Regime Verdict + Haircut Protection Delta Strip + Accessible Glossary */}
      <div
        className="rounded-xl p-4 border space-y-3"
        style={{
          background:
            'linear-gradient(135deg, rgba(168, 85, 247, 0.1) 0%, rgba(16, 17, 27, 0.86) 55%, rgba(56, 189, 248, 0.08) 100%)',
          borderColor: 'rgba(168, 85, 247, 0.28)',
        }}
      >
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
          <div className="space-y-1">
            <p className="mono text-[10px] uppercase tracking-[0.22em] text-purple-200">
              Live Posture Verdict
            </p>
            <p
              data-testid="darwin-plain-verdict"
              className="text-xs sm:text-sm text-gray-100 leading-relaxed"
            >
              {plainEnglishVerdict}
            </p>
          </div>

          <div
            data-testid="haircut-protection-delta"
            className="rounded-lg px-3.5 py-2.5 border border-amber-400/35 bg-amber-500/12 shrink-0"
          >
            <p className="mono text-[10px] uppercase tracking-[0.18em] text-amber-200">
              Haircut Protection Delta vs 100% Equity
            </p>
            <p className="mono text-xs sm:text-sm font-bold text-gray-100 mt-0.5 whitespace-nowrap tabular-nums">
              {formatUsd(protectionDeltaUsd)} shifted to GLD/SHY
            </p>
            <p className="mono text-[10px] text-amber-100/90 mt-0.5 whitespace-nowrap tabular-nums">
              +{formatUsd(protectionGoldUsd)} GLD / +{formatUsd(protectionShyUsd)} SHY at{' '}
              {formatUsd(data.capitalUsd)}
            </p>
          </div>
        </div>

        {/* Accessible Inline Metric Glossary Tooltips */}
        <div
          ref={glossaryContainerRef}
          className="pt-2 border-t flex flex-wrap items-center gap-2"
          style={{ borderColor: 'rgba(255, 255, 255, 0.08)' }}
        >
          <span className="mono text-[10px] uppercase tracking-[0.18em] text-gray-400 mr-1">
            Metric Glossary:
          </span>
          {GLOSSARY_ENTRIES.map((entry) => {
            const isOpen = openGlossary === entry.id;
            const popoverId = `darwin-glossary-${entry.id}`;
            return (
              <div key={entry.id} className="relative">
                <button
                  type="button"
                  aria-expanded={isOpen}
                  aria-controls={popoverId}
                  aria-describedby={isOpen ? popoverId : undefined}
                  onClick={() => setOpenGlossary((prev) => (prev === entry.id ? null : entry.id))}
                  onKeyDown={(event) => {
                    if (event.key === 'Escape' && isOpen) {
                      event.stopPropagation();
                      setOpenGlossary(null);
                    }
                  }}
                  className={`mono text-[10px] px-2.5 py-1 rounded-full border inline-flex items-center gap-1 transition-colors motion-reduce:transition-none ${FOCUS_RING_CLASS} ${
                    isOpen
                      ? 'border-sky-400/70 bg-sky-500/20 text-sky-100'
                      : 'border-white/15 bg-black/35 text-gray-300 hover:border-purple-400/50 hover:text-white'
                  }`}
                >
                  <Info className="w-3 h-3 text-sky-300" aria-hidden="true" />
                  <span>{entry.label}</span>
                </button>

                {isOpen && (
                  <div
                    id={popoverId}
                    role="tooltip"
                    className="absolute left-0 top-full mt-2 z-20 w-72 max-w-[calc(100vw-3rem)] rounded-lg p-3 border text-xs text-gray-200 shadow-xl"
                    style={{
                      background: 'rgba(10, 11, 20, 0.97)',
                      borderColor: 'rgba(56, 189, 248, 0.45)',
                      boxShadow: '0 14px 36px -12px rgba(0, 0, 0, 0.85)',
                    }}
                  >
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <span className="mono text-[10px] font-bold uppercase tracking-[0.16em] text-sky-200">
                        {entry.label}
                      </span>
                      <button
                        type="button"
                        aria-label={`Close ${entry.label} glossary`}
                        onClick={() => setOpenGlossary(null)}
                        className={`p-0.5 rounded text-gray-400 hover:text-white ${FOCUS_RING_CLASS}`}
                      >
                        <X className="w-3 h-3" aria-hidden="true" />
                      </button>
                    </div>
                    <p className="leading-relaxed text-gray-300">{entry.definition}</p>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Accessible Inline Toast Feedback Banner */}
      <div aria-live="polite" aria-atomic="true">
        {toast && (
          <div
            key={toast.id}
            role="status"
            data-testid="darwin-inline-toast"
            className={`rounded-lg px-3.5 py-2.5 border text-xs flex items-center justify-between gap-3 ${
              toast.tone === 'warning'
                ? 'border-amber-400/45 bg-amber-500/15 text-amber-100'
                : 'border-emerald-400/45 bg-emerald-500/15 text-emerald-100'
            }`}
          >
            <div className="flex items-center gap-2 min-w-0">
              <Check className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span className="mono text-[11px]">{toast.message}</span>
            </div>
            <button
              type="button"
              aria-label="Dismiss notification"
              onClick={() => setToast(null)}
              className={`p-1 rounded hover:bg-white/10 shrink-0 ${FOCUS_RING_CLASS}`}
            >
              <X className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
        )}
      </div>

      {/* Interactive Capital Allocator Bar */}
      <div
        className="rounded-xl p-3.5 border flex flex-col sm:flex-row sm:items-center justify-between gap-3"
        style={{
          background: 'rgba(16, 17, 27, 0.78)',
          borderColor: 'rgba(255, 255, 255, 0.09)',
        }}
      >
        <div className="flex items-center gap-2.5">
          <span className="mono text-[10px] uppercase tracking-[0.22em] text-gray-400">
            Capital Allocator
          </span>
          <span
            data-testid="darwin-active-capital"
            className="mono text-sm font-bold text-purple-300 whitespace-nowrap tabular-nums"
          >
            {formatUsd(data.capitalUsd)}
          </span>
          {isUpdatingCapital && (
            <span className="mono text-[10px] text-sky-300 inline-flex items-center gap-1">
              <RefreshCw className="w-3 h-3 animate-spin motion-reduce:animate-none" aria-hidden="true" />
              Updating...
            </span>
          )}
        </div>

        <div
          className="flex flex-wrap items-center gap-1.5"
          role="group"
          aria-label="Capital allocation presets"
        >
          {CAPITAL_PRESETS.map((preset) => {
            const selected = capital === preset.value;
            return (
              <button
                key={preset.value}
                type="button"
                aria-pressed={selected}
                onClick={() => handleSelectCapital(preset.value)}
                className={`mono text-xs font-semibold px-3 py-1.5 rounded-lg border transition-all motion-reduce:transition-none animate-press ${FOCUS_RING_CLASS} ${
                  selected
                    ? 'border-purple-400/70 bg-purple-500/25 text-white shadow-[0_0_18px_-6px_rgba(168,85,247,0.85)]'
                    : 'border-white/10 bg-black/30 text-gray-300 hover:border-purple-400/40 hover:text-white'
                }`}
              >
                {preset.label}
              </button>
            );
          })}
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-lg px-3.5 py-2.5 border border-amber-400/40 bg-amber-500/10 text-xs text-amber-200 flex items-center gap-2"
        >
          <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>{error}. Showing last loaded snapshot.</span>
        </div>
      )}

      {/* Visual Phase 2B Dual-Metric SVG Gauge + Effective Bets + Gross Exposure Bar */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        <div className="xl:col-span-8">
          <Phase2BDualMetricGauge
            harVolPct={data.regime.currentHarVolPct}
            q90SpyAbsReturn={data.regime.q90SpyAbsReturn}
            burstinessBn={data.regime.currentBurstinessBn}
            shockDensity21d={data.regime.shockDensity21d}
            recentShockCount126d={data.regime.recentShockCount126d}
            isDefensive={isDefensive}
          />
        </div>

        <div className="xl:col-span-4 flex flex-col justify-between gap-3">
          {/* Effective Independent Bets Card */}
          <div
            className="rounded-xl p-4 border flex-1 flex flex-col justify-between"
            style={{
              background: 'rgba(16, 17, 27, 0.82)',
              borderColor: 'rgba(255, 255, 255, 0.09)',
            }}
          >
            <div className="flex items-center justify-between gap-2">
              <p className="mono text-[10px] uppercase tracking-[0.2em] text-gray-400">
                Effective Independent Bets
              </p>
              <span className="mono text-[10px] px-2 py-0.5 rounded-full border border-sky-400/35 bg-sky-500/15 text-sky-200 whitespace-nowrap tabular-nums">
                R0 {data.crowding.r0.toFixed(2)}
              </span>
            </div>
            <div className="mt-2 flex items-baseline gap-2">
              <span className="mono text-2xl font-bold text-gray-100 tabular-nums">
                {EFFECTIVE_BETS_DARWIN.toFixed(2)}
              </span>
              <span className="mono text-xs text-gray-400 tabular-nums">
                vs {EFFECTIVE_BETS_BASELINE.toFixed(2)} baseline
              </span>
            </div>
            <p className="text-[11px] text-gray-400 mt-1.5">
              Chokepoint Barbell orthogonality vs crowded Mag-7 basket (r cap {data.crowding.threshold.toFixed(2)}).
            </p>
          </div>

          {/* Target Gross Equity Exposure Bar */}
          <div
            className="rounded-xl p-4 border"
            style={{
              background: 'rgba(16, 17, 27, 0.82)',
              borderColor: 'rgba(255, 255, 255, 0.09)',
            }}
          >
            <div className="flex items-center justify-between gap-2 mb-2">
              <p className="mono text-[10px] uppercase tracking-[0.2em] text-gray-400">
                Target Gross Equity Exposure
              </p>
              <span className="mono text-xs font-bold text-sky-300 whitespace-nowrap tabular-nums">
                {grossPct}% Eq / {reservePct}% Res
              </span>
            </div>

            <div
              role="progressbar"
              aria-label="Target gross equity exposure"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={grossPct}
              className="h-3 w-full rounded-full overflow-hidden flex border border-white/10 bg-black/50"
            >
              <div
                className="h-full transition-all duration-300 motion-reduce:transition-none"
                style={{
                  width: `${grossPct}%`,
                  background: 'linear-gradient(90deg, var(--brand-amethyst), var(--brand-cyan))',
                }}
              />
              {reservePct > 0 && (
                <div
                  className="h-full transition-all duration-300 motion-reduce:transition-none"
                  style={{
                    width: `${reservePct}%`,
                    background: 'linear-gradient(90deg, var(--brand-gold), rgba(215, 178, 109, 0.45))',
                  }}
                />
              )}
            </div>

            <div className="flex items-center justify-between gap-2 mt-2 mono text-[10px] text-gray-400 tabular-nums">
              <span className="whitespace-nowrap">Equity: {formatUsd(grossDollars)}</span>
              <span className="whitespace-nowrap">
                Reserve: {formatUsd(protectionDeltaUsd)} ({goldSharePct}% GLD / {tbillSharePct}% SHY)
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Interactive Live BH-FDR + Crowding R0 Falsification Runner */}
      <div
        className="rounded-xl p-4 border space-y-3.5"
        style={{
          background: 'rgba(16, 17, 27, 0.82)',
          borderColor: 'rgba(255, 255, 255, 0.09)',
        }}
      >
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <FlaskConical className="w-4 h-4 text-purple-300 shrink-0" aria-hidden="true" />
            <div>
              <p className="mono text-[10px] uppercase tracking-[0.22em] text-gray-400">
                Interactive Statistical Gate · POST /api/v1/darwin/falsify
              </p>
              <h4 className="text-sm font-semibold text-gray-100">
                Live BH-FDR + Crowding R0 Falsification Runner
              </h4>
            </div>
          </div>

          <button
            type="button"
            onClick={handleRunFalsification}
            disabled={falsifyRunning}
            className={`px-3.5 py-2 rounded-lg text-xs font-semibold text-white border border-purple-400/50 transition-all motion-reduce:transition-none animate-press disabled:opacity-60 inline-flex items-center justify-center gap-2 self-start md:self-auto ${FOCUS_RING_CLASS}`}
            style={{
              background: 'linear-gradient(90deg, rgba(123, 44, 255, 0.85), rgba(56, 189, 248, 0.72))',
            }}
          >
            {falsifyRunning ? (
              <RefreshCw className="w-3.5 h-3.5 animate-spin motion-reduce:animate-none" aria-hidden="true" />
            ) : (
              <FlaskConical className="w-3.5 h-3.5" aria-hidden="true" />
            )}
            <span>{falsifyRunning ? 'Running BH-FDR Gate...' : 'Run Falsification Gate'}</span>
          </button>
        </div>

        {/* Preset Switcher */}
        <div className="space-y-2">
          <div
            className="flex flex-wrap items-center gap-2"
            role="group"
            aria-label="Falsification test presets"
          >
            {FALSIFICATION_PRESETS.map((preset) => {
              const active = preset.id === selectedPreset;
              return (
                <button
                  key={preset.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setSelectedPreset(preset.id)}
                  className={`mono text-[11px] px-3 py-1.5 rounded-lg border transition-colors motion-reduce:transition-none ${FOCUS_RING_CLASS} ${
                    active
                      ? 'border-sky-400/60 bg-sky-500/20 text-sky-100'
                      : 'border-white/10 bg-black/30 text-gray-300 hover:border-purple-400/40 hover:text-white'
                  }`}
                >
                  {preset.label}
                </button>
              );
            })}
          </div>
          <p className="text-xs text-gray-400">{activePreset.summary}</p>
        </div>

        {falsifyError && (
          <div
            role="alert"
            className="rounded-lg px-3 py-2 border border-rose-400/40 bg-rose-500/15 text-xs text-rose-200"
          >
            {falsifyError}
          </div>
        )}

        {/* Live Telemetry Readout */}
        <div
          data-testid="falsification-telemetry"
          className="grid grid-cols-2 lg:grid-cols-4 gap-2.5"
        >
          <div
            className="rounded-lg p-3 border"
            style={{
              background: 'rgba(5, 5, 8, 0.65)',
              borderColor: 'rgba(255, 255, 255, 0.08)',
            }}
          >
            <p className="mono text-[10px] uppercase text-gray-400">
              {falsifyResult ? `Live Verdict (${lastPresetRan})` : 'Snapshot Verdict'}
            </p>
            <p
              className={`mono text-xs sm:text-sm font-bold mt-1 ${
                displayedVerdict === 'VERIFIED' ? 'text-emerald-300' : 'text-amber-300'
              }`}
            >
              {displayedVerdict}
            </p>
          </div>

          <div
            className="rounded-lg p-3 border"
            style={{
              background: 'rgba(5, 5, 8, 0.65)',
              borderColor: 'rgba(255, 255, 255, 0.08)',
            }}
          >
            <p className="mono text-[10px] uppercase text-gray-400">Passed / Rejected</p>
            <p className="mono text-xs sm:text-sm font-bold text-gray-100 mt-1 whitespace-nowrap tabular-nums">
              {displayedPassedCount} passed / {displayedRejectedCount} rejected
            </p>
          </div>

          <div
            className="rounded-lg p-3 border"
            style={{
              background: 'rgba(5, 5, 8, 0.65)',
              borderColor: 'rgba(255, 255, 255, 0.08)',
            }}
          >
            <p className="mono text-[10px] uppercase text-gray-400">Decoy Control</p>
            <p
              className={`mono text-xs sm:text-sm font-bold mt-1 ${
                displayedDecoyPassed ? 'text-rose-300' : 'text-emerald-300'
              }`}
            >
              decoyPassed: {String(displayedDecoyPassed)}
            </p>
          </div>

          <div
            className="rounded-lg p-3 border"
            style={{
              background: 'rgba(5, 5, 8, 0.65)',
              borderColor: 'rgba(255, 255, 255, 0.08)',
            }}
          >
            <p className="mono text-[10px] uppercase text-gray-400">Crowding R0 Quarantine</p>
            <p className="mono text-xs sm:text-sm font-bold text-purple-300 mt-1 whitespace-nowrap tabular-nums">
              R0 {displayedR0Before.toFixed(2)} -&gt; {displayedR0After.toFixed(2)}
            </p>
          </div>
        </div>

        {/* Plain-English Falsification Gate Summary */}
        <div
          data-testid="falsification-plain-summary"
          className="rounded-lg px-3.5 py-2.5 border text-xs text-gray-200 leading-relaxed"
          style={{
            background: 'rgba(5, 5, 8, 0.55)',
            borderColor: 'rgba(255, 255, 255, 0.08)',
          }}
        >
          <span className="mono text-[10px] uppercase tracking-[0.18em] text-sky-300 mr-2">
            Gate Summary:
          </span>
          <span>{plainFalsificationSummary}</span>
        </div>

        {(displayedPassedFactors.length > 0 || displayedQuarantined.length > 0) && (
          <div className="flex flex-wrap items-center gap-2 pt-1">
            {displayedPassedFactors.map((factor) => (
              <span
                key={`pass-${factor}`}
                className="mono text-[10px] px-2.5 py-1 rounded-full border border-emerald-400/35 bg-emerald-500/15 text-emerald-200"
              >
                PASS: {factor}
              </span>
            ))}
            {displayedQuarantined.map((q) => (
              <span
                key={`quarantine-${q.factor}`}
                className="mono text-[10px] px-2.5 py-1 rounded-full border border-purple-400/45 bg-purple-500/20 text-purple-200"
              >
                QUARANTINED: {q.factor} (clone of {q.cloneOf}, r={q.correlation.toFixed(2)})
              </span>
            ))}
          </div>
        )}
      </div>

      {/* Compact Live PreMortem & Polytope Seal Status Strip */}
      <div
        data-testid="premortem-polytope-seal-strip"
        className="rounded-xl p-4 border space-y-3"
        style={{
          background:
            'linear-gradient(135deg, rgba(56, 189, 248, 0.08) 0%, rgba(16, 17, 27, 0.88) 55%, rgba(168, 85, 247, 0.1) 100%)',
          borderColor: 'rgba(56, 189, 248, 0.28)',
        }}
      >
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-2.5">
          <div className="flex items-center gap-2">
            <KeyRound className="w-4 h-4 text-sky-300 shrink-0" aria-hidden="true" />
            <div>
              <p className="mono text-[10px] uppercase tracking-[0.22em] text-sky-200">
                DARWIN-THYMUS v2 · Ed25519 Pre-Commit Seal
              </p>
              <h4 className="text-sm font-semibold text-gray-100">
                PreMortem &amp; Polytope Seal
              </h4>
            </div>
          </div>

          <a
            href={DARWIN_FRONTIER_V2_URL}
            target="_blank"
            rel="noreferrer"
            className={`mono text-[11px] font-semibold px-3 py-1.5 rounded-lg border border-sky-400/45 bg-sky-500/15 text-sky-100 hover:bg-sky-500/25 transition-colors motion-reduce:transition-none inline-flex items-center gap-1.5 self-start md:self-auto ${FOCUS_RING_CLASS}`}
          >
            <span>Open Frontier v2 Lab</span>
            <ExternalLink className="w-3 h-3" aria-hidden="true" />
          </a>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
          {/* POLYTOPE-ORACLE Live Strip Cell */}
          <div
            data-testid="polytope-seal-card"
            className="rounded-lg p-3 border space-y-2"
            style={{
              background: 'rgba(5, 5, 8, 0.68)',
              borderColor: 'rgba(255, 255, 255, 0.09)',
            }}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <Radar className="w-3.5 h-3.5 text-purple-300 shrink-0" aria-hidden="true" />
                <span className="mono text-[11px] font-semibold text-gray-100">
                  POLYTOPE-ORACLE
                </span>
                <span className="mono text-[10px] px-1.5 py-0.5 rounded border border-amber-400/35 bg-amber-500/10 text-amber-200">
                  dryRun: true
                </span>
              </div>
              <button
                type="button"
                onClick={handleScanPolytope}
                disabled={polytopeRunning}
                className={`mono text-[10px] font-semibold px-2.5 py-1 rounded-md border border-purple-400/50 bg-purple-500/20 text-purple-100 hover:bg-purple-500/30 disabled:opacity-60 inline-flex items-center gap-1.5 transition-colors motion-reduce:transition-none ${FOCUS_RING_CLASS}`}
              >
                {polytopeRunning ? (
                  <RefreshCw className="w-3 h-3 animate-spin motion-reduce:animate-none" aria-hidden="true" />
                ) : (
                  <Radar className="w-3 h-3" aria-hidden="true" />
                )}
                <span>{polytopeRunning ? 'Scanning...' : 'Scan Live Polytope'}</span>
              </button>
            </div>

            {polytopeError && (
              <p role="alert" className="text-[11px] text-rose-300 mono">
                {polytopeError}
              </p>
            )}

            {polytopeResult ? (
              <div className="flex flex-wrap items-center gap-1.5 mono text-[10px] tabular-nums">
                <span className="px-2 py-0.5 rounded-full border border-emerald-400/35 bg-emerald-500/15 text-emerald-200">
                  PM {polytopeResult.venues.polymarket.live ? `live ${polytopeResult.venues.polymarket.count}` : 'fallback'}
                </span>
                <span className="px-2 py-0.5 rounded-full border border-sky-400/35 bg-sky-500/15 text-sky-200">
                  Kalshi {polytopeResult.venues.kalshi.live ? `live ${polytopeResult.venues.kalshi.count}` : 'fallback'}
                </span>
                <span className="px-2 py-0.5 rounded-full border border-purple-400/35 bg-purple-500/15 text-purple-200">
                  Breaches {polytopeResult.violationsBefore} -&gt; {polytopeResult.violationsAfter} ({polytopeResult.coherenceEdgeBps.toFixed(0)} bps)
                </span>
                <span className="px-2 py-0.5 rounded-full border border-white/15 bg-white/5 text-gray-200">
                  R0 {polytopeResult.crowdingR0After.toFixed(2)} | Ed25519 {polytopeResult.seal.receiptId.slice(0, 8)}
                </span>
              </div>
            ) : (
              <p className="text-[11px] text-gray-400">
                Live Polymarket + Kalshi 6-node Frechet-Boole coherence scan with 0.25x Kelly caps and Ed25519 pre-commit seal.
              </p>
            )}
          </div>

          {/* DARWIN-THYMUS PreMortem Live Strip Cell */}
          <div
            data-testid="premortem-seal-card"
            className="rounded-lg p-3 border space-y-2"
            style={{
              background: 'rgba(5, 5, 8, 0.68)',
              borderColor: 'rgba(255, 255, 255, 0.09)',
            }}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-sky-300 shrink-0" aria-hidden="true" />
                <span className="mono text-[11px] font-semibold text-gray-100">
                  DARWIN-THYMUS PreMortem
                </span>
                <span className="mono text-[10px] px-1.5 py-0.5 rounded border border-emerald-400/35 bg-emerald-500/10 text-emerald-200">
                  D_KL=0 unseen
                </span>
              </div>
              <button
                type="button"
                onClick={handleRunPreMortem}
                disabled={premortemRunning}
                className={`mono text-[10px] font-semibold px-2.5 py-1 rounded-md border border-sky-400/50 bg-sky-500/20 text-sky-100 hover:bg-sky-500/30 disabled:opacity-60 inline-flex items-center gap-1.5 transition-colors motion-reduce:transition-none ${FOCUS_RING_CLASS}`}
              >
                {premortemRunning ? (
                  <RefreshCw className="w-3 h-3 animate-spin motion-reduce:animate-none" aria-hidden="true" />
                ) : (
                  <KeyRound className="w-3 h-3" aria-hidden="true" />
                )}
                <span>{premortemRunning ? 'Sealing...' : 'Run PreMortem Seal'}</span>
              </button>
            </div>

            {premortemError && (
              <p role="alert" className="text-[11px] text-rose-300 mono">
                {premortemError}
              </p>
            )}

            {premortemResult ? (
              <div className="flex flex-wrap items-center gap-1.5 mono text-[10px] tabular-nums">
                <span
                  className={`px-2 py-0.5 rounded-full border ${
                    premortemResult.verdict === 'COMMIT_ALLOWED'
                      ? 'border-emerald-400/40 bg-emerald-500/15 text-emerald-200'
                      : 'border-amber-400/40 bg-amber-500/15 text-amber-200'
                  }`}
                >
                  {premortemResult.verdict}
                </span>
                <span className="px-2 py-0.5 rounded-full border border-sky-400/35 bg-sky-500/15 text-sky-200">
                  S_immune {premortemResult.sImmune >= 0 ? '+' : ''}
                  {premortemResult.sImmune.toFixed(3)}
                </span>
                <span className="px-2 py-0.5 rounded-full border border-purple-400/35 bg-purple-500/15 text-purple-200">
                  CEP {premortemResult.cepAudit.status}
                </span>
                <span className="px-2 py-0.5 rounded-full border border-white/15 bg-white/5 text-gray-200">
                  Ed25519 {premortemResult.seal.receiptId.slice(0, 8)}
                </span>
              </div>
            ) : (
              <p className="text-[11px] text-gray-400">
                Action-level FLEx x PreMortem log-odds gate with Metamorphic CEP audit and Ed25519 signed commit receipt.
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Collapsible Dry-Run Paper Rebalance Blotter + Copy JSON */}
      <div
        className="rounded-xl border overflow-hidden"
        style={{
          background: 'rgba(16, 17, 27, 0.82)',
          borderColor: 'rgba(255, 255, 255, 0.09)',
        }}
      >
        <div className="p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <button
            type="button"
            aria-expanded={blotterOpen}
            aria-controls="darwin-rebalance-blotter"
            onClick={() => setBlotterOpen((prev) => !prev)}
            className={`flex items-center gap-2.5 text-left group rounded-lg ${FOCUS_RING_CLASS}`}
          >
            <span className="w-7 h-7 rounded-lg border border-white/10 bg-black/40 flex items-center justify-center text-gray-300 group-hover:border-purple-400/50 group-hover:text-white transition-colors motion-reduce:transition-none">
              {blotterOpen ? (
                <ChevronUp className="w-4 h-4" aria-hidden="true" />
              ) : (
                <ChevronDown className="w-4 h-4" aria-hidden="true" />
              )}
            </span>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-sm font-semibold text-gray-100">
                  Dry-Run Paper Rebalance Blotter
                </span>
                <span className="mono text-[10px] px-2 py-0.5 rounded-full border border-sky-400/35 bg-sky-500/15 text-sky-200">
                  {coreHoldingsCount} Chokepoint{hasShyReserve ? ' + SHY Reserve' : ''}
                </span>
                <span className="mono text-[10px] px-2 py-0.5 rounded-full border border-amber-400/35 bg-amber-500/15 text-amber-200">
                  dryRun: true
                </span>
              </div>
              <p className="text-[11px] text-gray-400 mt-0.5">
                {blotterOpen
                  ? 'Hide 9-position Chokepoint Barbell sizing table'
                  : 'Expand 9-position Chokepoint Barbell live spot, target dollars, and share estimates'}
              </p>
            </div>
          </button>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleCopyRebalanceJson}
              className={`mono text-[11px] font-semibold px-3 py-1.5 rounded-lg border border-purple-400/40 bg-purple-500/15 text-purple-100 hover:bg-purple-500/25 transition-colors motion-reduce:transition-none inline-flex items-center gap-1.5 animate-press ${FOCUS_RING_CLASS}`}
            >
              {copiedJson ? (
                <Check className="w-3.5 h-3.5 text-emerald-300" aria-hidden="true" />
              ) : (
                <Copy className="w-3.5 h-3.5 text-purple-300" aria-hidden="true" />
              )}
              <span>{copiedJson ? 'Copied Rebalance JSON' : 'Copy Rebalance JSON'}</span>
            </button>

            <a
              href={DARWIN_DECK_URL}
              target="_blank"
              rel="noreferrer"
              className={`mono text-[11px] px-3 py-1.5 rounded-lg border border-white/10 bg-black/30 text-gray-300 hover:border-sky-400/40 hover:text-sky-200 transition-colors motion-reduce:transition-none inline-flex items-center gap-1.5 ${FOCUS_RING_CLASS}`}
            >
              <span>darwin.metaventionsai.com</span>
              <ExternalLink className="w-3 h-3" aria-hidden="true" />
            </a>
          </div>
        </div>

        {blotterOpen && (
          <div
            id="darwin-rebalance-blotter"
            className="border-t px-4 pb-4 pt-3 space-y-3"
            style={{ borderColor: 'rgba(255, 255, 255, 0.08)' }}
          >
            <div className="rounded-lg px-3 py-2 border border-amber-400/30 bg-amber-500/10 text-[11px] text-amber-200 mono flex flex-wrap items-center justify-between gap-2">
              <span>
                dryRun: true | Paper rebalance preview only. Zero live brokerage orders are transmitted.
              </span>
              <span className="whitespace-nowrap tabular-nums">
                Capital: {formatUsd(data.capitalUsd)}
              </span>
            </div>

            {/* Sleeve Filters & Sort Controls */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div
                className="flex flex-wrap items-center gap-1.5"
                role="group"
                aria-label="Filter blotter by sleeve"
              >
                {SLEEVE_FILTERS.map((filterOption) => {
                  const active = sleeveFilter === filterOption.id;
                  const count =
                    filterOption.id === 'all'
                      ? data.holdings.length
                      : filterOption.id === 'core-equity'
                        ? coreEquityFilterCount
                        : defensiveFilterCount;
                  return (
                    <button
                      key={filterOption.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setSleeveFilter(filterOption.id)}
                      className={`mono text-[11px] px-2.5 py-1 rounded-lg border transition-colors motion-reduce:transition-none ${FOCUS_RING_CLASS} ${
                        active
                          ? 'border-purple-400/65 bg-purple-500/25 text-white'
                          : 'border-white/10 bg-black/30 text-gray-300 hover:border-purple-400/40 hover:text-white'
                      }`}
                    >
                      {filterOption.label} ({count})
                    </button>
                  );
                })}
              </div>

              <span className="mono text-[10px] text-gray-400 whitespace-nowrap tabular-nums">
                Showing {filteredAndSortedHoldings.length} of {data.holdings.length} positions
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-white/10 mono text-[10px] uppercase text-gray-400">
                    <th className="py-2 pr-3 whitespace-nowrap" aria-sort={getAriaSort('ticker')}>
                      <button
                        type="button"
                        onClick={() => handleToggleSort('ticker')}
                        className={`inline-flex items-center gap-1 uppercase hover:text-white transition-colors motion-reduce:transition-none rounded px-1 -ml-1 ${FOCUS_RING_CLASS}`}
                      >
                        <span>Ticker</span>
                        {renderSortIcon('ticker')}
                      </button>
                    </th>
                    <th className="py-2 pr-3 whitespace-nowrap">Sleeve</th>
                    <th className="py-2 pr-3 text-right whitespace-nowrap">Spot Price</th>
                    <th
                      className="py-2 pr-3 text-right whitespace-nowrap"
                      aria-sort={getAriaSort('weight')}
                    >
                      <button
                        type="button"
                        onClick={() => handleToggleSort('weight')}
                        className={`inline-flex items-center justify-end gap-1 uppercase hover:text-white transition-colors motion-reduce:transition-none rounded px-1 -mr-1 ${FOCUS_RING_CLASS}`}
                      >
                        <span>Weight %</span>
                        {renderSortIcon('weight')}
                      </button>
                    </th>
                    <th
                      className="py-2 pr-3 text-right whitespace-nowrap"
                      aria-sort={getAriaSort('allocatedUsd')}
                    >
                      <button
                        type="button"
                        onClick={() => handleToggleSort('allocatedUsd')}
                        className={`inline-flex items-center justify-end gap-1 uppercase hover:text-white transition-colors motion-reduce:transition-none rounded px-1 -mr-1 ${FOCUS_RING_CLASS}`}
                      >
                        <span>Target USD</span>
                        {renderSortIcon('allocatedUsd')}
                      </button>
                    </th>
                    <th className="py-2 pr-3 text-right whitespace-nowrap">Est. Shares</th>
                    <th className="py-2 pr-3">Bottleneck Theme</th>
                    <th className="py-2 whitespace-nowrap">Cadence</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredAndSortedHoldings.map((h) => (
                    <tr
                      key={h.ticker}
                      data-testid={`blotter-row-${h.ticker}`}
                      className="border-b border-white/5 hover:bg-white/[0.03] transition-colors motion-reduce:transition-none"
                    >
                      <td className="py-2 pr-3 mono font-bold text-gray-100 whitespace-nowrap tabular-nums">
                        {h.ticker}
                        {h.ticker === 'SHY' && (
                          <span className="ml-1.5 text-[9px] px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-200 font-normal">
                            RESERVE
                          </span>
                        )}
                      </td>
                      <td className="py-2 pr-3 whitespace-nowrap">
                        <span
                          className={`mono text-[10px] px-2 py-0.5 rounded-full border ${sleeveChipClass(h.tier)}`}
                        >
                          {formatSleeveLabel(h.tier)}
                        </span>
                      </td>
                      <td className="py-2 pr-3 text-right mono text-gray-200 whitespace-nowrap tabular-nums">
                        {h.lastPrice !== null ? `$${h.lastPrice.toFixed(2)}` : '-'}
                      </td>
                      <td className="py-2 pr-3 text-right mono font-semibold text-sky-200 whitespace-nowrap tabular-nums">
                        {(h.regimeAdjustedWeight * 100).toFixed(1)}%
                      </td>
                      <td className="py-2 pr-3 text-right mono font-semibold text-purple-200 whitespace-nowrap tabular-nums">
                        {formatUsd(h.allocatedUsd)}
                      </td>
                      <td className="py-2 pr-3 text-right mono text-gray-200 whitespace-nowrap tabular-nums">
                        {formatShares(h)}
                      </td>
                      <td className="py-2 pr-3 text-gray-300">{h.theme}</td>
                      <td className="py-2 mono text-[10px] uppercase text-gray-400 whitespace-nowrap">
                        {h.cadence}
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="border-t border-white/10 mono text-[11px] font-semibold text-gray-200">
                    <td className="pt-2.5 pr-3 whitespace-nowrap" colSpan={3}>
                      Subtotal ({filteredAndSortedHoldings.length} rows | dryRun: true)
                    </td>
                    <td className="pt-2.5 pr-3 text-right whitespace-nowrap tabular-nums text-sky-200">
                      {visibleWeightPct.toFixed(1)}%
                    </td>
                    <td className="pt-2.5 pr-3 text-right whitespace-nowrap tabular-nums text-purple-200">
                      {formatUsd(visibleDollars)}
                    </td>
                    <td className="pt-2.5 pr-3 text-right text-gray-400 whitespace-nowrap" colSpan={3}>
                      Read-only paper rebalance preview
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
