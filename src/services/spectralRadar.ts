/**
 * FRONTIER ALPHA - BoundaryCore Spectral Contagion & Factor Crowding Radar
 *
 * Pure-TypeScript, zero-native-dependency spectral risk engine computing:
 *   1. Exact symmetric Jacobi eigendecomposition (eigenvalues + eigenvectors).
 *   2. Roy-Vetterli effective rank (eRank) and normalized effective dimension.
 *   3. Marchenko-Pastur upper bulk edge lambda_plus = sigma^2 * (1 + sqrt(p/n))^2
 *      and crowding excursion ratio lambda_1 / lambda_plus.
 *   4. Cross-family / cross-factor subspace alignment (C_spec in [0, 1]) and
 *      RMS Spread Illusion detection when scalar volatility stays near baseline
 *      while eigenvalue concentration and subspace alignment spike.
 *   5. Unified Rank-per-Dollar leave-one-out marginal effective-dimension
 *      contribution per factor basket and ranked pruneCandidates.
 *
 * Strictly paper-trading / analytical telemetry (dryRun: true).
 */

import { createHash } from 'node:crypto';
import { canonicalize } from '../forensics/canonical.js';
import { issuePreCommitSeal, type PreCommitSealReceipt } from '../cvrf/PolytopeOracle.js';
import {
  classifyPhaseJepaModelingRegime,
  type PhaseJepaModelingRegime,
} from '../factors/LexiconAnchorTransport.js';

export const SPECTRAL_RADAR_SPEC_VERSION = 'BoundaryCore Spectral Radar v0.5.0';
export const SPECTRAL_RADAR_ENGINE = 'frontier-alpha-spectral-radar-v0.5';

export const MAX_SPECTRAL_FACTORS = 48;
export const MAX_SPECTRAL_OBSERVATIONS = 2000;
export const DEFAULT_TOTAL_CAPITAL_USD = 100_000;

export type SpectralRadarPresetId =
  | 'ai_stack_contagion'
  | 'orthogonal_balanced'
  | 'rank1_collapse';

export type SpectralVerdict =
  | 'HEALTHY'
  | 'WATCH'
  | 'CONTAGION_WARNING'
  | 'RANK1_COLLAPSE';

export interface JacobiEigenResult {
  eigenvalues: number[];
  /** Column j (eigenvectors[i][j]) is the unit eigenvector for eigenvalues[j]. */
  eigenvectors: number[][];
  iterations: number;
  converged: boolean;
  maxOffDiagonal: number;
}

export interface FamilyAlignmentPair {
  familyA: string;
  familyB: string;
  alignment: number;
}

export interface RankPerDollarEntry {
  factor: string;
  family: string;
  allocationUsd: number;
  weightPct: number;
  eRankWithout: number;
  marginalEffectiveRank: number;
  rankPerDollar: number;
  rankPer100kUsd: number;
  pruneCandidate: boolean;
}

export interface SpectrumEntry {
  index: number;
  eigenvalue: number;
  explainedVariancePct: number;
  aboveMarchenkoPastur: boolean;
  loadingTopFactor: string;
  loadingTopAbsWeight: number;
}

export interface SpectralRadarTimelinePoint {
  bar: number;
  eRank: number;
  cSpec: number;
  mpExcursionRatio: number;
  rmsVolPct: number;
}

export interface SpectralRadarRequest {
  preset?: SpectralRadarPresetId | string;
  /** Observations (rows) x factors (cols) return matrix. */
  returns?: number[][];
  /** Optional dict format matching /api/v1/darwin/falsify. */
  factorSeries?: Record<string, number[]>;
  /** Optional matrix format matching /api/v1/boundary/tomography. */
  matrix?: number[][];
  isCovariance?: boolean;
  /** Effective observation count n when isCovariance is true. */
  observations?: number;
  factorNames?: string[];
  families?: string[] | Record<string, string>;
  allocationsUsd?: number[] | Record<string, number>;
  baselineRmsVol?: number;
  annualize?: boolean;
  rollingWindow?: number;
  standardize?: boolean;
}

export interface SpectralRadarPayload {
  engine: typeof SPECTRAL_RADAR_ENGINE;
  specVersion: typeof SPECTRAL_RADAR_SPEC_VERSION;
  presetId: SpectralRadarPresetId | 'custom';
  presetLabel: string;
  dryRun: true;
  paperTradingOnly: true;
  provesByteCommitmentOnly: true;
  verdict: SpectralVerdict;
  summary: string;
  dimensions: {
    observations: number;
    factors: number;
    aspectRatioQ: number;
    matrixMode: 'correlation' | 'covariance';
  };
  spectralMetrics: {
    eRank: number;
    normalizedEffectiveDim: number;
    modelingRegime: PhaseJepaModelingRegime;
    principalShare: number;
    spectralConcentration: number;
    cSpec: number;
    cSpecMax: number;
    meanAbsCorrelation: number;
    bulkNoiseSigma2: number;
    mpLambdaMinus: number;
    mpLambdaPlus: number;
    lambda1: number;
    mpExcursionRatio: number;
    spikesAboveBulk: number;
    eigenvalues: number[];
    spectrum: SpectrumEntry[];
    eigensolverConverged: boolean;
    eigensolverIterations: number;
    eigensolverMaxOffDiagonal: number;
  };
  rmsSpreadIllusion: {
    currentRmsVol: number;
    currentRmsVolPct: number;
    baselineRmsVol: number;
    baselineRmsVolPct: number;
    scalarVolRatio: number;
    scalarVolNearBaseline: boolean;
    spectralStressHigh: boolean;
    rmsSpreadIllusionDetected: boolean;
    volSpikeObserved: boolean;
    leadTimeBarsBeforeVolSpike: number;
    rollingWindow: number;
  };
  familyAlignments: FamilyAlignmentPair[];
  rankPerDollar: RankPerDollarEntry[];
  pruneCandidates: RankPerDollarEntry[];
  timeline: SpectralRadarTimelinePoint[];
  sha256Digest: string;
  evaluatedAt: string;
}

export interface SpectralRadarReport extends SpectralRadarPayload {
  seal: PreCommitSealReceipt;
}

export interface NormalizedSpectralInput {
  presetId: SpectralRadarPresetId | 'custom';
  presetLabel: string;
  matrix: number[][];
  isCovariance: boolean;
  observations: number;
  factorNames: string[];
  families: string[];
  allocationsUsd: number[];
  baselineRmsVol?: number;
  annualize: boolean;
  rollingWindow?: number;
  standardize: boolean;
}

export class SpectralValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'SpectralValidationError';
  }
}

function roundNum(val: number, digits = 6): number {
  if (!Number.isFinite(val)) return 0;
  const factor = 10 ** digits;
  const rounded = Math.round(val * factor) / factor;
  return Object.is(rounded, -0) ? 0 : rounded;
}

function clamp(val: number, min: number, max: number): number {
  if (!Number.isFinite(val)) return min;
  return Math.max(min, Math.min(max, val));
}

function sha256Hex(value: string): string {
  return createHash('sha256').update(value).digest('hex');
}

function createMulberry32(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function gaussianSample(rng: () => number): number {
  const u1 = Math.max(1e-12, rng());
  const u2 = rng();
  return Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
}

/**
 * Exact pure-TypeScript symmetric Jacobi eigensolver returning eigenvalues
 * sorted descending and corresponding orthonormal column eigenvectors.
 */
export function jacobiEigenSymmetric(
  matrix: number[][],
  maxIterations?: number,
  tolerance = 1e-12
): JacobiEigenResult {
  const n = matrix.length;
  if (n === 0) {
    return {
      eigenvalues: [],
      eigenvectors: [],
      iterations: 0,
      converged: true,
      maxOffDiagonal: 0,
    };
  }
  if (n === 1) {
    const val = Number.isFinite(matrix[0]?.[0]) ? matrix[0][0] : 0;
    return {
      eigenvalues: [Math.abs(val) < tolerance ? 0 : val],
      eigenvectors: [[1]],
      iterations: 0,
      converged: true,
      maxOffDiagonal: 0,
    };
  }

  const a: number[][] = Array.from({ length: n }, (_, i) =>
    Array.from({ length: n }, (__, j) => {
      const aij = Number.isFinite(matrix[i]?.[j]) ? matrix[i][j] : 0;
      const aji = Number.isFinite(matrix[j]?.[i]) ? matrix[j][i] : 0;
      return 0.5 * (aij + aji);
    })
  );

  const v: number[][] = Array.from({ length: n }, (_, i) =>
    Array.from({ length: n }, (__, j) => (i === j ? 1 : 0))
  );

  const limit = maxIterations ?? Math.max(120, 60 * n * n);
  let iterations = 0;
  let maxOff = 0;
  let converged = false;

  for (let iter = 0; iter < limit; iter++) {
    let p = 0;
    let q = 1;
    maxOff = 0;

    for (let i = 0; i < n - 1; i++) {
      for (let j = i + 1; j < n; j++) {
        const absVal = Math.abs(a[i][j]);
        if (absVal > maxOff) {
          maxOff = absVal;
          p = i;
          q = j;
        }
      }
    }

    if (maxOff <= tolerance) {
      converged = true;
      break;
    }

    const app = a[p][p];
    const aqq = a[q][q];
    const apq = a[p][q];

    const tau = (aqq - app) / (2 * apq);
    const t =
      tau >= 0
        ? 1 / (tau + Math.sqrt(1 + tau * tau))
        : -1 / (-tau + Math.sqrt(1 + tau * tau));
    const c = 1 / Math.sqrt(1 + t * t);
    const s = t * c;

    a[p][p] = app - t * apq;
    a[q][q] = aqq + t * apq;
    a[p][q] = 0;
    a[q][p] = 0;

    for (let r = 0; r < n; r++) {
      if (r === p || r === q) continue;
      const arp = a[r][p];
      const arq = a[r][q];
      const nrp = c * arp - s * arq;
      const nrq = s * arp + c * arq;
      a[r][p] = nrp;
      a[p][r] = nrp;
      a[r][q] = nrq;
      a[q][r] = nrq;
    }

    for (let r = 0; r < n; r++) {
      const vrp = v[r][p];
      const vrq = v[r][q];
      v[r][p] = c * vrp - s * vrq;
      v[r][q] = s * vrp + c * vrq;
    }

    iterations = iter + 1;
  }

  // Recompute residual off-diagonal norm if loop exhausted
  if (!converged) {
    maxOff = 0;
    for (let i = 0; i < n - 1; i++) {
      for (let j = i + 1; j < n; j++) {
        const absVal = Math.abs(a[i][j]);
        if (absVal > maxOff) maxOff = absVal;
      }
    }
    converged = maxOff <= tolerance * 100;
  }

  const order = Array.from({ length: n }, (_, i) => i).sort((i, j) => a[j][j] - a[i][i]);
  const eigenvalues = order.map((idx) => {
    const val = a[idx][idx];
    return Math.abs(val) < tolerance ? 0 : val;
  });
  const eigenvectors: number[][] = Array.from({ length: n }, (_, r) =>
    order.map((colIdx) => v[r][colIdx])
  );

  return {
    eigenvalues,
    eigenvectors,
    iterations,
    converged,
    maxOffDiagonal: maxOff,
  };
}

/**
 * Roy-Vetterli effective rank eRank = exp(-sum(p_i * ln(p_i))) where
 * p_i = max(0, lambda_i) / sum(max(0, lambda_j)).
 */
export function computeRoyVetterliERank(eigenvalues: number[]): number {
  const pos = eigenvalues.map((v) => (Number.isFinite(v) && v > 1e-12 ? v : 0));
  const total = pos.reduce((s, v) => s + v, 0);
  if (total <= 1e-12) return 0;
  let entropy = 0;
  for (const val of pos) {
    if (val > 0) {
      const p = val / total;
      entropy -= p * Math.log(p);
    }
  }
  return Math.exp(entropy);
}

/**
 * Marchenko-Pastur bulk edge parameters for aspect ratio q = p / n and bulk variance sigma^2.
 */
export function computeMarchenkoPasturBounds(
  factors: number,
  observations: number,
  bulkSigma2: number
): { aspectRatioQ: number; lambdaMinus: number; lambdaPlus: number } {
  const safeP = Math.max(1, factors);
  const safeN = Math.max(1, observations);
  const q = safeP / safeN;
  const sigma2 = Math.max(0, Number.isFinite(bulkSigma2) ? bulkSigma2 : 0);
  const sqrtQ = Math.sqrt(q);
  const lambdaMinus = q <= 1 ? sigma2 * (1 - sqrtQ) ** 2 : 0;
  const lambdaPlus = sigma2 * (1 + sqrtQ) ** 2;
  return { aspectRatioQ: q, lambdaMinus, lambdaPlus };
}

function columnMeansAndStds(matrix: number[][]): { means: number[]; stds: number[] } {
  const n = matrix.length;
  const p = matrix[0]?.length ?? 0;
  const means = new Array<number>(p).fill(0);
  const stds = new Array<number>(p).fill(0);
  if (n === 0 || p === 0) return { means, stds };

  for (let j = 0; j < p; j++) {
    let sum = 0;
    for (let i = 0; i < n; i++) sum += matrix[i][j];
    means[j] = sum / n;
  }

  const denom = n > 1 ? n - 1 : 1;
  for (let j = 0; j < p; j++) {
    let sq = 0;
    for (let i = 0; i < n; i++) {
      const d = matrix[i][j] - means[j];
      sq += d * d;
    }
    stds[j] = Math.sqrt(sq / denom);
  }
  return { means, stds };
}

function buildCorrelationOrCovarianceFromReturns(
  returns: number[][],
  standardize: boolean
): {
  matrix: number[][];
  standardized: number[][];
  stds: number[];
} {
  const n = returns.length;
  const p = returns[0].length;
  const { means, stds } = columnMeansAndStds(returns);
  const denom = n > 1 ? n - 1 : 1;

  const centered: number[][] = returns.map((row) =>
    row.map((val, j) => val - means[j])
  );
  const standardized: number[][] = returns.map((row) =>
    row.map((val, j) => (stds[j] > 1e-12 ? (val - means[j]) / stds[j] : 0))
  );

  const work = standardize ? standardized : centered;
  const mat: number[][] = Array.from({ length: p }, () => new Array<number>(p).fill(0));
  for (let i = 0; i < p; i++) {
    for (let j = i; j < p; j++) {
      let dot = 0;
      for (let t = 0; t < n; t++) {
        dot += work[t][i] * work[t][j];
      }
      const val = dot / denom;
      mat[i][j] = val;
      mat[j][i] = val;
    }
    if (standardize && stds[i] > 1e-12) {
      mat[i][i] = 1;
    }
  }
  return { matrix: mat, standardized, stds };
}

function rmsOfVector(values: number[]): number {
  if (values.length === 0) return 0;
  const sumSq = values.reduce((s, v) => s + v * v, 0);
  return Math.sqrt(sumSq / values.length);
}

function submatrix(mat: number[][], indices: number[]): number[][] {
  return indices.map((i) => indices.map((j) => mat[i][j]));
}

function spectralNormRectangular(rect: number[][]): number {
  const rows = rect.length;
  const cols = rect[0]?.length ?? 0;
  if (rows === 0 || cols === 0) return 0;

  if (rows <= cols) {
    const gram: number[][] = Array.from({ length: rows }, () => new Array<number>(rows).fill(0));
    for (let i = 0; i < rows; i++) {
      for (let j = i; j < rows; j++) {
        let dot = 0;
        for (let c = 0; c < cols; c++) dot += rect[i][c] * rect[j][c];
        gram[i][j] = dot;
        gram[j][i] = dot;
      }
    }
    const top = jacobiEigenSymmetric(gram).eigenvalues[0] ?? 0;
    return Math.sqrt(Math.max(0, top));
  }

  const gram: number[][] = Array.from({ length: cols }, () => new Array<number>(cols).fill(0));
  for (let i = 0; i < cols; i++) {
    for (let j = i; j < cols; j++) {
      let dot = 0;
      for (let r = 0; r < rows; r++) dot += rect[r][i] * rect[r][j];
      gram[i][j] = dot;
      gram[j][i] = dot;
    }
  }
  const top = jacobiEigenSymmetric(gram).eigenvalues[0] ?? 0;
  return Math.sqrt(Math.max(0, top));
}

function computeCrossFamilyAlignment(params: {
  families: string[];
  standardizedReturns: number[][] | null;
  corrMatrix: number[][];
}): { cSpec: number; cSpecMax: number; pairs: FamilyAlignmentPair[] } {
  const { families, standardizedReturns, corrMatrix } = params;
  const p = corrMatrix.length;
  const groupsMap = new Map<string, number[]>();
  for (let j = 0; j < p; j++) {
    const fam = families[j] || `FACTOR_${j + 1}`;
    const list = groupsMap.get(fam);
    if (list) list.push(j);
    else groupsMap.set(fam, [j]);
  }

  // When every factor shares one family label, compute pairwise factor alignment.
  const effectiveGroups: Array<{ label: string; indices: number[] }> =
    groupsMap.size >= 2
      ? Array.from(groupsMap.entries()).map(([label, indices]) => ({ label, indices }))
      : Array.from({ length: p }, (_, j) => ({ label: `F${j + 1}`, indices: [j] }));

  if (effectiveGroups.length < 2) {
    return { cSpec: 0, cSpecMax: 0, pairs: [] };
  }

  const pairs: FamilyAlignmentPair[] = [];

  if (standardizedReturns && standardizedReturns.length >= 2) {
    const n = standardizedReturns.length;
    const modes: number[][] = effectiveGroups.map(({ indices }) => {
      let v1: number[];
      if (indices.length === 1) {
        v1 = [1];
      } else {
        const subCorr = submatrix(corrMatrix, indices);
        const eig = jacobiEigenSymmetric(subCorr);
        v1 = indices.map((_, r) => eig.eigenvectors[r]?.[0] ?? 0);
      }

      const mode = new Array<number>(n).fill(0);
      for (let t = 0; t < n; t++) {
        let acc = 0;
        for (let k = 0; k < indices.length; k++) {
          acc += standardizedReturns[t][indices[k]] * v1[k];
        }
        mode[t] = acc;
      }
      const norm = Math.sqrt(mode.reduce((s, val) => s + val * val, 0));
      return norm > 1e-12 ? mode.map((val) => val / norm) : mode;
    });

    for (let a = 0; a < effectiveGroups.length; a++) {
      for (let b = a + 1; b < effectiveGroups.length; b++) {
        let dot = 0;
        for (let t = 0; t < n; t++) {
          dot += modes[a][t] * modes[b][t];
        }
        pairs.push({
          familyA: effectiveGroups[a].label,
          familyB: effectiveGroups[b].label,
          alignment: clamp(Math.abs(dot), 0, 1),
        });
      }
    }
  } else {
    // Covariance-only mode: normalized cross-block spectral operator norm.
    const selfNorms = effectiveGroups.map(({ indices }) => {
      const top = jacobiEigenSymmetric(submatrix(corrMatrix, indices)).eigenvalues[0] ?? 0;
      return Math.max(0, top);
    });
    for (let a = 0; a < effectiveGroups.length; a++) {
      for (let b = a + 1; b < effectiveGroups.length; b++) {
        const denom = Math.sqrt(selfNorms[a] * selfNorms[b]);
        let alignment = 0;
        if (denom > 1e-12) {
          const crossBlock = effectiveGroups[a].indices.map((i) =>
            effectiveGroups[b].indices.map((j) => corrMatrix[i][j])
          );
          alignment = clamp(spectralNormRectangular(crossBlock) / denom, 0, 1);
        }
        pairs.push({
          familyA: effectiveGroups[a].label,
          familyB: effectiveGroups[b].label,
          alignment,
        });
      }
    }
  }

  const cSpec = pairs.reduce((s, pair) => s + pair.alignment, 0) / pairs.length;
  const cSpecMax = pairs.reduce((m, pair) => Math.max(m, pair.alignment), 0);
  pairs.sort((x, y) => y.alignment - x.alignment);

  return {
    cSpec: clamp(cSpec, 0, 1),
    cSpecMax: clamp(cSpecMax, 0, 1),
    pairs: pairs.slice(0, 12).map((pair) => ({
      familyA: pair.familyA,
      familyB: pair.familyB,
      alignment: roundNum(pair.alignment, 4),
    })),
  };
}

function toCorrelationMatrix(cov: number[][]): number[][] {
  const p = cov.length;
  const out: number[][] = Array.from({ length: p }, () => new Array<number>(p).fill(0));
  const diagStd = Array.from({ length: p }, (_, i) =>
    cov[i][i] > 1e-12 ? Math.sqrt(cov[i][i]) : 0
  );
  for (let i = 0; i < p; i++) {
    for (let j = 0; j < p; j++) {
      if (i === j) {
        out[i][j] = diagStd[i] > 0 ? 1 : 0;
      } else if (diagStd[i] > 0 && diagStd[j] > 0) {
        out[i][j] = clamp(cov[i][j] / (diagStd[i] * diagStd[j]), -1, 1);
      } else {
        out[i][j] = 0;
      }
    }
  }
  return out;
}

function computeMeanAbsOffDiagonal(corr: number[][]): number {
  const p = corr.length;
  if (p < 2) return 0;
  let sum = 0;
  let count = 0;
  for (let i = 0; i < p - 1; i++) {
    for (let j = i + 1; j < p; j++) {
      sum += Math.abs(corr[i][j]);
      count += 1;
    }
  }
  return count > 0 ? clamp(sum / count, 0, 1) : 0;
}

export function resolveSpectralPresetId(raw?: string): SpectralRadarPresetId {
  if (raw === 'orthogonal_balanced' || raw === 'rank1_collapse' || raw === 'ai_stack_contagion') {
    return raw;
  }
  return 'ai_stack_contagion';
}

function buildDefaultPreset(presetId: SpectralRadarPresetId): NormalizedSpectralInput {
  const bars = 80;
  const factorNames = [
    'AI_THERMAL_POWER',
    'GRID_EPC_BUILD',
    'HYPERSCALE_OPTICAL',
    'DEFENSIVE_QUALITY',
    'MONETARY_GOLD_HEDGE',
  ];
  const families = ['AI_STACK', 'AI_STACK', 'AI_STACK', 'MACRO_FACTOR', 'TAIL_HEDGE'];
  const allocationsUsd = [28000, 24000, 18000, 16000, 14000];
  const dailySigma = 0.011;

  if (presetId === 'orthogonal_balanced') {
    const rng = createMulberry32(20261220);
    const returns: number[][] = [];
    for (let t = 0; t < bars; t++) {
      returns.push(factorNames.map(() => dailySigma * gaussianSample(rng)));
    }
    return {
      presetId,
      presetLabel: 'Orthogonal Balanced 5-Factor Sleeve',
      matrix: returns,
      isCovariance: false,
      observations: bars,
      factorNames,
      families,
      allocationsUsd,
      annualize: true,
      standardize: true,
    };
  }

  if (presetId === 'rank1_collapse') {
    const rng = createMulberry32(20261221);
    const returns: number[][] = [];
    for (let t = 0; t < bars; t++) {
      const common = gaussianSample(rng);
      returns.push(
        factorNames.map(() => {
          const idio = gaussianSample(rng);
          return dailySigma * (0.975 * common + Math.sqrt(1 - 0.975 * 0.975) * idio);
        })
      );
    }
    return {
      presetId,
      presetLabel: 'Rank-1 Crowding Collapse (RMS Vol Masked)',
      matrix: returns,
      isCovariance: false,
      observations: bars,
      factorNames,
      families,
      allocationsUsd,
      annualize: true,
      standardize: true,
    };
  }

  // Default: ai_stack_contagion
  // Constant daily volatility across all 80 bars while AI stack baskets synchronize
  // into a dominant shared factor after bar 18 (macro coupling follows at bar 28),
  // producing early spectral lead time, RMS Spread Illusion, and AI clone prune
  // candidates while MONETARY_GOLD_HEDGE remains orthogonal.
  const rng = createMulberry32(20261219);
  const returns: number[][] = [];
  for (let t = 0; t < bars; t++) {
    const sharedAi = gaussianSample(rng);
    const ramp = t < 16 ? 0.08 : clamp((t - 16) / 14, 0.08, 0.96);
    const macroRamp = t < 26 ? 0.06 : clamp((t - 26) / 18, 0.06, 0.78);
    const row: number[] = [];
    for (let j = 0; j < factorNames.length; j++) {
      const idio = gaussianSample(rng);
      let loading = 0;
      if (j < 3) {
        loading = ramp;
      } else if (j === 3) {
        loading = macroRamp;
      } else {
        loading = 0.04;
      }
      const val = dailySigma * (loading * sharedAi + Math.sqrt(1 - loading * loading) * idio);
      row.push(val);
    }
    returns.push(row);
  }

  return {
    presetId: 'ai_stack_contagion',
    presetLabel: 'Live 5-Factor AI Stack Contagion Monitor',
    matrix: returns,
    isCovariance: false,
    observations: bars,
    factorNames,
    families,
    allocationsUsd,
    annualize: true,
    standardize: true,
  };
}

function validateAndExtractMatrix(raw: unknown, label: string): number[][] {
  if (!Array.isArray(raw) || raw.length === 0) {
    throw new SpectralValidationError(`${label} must be a non-empty 2D array of finite numbers`);
  }
  if (raw.length > MAX_SPECTRAL_OBSERVATIONS) {
    throw new SpectralValidationError(`${label} exceeds max rows (${MAX_SPECTRAL_OBSERVATIONS})`);
  }
  const firstRow = raw[0];
  if (!Array.isArray(firstRow) || firstRow.length === 0) {
    throw new SpectralValidationError(`${label} rows must be non-empty numeric arrays`);
  }
  const cols = firstRow.length;
  if (cols > MAX_SPECTRAL_FACTORS) {
    throw new SpectralValidationError(`${label} exceeds max columns (${MAX_SPECTRAL_FACTORS})`);
  }

  const out: number[][] = [];
  for (let i = 0; i < raw.length; i++) {
    const row = raw[i];
    if (!Array.isArray(row) || row.length !== cols) {
      throw new SpectralValidationError(`${label} must be rectangular (row ${i} length mismatch)`);
    }
    const cleanRow = new Array<number>(cols);
    for (let j = 0; j < cols; j++) {
      const val = row[j];
      if (typeof val !== 'number' || !Number.isFinite(val)) {
        throw new SpectralValidationError(`${label}[${i}][${j}] must be a finite number`);
      }
      cleanRow[j] = val;
    }
    out.push(cleanRow);
  }
  return out;
}

function resolveFamilies(
  raw: SpectralRadarRequest['families'],
  factorNames: string[]
): string[] {
  const p = factorNames.length;
  if (!raw) {
    return factorNames.map((name, i) => name || `FAMILY_${i + 1}`);
  }
  if (Array.isArray(raw)) {
    if (raw.length !== p) {
      throw new SpectralValidationError(
        `families array length (${raw.length}) must match factor count (${p})`
      );
    }
    return raw.map((f, i) =>
      typeof f === 'string' && f.trim().length > 0 ? f.trim().slice(0, 48) : `FAMILY_${i + 1}`
    );
  }
  if (typeof raw === 'object') {
    return factorNames.map((name, i) => {
      const mapped = raw[name];
      return typeof mapped === 'string' && mapped.trim().length > 0
        ? mapped.trim().slice(0, 48)
        : `FAMILY_${i + 1}`;
    });
  }
  throw new SpectralValidationError('families must be an array or record mapping factor names');
}

function resolveAllocations(
  raw: SpectralRadarRequest['allocationsUsd'],
  factorNames: string[]
): number[] {
  const p = factorNames.length;
  if (raw === undefined) {
    const equal = DEFAULT_TOTAL_CAPITAL_USD / p;
    return factorNames.map(() => equal);
  }
  if (Array.isArray(raw)) {
    if (raw.length !== p) {
      throw new SpectralValidationError(
        `allocationsUsd array length (${raw.length}) must match factor count (${p})`
      );
    }
    return raw.map((val, i) => {
      if (typeof val !== 'number' || !Number.isFinite(val) || val < 0) {
        throw new SpectralValidationError(`allocationsUsd[${i}] must be a non-negative finite number`);
      }
      return val;
    });
  }
  if (typeof raw === 'object' && raw !== null) {
    return factorNames.map((name) => {
      const val = raw[name];
      if (val === undefined) return DEFAULT_TOTAL_CAPITAL_USD / p;
      if (typeof val !== 'number' || !Number.isFinite(val) || val < 0) {
        throw new SpectralValidationError(`allocationsUsd[${name}] must be a non-negative finite number`);
      }
      return val;
    });
  }
  throw new SpectralValidationError('allocationsUsd must be an array or record of non-negative numbers');
}

export function normalizeSpectralRadarRequest(
  request: SpectralRadarRequest = {}
): NormalizedSpectralInput {
  if (!request || typeof request !== 'object') {
    throw new SpectralValidationError('Request body must be a JSON object');
  }

  const hasReturns = request.returns !== undefined;
  const hasFactorSeries = request.factorSeries !== undefined;
  const hasMatrix = request.matrix !== undefined;

  if (!hasReturns && !hasFactorSeries && !hasMatrix) {
    const presetId = resolveSpectralPresetId(
      typeof request.preset === 'string' ? request.preset : undefined
    );
    return buildDefaultPreset(presetId);
  }

  const annualize = request.annualize !== false;
  const standardize = request.standardize !== false;

  if (request.baselineRmsVol !== undefined) {
    if (
      typeof request.baselineRmsVol !== 'number' ||
      !Number.isFinite(request.baselineRmsVol) ||
      request.baselineRmsVol <= 0
    ) {
      throw new SpectralValidationError('baselineRmsVol must be a positive finite number');
    }
  }

  if (request.rollingWindow !== undefined) {
    if (
      typeof request.rollingWindow !== 'number' ||
      !Number.isFinite(request.rollingWindow) ||
      request.rollingWindow < 4
    ) {
      throw new SpectralValidationError('rollingWindow must be a finite integer >= 4');
    }
  }

  if (hasFactorSeries) {
    if (!request.factorSeries || typeof request.factorSeries !== 'object' || Array.isArray(request.factorSeries)) {
      throw new SpectralValidationError('factorSeries must be an object mapping factor names to numeric arrays');
    }
    const entries = Object.entries(request.factorSeries);
    if (entries.length < 2) {
      throw new SpectralValidationError('factorSeries must contain at least 2 factors');
    }
    if (entries.length > MAX_SPECTRAL_FACTORS) {
      throw new SpectralValidationError(`factorSeries exceeds max factors (${MAX_SPECTRAL_FACTORS})`);
    }
    let minLen = Infinity;
    for (const [name, series] of entries) {
      if (!Array.isArray(series) || series.length < 2) {
        throw new SpectralValidationError(`factorSeries.${name} must have at least 2 finite observations`);
      }
      if (series.some((v) => typeof v !== 'number' || !Number.isFinite(v))) {
        throw new SpectralValidationError(`factorSeries.${name} must contain only finite numbers`);
      }
      if (series.length < minLen) minLen = series.length;
    }
    const obs = Math.min(minLen, MAX_SPECTRAL_OBSERVATIONS);
    const factorNames = entries.map(([k]) => k.trim().slice(0, 64) || 'FACTOR');
    const matrix: number[][] = [];
    for (let t = 0; t < obs; t++) {
      matrix.push(entries.map(([, s]) => s[s.length - obs + t]));
    }
    return {
      presetId: 'custom',
      presetLabel: 'Custom Factor Series',
      matrix,
      isCovariance: false,
      observations: obs,
      factorNames,
      families: resolveFamilies(request.families, factorNames),
      allocationsUsd: resolveAllocations(request.allocationsUsd, factorNames),
      baselineRmsVol: request.baselineRmsVol,
      annualize,
      rollingWindow: request.rollingWindow !== undefined ? Math.floor(request.rollingWindow) : undefined,
      standardize,
    };
  }

  const label = hasReturns ? 'returns' : 'matrix';
  const rawMatrix = hasReturns ? request.returns : request.matrix;
  const isCovariance = !hasReturns && request.isCovariance === true;
  const validated = validateAndExtractMatrix(rawMatrix, label);

  if (isCovariance) {
    const p = validated.length;
    if (p < 2) {
      throw new SpectralValidationError('Covariance matrix must be at least 2x2');
    }
    if (validated[0].length !== p) {
      throw new SpectralValidationError('Covariance matrix must be square when isCovariance=true');
    }
    const obs =
      typeof request.observations === 'number' &&
      Number.isFinite(request.observations) &&
      request.observations >= p
        ? Math.floor(request.observations)
        : Math.max(p * 12, 120);
    const factorNames =
      Array.isArray(request.factorNames) && request.factorNames.length === p
        ? request.factorNames.map((n, i) =>
            typeof n === 'string' && n.trim().length > 0 ? n.trim().slice(0, 64) : `FACTOR_${i + 1}`
          )
        : request.factorNames !== undefined
          ? (() => {
              throw new SpectralValidationError(
                `factorNames length must match factor count (${p})`
              );
            })()
          : Array.from({ length: p }, (_, i) => `FACTOR_${i + 1}`);

    return {
      presetId: 'custom',
      presetLabel: 'Custom Covariance Matrix',
      matrix: validated,
      isCovariance: true,
      observations: obs,
      factorNames,
      families: resolveFamilies(request.families, factorNames),
      allocationsUsd: resolveAllocations(request.allocationsUsd, factorNames),
      baselineRmsVol: request.baselineRmsVol,
      annualize,
      rollingWindow: undefined,
      standardize,
    };
  }

  const obs = validated.length;
  const p = validated[0].length;
  if (obs < 2) {
    throw new SpectralValidationError(`${label} must have at least 2 observation rows`);
  }
  if (p < 2) {
    throw new SpectralValidationError(`${label} must have at least 2 factor columns`);
  }
  const factorNames =
    Array.isArray(request.factorNames) && request.factorNames.length === p
      ? request.factorNames.map((n, i) =>
          typeof n === 'string' && n.trim().length > 0 ? n.trim().slice(0, 64) : `FACTOR_${i + 1}`
        )
      : request.factorNames !== undefined
        ? (() => {
            throw new SpectralValidationError(
              `factorNames length must match factor count (${p})`
            );
          })()
        : Array.from({ length: p }, (_, i) => `FACTOR_${i + 1}`);

  return {
    presetId: 'custom',
    presetLabel: 'Custom Return Matrix',
    matrix: validated,
    isCovariance: false,
    observations: obs,
    factorNames,
    families: resolveFamilies(request.families, factorNames),
    allocationsUsd: resolveAllocations(request.allocationsUsd, factorNames),
    baselineRmsVol: request.baselineRmsVol,
    annualize,
    rollingWindow: request.rollingWindow !== undefined ? Math.floor(request.rollingWindow) : undefined,
    standardize,
  };
}

function classifySpectralVerdict(params: {
  cSpec: number;
  normalizedEffectiveDim: number;
  principalShare: number;
  mpExcursionRatio: number;
  rmsSpreadIllusionDetected: boolean;
}): SpectralVerdict {
  const {
    cSpec,
    normalizedEffectiveDim,
    principalShare,
    mpExcursionRatio,
    rmsSpreadIllusionDetected,
  } = params;

  if (cSpec >= 0.85 || normalizedEffectiveDim <= 0.35 || principalShare >= 0.8) {
    return 'RANK1_COLLAPSE';
  }
  if (
    cSpec >= 0.6 ||
    mpExcursionRatio >= 1.65 ||
    normalizedEffectiveDim <= 0.55 ||
    rmsSpreadIllusionDetected
  ) {
    return 'CONTAGION_WARNING';
  }
  if (cSpec >= 0.35 || mpExcursionRatio >= 1.25 || normalizedEffectiveDim <= 0.78) {
    return 'WATCH';
  }
  return 'HEALTHY';
}

function buildSpectralRadarPayload(
  request: SpectralRadarRequest = {}
): SpectralRadarPayload {
  const input = normalizeSpectralRadarRequest(request);
  const p = input.factorNames.length;
  const n = input.observations;
  const volScale = input.annualize ? Math.sqrt(252) * 100 : 100;

  let activeMatrix: number[][];
  let corrMatrix: number[][];
  let standardizedReturns: number[][] | null = null;
  let perFactorStds: number[];
  let baselineRmsVol: number;
  let currentRmsVol: number;

  if (input.isCovariance) {
    const symCov = Array.from({ length: p }, (_, i) =>
      Array.from({ length: p }, (__, j) => 0.5 * (input.matrix[i][j] + input.matrix[j][i]))
    );
    corrMatrix = toCorrelationMatrix(symCov);
    activeMatrix = input.standardize ? corrMatrix : symCov;
    perFactorStds = Array.from({ length: p }, (_, i) =>
      symCov[i][i] > 0 ? Math.sqrt(symCov[i][i]) : 0
    );
    currentRmsVol = rmsOfVector(perFactorStds);
    baselineRmsVol = input.baselineRmsVol ?? currentRmsVol;
  } else {
    const built = buildCorrelationOrCovarianceFromReturns(input.matrix, input.standardize);
    activeMatrix = built.matrix;
    corrMatrix = input.standardize ? built.matrix : toCorrelationMatrix(built.matrix);
    standardizedReturns = built.standardized;
    perFactorStds = built.stds;
    currentRmsVol = rmsOfVector(perFactorStds);

    if (input.baselineRmsVol !== undefined) {
      baselineRmsVol = input.baselineRmsVol;
    } else if (n >= 24) {
      const half = Math.floor(n / 2);
      const firstHalfStats = columnMeansAndStds(input.matrix.slice(0, half));
      baselineRmsVol = rmsOfVector(firstHalfStats.stds);
    } else {
      baselineRmsVol = currentRmsVol;
    }
  }

  const eigen = jacobiEigenSymmetric(activeMatrix);
  const clampedEigs = eigen.eigenvalues.map((e) => (e > 1e-12 ? e : 0));
  const totalTrace = clampedEigs.reduce((s, v) => s + v, 0);
  const eRank = computeRoyVetterliERank(clampedEigs);
  const normalizedEffectiveDim = p > 0 ? clamp(eRank / p, 0, 1) : 0;
  const lambda1 = clampedEigs[0] ?? 0;
  const principalShare = totalTrace > 1e-12 ? clamp(lambda1 / totalTrace, 0, 1) : 1;
  const spectralConcentration =
    p > 1 ? clamp((principalShare - 1 / p) / (1 - 1 / p), 0, 1) : principalShare;

  const bulkNoiseSigma2 = p > 0 && totalTrace > 1e-12 ? totalTrace / p : input.standardize ? 1 : 0;
  const mp = computeMarchenkoPasturBounds(p, n, bulkNoiseSigma2);
  const mpExcursionRatio = mp.lambdaPlus > 1e-12 ? lambda1 / mp.lambdaPlus : 0;
  const spikesAboveBulk = clampedEigs.filter((e) => e > mp.lambdaPlus + 1e-9).length;

  const align = computeCrossFamilyAlignment({
    families: input.families,
    standardizedReturns,
    corrMatrix,
  });
  const meanAbsCorrelation = computeMeanAbsOffDiagonal(corrMatrix);

  const scalarVolRatio = baselineRmsVol > 1e-12 ? currentRmsVol / baselineRmsVol : 1;
  const scalarVolNearBaseline = scalarVolRatio <= 1.25;
  const spectralStressHigh =
    align.cSpec >= 0.65 ||
    align.cSpecMax >= 0.85 ||
    mpExcursionRatio >= 1.75 ||
    normalizedEffectiveDim <= 0.55 ||
    principalShare >= 0.72;
  const rmsSpreadIllusionDetected = scalarVolNearBaseline && spectralStressHigh;

  // Rolling timeline & lead-time computation (deterministic, returns mode only)
  const timeline: SpectralRadarTimelinePoint[] = [];
  let rollingWindow = 0;
  let volSpikeObserved = false;
  let leadTimeBarsBeforeVolSpike = 0;

  if (!input.isCovariance && n >= 20) {
    rollingWindow = Math.min(
      n,
      Math.max(10, input.rollingWindow ?? Math.min(20, Math.floor(n / 3)))
    );
    const step = Math.max(1, Math.floor((n - rollingWindow) / 14));
    const initSlice = input.matrix.slice(0, rollingWindow);
    const initRmsVol = Math.max(rmsOfVector(columnMeansAndStds(initSlice).stds), 1e-12);

    let firstSpectralAlertBar: number | null = null;
    let firstVolAlertBar: number | null = null;

    for (let end = rollingWindow; end <= n; end += 1) {
      const slice = input.matrix.slice(end - rollingWindow, end);
      const winBuilt = buildCorrelationOrCovarianceFromReturns(slice, true);
      const winEig = jacobiEigenSymmetric(winBuilt.matrix);
      const winClamped = winEig.eigenvalues.map((e) => (e > 1e-12 ? e : 0));
      const winERank = computeRoyVetterliERank(winClamped);
      const winTrace = winClamped.reduce((s, v) => s + v, 0);
      const winMp = computeMarchenkoPasturBounds(p, rollingWindow, winTrace > 1e-12 ? winTrace / p : 1);
      const winExcursion = winMp.lambdaPlus > 1e-12 ? (winClamped[0] ?? 0) / winMp.lambdaPlus : 0;
      const winAlign = computeCrossFamilyAlignment({
        families: input.families,
        standardizedReturns: winBuilt.standardized,
        corrMatrix: winBuilt.matrix,
      });
      const winRmsVol = rmsOfVector(winBuilt.stds);

      if (firstSpectralAlertBar === null && (winAlign.cSpec >= 0.55 || winExcursion >= 1.55)) {
        firstSpectralAlertBar = end - 1;
      }
      if (firstVolAlertBar === null && winRmsVol > 1.25 * initRmsVol) {
        firstVolAlertBar = end - 1;
      }

      if ((end - rollingWindow) % step === 0 || end === n) {
        timeline.push({
          bar: end,
          eRank: roundNum(winERank, 3),
          cSpec: roundNum(winAlign.cSpec, 3),
          mpExcursionRatio: roundNum(winExcursion, 3),
          rmsVolPct: roundNum(winRmsVol * volScale, 2),
        });
      }
    }

    volSpikeObserved = firstVolAlertBar !== null;
    if (firstSpectralAlertBar !== null && firstVolAlertBar !== null && firstVolAlertBar > firstSpectralAlertBar) {
      leadTimeBarsBeforeVolSpike = firstVolAlertBar - firstSpectralAlertBar;
    } else if (firstSpectralAlertBar !== null && firstVolAlertBar === null) {
      leadTimeBarsBeforeVolSpike = Math.max(0, n - 1 - firstSpectralAlertBar);
    }
  } else if (rmsSpreadIllusionDetected) {
    leadTimeBarsBeforeVolSpike = Math.max(0, n);
  }

  // Unified Rank-per-Dollar (leave-one-out marginal effective rank on correlation spectrum)
  const corrEigs = input.standardize ? clampedEigs : jacobiEigenSymmetric(corrMatrix).eigenvalues;
  const fullCorrERank = computeRoyVetterliERank(corrEigs);
  const totalAllocationUsd = input.allocationsUsd.reduce((s, v) => s + v, 0);

  const rankPerDollar: RankPerDollarEntry[] = input.factorNames.map((factor, idx) => {
    const keep = Array.from({ length: p }, (_, j) => j).filter((j) => j !== idx);
    const looEigs = jacobiEigenSymmetric(submatrix(corrMatrix, keep)).eigenvalues;
    const eRankWithout = computeRoyVetterliERank(looEigs);
    const marginalEffectiveRank = fullCorrERank - eRankWithout;
    const allocationUsd = input.allocationsUsd[idx];
    const weightPct = totalAllocationUsd > 0 ? (allocationUsd / totalAllocationUsd) * 100 : 0;
    const rankPerDollarVal = allocationUsd > 0 ? marginalEffectiveRank / allocationUsd : 0;
    const rankPer100kUsd = allocationUsd > 0 ? marginalEffectiveRank / (allocationUsd / 100_000) : 0;

    return {
      factor,
      family: input.families[idx],
      allocationUsd: roundNum(allocationUsd, 2),
      weightPct: roundNum(weightPct, 2),
      eRankWithout: roundNum(eRankWithout, 4),
      marginalEffectiveRank: roundNum(marginalEffectiveRank, 4),
      rankPerDollar: Number(rankPerDollarVal.toExponential(4)),
      rankPer100kUsd: roundNum(rankPer100kUsd, 4),
      pruneCandidate: marginalEffectiveRank <= 0.15,
    };
  });

  const pruneCandidates = [...rankPerDollar]
    .filter((entry) => entry.pruneCandidate)
    .sort((a, b) => a.rankPerDollar - b.rankPerDollar);

  const spectrum: SpectrumEntry[] = clampedEigs.map((eigVal, colIdx) => {
    let topFactorIdx = 0;
    let topAbsWeight = 0;
    for (let rowIdx = 0; rowIdx < p; rowIdx++) {
      const w = Math.abs(eigen.eigenvectors[rowIdx]?.[colIdx] ?? 0);
      if (w > topAbsWeight) {
        topAbsWeight = w;
        topFactorIdx = rowIdx;
      }
    }
    return {
      index: colIdx + 1,
      eigenvalue: roundNum(eigVal, 4),
      explainedVariancePct:
        totalTrace > 1e-12 ? roundNum((eigVal / totalTrace) * 100, 2) : 0,
      aboveMarchenkoPastur: eigVal > mp.lambdaPlus + 1e-9,
      loadingTopFactor: input.factorNames[topFactorIdx] ?? `FACTOR_${topFactorIdx + 1}`,
      loadingTopAbsWeight: roundNum(topAbsWeight, 4),
    };
  });

  const verdict = classifySpectralVerdict({
    cSpec: align.cSpec,
    normalizedEffectiveDim,
    principalShare,
    mpExcursionRatio,
    rmsSpreadIllusionDetected,
  });

  const summary =
    verdict === 'RANK1_COLLAPSE'
      ? `Rank-1 collapse detected: eRank ${eRank.toFixed(2)}/${p}, C_spec ${align.cSpec.toFixed(2)}, lambda_1/lambda_+ ${mpExcursionRatio.toFixed(2)}x${rmsSpreadIllusionDetected ? ' (RMS Spread Illusion active: scalar vol near baseline).' : '.'}`
      : verdict === 'CONTAGION_WARNING'
        ? `Spectral contagion warning: eRank ${eRank.toFixed(2)}/${p}, C_spec ${align.cSpec.toFixed(2)}, lambda_1/lambda_+ ${mpExcursionRatio.toFixed(2)}x${rmsSpreadIllusionDetected ? `, scalar vol ${(scalarVolRatio).toFixed(2)}x baseline masks crowding (${leadTimeBarsBeforeVolSpike} bars lead).` : '.'}`
        : verdict === 'WATCH'
          ? `Watch posture: mild crowding emerging with eRank ${eRank.toFixed(2)}/${p}, C_spec ${align.cSpec.toFixed(2)}, lambda_1/lambda_+ ${mpExcursionRatio.toFixed(2)}x.`
          : `Healthy orthogonal spectrum: eRank ${eRank.toFixed(2)}/${p}, C_spec ${align.cSpec.toFixed(2)}, lambda_1/lambda_+ ${mpExcursionRatio.toFixed(2)}x inside Marchenko-Pastur bulk.`;

  const evaluatedAt = new Date().toISOString();

  const bodyWithoutDigest = {
    engine: SPECTRAL_RADAR_ENGINE as typeof SPECTRAL_RADAR_ENGINE,
    specVersion: SPECTRAL_RADAR_SPEC_VERSION as typeof SPECTRAL_RADAR_SPEC_VERSION,
    presetId: input.presetId,
    presetLabel: input.presetLabel,
    dryRun: true as const,
    paperTradingOnly: true as const,
    provesByteCommitmentOnly: true as const,
    verdict,
    summary,
    dimensions: {
      observations: n,
      factors: p,
      aspectRatioQ: roundNum(mp.aspectRatioQ, 4),
      matrixMode: input.standardize ? ('correlation' as const) : ('covariance' as const),
    },
    spectralMetrics: {
      eRank: roundNum(eRank, 4),
      normalizedEffectiveDim: roundNum(normalizedEffectiveDim, 4),
      modelingRegime: classifyPhaseJepaModelingRegime(normalizedEffectiveDim),
      principalShare: roundNum(principalShare, 4),
      spectralConcentration: roundNum(spectralConcentration, 4),
      cSpec: roundNum(align.cSpec, 4),
      cSpecMax: roundNum(align.cSpecMax, 4),
      meanAbsCorrelation: roundNum(meanAbsCorrelation, 4),
      bulkNoiseSigma2: roundNum(bulkNoiseSigma2, 6),
      mpLambdaMinus: roundNum(mp.lambdaMinus, 4),
      mpLambdaPlus: roundNum(mp.lambdaPlus, 4),
      lambda1: roundNum(lambda1, 4),
      mpExcursionRatio: roundNum(mpExcursionRatio, 4),
      spikesAboveBulk,
      eigenvalues: clampedEigs.map((v) => roundNum(v, 4)),
      spectrum,
      eigensolverConverged: eigen.converged,
      eigensolverIterations: eigen.iterations,
      eigensolverMaxOffDiagonal: Number(eigen.maxOffDiagonal.toExponential(3)),
    },
    rmsSpreadIllusion: {
      currentRmsVol: roundNum(currentRmsVol, 6),
      currentRmsVolPct: roundNum(currentRmsVol * volScale, 2),
      baselineRmsVol: roundNum(baselineRmsVol, 6),
      baselineRmsVolPct: roundNum(baselineRmsVol * volScale, 2),
      scalarVolRatio: roundNum(scalarVolRatio, 4),
      scalarVolNearBaseline,
      spectralStressHigh,
      rmsSpreadIllusionDetected,
      volSpikeObserved,
      leadTimeBarsBeforeVolSpike,
      rollingWindow,
    },
    familyAlignments: align.pairs,
    rankPerDollar,
    pruneCandidates,
    timeline,
    evaluatedAt,
  };

  const sha256Digest = sha256Hex(canonicalize(bodyWithoutDigest));

  return {
    ...bodyWithoutDigest,
    sha256Digest,
  };
}

/**
 * Executes the BoundaryCore Spectral Contagion & Factor Crowding Radar and
 * signs the canonical payload with an Ed25519 ForensicSeal receipt verifiable
 * via POST /api/v1/seal/verify.
 */
export function runSpectralRadar(request: SpectralRadarRequest = {}): SpectralRadarReport {
  const payload = buildSpectralRadarPayload(request);
  const seal = issuePreCommitSeal('spectral_radar_snapshot', payload);
  return {
    ...payload,
    seal,
  };
}

export function getSpectralRadarSnapshot(preset?: string): SpectralRadarReport {
  return runSpectralRadar({ preset: resolveSpectralPresetId(preset) });
}
