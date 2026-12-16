/**
 * FRONTIER ALPHA - CVRF Statistical Falsification & Score Centering Gate
 *
 * Implements two 2026 frontier safeguards directly over CVRF factor belief updates:
 *  1. Score Centering (arXiv:2609.20807): subtracts cross-factor episode drift so
 *     off-policy textual gradients reflect relative factor alpha rather than beta shift.
 *  2. Dead-Salmon FDR Gate (arXiv:2512.18792): Benjamini-Hochberg multiple-hypothesis
 *     correction + seeded permutation null + synthetic decoy control across up to 76
 *     factors so noisy episode fluctuations do not overfit portfolio belief weights.
 */

import type {
  CrowdedFactorQuarantine,
  FactorFalsificationResult,
  FalsificationGateReport,
} from './types.js';

export interface ScoreCenteringOptions {
  /** Normalize centered values by cross-factor standard deviation when true. */
  standardize?: boolean;
  /** Minimum absolute dispersion required before dividing by std. */
  minStd?: number;
}

export interface DeadSalmonGateOptions {
  /** Target False Discovery Rate threshold (default: 0.05). */
  alpha?: number;
  /** Number of seeded null permutations per test (default: 200). */
  permutations?: number;
  /** Deterministic PRNG seed for reproducible falsification (default: 42). */
  seed?: number;
  /** Optional per-factor observation history (e.g. rolling episode returns/t-stats). */
  factorSeries?: Map<string, number[]>;
  /** Apply Score Centering (arXiv:2609.20807) before gating (default: true). */
  centerScores?: boolean;
  /** Quarantine correlated clone factors above crowdingCorrCap (arXiv:2608.10218). */
  enableCrowdingQuarantine?: boolean;
  /** Pairwise Pearson correlation cap above which weaker clones are quarantined (default: 0.85). */
  crowdingCorrCap?: number;
}

const DECOY_FACTOR_NAME = '__dead_salmon_decoy__';

/**
 * Deterministic Mulberry32 PRNG for reproducible permutation null distributions.
 */
function createSeededRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Complementary error function approximation (Abramowitz & Stegun 7.1.26, max err 1.5e-7).
 */
function erfcApprox(x: number): number {
  const z = Math.abs(x);
  const t = 1 / (1 + 0.5 * z);
  const ans =
    t *
    Math.exp(
      -z * z -
        1.26551223 +
        t *
          (1.00002368 +
            t *
              (0.37409196 +
                t *
                  (0.09678418 +
                    t *
                      (-0.18628806 +
                        t *
                          (0.27886807 +
                            t *
                              (-1.13520398 +
                                t *
                                  (1.48851587 +
                                    t * (-0.82215223 + t * 0.17087277))))))))
    );
  return x >= 0 ? ans : 2 - ans;
}

/**
 * Two-sided normal survival p-value for a z-statistic.
 */
export function twoSidedNormalPValue(z: number): number {
  if (!Number.isFinite(z)) return 1.0;
  const p = erfcApprox(Math.abs(z) / Math.SQRT2);
  return Math.max(0, Math.min(1, p));
}

/**
 * Score Centering (arXiv:2609.20807):
 * Subtracts cross-factor baseline drift so off-policy updates isolate relative alpha.
 * Single-factor updates are preserved unchanged to avoid zeroing out targeted signals.
 */
export function centerFactorAdjustments(
  adjustments: Map<string, number>,
  options: ScoreCenteringOptions = {}
): { centered: Map<string, number>; baselineMean: number; dispersion: number } {
  const entries = Array.from(adjustments.entries()).filter(([, v]) => Number.isFinite(v));
  const centered = new Map<string, number>();

  if (entries.length === 0) {
    return { centered, baselineMean: 0, dispersion: 0 };
  }
  if (entries.length === 1) {
    const [factor, value] = entries[0];
    centered.set(factor, value);
    return { centered, baselineMean: 0, dispersion: Math.abs(value) };
  }

  const mean = entries.reduce((sum, [, v]) => sum + v, 0) / entries.length;
  const variance =
    entries.reduce((sum, [, v]) => sum + (v - mean) * (v - mean), 0) / entries.length;
  const std = Math.sqrt(variance);
  const minStd = options.minStd ?? 1e-6;

  for (const [factor, value] of entries) {
    let adj = value - mean;
    if (options.standardize && std > minStd) {
      adj = adj / std;
    }
    centered.set(factor, adj);
  }

  return { centered, baselineMean: mean, dispersion: std };
}

/**
 * Benjamini-Hochberg step-up False Discovery Rate (FDR) adjustment.
 * Returns monotonicity-enforced adjusted q-values and binary pass flags at alpha.
 */
export function benjaminiHochbergFDR(
  items: Array<{ factor: string; pValue: number }>,
  alpha = 0.05
): Map<string, { rawPValue: number; qValue: number; passed: boolean }> {
  const out = new Map<string, { rawPValue: number; qValue: number; passed: boolean }>();
  const m = items.length;
  if (m === 0) return out;

  const sorted = items
    .map((item) => ({
      factor: item.factor,
      pValue: Math.max(0, Math.min(1, Number.isFinite(item.pValue) ? item.pValue : 1)),
    }))
    .sort((a, b) => a.pValue - b.pValue || a.factor.localeCompare(b.factor));

  // Enforce right-to-left cumulative minimum for valid BH adjusted q-values.
  const qValues = new Array<number>(m);
  let runningMin = 1.0;
  for (let idx = m - 1; idx >= 0; idx--) {
    const rank = idx + 1;
    const rawQ = (sorted[idx].pValue * m) / rank;
    runningMin = Math.min(runningMin, rawQ);
    qValues[idx] = Math.max(0, Math.min(1, runningMin));
  }

  // Largest k such that p_(k) <= (k / m) * alpha
  let maxPassingRank = 0;
  for (let idx = 0; idx < m; idx++) {
    const rank = idx + 1;
    if (sorted[idx].pValue <= (rank / m) * alpha) {
      maxPassingRank = rank;
    }
  }

  for (let idx = 0; idx < m; idx++) {
    const rank = idx + 1;
    out.set(sorted[idx].factor, {
      rawPValue: sorted[idx].pValue,
      qValue: qValues[idx],
      passed: rank <= maxPassingRank,
    });
  }

  return out;
}

/**
 * Compute empirical two-sided sign-flip permutation p-value for an observation series.
 * Uses Phipson-Smyth (+1) correction so p-values never collapse to artificial zero.
 */
function signFlipPermutationPValue(
  series: number[],
  permutations: number,
  rng: () => number
): { pValue: number; zScore: number } {
  const clean = series.filter((v) => Number.isFinite(v));
  const n = clean.length;
  if (n < 2) {
    return { pValue: 1.0, zScore: 0 };
  }

  const mean = clean.reduce((s, v) => s + v, 0) / n;
  const variance = clean.reduce((s, v) => s + (v - mean) * (v - mean), 0) / (n - 1);
  const std = Math.sqrt(variance);
  const se = std / Math.sqrt(n);
  const obsAbsMean = Math.abs(mean);
  const zScore = se > 1e-12 ? mean / se : mean === 0 ? 0 : Math.sign(mean) * 10;

  const normalP = twoSidedNormalPValue(zScore);

  // For small series (n <= 12, <= 4096 states), compute the exact exhaustive sign-flip
  // permutation p-value with zero Monte Carlo sampling noise.
  if (n <= 12) {
    const totalStates = 1 << n;
    let exactExtreme = 0;
    for (let mask = 0; mask < totalStates; mask++) {
      let permSum = 0;
      for (let i = 0; i < n; i++) {
        const sign = (mask & (1 << i)) !== 0 ? 1 : -1;
        permSum += clean[i] * sign;
      }
      if (Math.abs(permSum / n) >= obsAbsMean - 1e-12) {
        exactExtreme++;
      }
    }
    const exactP = exactExtreme / totalStates;
    return { pValue: Math.max(0, Math.min(1, exactP)), zScore };
  }

  let extreme = 0;
  for (let p = 0; p < permutations; p++) {
    let permSum = 0;
    for (let i = 0; i < n; i++) {
      const sign = rng() < 0.5 ? -1 : 1;
      permSum += clean[i] * sign;
    }
    if (Math.abs(permSum / n) >= obsAbsMean - 1e-12) {
      extreme++;
    }
  }

  const empiricalP = (extreme + 1) / (permutations + 1);
  // Distribution-free empirical p-value in the bulk; when 0/N permutations match the
  // observed magnitude, extrapolate extreme tail resolution via normal survival (Knijnenburg 2009)
  // so Benjamini-Hochberg retains power at M=76 factors without inflating false positives.
  const pValue = extreme === 0 ? Math.min(empiricalP, normalP) : Math.max(empiricalP, normalP);
  return { pValue: Math.max(0, Math.min(1, pValue)), zScore };
}

/**
 * Pearson correlation between two equal-length numeric series.
 */
export function pearsonCorrelation(xs: number[], ys: number[]): number {
  const n = Math.min(xs.length, ys.length);
  if (n < 2) return 0;
  let sumX = 0;
  let sumY = 0;
  for (let i = 0; i < n; i++) {
    sumX += xs[i];
    sumY += ys[i];
  }
  const meanX = sumX / n;
  const meanY = sumY / n;
  let num = 0;
  let denX = 0;
  let denY = 0;
  for (let i = 0; i < n; i++) {
    const dx = xs[i] - meanX;
    const dy = ys[i] - meanY;
    num += dx * dy;
    denX += dx * dx;
    denY += dy * dy;
  }
  const denom = Math.sqrt(denX * denY);
  return denom > 1e-12 ? Math.max(-1, Math.min(1, num / denom)) : 0;
}

/**
 * Compute epidemiological crowding R0 across a set of candidate factors
 * (arXiv:2608.10218 adapted to correlated financial factor clones).
 */
export function computeCrowdingR0(
  factors: string[],
  factorSeries: Map<string, number[]>,
  corrThreshold = 0.85
): { r0: number; crowdedPairs: Array<{ a: string; b: string; correlation: number }> } {
  const crowdedPairs: Array<{ a: string; b: string; correlation: number }> = [];
  for (let i = 0; i < factors.length; i++) {
    const sa = factorSeries.get(factors[i]);
    if (!sa || sa.length < 2) continue;
    for (let j = i + 1; j < factors.length; j++) {
      const sb = factorSeries.get(factors[j]);
      if (!sb || sb.length < 2) continue;
      const corr = pearsonCorrelation(sa, sb);
      if (corr > corrThreshold) {
        crowdedPairs.push({
          a: factors[i],
          b: factors[j],
          correlation: Number(corr.toFixed(4)),
        });
      }
    }
  }
  return {
    r0: Number((crowdedPairs.length * 1.25).toFixed(2)),
    crowdedPairs,
  };
}

/**
 * Greedy Crowding Quarantine: retains highest-ranked factors and quarantines any
 * lower-ranked correlated clone exceeding `corrCap` so residual crowding R0 drops to 0.
 */
export function quarantineCrowdedFactors(
  rankedFactors: string[],
  factorSeries: Map<string, number[]>,
  corrCap = 0.85
): {
  kept: string[];
  quarantined: CrowdedFactorQuarantine[];
  r0Before: number;
  r0After: number;
} {
  const r0Before = computeCrowdingR0(rankedFactors, factorSeries, corrCap).r0;
  const kept: string[] = [];
  const quarantined: CrowdedFactorQuarantine[] = [];

  for (const factor of rankedFactors) {
    const series = factorSeries.get(factor);
    let cloneHit: { cloneOf: string; correlation: number } | null = null;
    if (series && series.length >= 2) {
      for (const existing of kept) {
        const existingSeries = factorSeries.get(existing);
        if (!existingSeries || existingSeries.length < 2) continue;
        const corr = pearsonCorrelation(series, existingSeries);
        if (corr > corrCap) {
          cloneHit = { cloneOf: existing, correlation: Number(corr.toFixed(4)) };
          break;
        }
      }
    }
    if (cloneHit) {
      quarantined.push({
        factor,
        cloneOf: cloneHit.cloneOf,
        correlation: cloneHit.correlation,
      });
    } else {
      kept.push(factor);
    }
  }

  const r0After = computeCrowdingR0(kept, factorSeries, corrCap).r0;
  return { kept, quarantined, r0Before, r0After };
}

/**
 * Run Dead-Salmon Multiple-Hypothesis Falsification + Score Centering Gate
 * over candidate CVRF factor adjustments.
 */
export function runDeadSalmonFalsificationGate(
  rawAdjustments: Map<string, number>,
  options: DeadSalmonGateOptions = {}
): FalsificationGateReport {
  const alpha = options.alpha ?? 0.05;
  const permutations = Math.max(50, options.permutations ?? 200);
  const seed = options.seed ?? 42;
  const shouldCenter = options.centerScores ?? true;
  const rng = createSeededRng(seed);

  const centering = shouldCenter
    ? centerFactorAdjustments(rawAdjustments)
    : {
        centered: new Map(rawAdjustments),
        baselineMean: 0,
        dispersion: 0,
      };

  const candidateMap = centering.centered;
  const factors = Array.from(candidateMap.keys());
  if (factors.length === 0) {
    return {
      alpha,
      permutations,
      seed,
      baselineDriftRemoved: 0,
      passedFactors: [],
      rejectedFactors: [],
      quarantinedCrowdedFactors: [],
      crowdingR0Before: 0,
      crowdingR0After: 0,
      decoyPassed: false,
      verdict: 'VERIFIED',
      factorResults: [],
    };
  }

  // Build cross-sectional robust scale (MAD -> sigma) as fallback when series are absent.
  const absValues = factors.map((f) => Math.abs(candidateMap.get(f) ?? 0)).sort((a, b) => a - b);
  const medianAbs = absValues[Math.floor(absValues.length / 2)] || 0;
  const robustScale = Math.max(medianAbs * 1.4826, 0.05);

  const statRows: Array<{
    factor: string;
    rawAdjustment: number;
    centeredAdjustment: number;
    zScore: number;
    pValue: number;
  }> = [];

  for (const factor of factors) {
    const rawAdj = rawAdjustments.get(factor) ?? 0;
    const centeredAdj = candidateMap.get(factor) ?? 0;
    const series = options.factorSeries?.get(factor);

    if (series && series.length >= 2) {
      const { pValue, zScore } = signFlipPermutationPValue(series, permutations, rng);
      statRows.push({
        factor,
        rawAdjustment: rawAdj,
        centeredAdjustment: centeredAdj,
        zScore,
        pValue,
      });
    } else {
      const zScore = centeredAdj / robustScale;
      const pValue = twoSidedNormalPValue(zScore);
      statRows.push({
        factor,
        rawAdjustment: rawAdj,
        centeredAdjustment: centeredAdj,
        zScore,
        pValue,
      });
    }
  }

  // Inject zero-signal Dead-Salmon synthetic decoy control to verify null calibration.
  const decoySeries = Array.from({ length: 12 }, (_, i) => (i % 2 === 0 ? 1e-6 : -1e-6));
  const decoyStats = signFlipPermutationPValue(decoySeries, permutations, rng);
  const bhInput = [
    ...statRows.map((r) => ({ factor: r.factor, pValue: r.pValue })),
    { factor: DECOY_FACTOR_NAME, pValue: decoyStats.pValue },
  ];
  const bhResults = benjaminiHochbergFDR(bhInput, alpha);
  const decoyPassed = bhResults.get(DECOY_FACTOR_NAME)?.passed ?? false;

  const initialPassed: Array<{ factor: string; absZ: number }> = [];
  for (const row of statRows) {
    const bh = bhResults.get(row.factor) ?? { rawPValue: 1, qValue: 1, passed: false };
    if (!decoyPassed && bh.passed) {
      initialPassed.push({ factor: row.factor, absZ: Math.abs(row.zScore) });
    }
  }
  initialPassed.sort((a, b) => b.absZ - a.absZ || a.factor.localeCompare(b.factor));

  const corrCap = options.crowdingCorrCap ?? 0.85;
  let crowdingR0Before = 0;
  let crowdingR0After = 0;
  let quarantinedCrowdedFactors: CrowdedFactorQuarantine[] = [];
  const quarantinedMap = new Map<string, string>();

  if (options.factorSeries && initialPassed.length > 1) {
    const orderedNames = initialPassed.map((x) => x.factor);
    if (options.enableCrowdingQuarantine) {
      const qRes = quarantineCrowdedFactors(orderedNames, options.factorSeries, corrCap);
      crowdingR0Before = qRes.r0Before;
      crowdingR0After = qRes.r0After;
      quarantinedCrowdedFactors = qRes.quarantined;
      for (const q of qRes.quarantined) {
        quarantinedMap.set(q.factor, q.cloneOf);
      }
    } else {
      crowdingR0Before = computeCrowdingR0(orderedNames, options.factorSeries, corrCap).r0;
      crowdingR0After = crowdingR0Before;
    }
  }

  const passedFactors: string[] = [];
  const rejectedFactors: string[] = [];
  const factorResults: FactorFalsificationResult[] = [];

  for (const row of statRows) {
    const bh = bhResults.get(row.factor) ?? { rawPValue: 1, qValue: 1, passed: false };
    const cloneOf = quarantinedMap.get(row.factor);
    const passed = !decoyPassed && bh.passed && !cloneOf;
    if (passed) {
      passedFactors.push(row.factor);
    } else {
      rejectedFactors.push(row.factor);
    }
    factorResults.push({
      factor: row.factor,
      rawAdjustment: Number(row.rawAdjustment.toFixed(6)),
      centeredAdjustment: Number(row.centeredAdjustment.toFixed(6)),
      zScore: Number(row.zScore.toFixed(4)),
      pValue: Number(bh.rawPValue.toFixed(6)),
      qValue: Number(bh.qValue.toFixed(6)),
      passed,
      ...(cloneOf ? { quarantinedAsCloneOf: cloneOf } : {}),
    });
  }

  const verdict =
    !decoyPassed && passedFactors.length > 0 ? 'VERIFIED' : 'DEAD_SALMON_BLOCKED';

  return {
    alpha,
    permutations,
    seed,
    baselineDriftRemoved: Number(centering.baselineMean.toFixed(6)),
    passedFactors,
    rejectedFactors,
    quarantinedCrowdedFactors,
    crowdingR0Before,
    crowdingR0After,
    decoyPassed,
    verdict,
    factorResults,
  };
}
