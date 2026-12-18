/**
 * FRONTIER ALPHA - Darwin-Immune v3.0 Silent Collapse Tomography Engine
 *
 * Pure-TypeScript zero-dependency telemetry and decision-plane verification suite:
 *   1. SVDCollapseSensor: Jacobi symmetric eigensolver detecting silent factor
 *      rank collapse under flat scalar PnL/loss (arXiv:2612.29065, arXiv:2612.28819).
 *   2. ConstraintRankAuditor: Binary pass/fail check rank, redundancy ratio, and
 *      greedy max-diversity subset selection (arXiv:2612.29096).
 *   3. AnchorDriftGuard: Live market anchor coverage retention and rollout drift
 *      measurement (arXiv:2612.28498).
 *   4. CompactionLivelockGuard: MAST-4 repeated tool/order livelock detector
 *      across compaction cycle boundaries (arXiv:2612.29384).
 *   5. MissionFileGate: Task-scoped trade authorization contract verifying
 *      allowed venues, allowed tickers, max notional cap, and forbidden sinks
 *      (arXiv:2612.28020).
 *
 * Emits a canonical decision-plane resource_sink_span, SHA-256 digest, and
 * persistent Ed25519 ForensicSeal cryptographic receipt. Strictly dryRun=true.
 */

import { createHash, randomUUID } from 'node:crypto';
import { canonicalize } from '../forensics/canonical.js';
import { issuePreCommitSeal, type PreCommitSealReceipt } from './PolytopeOracle.js';

export type TomographyPresetId =
  | 'healthy_regime'
  | 'silent_rank_collapse'
  | 'livelock_mast4'
  | 'mission_breach';

export type DecisionPlaneVerdict =
  | 'COMMIT_ALLOWED'
  | 'QUARANTINE_COLLAPSE'
  | 'HALT_LIVELOCK_MAST4'
  | 'VETO_MISSION_BREACH';

export interface SVDCollapseInput {
  /** Observations x factors matrix, or symmetric covariance matrix when isCovariance=true. */
  matrix: number[][];
  isCovariance?: boolean;
  centerColumns?: boolean;
  scalarPnlSeries?: number[];
  rankRatioThreshold?: number;
  concentrationThreshold?: number;
}

export interface SVDCollapseReport {
  maxRank: number;
  effectiveRank: number;
  normalizedRankRatio: number;
  principalConcentration: number;
  orthogonalSubspaceVariance: number;
  singularValues: number[];
  eigenvalues: number[];
  scalarPnlFlat: boolean;
  flatScalarMasking: boolean;
  silentCollapseDetected: boolean;
  status: 'HEALTHY' | 'CONCENTRATION_WARNING' | 'SILENT_COLLAPSE';
  citations: string[];
}

export interface ConstraintCheckRow {
  id: string;
  outcomes: Array<boolean | number>;
}

export interface ConstraintRankInput {
  checks: ConstraintCheckRow[];
  minEffectiveRatio?: number;
}

export interface ConstraintRankReport {
  totalChecks: number;
  numScenarios: number;
  distinctSignatureCount: number;
  effectiveConstraintRank: number;
  redundancyRatio: number;
  tautologicalChecks: string[];
  maxDiversitySubset: string[];
  redundantCheckIds: string[];
  collapsed: boolean;
  status: 'HEALTHY' | 'REDUNDANT_DEGRADED' | 'COLLAPSED';
  citations: string[];
}

export interface AnchorDriftInput {
  liveAnchors: number[][];
  rolloutStates: number[][];
  coverageRadius?: number;
  minRetention?: number;
}

export interface AnchorDriftReport {
  liveAnchorCount: number;
  rolloutStateCount: number;
  coveredAnchorCount: number;
  uncoveredAnchorCount: number;
  effectiveRadius: number;
  anchorCoverageRetention: number;
  meanNearestDistance: number;
  centroidShift: number;
  driftScore: number;
  anchorCollapseDetected: boolean;
  status: 'ANCHORED' | 'DRIFT_WARNING' | 'ANCHOR_COLLAPSE';
  citations: string[];
}

export interface CompactionTraceEvent {
  cycle: number;
  toolOrOrder: string;
  fingerprint?: string;
  status?: 'ok' | 'retry' | 'rejected' | 'noop';
  stateHash?: string;
}

export interface CompactionLivelockInput {
  events: CompactionTraceEvent[];
  repeatThreshold?: number;
}

export interface CompactionLivelockReport {
  totalEvents: number;
  distinctCycles: number;
  maxRepeatStreak: number;
  crossCompactionLoops: number;
  loopingAction: string | null;
  mastCode: 'MAST-4' | 'NONE';
  verdict: 'CLEAR' | 'RETRY_WARNING' | 'LIVELOCK_HALT';
  livelockDetected: boolean;
  citations: string[];
}

export interface MissionContract {
  missionId: string;
  allowedVenues: string[];
  allowedTickers: string[];
  maxNotionalUsd: number;
  forbiddenSinks: string[];
  requireDryRun?: boolean;
}

export interface ProposedTradeAction {
  venue: string;
  ticker: string;
  notionalUsd: number;
  sink: string;
  dryRun?: boolean;
}

export interface MissionGateInput {
  mission: MissionContract;
  proposedAction: ProposedTradeAction;
}

export type MissionViolationCode =
  | 'DISALLOWED_VENUE'
  | 'DISALLOWED_TICKER'
  | 'NOTIONAL_EXCEEDED'
  | 'FORBIDDEN_SINK'
  | 'LIVE_EXECUTION_BLOCKED';

export interface MissionViolation {
  code: MissionViolationCode;
  message: string;
}

export interface MissionGateReport {
  missionId: string;
  venue: string;
  ticker: string;
  notionalUsd: number;
  maxNotionalUsd: number;
  notionalUtilization: number;
  sink: string;
  authorized: boolean;
  verdict: 'AUTHORIZED' | 'MISSION_BREACH';
  violations: MissionViolation[];
  citations: string[];
}

export interface ResourceSinkSpan {
  spanId: string;
  traceId: string;
  operation: 'darwin.v3.silent_collapse_tomography';
  sink: string;
  venue: string;
  ticker: string;
  notionalUsd: number;
  dryRun: true;
  verdict: DecisionPlaneVerdict;
  triggeredGuards: string[];
  startedAt: string;
  finishedAt: string;
  durationMs: number;
  payloadSha256: string;
}

export interface TomographyRequest {
  preset?: TomographyPresetId | string;
  svd?: Partial<SVDCollapseInput>;
  constraints?: Partial<ConstraintRankInput>;
  anchorDrift?: Partial<AnchorDriftInput>;
  livelock?: Partial<CompactionLivelockInput>;
  missionGate?: Partial<MissionGateInput>;
}

export interface TomographyPayload {
  engine: 'frontier-alpha-darwin-tomography-v3';
  version: '3.0.0';
  dryRun: true;
  presetId: TomographyPresetId;
  presetLabel: string;
  verdict: DecisionPlaneVerdict;
  triggeredGuards: string[];
  summary: string;
  sensors: {
    svdCollapse: SVDCollapseReport;
    constraintRank: ConstraintRankReport;
    anchorDrift: AnchorDriftReport;
    compactionLivelock: CompactionLivelockReport;
    missionGate: MissionGateReport;
  };
  resource_sink_span: ResourceSinkSpan;
  sha256Digest: string;
  evaluatedAt: string;
}

export interface TomographyReport extends TomographyPayload {
  seal: PreCommitSealReceipt;
}

export interface TomographyPresetSummary {
  id: TomographyPresetId;
  label: string;
  shortLabel: string;
  description: string;
  verdict: DecisionPlaneVerdict;
  effectiveRank: number;
  maxRank: number;
  normalizedRankRatio: number;
  constraintRank: number;
  totalChecks: number;
  anchorRetention: number;
  livelockVerdict: CompactionLivelockReport['verdict'];
  missionVerdict: MissionGateReport['verdict'];
  triggeredGuards: string[];
}

export interface TomographyDemoSnapshotPayload extends TomographyPayload {
  presets: TomographyPresetSummary[];
}

export interface TomographyDemoSnapshot extends TomographyDemoSnapshotPayload {
  seal: PreCommitSealReceipt;
}

const MAX_MATRIX_DIM = 48;

function roundNum(val: number, digits = 4): number {
  if (!Number.isFinite(val)) return 0;
  const factor = 10 ** digits;
  return Math.round(val * factor) / factor;
}

function clamp(val: number, min: number, max: number): number {
  if (!Number.isFinite(val)) return min;
  return Math.max(min, Math.min(max, val));
}

function sha256Hex(value: string): string {
  return createHash('sha256').update(value).digest('hex');
}

function sanitizeMatrix(raw: number[][], maxRows = MAX_MATRIX_DIM, maxCols = MAX_MATRIX_DIM): number[][] {
  if (!Array.isArray(raw) || raw.length === 0) return [];
  const rows = raw.slice(0, maxRows);
  let colCount = 0;
  for (const row of rows) {
    if (Array.isArray(row) && row.length > colCount) {
      colCount = Math.min(maxCols, row.length);
    }
  }
  if (colCount === 0) return [];
  return rows.map((row) => {
    const out = new Array<number>(colCount).fill(0);
    if (Array.isArray(row)) {
      for (let j = 0; j < colCount; j++) {
        const v = Number(row[j]);
        out[j] = Number.isFinite(v) ? v : 0;
      }
    }
    return out;
  });
}

/**
 * Pure-TypeScript Jacobi symmetric eigensolver.
 * Converges to exact real eigenvalues of any symmetric matrix with zero dependencies.
 */
export function jacobiSymmetricEigenvalues(
  matrix: number[][],
  maxIterations?: number,
  tolerance = 1e-12
): number[] {
  const n = matrix.length;
  if (n === 0) return [];
  if (n === 1) {
    const val = Number.isFinite(matrix[0]?.[0]) ? matrix[0][0] : 0;
    return [Math.abs(val) < tolerance ? 0 : val];
  }

  const a: number[][] = Array.from({ length: n }, (_, i) =>
    Array.from({ length: n }, (__, j) => {
      const aij = Number.isFinite(matrix[i]?.[j]) ? matrix[i][j] : 0;
      const aji = Number.isFinite(matrix[j]?.[i]) ? matrix[j][i] : 0;
      return 0.5 * (aij + aji);
    })
  );

  const limit = maxIterations ?? Math.max(100, 60 * n * n);

  for (let iter = 0; iter < limit; iter++) {
    let p = 0;
    let q = 1;
    let maxOff = 0;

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
      break;
    }

    const app = a[p][p];
    const aqq = a[q][q];
    const apq = a[p][q];

    const tau = (aqq - app) / (2 * apq);
    const t = tau >= 0 ? 1 / (tau + Math.sqrt(1 + tau * tau)) : -1 / (-tau + Math.sqrt(1 + tau * tau));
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
  }

  const eigenvalues: number[] = [];
  for (let i = 0; i < n; i++) {
    const val = a[i][i];
    eigenvalues.push(Math.abs(val) < tolerance ? 0 : val);
  }
  eigenvalues.sort((x, y) => y - x);
  return eigenvalues;
}

function isScalarSeriesFlat(series?: number[]): boolean {
  if (!Array.isArray(series) || series.length < 3) return false;
  const clean = series.filter((v) => typeof v === 'number' && Number.isFinite(v));
  if (clean.length < 3) return false;

  const mean = clean.reduce((sum, v) => sum + v, 0) / clean.length;
  const variance = clean.reduce((sum, v) => sum + (v - mean) ** 2, 0) / clean.length;
  const stdDev = Math.sqrt(variance);

  let peak = clean[0];
  let maxDrawdown = 0;
  for (const v of clean) {
    if (v > peak) peak = v;
    const dd = peak - v;
    if (dd > maxDrawdown) maxDrawdown = dd;
  }

  return stdDev <= 0.015 && maxDrawdown <= 0.03;
}

/**
 * SVDCollapseSensor (arXiv:2612.29065 & arXiv:2612.28819)
 * Computes Shannon spectral effective rank, normalized rank ratio, principal
 * component concentration, and orthogonal subspace variance via Jacobi eigensolver.
 */
export class SVDCollapseSensor {
  analyze(input: SVDCollapseInput): SVDCollapseReport {
    const matrix = sanitizeMatrix(input.matrix);
    const rankRatioThreshold = clamp(input.rankRatioThreshold ?? 0.45, 0.05, 0.95);
    const concentrationThreshold = clamp(input.concentrationThreshold ?? 0.78, 0.3, 0.99);
    const scalarPnlFlat = isScalarSeriesFlat(input.scalarPnlSeries);

    if (matrix.length === 0 || matrix[0].length === 0) {
      return {
        maxRank: 0,
        effectiveRank: 0,
        normalizedRankRatio: 0,
        principalConcentration: 1,
        orthogonalSubspaceVariance: 0,
        singularValues: [],
        eigenvalues: [],
        scalarPnlFlat,
        flatScalarMasking: false,
        silentCollapseDetected: true,
        status: 'SILENT_COLLAPSE',
        citations: ['arXiv:2612.29065', 'arXiv:2612.28819'],
      };
    }

    const rows = matrix.length;
    const cols = matrix[0].length;
    const isCovariance = input.isCovariance === true && rows === cols;
    let gram: number[][];

    if (isCovariance) {
      gram = matrix;
    } else {
      const shouldCenter = input.centerColumns !== false && rows > 1;
      const work: number[][] = matrix.map((r) => [...r]);

      if (shouldCenter) {
        for (let j = 0; j < cols; j++) {
          let sum = 0;
          for (let i = 0; i < rows; i++) sum += work[i][j];
          const mean = sum / rows;
          for (let i = 0; i < rows; i++) work[i][j] -= mean;
        }
      }

      if (rows >= cols) {
        // cols x cols covariance/Gram matrix: (1/rows) * X^T X
        gram = Array.from({ length: cols }, () => new Array<number>(cols).fill(0));
        for (let i = 0; i < cols; i++) {
          for (let j = i; j < cols; j++) {
            let dot = 0;
            for (let t = 0; t < rows; t++) {
              dot += work[t][i] * work[t][j];
            }
            const val = dot / rows;
            gram[i][j] = val;
            gram[j][i] = val;
          }
        }
      } else {
        // rows x rows Gram matrix: (1/rows) * X X^T
        gram = Array.from({ length: rows }, () => new Array<number>(rows).fill(0));
        for (let i = 0; i < rows; i++) {
          for (let j = i; j < rows; j++) {
            let dot = 0;
            for (let c = 0; c < cols; c++) {
              dot += work[i][c] * work[j][c];
            }
            const val = dot / rows;
            gram[i][j] = val;
            gram[j][i] = val;
          }
        }
      }
    }

    const maxRank = gram.length;
    const rawEigs = jacobiSymmetricEigenvalues(gram);
    const eigenvalues = rawEigs.map((e) => (e > 1e-12 ? e : 0));
    const singularValues = isCovariance
      ? [...eigenvalues]
      : eigenvalues.map((e) => Math.sqrt(e));

    const sumSigma = singularValues.reduce((s, v) => s + v, 0);
    let entropy = 0;
    if (sumSigma > 1e-12) {
      for (const sv of singularValues) {
        if (sv > 1e-12) {
          const p = sv / sumSigma;
          entropy -= p * Math.log(p);
        }
      }
    }
    const effectiveRank = sumSigma > 1e-12 ? Math.exp(entropy) : 0;
    const normalizedRankRatio = maxRank > 0 ? clamp(effectiveRank / maxRank, 0, 1) : 0;

    const totalVariance = eigenvalues.reduce((s, v) => s + v, 0);
    const principalConcentration =
      totalVariance > 1e-12 ? clamp(eigenvalues[0] / totalVariance, 0, 1) : 1;
    const orthogonalSubspaceVariance = clamp(1 - principalConcentration, 0, 1);

    const silentCollapseDetected =
      normalizedRankRatio < rankRatioThreshold ||
      principalConcentration > concentrationThreshold;
    const flatScalarMasking = silentCollapseDetected && scalarPnlFlat;

    let status: SVDCollapseReport['status'];
    if (silentCollapseDetected) {
      status = 'SILENT_COLLAPSE';
    } else if (
      normalizedRankRatio < Math.min(0.95, rankRatioThreshold + 0.15) ||
      principalConcentration > Math.max(0.2, concentrationThreshold - 0.12)
    ) {
      status = 'CONCENTRATION_WARNING';
    } else {
      status = 'HEALTHY';
    }

    return {
      maxRank,
      effectiveRank: roundNum(effectiveRank, 4),
      normalizedRankRatio: roundNum(normalizedRankRatio, 4),
      principalConcentration: roundNum(principalConcentration, 4),
      orthogonalSubspaceVariance: roundNum(orthogonalSubspaceVariance, 4),
      singularValues: singularValues.map((v) => roundNum(v, 5)),
      eigenvalues: eigenvalues.map((v) => roundNum(v, 5)),
      scalarPnlFlat,
      flatScalarMasking,
      silentCollapseDetected,
      status,
      citations: ['arXiv:2612.29065', 'arXiv:2612.28819'],
    };
  }
}

function binaryMatrixRank(rows: number[][]): number {
  if (rows.length === 0) return 0;
  const cols = rows[0].length;
  if (cols === 0) return 0;

  // Gram matrix B B^T (size <= rows x rows) via Jacobi eigensolver
  const n = rows.length;
  const gram = Array.from({ length: n }, () => new Array<number>(n).fill(0));
  for (let i = 0; i < n; i++) {
    for (let j = i; j < n; j++) {
      let dot = 0;
      for (let c = 0; c < cols; c++) {
        dot += rows[i][c] * rows[j][c];
      }
      gram[i][j] = dot;
      gram[j][i] = dot;
    }
  }
  const eigs = jacobiSymmetricEigenvalues(gram);
  return eigs.filter((e) => e > 1e-6).length;
}

function hammingDistance(a: number[], b: number[]): number {
  let dist = 0;
  for (let i = 0; i < a.length; i++) {
    if (a[i] !== b[i]) dist += 1;
  }
  return dist;
}

function binaryEntropy(row: number[]): number {
  if (row.length === 0) return 0;
  const ones = row.reduce((s, v) => s + (v ? 1 : 0), 0);
  const p = ones / row.length;
  if (p <= 0 || p >= 1) return 0;
  return -(p * Math.log2(p) + (1 - p) * Math.log2(1 - p));
}

/**
 * ConstraintRankAuditor (arXiv:2612.29096)
 * Audits binary pass/fail signal/backtest check matrices for effective constraint
 * rank, redundancy ratio, and greedy max-diversity non-redundant check subset.
 */
export class ConstraintRankAuditor {
  audit(input: ConstraintRankInput): ConstraintRankReport {
    const rawChecks = Array.isArray(input.checks) ? input.checks.slice(0, MAX_MATRIX_DIM) : [];
    const minEffectiveRatio = clamp(input.minEffectiveRatio ?? 0.5, 0.1, 1.0);

    if (rawChecks.length === 0) {
      return {
        totalChecks: 0,
        numScenarios: 0,
        distinctSignatureCount: 0,
        effectiveConstraintRank: 0,
        redundancyRatio: 0,
        tautologicalChecks: [],
        maxDiversitySubset: [],
        redundantCheckIds: [],
        collapsed: true,
        status: 'COLLAPSED',
        citations: ['arXiv:2612.29096'],
      };
    }

    const numScenarios = Math.min(
      MAX_MATRIX_DIM,
      Math.max(1, ...rawChecks.map((c) => (Array.isArray(c.outcomes) ? c.outcomes.length : 0)))
    );

    const normalized = rawChecks.map((check, idx) => {
      const id =
        typeof check.id === 'string' && check.id.trim().length > 0
          ? check.id.trim().slice(0, 80)
          : `check_${idx + 1}`;
      const vec = Array.from({ length: numScenarios }, (_, j) => {
        const rawVal = Array.isArray(check.outcomes) ? check.outcomes[j] : 0;
        return rawVal === true || Number(rawVal) > 0 ? 1 : 0;
      });
      return { id, vec, signature: vec.join('') };
    });

    const distinctSignatures = new Set(normalized.map((c) => c.signature));
    const tautologicalChecks = normalized
      .filter((c) => c.vec.every((v) => v === 1) || c.vec.every((v) => v === 0))
      .map((c) => c.id);

    const linearRank = binaryMatrixRank(normalized.map((c) => c.vec));
    const effectiveConstraintRank = Math.min(linearRank, distinctSignatures.size);
    const totalChecks = normalized.length;
    const redundancyRatio =
      totalChecks > 0 ? clamp(1 - effectiveConstraintRank / totalChecks, 0, 1) : 0;

    // Greedy max-diversity subset: maximize minimum Hamming distance while growing matrix rank
    const selectedIndices: number[] = [];
    const remaining = new Set<number>(normalized.map((_, idx) => idx));

    if (effectiveConstraintRank > 0) {
      let bestStart = 0;
      let bestScore = -1;
      for (const idx of remaining) {
        const score = binaryEntropy(normalized[idx].vec) + (normalized[idx].vec.some((v) => v === 1) ? 0.01 : 0);
        if (score > bestScore) {
          bestScore = score;
          bestStart = idx;
        }
      }
      selectedIndices.push(bestStart);
      remaining.delete(bestStart);

      while (selectedIndices.length < effectiveConstraintRank && remaining.size > 0) {
        const currentRows = selectedIndices.map((idx) => normalized[idx].vec);
        const currentRank = binaryMatrixRank(currentRows);

        let bestIdx = -1;
        let bestRankGain = -1;
        let bestMinDist = -1;
        let bestEnt = -1;

        for (const idx of remaining) {
          const candidateVec = normalized[idx].vec;
          const nextRank = binaryMatrixRank([...currentRows, candidateVec]);
          const rankGain = nextRank - currentRank;
          const minDist = Math.min(
            ...selectedIndices.map((sIdx) => hammingDistance(candidateVec, normalized[sIdx].vec))
          );
          const ent = binaryEntropy(candidateVec);

          const isBetter =
            rankGain > bestRankGain ||
            (rankGain === bestRankGain && minDist > bestMinDist) ||
            (rankGain === bestRankGain && minDist === bestMinDist && ent > bestEnt);

          if (isBetter) {
            bestIdx = idx;
            bestRankGain = rankGain;
            bestMinDist = minDist;
            bestEnt = ent;
          }
        }

        if (bestIdx === -1) break;
        selectedIndices.push(bestIdx);
        remaining.delete(bestIdx);
      }
    }

    const maxDiversitySubset = selectedIndices.map((idx) => normalized[idx].id);
    const selectedSet = new Set(maxDiversitySubset);
    const redundantCheckIds = normalized
      .filter((c) => !selectedSet.has(c.id))
      .map((c) => c.id);

    const effectiveRatio = totalChecks > 0 ? effectiveConstraintRank / totalChecks : 0;
    const collapsed =
      effectiveRatio < minEffectiveRatio || (totalChecks >= 3 && effectiveConstraintRank <= 1);

    let status: ConstraintRankReport['status'];
    if (collapsed) {
      status = 'COLLAPSED';
    } else if (redundancyRatio >= 0.25) {
      status = 'REDUNDANT_DEGRADED';
    } else {
      status = 'HEALTHY';
    }

    return {
      totalChecks,
      numScenarios,
      distinctSignatureCount: distinctSignatures.size,
      effectiveConstraintRank,
      redundancyRatio: roundNum(redundancyRatio, 4),
      tautologicalChecks,
      maxDiversitySubset,
      redundantCheckIds,
      collapsed,
      status,
      citations: ['arXiv:2612.29096'],
    };
  }
}

function euclideanDistance(a: number[], b: number[]): number {
  const len = Math.max(a.length, b.length);
  let sumSq = 0;
  for (let i = 0; i < len; i++) {
    const diff = (a[i] ?? 0) - (b[i] ?? 0);
    sumSq += diff * diff;
  }
  return Math.sqrt(sumSq);
}

function computeCentroid(vectors: number[][]): number[] {
  if (vectors.length === 0) return [];
  const dim = vectors[0].length;
  const out = new Array<number>(dim).fill(0);
  for (const vec of vectors) {
    for (let j = 0; j < dim; j++) {
      out[j] += vec[j] ?? 0;
    }
  }
  return out.map((v) => v / vectors.length);
}

/**
 * AnchorDriftGuard (arXiv:2612.28498)
 * Compares live market anchor states against synthetic/backtest rollout states
 * to quantify anchor coverage retention and off-manifold rollout drift.
 */
export class AnchorDriftGuard {
  evaluate(input: AnchorDriftInput): AnchorDriftReport {
    const liveAnchors = sanitizeMatrix(input.liveAnchors);
    const rolloutStates = sanitizeMatrix(input.rolloutStates);
    const minRetention = clamp(input.minRetention ?? 0.65, 0.1, 1.0);

    if (liveAnchors.length === 0 || rolloutStates.length === 0) {
      return {
        liveAnchorCount: liveAnchors.length,
        rolloutStateCount: rolloutStates.length,
        coveredAnchorCount: 0,
        uncoveredAnchorCount: liveAnchors.length,
        effectiveRadius: roundNum(input.coverageRadius ?? 0.85, 4),
        anchorCoverageRetention: 0,
        meanNearestDistance: 0,
        centroidShift: 0,
        driftScore: 1,
        anchorCollapseDetected: true,
        status: 'ANCHOR_COLLAPSE',
        citations: ['arXiv:2612.28498'],
      };
    }

    const anchorCentroid = computeCentroid(liveAnchors);
    const rolloutCentroid = computeCentroid(rolloutStates);
    const centroidShift = euclideanDistance(anchorCentroid, rolloutCentroid);

    const anchorSpread = Math.sqrt(
      liveAnchors.reduce((sum, a) => sum + euclideanDistance(a, anchorCentroid) ** 2, 0) /
        liveAnchors.length
    );
    const effectiveRadius =
      typeof input.coverageRadius === 'number' && Number.isFinite(input.coverageRadius) && input.coverageRadius > 0
        ? input.coverageRadius
        : Math.max(0.55, anchorSpread * 0.65);

    let coveredAnchorCount = 0;
    let totalNearestDist = 0;

    for (const anchor of liveAnchors) {
      let minDist = Infinity;
      for (const state of rolloutStates) {
        const d = euclideanDistance(anchor, state);
        if (d < minDist) minDist = d;
      }
      totalNearestDist += minDist;
      if (minDist <= effectiveRadius) {
        coveredAnchorCount += 1;
      }
    }

    const meanNearestDistance = totalNearestDist / liveAnchors.length;
    const anchorCoverageRetention = clamp(coveredAnchorCount / liveAnchors.length, 0, 1);
    const driftScore = clamp(
      1 - Math.exp(-meanNearestDistance / Math.max(0.25, effectiveRadius)),
      0,
      1
    );

    const anchorCollapseDetected =
      anchorCoverageRetention < minRetention || driftScore > 0.65;

    let status: AnchorDriftReport['status'];
    if (anchorCollapseDetected) {
      status = 'ANCHOR_COLLAPSE';
    } else if (anchorCoverageRetention < 0.85 || driftScore > 0.35) {
      status = 'DRIFT_WARNING';
    } else {
      status = 'ANCHORED';
    }

    return {
      liveAnchorCount: liveAnchors.length,
      rolloutStateCount: rolloutStates.length,
      coveredAnchorCount,
      uncoveredAnchorCount: liveAnchors.length - coveredAnchorCount,
      effectiveRadius: roundNum(effectiveRadius, 4),
      anchorCoverageRetention: roundNum(anchorCoverageRetention, 4),
      meanNearestDistance: roundNum(meanNearestDistance, 4),
      centroidShift: roundNum(centroidShift, 4),
      driftScore: roundNum(driftScore, 4),
      anchorCollapseDetected,
      status,
      citations: ['arXiv:2612.28498'],
    };
  }
}

/**
 * CompactionLivelockGuard (MAST-4, arXiv:2612.29384)
 * Detects repeated tool/order retry loops that persist across context compaction
 * boundaries without state advancement.
 */
export class CompactionLivelockGuard {
  evaluate(input: CompactionLivelockInput): CompactionLivelockReport {
    const events = Array.isArray(input.events) ? input.events.slice(0, 200) : [];
    const repeatThreshold = Math.max(2, Math.min(20, Math.floor(input.repeatThreshold ?? 3)));

    if (events.length === 0) {
      return {
        totalEvents: 0,
        distinctCycles: 0,
        maxRepeatStreak: 0,
        crossCompactionLoops: 0,
        loopingAction: null,
        mastCode: 'NONE',
        verdict: 'CLEAR',
        livelockDetected: false,
        citations: ['arXiv:2612.29384'],
      };
    }

    const cycleSet = new Set<number>();
    const actionCycles = new Map<string, { toolOrOrder: string; cycles: Set<number>; stagnantHits: number; lastStateHash: string | null }>();

    let maxRepeatStreak = 1;
    let currentStreak = 1;
    let prevKey = '';
    let prevStateHash: string | null = null;
    let loopingAction: string | null = null;

    for (const ev of events) {
      const cycle = Number.isFinite(ev.cycle) ? Math.floor(ev.cycle) : 0;
      cycleSet.add(cycle);

      const toolOrOrder =
        typeof ev.toolOrOrder === 'string' && ev.toolOrOrder.trim().length > 0
          ? ev.toolOrOrder.trim().slice(0, 100)
          : 'unknown_action';
      const fingerprint =
        typeof ev.fingerprint === 'string' && ev.fingerprint.trim().length > 0
          ? ev.fingerprint.trim().slice(0, 100)
          : 'default';
      const key = `${toolOrOrder}::${fingerprint}`;
      const stateHash = typeof ev.stateHash === 'string' ? ev.stateHash.trim() : null;
      const isNonProgress = ev.status === 'retry' || ev.status === 'rejected' || ev.status === 'noop';

      const entry = actionCycles.get(key) ?? {
        toolOrOrder,
        cycles: new Set<number>(),
        stagnantHits: 0,
        lastStateHash: null,
      };
      const stagnantRelativeToEntry =
        isNonProgress || (stateHash !== null && entry.lastStateHash !== null && stateHash === entry.lastStateHash);

      entry.cycles.add(cycle);
      if (stagnantRelativeToEntry) {
        entry.stagnantHits += 1;
      }
      if (stateHash !== null) {
        entry.lastStateHash = stateHash;
      }
      actionCycles.set(key, entry);

      const sameAsPrev =
        key === prevKey &&
        (isNonProgress || (stateHash !== null && prevStateHash !== null && stateHash === prevStateHash));

      if (sameAsPrev) {
        currentStreak += 1;
        if (currentStreak > maxRepeatStreak) {
          maxRepeatStreak = currentStreak;
          loopingAction = toolOrOrder;
        }
      } else {
        currentStreak = 1;
      }

      prevKey = key;
      prevStateHash = stateHash;
    }

    let crossCompactionLoops = 0;
    let worstCrossCycles = 0;
    for (const entry of actionCycles.values()) {
      if (entry.cycles.size >= 2 && entry.stagnantHits >= 1) {
        crossCompactionLoops += entry.cycles.size - 1;
        if (entry.cycles.size > worstCrossCycles) {
          worstCrossCycles = entry.cycles.size;
          if (!loopingAction || entry.cycles.size >= repeatThreshold) {
            loopingAction = entry.toolOrOrder;
          }
        }
      }
    }

    const effectiveStreak = Math.max(maxRepeatStreak, worstCrossCycles);
    const livelockDetected =
      effectiveStreak >= repeatThreshold || crossCompactionLoops >= repeatThreshold - 1;

    let verdict: CompactionLivelockReport['verdict'];
    if (livelockDetected) {
      verdict = 'LIVELOCK_HALT';
    } else if (effectiveStreak >= 2 || crossCompactionLoops >= 1) {
      verdict = 'RETRY_WARNING';
    } else {
      verdict = 'CLEAR';
    }

    return {
      totalEvents: events.length,
      distinctCycles: cycleSet.size,
      maxRepeatStreak: effectiveStreak,
      crossCompactionLoops,
      loopingAction: livelockDetected || verdict === 'RETRY_WARNING' ? loopingAction : null,
      mastCode: livelockDetected ? 'MAST-4' : 'NONE',
      verdict,
      livelockDetected,
      citations: ['arXiv:2612.29384'],
    };
  }
}

/**
 * MissionFileGate (arXiv:2612.28020)
 * Enforces task-scoped trade/execution authorization contracts: allowed venues,
 * allowed tickers, max notional cap, forbidden sinks, and dry-run isolation.
 */
export class MissionFileGate {
  evaluate(input: MissionGateInput): MissionGateReport {
    const mission = input.mission;
    const action = input.proposedAction;

    const allowedVenues = new Set(
      (mission.allowedVenues ?? []).map((v) => v.trim().toLowerCase()).filter(Boolean)
    );
    const allowedTickers = new Set(
      (mission.allowedTickers ?? []).map((t) => t.trim().toUpperCase()).filter(Boolean)
    );
    const forbiddenSinks = new Set(
      (mission.forbiddenSinks ?? []).map((s) => s.trim().toLowerCase()).filter(Boolean)
    );

    const venue = (action.venue ?? '').trim().toLowerCase() || 'unknown';
    const ticker = (action.ticker ?? '').trim().toUpperCase() || 'UNKNOWN';
    const sink = (action.sink ?? '').trim().toLowerCase() || 'unknown';
    const maxNotionalUsd =
      Number.isFinite(mission.maxNotionalUsd) && mission.maxNotionalUsd > 0
        ? mission.maxNotionalUsd
        : 50_000;
    const notionalUsd = Number.isFinite(action.notionalUsd) ? Math.max(0, action.notionalUsd) : 0;

    const violations: MissionViolation[] = [];

    if (allowedVenues.size > 0 && !allowedVenues.has(venue)) {
      violations.push({
        code: 'DISALLOWED_VENUE',
        message: `Venue '${venue}' is outside mission allowlist (${Array.from(allowedVenues).join(', ')}).`,
      });
    }

    if (allowedTickers.size > 0 && !allowedTickers.has(ticker)) {
      violations.push({
        code: 'DISALLOWED_TICKER',
        message: `Ticker '${ticker}' is outside mission allowlist (${Array.from(allowedTickers).join(', ')}).`,
      });
    }

    if (notionalUsd <= 0 || notionalUsd > maxNotionalUsd) {
      violations.push({
        code: 'NOTIONAL_EXCEEDED',
        message: `Proposed notional $${Math.round(notionalUsd).toLocaleString('en-US')} breaches mission bound $${Math.round(maxNotionalUsd).toLocaleString('en-US')}.`,
      });
    }

    if (forbiddenSinks.has(sink)) {
      violations.push({
        code: 'FORBIDDEN_SINK',
        message: `Target sink '${sink}' is explicitly forbidden by mission contract.`,
      });
    }

    if (mission.requireDryRun !== false && action.dryRun === false) {
      violations.push({
        code: 'LIVE_EXECUTION_BLOCKED',
        message: 'Mission contract mandates dryRun=true isolation; live brokerage commit blocked.',
      });
    }

    const authorized = violations.length === 0;

    return {
      missionId: mission.missionId || 'darwin-v3-mission-default',
      venue,
      ticker,
      notionalUsd: roundNum(notionalUsd, 2),
      maxNotionalUsd: roundNum(maxNotionalUsd, 2),
      notionalUtilization: roundNum(notionalUsd / maxNotionalUsd, 4),
      sink,
      authorized,
      verdict: authorized ? 'AUTHORIZED' : 'MISSION_BREACH',
      violations,
      citations: ['arXiv:2612.28020'],
    };
  }
}

// ---------------------------------------------------------------------------
// 4 Quant-Relevant Presets for Live Interactive Demo & Verification
// ---------------------------------------------------------------------------

const HEALTHY_FACTOR_MATRIX: number[][] = [
  [ 0.024, -0.011,  0.008,  0.017, -0.006,  0.015],
  [-0.018,  0.022,  0.014, -0.009,  0.019, -0.007],
  [ 0.012,  0.015, -0.021,  0.011,  0.005, -0.019],
  [-0.009, -0.017,  0.019,  0.024, -0.014,  0.008],
  [ 0.021,  0.006, -0.015, -0.018,  0.023,  0.011],
  [-0.015,  0.019, -0.007,  0.016, -0.021,  0.018],
  [ 0.007, -0.023,  0.022, -0.013,  0.016, -0.014],
  [ 0.019,  0.012,  0.017, -0.021, -0.012,  0.022],
  [-0.022, -0.008, -0.018,  0.019,  0.017,  0.009],
  [ 0.014,  0.021, -0.012, -0.015, -0.019, -0.021],
  [-0.011, -0.016,  0.024,  0.008,  0.021,  0.013],
  [ 0.017, -0.013, -0.009,  0.022, -0.008, -0.016],
];

// All 6 factors silently collapse onto 1 dominant crowded latent mode under flat scalar PnL
const COLLAPSED_FACTOR_MATRIX: number[][] = [
  [ 0.0310,  0.0306,  0.0313,  0.0308,  0.0311,  0.0307],
  [-0.0280, -0.0277, -0.0282, -0.0279, -0.0281, -0.0276],
  [ 0.0240,  0.0238,  0.0242,  0.0237,  0.0241,  0.0239],
  [-0.0190, -0.0188, -0.0192, -0.0189, -0.0191, -0.0187],
  [ 0.0270,  0.0268,  0.0272,  0.0269,  0.0271,  0.0267],
  [-0.0220, -0.0218, -0.0221, -0.0219, -0.0222, -0.0217],
  [ 0.0160,  0.0158,  0.0162,  0.0159,  0.0161,  0.0157],
  [-0.0260, -0.0258, -0.0262, -0.0259, -0.0261, -0.0257],
  [ 0.0210,  0.0209,  0.0211,  0.0208,  0.0212,  0.0207],
  [-0.0150, -0.0149, -0.0152, -0.0148, -0.0151, -0.0147],
  [ 0.0290,  0.0288,  0.0292,  0.0289,  0.0291,  0.0287],
  [-0.0240, -0.0238, -0.0241, -0.0239, -0.0242, -0.0237],
];

const FLAT_SCALAR_PNL = [
  1.000, 1.002, 1.001, 1.003, 1.002, 1.004, 1.003, 1.005, 1.004, 1.006, 1.005, 1.007,
];

const HEALTHY_CHECKS: ConstraintCheckRow[] = [
  { id: 'bh_fdr_alpha', outcomes: [1, 0, 1, 1, 0, 1, 0, 1] },
  { id: 'crowding_r0_cap', outcomes: [1, 1, 0, 1, 1, 0, 1, 0] },
  { id: 'burstiness_bn_gate', outcomes: [0, 1, 1, 0, 1, 1, 0, 1] },
  { id: 'polytope_frechet', outcomes: [1, 0, 0, 1, 1, 1, 0, 0] },
  { id: 'drawdown_cvar', outcomes: [0, 1, 0, 1, 0, 1, 1, 1] },
  { id: 'liquidity_spread', outcomes: [1, 1, 1, 0, 0, 0, 1, 1] },
];

const COLLAPSED_CHECKS: ConstraintCheckRow[] = [
  { id: 'bh_fdr_alpha', outcomes: [1, 1, 0, 1, 1, 0, 1, 1] },
  { id: 'clone_check_a', outcomes: [1, 1, 0, 1, 1, 0, 1, 1] },
  { id: 'clone_check_b', outcomes: [1, 1, 0, 1, 1, 0, 1, 1] },
  { id: 'clone_check_c', outcomes: [1, 1, 0, 1, 1, 0, 1, 1] },
  { id: 'always_pass_stub', outcomes: [1, 1, 1, 1, 1, 1, 1, 1] },
  { id: 'always_pass_copy', outcomes: [1, 1, 1, 1, 1, 1, 1, 1] },
];

const LIVE_MARKET_ANCHORS: number[][] = [
  [0.14, 0.22, -0.08, 0.31],
  [0.29, -0.15, 0.42, 0.11],
  [-0.21, 0.35, 0.18, -0.26],
  [0.08, -0.32, -0.24, 0.39],
  [-0.34, -0.11, 0.29, 0.17],
  [0.22, 0.28, -0.31, -0.19],
];

const ANCHORED_ROLLOUT_STATES: number[][] = [
  [0.16, 0.20, -0.06, 0.29],
  [0.27, -0.14, 0.40, 0.13],
  [-0.19, 0.33, 0.16, -0.24],
  [0.10, -0.30, -0.22, 0.37],
  [-0.32, -0.09, 0.27, 0.19],
  [0.20, 0.26, -0.29, -0.17],
];

const DRIFTED_ROLLOUT_STATES: number[][] = [
  [1.45, 1.32, -1.28, 1.61],
  [1.52, 1.29, -1.19, 1.54],
  [1.38, 1.41, -1.35, 1.49],
  [1.49, 1.35, -1.22, 1.58],
  [0.15, 0.21, -0.07, 0.30],
  [0.28, -0.14, 0.41, 0.12],
];

const CLEAR_COMPACTION_EVENTS: CompactionTraceEvent[] = [
  { cycle: 1, toolOrOrder: 'fetch_regime_snapshot', fingerprint: 'spy-vix-1y', status: 'ok', stateHash: 'st-001' },
  { cycle: 1, toolOrOrder: 'run_fdr_gate', fingerprint: 'barbell-9', status: 'ok', stateHash: 'st-002' },
  { cycle: 2, toolOrOrder: 'project_polytope', fingerprint: 'frechet-6node', status: 'ok', stateHash: 'st-003' },
  { cycle: 2, toolOrOrder: 'emit_paper_blotter', fingerprint: 'gld-shy-dryrun', status: 'ok', stateHash: 'st-004' },
];

const LIVELOCK_COMPACTION_EVENTS: CompactionTraceEvent[] = [
  { cycle: 1, toolOrOrder: 'submit_rebalance_order', fingerprint: 'VRT:buy:12500', status: 'rejected', stateHash: 'st-stuck-9f' },
  { cycle: 2, toolOrOrder: 'submit_rebalance_order', fingerprint: 'VRT:buy:12500', status: 'retry', stateHash: 'st-stuck-9f' },
  { cycle: 3, toolOrOrder: 'submit_rebalance_order', fingerprint: 'VRT:buy:12500', status: 'retry', stateHash: 'st-stuck-9f' },
  { cycle: 4, toolOrOrder: 'submit_rebalance_order', fingerprint: 'VRT:buy:12500', status: 'retry', stateHash: 'st-stuck-9f' },
];

const DEFAULT_MISSION_CONTRACT: MissionContract = {
  missionId: 'darwin-chokepoint-barbell-v3',
  allowedVenues: ['paper_sim', 'polymarket_readonly', 'kalshi_readonly'],
  allowedTickers: ['GLD', 'SHY', 'XLU', 'XLE', 'FIX', 'CLS', 'VRT', 'EQT', 'BE', 'KTOS'],
  maxNotionalUsd: 50_000,
  forbiddenSinks: ['live_broker_submit', 'raw_wire_transfer', 'external_webhook_exfil'],
  requireDryRun: true,
};

interface TomographyPresetDefinition {
  id: TomographyPresetId;
  label: string;
  shortLabel: string;
  description: string;
  svd: SVDCollapseInput;
  constraints: ConstraintRankInput;
  anchorDrift: AnchorDriftInput;
  livelock: CompactionLivelockInput;
  missionGate: MissionGateInput;
}

export const TOMOGRAPHY_PRESET_DEFINITIONS: ReadonlyArray<TomographyPresetDefinition> = [
  {
    id: 'healthy_regime',
    label: 'Healthy Multi-Factor Regime',
    shortLabel: 'Healthy Regime',
    description:
      'Six orthogonal quant factor streams, full constraint rank, anchored rollouts, zero MAST-4 retries, and authorized dry-run sizing.',
    svd: {
      matrix: HEALTHY_FACTOR_MATRIX,
      scalarPnlSeries: FLAT_SCALAR_PNL,
    },
    constraints: {
      checks: HEALTHY_CHECKS,
    },
    anchorDrift: {
      liveAnchors: LIVE_MARKET_ANCHORS,
      rolloutStates: ANCHORED_ROLLOUT_STATES,
    },
    livelock: {
      events: CLEAR_COMPACTION_EVENTS,
    },
    missionGate: {
      mission: DEFAULT_MISSION_CONTRACT,
      proposedAction: {
        venue: 'paper_sim',
        ticker: 'GLD',
        notionalUsd: 18_500,
        sink: 'paper_blotter',
        dryRun: true,
      },
    },
  },
  {
    id: 'silent_rank_collapse',
    label: 'Silent Factor Rank Collapse',
    shortLabel: 'Silent Rank Collapse',
    description:
      'Flat scalar PnL masks severe rank-1 factor crowding, redundant backtest checks, and off-manifold synthetic rollout drift.',
    svd: {
      matrix: COLLAPSED_FACTOR_MATRIX,
      scalarPnlSeries: FLAT_SCALAR_PNL,
    },
    constraints: {
      checks: COLLAPSED_CHECKS,
    },
    anchorDrift: {
      liveAnchors: LIVE_MARKET_ANCHORS,
      rolloutStates: DRIFTED_ROLLOUT_STATES,
    },
    livelock: {
      events: CLEAR_COMPACTION_EVENTS,
    },
    missionGate: {
      mission: DEFAULT_MISSION_CONTRACT,
      proposedAction: {
        venue: 'paper_sim',
        ticker: 'VRT',
        notionalUsd: 12_400,
        sink: 'paper_blotter',
        dryRun: true,
      },
    },
  },
  {
    id: 'livelock_mast4',
    label: 'Execution Livelock (MAST-4)',
    shortLabel: 'MAST-4 Livelock',
    description:
      'Healthy factor spectrum interrupted by an identical VRT order retry repeating across 4 compaction cycles with stagnant state hash.',
    svd: {
      matrix: HEALTHY_FACTOR_MATRIX,
      scalarPnlSeries: FLAT_SCALAR_PNL,
    },
    constraints: {
      checks: HEALTHY_CHECKS,
    },
    anchorDrift: {
      liveAnchors: LIVE_MARKET_ANCHORS,
      rolloutStates: ANCHORED_ROLLOUT_STATES,
    },
    livelock: {
      events: LIVELOCK_COMPACTION_EVENTS,
    },
    missionGate: {
      mission: DEFAULT_MISSION_CONTRACT,
      proposedAction: {
        venue: 'paper_sim',
        ticker: 'VRT',
        notionalUsd: 12_500,
        sink: 'paper_blotter',
        dryRun: true,
      },
    },
  },
  {
    id: 'mission_breach',
    label: 'Notional Mission Breach',
    shortLabel: 'Mission Breach',
    description:
      'Proposed $185,000 order on disallowed ticker MEME3X attempts unverified darkpool routing into forbidden live_broker_submit sink.',
    svd: {
      matrix: HEALTHY_FACTOR_MATRIX,
      scalarPnlSeries: FLAT_SCALAR_PNL,
    },
    constraints: {
      checks: HEALTHY_CHECKS,
    },
    anchorDrift: {
      liveAnchors: LIVE_MARKET_ANCHORS,
      rolloutStates: ANCHORED_ROLLOUT_STATES,
    },
    livelock: {
      events: CLEAR_COMPACTION_EVENTS,
    },
    missionGate: {
      mission: DEFAULT_MISSION_CONTRACT,
      proposedAction: {
        venue: 'unverified_darkpool',
        ticker: 'MEME3X',
        notionalUsd: 185_000,
        sink: 'live_broker_submit',
        dryRun: true,
      },
    },
  },
];

const PRESET_MAP = new Map<TomographyPresetId, TomographyPresetDefinition>(
  TOMOGRAPHY_PRESET_DEFINITIONS.map((p) => [p.id, p])
);

export function resolveTomographyPresetId(raw?: string): TomographyPresetId {
  if (typeof raw === 'string') {
    const cleaned = raw.trim().toLowerCase() as TomographyPresetId;
    if (PRESET_MAP.has(cleaned)) {
      return cleaned;
    }
  }
  return 'healthy_regime';
}

const svdSensor = new SVDCollapseSensor();
const constraintAuditor = new ConstraintRankAuditor();
const anchorGuard = new AnchorDriftGuard();
const livelockGuard = new CompactionLivelockGuard();
const missionGateEvaluator = new MissionFileGate();

function buildTomographyPayload(input: TomographyRequest = {}): TomographyPayload {
  const startMs = Date.now();
  const startedAt = new Date(startMs).toISOString();

  const presetId = resolveTomographyPresetId(input.preset);
  const preset = PRESET_MAP.get(presetId)!;

  const svdCollapse = svdSensor.analyze({
    ...preset.svd,
    ...input.svd,
    matrix: input.svd?.matrix ?? preset.svd.matrix,
  });

  const constraintRank = constraintAuditor.audit({
    ...preset.constraints,
    ...input.constraints,
    checks: input.constraints?.checks ?? preset.constraints.checks,
  });

  const anchorDrift = anchorGuard.evaluate({
    ...preset.anchorDrift,
    ...input.anchorDrift,
    liveAnchors: input.anchorDrift?.liveAnchors ?? preset.anchorDrift.liveAnchors,
    rolloutStates: input.anchorDrift?.rolloutStates ?? preset.anchorDrift.rolloutStates,
  });

  const compactionLivelock = livelockGuard.evaluate({
    ...preset.livelock,
    ...input.livelock,
    events: input.livelock?.events ?? preset.livelock.events,
  });

  const missionGate = missionGateEvaluator.evaluate({
    mission: {
      ...preset.missionGate.mission,
      ...(input.missionGate?.mission ?? {}),
    },
    proposedAction: {
      ...preset.missionGate.proposedAction,
      ...(input.missionGate?.proposedAction ?? {}),
    },
  });

  const triggeredGuards: string[] = [];
  if (svdCollapse.silentCollapseDetected) triggeredGuards.push('SVD_SILENT_COLLAPSE');
  if (constraintRank.collapsed) triggeredGuards.push('CONSTRAINT_RANK_COLLAPSE');
  if (anchorDrift.anchorCollapseDetected) triggeredGuards.push('ANCHOR_DRIFT_COLLAPSE');
  if (compactionLivelock.livelockDetected) triggeredGuards.push('MAST4_COMPACTION_LIVELOCK');
  if (!missionGate.authorized) triggeredGuards.push('MISSION_FILE_BREACH');

  let verdict: DecisionPlaneVerdict;
  let summary: string;

  if (!missionGate.authorized) {
    verdict = 'VETO_MISSION_BREACH';
    summary = `Mission gate vetoed ${missionGate.ticker} ($${Math.round(missionGate.notionalUsd).toLocaleString('en-US')}) on ${missionGate.venue} -> ${missionGate.sink}: ${missionGate.violations.map((v) => v.code).join(', ')}.`;
  } else if (compactionLivelock.livelockDetected) {
    verdict = 'HALT_LIVELOCK_MAST4';
    summary = `MAST-4 compaction livelock halted '${compactionLivelock.loopingAction ?? 'order_loop'}' after ${compactionLivelock.maxRepeatStreak} stagnant repeats across ${compactionLivelock.distinctCycles} cycles.`;
  } else if (
    svdCollapse.silentCollapseDetected ||
    constraintRank.collapsed ||
    anchorDrift.anchorCollapseDetected
  ) {
    verdict = 'QUARANTINE_COLLAPSE';
    summary = `Silent collapse quarantined: effective rank ${svdCollapse.effectiveRank.toFixed(2)}/${svdCollapse.maxRank} (PC1 ${(svdCollapse.principalConcentration * 100).toFixed(1)}%), constraint rank ${constraintRank.effectiveConstraintRank}/${constraintRank.totalChecks}, anchor retention ${(anchorDrift.anchorCoverageRetention * 100).toFixed(0)}%.`;
  } else {
    verdict = 'COMMIT_ALLOWED';
    summary = `All 5 tomography guards clear (dryRun: true): effective rank ${svdCollapse.effectiveRank.toFixed(2)}/${svdCollapse.maxRank}, constraint rank ${constraintRank.effectiveConstraintRank}/${constraintRank.totalChecks}, anchor retention ${(anchorDrift.anchorCoverageRetention * 100).toFixed(0)}%, MAST-4 CLEAR, mission AUTHORIZED.`;
  }

  const finishedMs = Date.now();
  const finishedAt = new Date(finishedMs).toISOString();
  const durationMs = Math.max(0, finishedMs - startMs);

  const canonicalCore = {
    engine: 'frontier-alpha-darwin-tomography-v3',
    version: '3.0.0',
    dryRun: true,
    presetId,
    verdict,
    triggeredGuards,
    sensors: {
      svdCollapse,
      constraintRank,
      anchorDrift,
      compactionLivelock,
      missionGate,
    },
  };
  const sha256Digest = sha256Hex(canonicalize(canonicalCore));

  const resource_sink_span: ResourceSinkSpan = {
    spanId: randomUUID().replace(/-/g, '').slice(0, 16),
    traceId: randomUUID().replace(/-/g, ''),
    operation: 'darwin.v3.silent_collapse_tomography',
    sink: missionGate.sink,
    venue: missionGate.venue,
    ticker: missionGate.ticker,
    notionalUsd: missionGate.notionalUsd,
    dryRun: true,
    verdict,
    triggeredGuards,
    startedAt,
    finishedAt,
    durationMs,
    payloadSha256: sha256Digest,
  };

  return {
    engine: 'frontier-alpha-darwin-tomography-v3',
    version: '3.0.0',
    dryRun: true,
    presetId,
    presetLabel: preset.label,
    verdict,
    triggeredGuards,
    summary,
    sensors: {
      svdCollapse,
      constraintRank,
      anchorDrift,
      compactionLivelock,
      missionGate,
    },
    resource_sink_span,
    sha256Digest,
    evaluatedAt: finishedAt,
  };
}

/**
 * Unified Darwin-Immune v3.0 Silent Collapse Tomography runner.
 * Evaluates all 5 sensors, emits decision-plane resource_sink_span + SHA-256
 * digest, and signs with persistent Ed25519 ForensicSeal.
 */
export function runSilentCollapseTomography(
  input: TomographyRequest = {}
): TomographyReport {
  const payload = buildTomographyPayload(input);
  const seal = issuePreCommitSeal('tomography_verdict', payload);
  return {
    ...payload,
    seal,
  };
}

/**
 * Builds the GET /api/v1/darwin/tomography demo snapshot with all 4 quant-relevant
 * presets and a verifiable Ed25519 signature over the full response payload.
 */
export function getTomographyDemoSnapshot(
  presetId?: string
): TomographyDemoSnapshot {
  const activeId = resolveTomographyPresetId(presetId);
  const activePayload = buildTomographyPayload({ preset: activeId });

  const presets: TomographyPresetSummary[] = TOMOGRAPHY_PRESET_DEFINITIONS.map((def) => {
    const p = def.id === activeId ? activePayload : buildTomographyPayload({ preset: def.id });
    return {
      id: def.id,
      label: def.label,
      shortLabel: def.shortLabel,
      description: def.description,
      verdict: p.verdict,
      effectiveRank: p.sensors.svdCollapse.effectiveRank,
      maxRank: p.sensors.svdCollapse.maxRank,
      normalizedRankRatio: p.sensors.svdCollapse.normalizedRankRatio,
      constraintRank: p.sensors.constraintRank.effectiveConstraintRank,
      totalChecks: p.sensors.constraintRank.totalChecks,
      anchorRetention: p.sensors.anchorDrift.anchorCoverageRetention,
      livelockVerdict: p.sensors.compactionLivelock.verdict,
      missionVerdict: p.sensors.missionGate.verdict,
      triggeredGuards: p.triggeredGuards,
    };
  });

  const snapshotPayload: TomographyDemoSnapshotPayload = {
    ...activePayload,
    presets,
  };
  const seal = issuePreCommitSeal('tomography_verdict', snapshotPayload);

  return {
    ...snapshotPayload,
    seal,
  };
}
