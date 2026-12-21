/**
 * FRONTIER ALPHA - Martingale-CEGAR Sequential Admission & Nonstationary Regime Tau Gate
 *
 * Pure-TypeScript, zero-external-dependency statistical control modules implementing:
 *  1. Martingale-CEGAR (arXiv:2612.26143):
 *     Sequential admission and predictive participation of symbolic factor rules under
 *     delayed holding-period settlement lag. Partitions observations into k causal
 *     interleaved substreams matching the settlement lag, constructs anytime-valid
 *     test martingales (e-processes), enforces time-uniform SupFDR via e-BH, and
 *     decouples reversible probationary shadow weights from formal belief commitment.
 *  2. Nonstationary Environment Tau Gate (arXiv:2612.30728, Irene Aldridge):
 *     Distinguishes pure variance/noise drift (where cautious slow learners win) from
 *     genuine optimal-action rank reversals (where adaptive learners must react fast),
 *     modulating CVRF learning rate tau without whipsaw.
 */

import type { Phase2BRegimeReport } from './BurstinessRegime.js';

export type AdmissionStatus = 'FORMALLY_ADMITTED' | 'PROBATION' | 'REJECTED';

export interface MartingaleRuleCandidate {
  id: string;
  /** Chronological realized holding-period excess scores/returns (settled only). */
  observations: number[];
  /** Optional matched parent/benchmark series on the same timestamps for CalIUT paired gating. */
  parentObservations?: number[];
  /** Number of trailing unsettled observations still in flight (strictly excluded from e-process). */
  unsettledTailCount?: number;
}

export interface MartingaleAdmissionConfig {
  /** Target time-uniform SupFDR threshold (default: 0.05). */
  alpha?: number;
  /** Minimum causal holding-period settlement lag k >= 1 (default: 5 trading days). */
  settlementLag?: number;
  /** Require paired rank/return gain over parentObservations on identical substreams (CalIUT). */
  requirePairedParentGain?: boolean;
  /** Maximum reversible probationary shadow weight before formal admission (default: 0.15). */
  maxProbationWeight?: number;
  /** Minimum settled observations per candidate before formal commitment (default: 10). */
  minSettledObservations?: number;
  /** Grid of conservative betting fractions for empirical-Bernstein e-process mixture. */
  bettingGrid?: number[];
}

export interface MartingaleRuleResult {
  id: string;
  settledCount: number;
  unsettledExcludedCount: number;
  substreamCount: number;
  /** Averaged anytime-valid e-value across causal interleaved substreams (CalAbs). */
  calAbsEValue: number;
  /** Paired parent-improvement e-value across identical substreams (CalIUT), null if unused. */
  calIutEValue: number | null;
  /** Effective e-value governing e-BH SupFDR threshold (min of CalAbs and CalIUT when paired). */
  effectiveEValue: number;
  /** Time-uniform e-BH threshold m / (rank * alpha) required for formal commitment. */
  eBhThreshold: number;
  /** Anytime-valid empirical upper bound on false-discovery probability for this rule. */
  anytimePValue: number;
  status: AdmissionStatus;
  /** Reversible shadow participation weight in [0, maxProbationWeight] when PROBATION, 1 when ADMITTED, 0 when REJECTED. */
  participationWeight: number;
  meanSettledScore: number;
}

export interface MartingaleAdmissionReport {
  alpha: number;
  settlementLag: number;
  requirePairedParentGain: boolean;
  totalCandidates: number;
  admittedIds: string[];
  probationIds: string[];
  rejectedIds: string[];
  supFdrBound: number;
  results: MartingaleRuleResult[];
  citations: string[];
}

export type NonstationaryShiftType =
  | 'VARIANCE_DRIFT_ONLY'
  | 'RANK_REVERSAL'
  | 'STABLE';

export interface NonstationaryTauInput {
  /** Baseline CVRF learning rate tau before nonstationary modulation. */
  baseTau: number;
  /** Previous episode factor score ranking (factor -> score). */
  previousFactorScores: Record<string, number>;
  /** Current episode factor score ranking (factor -> score). */
  currentFactorScores: Record<string, number>;
  /** Current annualized volatility or realized dispersion. */
  currentVolPct?: number;
  /** Baseline/historical annualized volatility for drift ratio. */
  baselineVolPct?: number;
  /** Optional Phase 2B BurstinessRegime report for direct volatility/burstiness awareness. */
  regimeReport?: Phase2BRegimeReport;
  /** Volatility ratio threshold classifying variance drift (default: 1.25). */
  varianceDriftRatioThreshold?: number;
  /** Damping multiplier applied under VARIANCE_DRIFT_ONLY (default: 0.40). */
  varianceDriftDamping?: number;
  /** Boost multiplier applied under genuine RANK_REVERSAL (default: 1.25). */
  rankReversalBoost?: number;
  /** Upper bound on effective tau (default: 0.50). */
  maxTau?: number;
  /** Lower bound on effective tau (default: 0.02). */
  minTau?: number;
}

export interface NonstationaryTauReport {
  baseTau: number;
  effectiveTau: number;
  dampingFactor: number;
  regimeShiftType: NonstationaryShiftType;
  previousTopFactor: string | null;
  currentTopFactor: string | null;
  topRankFlipped: boolean;
  rankCorrelation: number;
  volRatio: number;
  rationale: string;
  citations: string[];
}

const DEFAULT_BETTING_GRID = [0.05, 0.12, 0.25, 0.45];

/**
 * Computes a single causal substream anytime-valid test martingale (e-process) for H0: E[X_t | F_{t-1}] <= 0.
 * Uses strictly predictable (past-only) running scale normalization and bounded tanh-winsorized increments
 * so E[1 + lambda * y_t | H0] <= 1 for symmetric/zero-mean nulls regardless of heavy tails.
 */
function computeSubstreamEProcess(values: number[], bettingGrid: number[]): number {
  if (values.length < 2) return 1.0;

  let mixtureSum = 0;
  for (const rawLambda of bettingGrid) {
    const lambda = Math.max(0.01, Math.min(0.8, rawLambda));
    let wealth = 1.0;
    let sumSq = 0;
    let count = 0;

    for (let i = 0; i < values.length; i++) {
      const x = values[i];
      if (!Number.isFinite(x)) continue;

      if (count >= 1) {
        // Strictly predictable scale from strictly prior settled observations only,
        // with a 1bp noise floor so floating-point dust cannot fabricate infinite Sharpe.
        const rmsPrev = Math.sqrt(Math.max(1e-8, sumSq / count));
        // Bounded normalized increment in (-1, 1) guarantees non-negative martingale wealth.
        const y = Math.tanh(x / (2 * rmsPrev));
        // Predictable quadratic penalty (empirical-Bernstein variance tax) keeps E[factor | H0] <= 1.
        const stepFactor = Math.exp(lambda * y - (lambda * lambda * y * y) / 2);
        wealth *= stepFactor;
        if (!Number.isFinite(wealth) || wealth > 1e12) {
          wealth = 1e12;
          break;
        }
      }

      sumSq += x * x;
      count++;
    }

    mixtureSum += wealth;
  }

  return Math.max(0, mixtureSum / bettingGrid.length);
}

/**
 * Interleaves a chronological sequence into k causal substreams spaced by settlementLag
 * so consecutive bets within any substream never overlap in holding period.
 */
export function computeInterleavedSubstreamEValue(
  series: number[],
  settlementLag: number,
  bettingGrid: number[] = DEFAULT_BETTING_GRID
): number {
  const k = Math.max(1, Math.floor(settlementLag));
  if (series.length < 2) return 1.0;

  const activeSubstreams = Math.min(k, series.length);
  let sumE = 0;
  let validStreams = 0;

  for (let offset = 0; offset < activeSubstreams; offset++) {
    const sub: number[] = [];
    for (let idx = offset; idx < series.length; idx += k) {
      const val = series[idx];
      if (Number.isFinite(val)) sub.push(val);
    }
    if (sub.length >= 2) {
      sumE += computeSubstreamEProcess(sub, bettingGrid);
      validStreams++;
    }
  }

  return validStreams > 0 ? sumE / validStreams : 1.0;
}

/**
 * Martingale-CEGAR sequential admission engine (arXiv:2612.26143).
 */
export function evaluateMartingaleAdmission(
  candidates: MartingaleRuleCandidate[],
  config: MartingaleAdmissionConfig = {}
): MartingaleAdmissionReport {
  const alpha = Math.max(1e-4, Math.min(0.5, config.alpha ?? 0.05));
  const settlementLag = Math.max(1, Math.floor(config.settlementLag ?? 5));
  const requirePairedParentGain = config.requirePairedParentGain ?? false;
  const maxProbationWeight = Math.max(0, Math.min(0.5, config.maxProbationWeight ?? 0.15));
  const minSettled = Math.max(2, Math.floor(config.minSettledObservations ?? 10));
  const bettingGrid =
    config.bettingGrid && config.bettingGrid.length > 0
      ? config.bettingGrid
      : DEFAULT_BETTING_GRID;

  const m = candidates.length;
  if (m === 0) {
    return {
      alpha,
      settlementLag,
      requirePairedParentGain,
      totalCandidates: 0,
      admittedIds: [],
      probationIds: [],
      rejectedIds: [],
      supFdrBound: alpha,
      results: [],
      citations: ['arXiv:2612.26143'],
    };
  }

  const rawEvaluations = candidates.map((cand) => {
    const excluded = Math.max(0, Math.floor(cand.unsettledTailCount ?? 0));
    const settledEnd = Math.max(0, cand.observations.length - excluded);
    const settled = cand.observations.slice(0, settledEnd).filter((v) => Number.isFinite(v));

    const meanSettledScore =
      settled.length > 0 ? settled.reduce((a, b) => a + b, 0) / settled.length : 0;

    const calAbsEValue = computeInterleavedSubstreamEValue(settled, settlementLag, bettingGrid);

    let calIutEValue: number | null = null;
    if (cand.parentObservations && cand.parentObservations.length > 0) {
      const len = Math.min(settled.length, Math.max(0, cand.parentObservations.length - excluded));
      const pairedDiffs: number[] = [];
      for (let i = 0; i < len; i++) {
        const diff = settled[i] - cand.parentObservations[i];
        if (Number.isFinite(diff)) pairedDiffs.push(diff);
      }
      calIutEValue = computeInterleavedSubstreamEValue(pairedDiffs, settlementLag, bettingGrid);
    }

    const effectiveEValue =
      requirePairedParentGain && calIutEValue !== null
        ? Math.min(calAbsEValue, calIutEValue)
        : calAbsEValue;

    return {
      id: cand.id,
      settledCount: settled.length,
      unsettledExcludedCount: Math.min(excluded, cand.observations.length),
      substreamCount: Math.min(settlementLag, Math.max(1, settled.length)),
      calAbsEValue,
      calIutEValue,
      effectiveEValue,
      meanSettledScore,
    };
  });

  // Sort descending by effectiveEValue for e-BH time-uniform SupFDR step-up admission.
  const ranked = rawEvaluations
    .slice()
    .sort((a, b) => b.effectiveEValue - a.effectiveEValue || a.id.localeCompare(b.id));

  // Find largest k* such that e_(k*) >= m / (k* * alpha) AND settledCount >= minSettled.
  let maxAdmittedRank = 0;
  for (let idx = 0; idx < m; idx++) {
    const rank = idx + 1;
    const threshold = m / (rank * alpha);
    if (ranked[idx].effectiveEValue >= threshold && ranked[idx].settledCount >= minSettled) {
      maxAdmittedRank = rank;
    }
  }

  const thresholdMap = new Map<string, { threshold: number; admitted: boolean }>();
  for (let idx = 0; idx < m; idx++) {
    const rank = idx + 1;
    const threshold = m / (rank * alpha);
    const eligible = rank <= maxAdmittedRank && ranked[idx].settledCount >= minSettled;
    thresholdMap.set(ranked[idx].id, { threshold, admitted: eligible });
  }

  const admittedIds: string[] = [];
  const probationIds: string[] = [];
  const rejectedIds: string[] = [];

  const results: MartingaleRuleResult[] = rawEvaluations.map((ev) => {
    const info = thresholdMap.get(ev.id)!;
    const anytimePValue = Math.min(1, 1 / Math.max(1, ev.effectiveEValue));

    let status: AdmissionStatus;
    let participationWeight = 0;

    if (info.admitted) {
      status = 'FORMALLY_ADMITTED';
      participationWeight = 1.0;
      admittedIds.push(ev.id);
    } else if (ev.effectiveEValue > 1.0 && ev.meanSettledScore > 0) {
      status = 'PROBATION';
      const denom = Math.max(Math.log(Math.max(1.5, info.threshold)), 1e-6);
      const progress = Math.max(0, Math.min(1, Math.log(ev.effectiveEValue) / denom));
      participationWeight = maxProbationWeight * progress;
      probationIds.push(ev.id);
    } else {
      status = 'REJECTED';
      participationWeight = 0;
      rejectedIds.push(ev.id);
    }

    return {
      ...ev,
      eBhThreshold: info.threshold,
      anytimePValue,
      status,
      participationWeight,
    };
  });

  return {
    alpha,
    settlementLag,
    requirePairedParentGain,
    totalCandidates: m,
    admittedIds,
    probationIds,
    rejectedIds,
    supFdrBound: alpha,
    results,
    citations: ['arXiv:2612.26143'],
  };
}

function spearmanRankCorrelation(xs: number[], ys: number[]): number {
  const n = Math.min(xs.length, ys.length);
  if (n < 2) return 1;

  const toRanks = (arr: number[]) => {
    const indexed = arr.slice(0, n).map((v, idx) => ({ v, idx })).sort((a, b) => b.v - a.v);
    const ranks = new Array<number>(n).fill(0);
    for (let i = 0; i < n; i++) ranks[indexed[i].idx] = i + 1;
    return ranks;
  };

  const rx = toRanks(xs);
  const ry = toRanks(ys);
  let dSq = 0;
  for (let i = 0; i < n; i++) {
    const d = rx[i] - ry[i];
    dSq += d * d;
  }
  return 1 - (6 * dSq) / (n * (n * n - 1));
}

/**
 * Nonstationary environment learning-rate modulator (arXiv:2612.30728).
 * Prevents fast-learner whipsaw during pure variance drift while preserving rapid
 * adaptation when the optimal factor ranking genuinely reverses.
 */
export function computeNonstationaryTauGate(
  input: NonstationaryTauInput
): NonstationaryTauReport {
  const minTau = input.minTau ?? 0.02;
  const maxTau = input.maxTau ?? 0.5;
  const driftThreshold = input.varianceDriftRatioThreshold ?? 1.25;
  const varianceDriftDamping = Math.max(0.1, Math.min(0.9, input.varianceDriftDamping ?? 0.4));
  const rankReversalBoost = Math.max(1.0, Math.min(2.0, input.rankReversalBoost ?? 1.25));

  const sharedKeys = Object.keys(input.previousFactorScores).filter(
    (k) =>
      Number.isFinite(input.previousFactorScores[k]) &&
      Number.isFinite(input.currentFactorScores[k])
  );

  const topOf = (scores: Record<string, number>, keys: string[]): string | null => {
    if (keys.length === 0) return null;
    return keys
      .slice()
      .sort((a, b) => scores[b] - scores[a] || a.localeCompare(b))[0];
  };

  const previousTopFactor = topOf(input.previousFactorScores, sharedKeys);
  const currentTopFactor = topOf(input.currentFactorScores, sharedKeys);
  const topRankFlipped =
    previousTopFactor !== null &&
    currentTopFactor !== null &&
    previousTopFactor !== currentTopFactor;

  const prevVec = sharedKeys.map((k) => input.previousFactorScores[k]);
  const currVec = sharedKeys.map((k) => input.currentFactorScores[k]);
  const rankCorrelation = spearmanRankCorrelation(prevVec, currVec);

  const curVol = input.currentVolPct ?? input.regimeReport?.currentHarVolPct ?? 15;
  const baseVol = Math.max(1e-6, input.baselineVolPct ?? 15);
  const volRatio = curVol / baseVol;
  const burstinessAlert = input.regimeReport?.status === 'DEFENSIVE_HAIRCUT';
  const highVarianceDrift = volRatio >= driftThreshold || burstinessAlert;

  let regimeShiftType: NonstationaryShiftType;
  let dampingFactor: number;
  let rationale: string;

  if (topRankFlipped || rankCorrelation < 0.25) {
    regimeShiftType = 'RANK_REVERSAL';
    dampingFactor = rankReversalBoost;
    rationale = `Optimal factor leader flipped (${previousTopFactor ?? 'none'} -> ${currentTopFactor ?? 'none'}, rank rho=${rankCorrelation.toFixed(2)}); allowing adaptive tau update.`;
  } else if (highVarianceDrift) {
    regimeShiftType = 'VARIANCE_DRIFT_ONLY';
    dampingFactor = varianceDriftDamping;
    rationale = `Volatility drifted (${volRatio.toFixed(2)}x baseline) without reversing top factor (${currentTopFactor ?? 'none'}, rank rho=${rankCorrelation.toFixed(2)}); damping tau to prevent noisy whipsaw.`;
  } else {
    regimeShiftType = 'STABLE';
    dampingFactor = 1.0;
    rationale = `Stationary volatility (${volRatio.toFixed(2)}x baseline) and preserved factor rank ordering (rho=${rankCorrelation.toFixed(2)}); retaining baseline tau.`;
  }

  const effectiveTau = Math.max(minTau, Math.min(maxTau, input.baseTau * dampingFactor));

  return {
    baseTau: input.baseTau,
    effectiveTau,
    dampingFactor,
    regimeShiftType,
    previousTopFactor,
    currentTopFactor,
    topRankFlipped,
    rankCorrelation,
    volRatio,
    rationale,
    citations: ['arXiv:2612.30728'],
  };
}
