/**
 * FRONTIER ALPHA - Range-Nullspace Proof-Carrying Kernel (RN-Kernel)
 * Schema: rn_kernel.report.v0.1
 *
 * Pure-TypeScript, zero-extra-dependency inverse-problem identifiability engine:
 *   1. Stacks whitened sensor Jacobians J_joint = stack(W^{1/2} J_m) and builds
 *      the Fisher information matrix I_joint = J_joint^T J_joint.
 *   2. Eigendecomposes I_joint via the shared symmetric Jacobi solver to
 *      partition state space into orthogonal projectors P_meas (range(J_joint^T))
 *      and P_null = I - P_meas (ker(J_joint)).
 *   3. Computes EER/PFR (with exact eer + pfr === 1), rank, nullity,
 *      conditionNumber, Rodgers DFS, bayesianPrecisionShare, chi2Red, and
 *      exact Bures-Wasserstein W2 posterior shift (psdW2) across two distinct
 *      priors given identical y_obs.
 *   4. Scores hypothesis hideability rho(v) = ||P_meas v_hat||_2^2 and classifies
 *      directions as HIDEABLE_IN_NULLSPACE (<0.15), WEAKLY_OBSERVABLE (<0.45),
 *      or EVIDENCED (>=0.45).
 *   5. Enforces an anti-prior-healing Anomaly Anchor (chi2Red / maxAbsZ) and
 *      ranks candidate orthogonal sensors by exact deltaLogdet gain per USD.
 *
 * Strictly research/paper scope:
 *   dryRun: true, paperTradingOnly: true, ordersPlaced: 0,
 *   provesByteCommitmentOnly: true.
 */

import { createHash } from 'node:crypto';
import { canonicalize } from '../forensics/canonical.js';
import { jacobiEigenSymmetric } from '../services/spectralRadar.js';
import { issuePreCommitSeal, type PreCommitSealReceipt } from './PolytopeOracle.js';

export const RN_KERNEL_SCHEMA_VERSION = 'rn_kernel.report.v0.1' as const;
export const RN_KERNEL_ENGINE = 'frontier-alpha-rn-kernel-v0.1' as const;

export const MAX_RN_STATE_DIM = 16;
export const MAX_RN_SENSORS = 8;
export const MAX_RN_CANDIDATES = 8;
export const MAX_RN_SENSOR_ROWS = 32;
export const MAX_RN_HYPOTHESES = 16;

export const DEFAULT_CHI2_THRESHOLD = 2.5;
export const DEFAULT_Z_THRESHOLD = 3.0;
export const DEFAULT_PFR_QUARANTINE_THRESHOLD = 0.35;
export const DEFAULT_PSD_W2_QUARANTINE_THRESHOLD = 0.5;

export type RnKernelScenarioId =
  | 'single_sensor_nullspace'
  | 'joint_nullspace_collapse'
  | 'prior_healing_anomaly'
  | 'l2_orderbook_nullspace';

export type RnKernelActionVerdict =
  | 'ESCALATE_ANOMALY'
  | 'QUARANTINE_NULLSPACE'
  | 'ALLOW';

export type RnHideabilityClass =
  | 'HIDEABLE_IN_NULLSPACE'
  | 'WEAKLY_OBSERVABLE'
  | 'EVIDENCED';

export interface RnSensorInput {
  id: string;
  label?: string;
  /** Rows (observations) x stateDim Jacobian matrix J_m. */
  jacobian: number[][];
  /** Scalar or per-row positive noise standard deviation for whitening W^{1/2}. */
  noiseStd?: number | number[];
  /** Optional observed measurements y_obs for residual / anomaly evaluation. */
  yObs?: number[];
  /** Optional predicted measurements y_pred (defaults to J_m * priorMean when omitted). */
  yPred?: number[];
}

export interface RnCandidateSensorInput {
  id: string;
  label?: string;
  jacobian: number[][];
  noiseStd?: number | number[];
  costUsd: number;
  rationale?: string;
}

export interface RnHypothesisInput {
  id: string;
  label?: string;
  vector: number[];
}

export interface RnKernelAuditRequest {
  scenarioId?: RnKernelScenarioId | string;
  stateDim?: number;
  featureNames?: string[];
  sensors?: RnSensorInput[];
  priorMean?: number[];
  /** Second prior mean for PSD W2 prior-sensitivity test on identical y_obs. */
  altPriorMean?: number[];
  /** Scalar, diagonal vector, or symmetric SPD precision matrix I_prior. */
  priorPrecision?: number | number[] | number[][];
  /** Optional distinct precision matrix for the second prior. */
  altPriorPrecision?: number | number[] | number[][];
  /** Optional probe direction for computing directional EER/PFR. */
  probeVector?: number[];
  /** Optional hypotheses to score for hideability rho(v). */
  hypotheses?: RnHypothesisInput[];
  /** Candidate orthogonal sensors for Active Nullspace Collapse Planning. */
  candidates?: RnCandidateSensorInput[];
  chi2Threshold?: number;
  zThreshold?: number;
  rankTolerance?: number;
  pfrQuarantineThreshold?: number;
  psdW2QuarantineThreshold?: number;
}

export interface RnHideabilityEntry {
  id: string;
  label: string;
  vector: number[];
  rho: number;
  nullspaceEnergy: number;
  classification: RnHideabilityClass;
}

export interface RnAnomalyAnchorReport {
  triggered: boolean;
  chi2Stat: number;
  dof: number;
  chi2Red: number;
  maxAbsZ: number;
  chi2Threshold: number;
  zThreshold: number;
  antiPriorHealingLocked: boolean;
  flaggedIndices: number[];
  flaggedLabels: string[];
  hasObservations: boolean;
}

export interface RnOrthogonalSensorRank {
  id: string;
  label: string;
  costUsd: number;
  deltaLogdet: number;
  gainPerUsd: number;
  gainPer1kUsd: number;
  nullspaceOverlap: number;
  projectedRankGain: number;
  rationale: string;
}

export interface RnSensorRankSummary {
  id: string;
  label: string;
  obsDim: number;
  rank: number;
  nullity: number;
}

export interface RnKernelReportPayload {
  schemaVersion: typeof RN_KERNEL_SCHEMA_VERSION;
  engine: typeof RN_KERNEL_ENGINE;
  scenarioId: RnKernelScenarioId | 'custom';
  scenarioLabel: string;
  description: string;
  dryRun: true;
  paperTradingOnly: true;
  ordersPlaced: 0;
  provesByteCommitmentOnly: true;
  pqcReservedAlg: 'ML-DSA-65';
  actionVerdict: RnKernelActionVerdict;
  verdictReasons: string[];
  summary: string;
  dimensions: {
    stateDim: number;
    sensorCount: number;
    totalObsDim: number;
    candidateCount: number;
  };
  featureNames: string[];
  eer: number;
  pfr: number;
  eerMode: 'probe_direction' | 'isotropic_subspace';
  rank: number;
  nullity: number;
  conditionNumber: number | null;
  hessianConditionNumber: number | null;
  dfs: number;
  bayesianPrecisionShare: number;
  chi2Red: number;
  psdW2: number;
  psdMeanShiftNorm: number;
  psdBuresCovTerm: number;
  eigenvalues: number[];
  pMeas: number[][];
  pNull: number[][];
  projectorDiagnostics: {
    idempotenceErrorMeas: number;
    orthogonalityError: number;
    traceMeas: number;
    traceNull: number;
  };
  sensorRanks: RnSensorRankSummary[];
  hideabilityScores: RnHideabilityEntry[];
  hideableCount: number;
  weaklyObservableCount: number;
  evidencedCount: number;
  anomalyAnchor: RnAnomalyAnchorReport;
  nextOrthogonalSensor: RnOrthogonalSensorRank | null;
  candidateRankings: RnOrthogonalSensorRank[];
  sha256Digest: string;
  evaluatedAt: string;
}

export interface RnKernelReport extends RnKernelReportPayload {
  seal: PreCommitSealReceipt;
}

export interface RnKernelScenarioOverview {
  id: RnKernelScenarioId;
  label: string;
  shortLabel: string;
  description: string;
  actionVerdict: RnKernelActionVerdict;
  eer: number;
  pfr: number;
  rank: number;
  nullity: number;
  stateDim: number;
  conditionNumber: number | null;
  dfs: number;
  bayesianPrecisionShare: number;
  chi2Red: number;
  psdW2: number;
  anomalyTriggered: boolean;
  antiPriorHealingLocked: boolean;
  hideableCount: number;
  nextOrthogonalSensorId: string | null;
  nextOrthogonalSensorLabel: string | null;
}

export interface RnKernelDemoSnapshotPayload extends RnKernelReportPayload {
  scenarios: RnKernelScenarioOverview[];
  scenarioReports: Record<RnKernelScenarioId, RnKernelReportPayload>;
}

export interface RnKernelDemoSnapshot extends RnKernelDemoSnapshotPayload {
  seal: PreCommitSealReceipt;
}

export class RnKernelValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'RnKernelValidationError';
  }
}

interface ScenarioDefinition {
  id: RnKernelScenarioId;
  label: string;
  shortLabel: string;
  description: string;
  request: RnKernelAuditRequest;
}

const CANON_FEATURE_NAMES = ['signal_x0', 'signal_x1', 'latent_x2', 'latent_x3'];
const CANON_ALT_PRIOR = [0.2, -0.2, 1.8, -1.6];

const SCENARIO_DEFINITIONS: ReadonlyArray<ScenarioDefinition> = [
  {
    id: 'single_sensor_nullspace',
    label: 'Single Sensor Nullspace (Rank 2 / 4)',
    shortLabel: 'Single Sensor Nullspace',
    description:
      'One rank-2 sensor pins (x0, x1) while (x2, x3) remain unmeasured in ker(J). Prior shifts pass straight through the nullspace, inflating PSD W2 and triggering QUARANTINE_NULLSPACE.',
    request: {
      scenarioId: 'single_sensor_nullspace',
      stateDim: 4,
      featureNames: CANON_FEATURE_NAMES,
      sensors: [
        {
          id: 'sensor_a_range2',
          label: 'Sensor A (Subspace x0, x1)',
          jacobian: [
            [1, 0, 0, 0],
            [0, 1, 0, 0],
          ],
          noiseStd: 0.25,
          yObs: [0.4, -0.3],
        },
      ],
      priorMean: [0, 0, 0, 0],
      altPriorMean: CANON_ALT_PRIOR,
      priorPrecision: 1.0,
      candidates: [
        {
          id: 'sensor_a_clone',
          label: 'Sensor A Duplicate (x0, x1)',
          jacobian: [
            [1, 0, 0, 0],
            [0, 1, 0, 0],
          ],
          noiseStd: 0.25,
          costUsd: 100,
          rationale: 'Redundant copy inside range(J_A^T); minimal information gain per USD.',
        },
        {
          id: 'sensor_c_partial',
          label: 'Sensor C Partial (x2 only)',
          jacobian: [[0, 0, 1, 0]],
          noiseStd: 0.5,
          costUsd: 120,
          rationale: 'Closes one nullspace axis (x2) at higher noise; leaves x3 hidden.',
        },
        {
          id: 'sensor_b_orthogonal',
          label: 'Sensor B Orthogonal (x2, x3)',
          jacobian: [
            [0, 0, 1, 0],
            [0, 0, 0, 1],
          ],
          noiseStd: 0.25,
          costUsd: 150,
          rationale: 'Spans ker(J_A) completely, collapsing nullity from 2 to 0.',
        },
      ],
    },
  },
  {
    id: 'joint_nullspace_collapse',
    label: 'Joint Nullspace Collapse (Rank 2 + 2 -> 4)',
    shortLabel: 'Joint Nullspace Collapse',
    description:
      'Intersecting two complementary rank-2 sensors produces full rank 4, nullity 0, EER 1.00, PFR 0.00, and collapses prior sensitivity PSD W2 by 17x so the decision plane clears ALLOW.',
    request: {
      scenarioId: 'joint_nullspace_collapse',
      stateDim: 4,
      featureNames: CANON_FEATURE_NAMES,
      sensors: [
        {
          id: 'sensor_a_range2',
          label: 'Sensor A (Subspace x0, x1)',
          jacobian: [
            [1, 0, 0, 0],
            [0, 1, 0, 0],
          ],
          noiseStd: 0.25,
          yObs: [0.4, -0.3],
        },
        {
          id: 'sensor_b_orthogonal',
          label: 'Sensor B (Subspace x2, x3)',
          jacobian: [
            [0, 0, 1, 0],
            [0, 0, 0, 1],
          ],
          noiseStd: 0.25,
          yObs: [0.25, -0.15],
        },
      ],
      priorMean: [0, 0, 0, 0],
      altPriorMean: CANON_ALT_PRIOR,
      priorPrecision: 1.0,
      candidates: [
        {
          id: 'sensor_d_low_noise_refine',
          label: 'Sensor D Low-Noise Refinement (all 4)',
          jacobian: [
            [1, 0, 0, 0],
            [0, 1, 0, 0],
            [0, 0, 1, 0],
            [0, 0, 0, 1],
          ],
          noiseStd: 0.5,
          costUsd: 200,
          rationale: 'Refines precision across an already fully observed 4D state space.',
        },
        {
          id: 'sensor_e_dup_x0',
          label: 'Sensor E Redundant Check (x0)',
          jacobian: [[1, 0, 0, 0]],
          noiseStd: 0.5,
          costUsd: 80,
          rationale: 'Adds minor variance reduction on x0 without altering subspace rank.',
        },
      ],
    },
  },
  {
    id: 'prior_healing_anomaly',
    label: 'Prior Healing Anomaly (Anti-Heal Lock)',
    shortLabel: 'Prior Healing Anomaly',
    description:
      'An independent anchor contradicts the primary feed on (x0, x1), driving reduced chi-squared and max |z| above gate thresholds. Anti-prior-healing locks out smoothing and emits ESCALATE_ANOMALY.',
    request: {
      scenarioId: 'prior_healing_anomaly',
      stateDim: 4,
      featureNames: CANON_FEATURE_NAMES,
      sensors: [
        {
          id: 'primary_feed',
          label: 'Primary Feed (x0, x1)',
          jacobian: [
            [1, 0, 0, 0],
            [0, 1, 0, 0],
          ],
          noiseStd: 0.25,
          yObs: [0.4, -0.3],
        },
        {
          id: 'secondary_orth_feed',
          label: 'Orthogonal Feed (x2, x3)',
          jacobian: [
            [0, 0, 1, 0],
            [0, 0, 0, 1],
          ],
          noiseStd: 0.25,
          yObs: [0.2, -0.1],
        },
        {
          id: 'independent_anchor',
          label: 'Independent Cross-Check Anchor (x0, x1)',
          jacobian: [
            [1, 0, 0, 0],
            [0, 1, 0, 0],
          ],
          noiseStd: 0.25,
          yObs: [2.2, -1.8],
        },
      ],
      priorMean: [0, 0, 0, 0],
      altPriorMean: CANON_ALT_PRIOR,
      priorPrecision: 1.0,
      candidates: [
        {
          id: 'audit_tie_breaker',
          label: 'Third Independent Audit Feed (x0, x1)',
          jacobian: [
            [1, 0, 0, 0],
            [0, 1, 0, 0],
          ],
          noiseStd: 0.12,
          costUsd: 180,
          rationale: 'High-precision tie-breaker to isolate the faulted feed on (x0, x1).',
        },
        {
          id: 'redundant_x2_check',
          label: 'Secondary x2 Check',
          jacobian: [[0, 0, 1, 0]],
          noiseStd: 0.35,
          costUsd: 110,
          rationale: 'Samples an uncontested coordinate without resolving the anchor conflict.',
        },
      ],
    },
  },
  {
    id: 'l2_orderbook_nullspace',
    label: 'L2 -> L3 Orderbook Microstructure Nullspace',
    shortLabel: 'L2->L3 Orderbook Nullspace',
    description:
      'Aggregated L2 orderbook snapshots observe mid edge, spread, and visible depth skew, while queue position, metaorder flow, and iceberg refill hide in ker(F). Active planner recommends L3 MBO + Trade Tape.',
    request: {
      scenarioId: 'l2_orderbook_nullspace',
      stateDim: 6,
      featureNames: [
        'mid_edge_bps',
        'spread_bps',
        'l2_depth_imbalance',
        'queue_position',
        'metaorder_flow',
        'iceberg_refill_rate',
      ],
      sensors: [
        {
          id: 'l2_depth_snapshot',
          label: 'L2 Aggregated Depth Snapshot',
          jacobian: [
            [1, 0, 0, 0, 0, 0],
            [0, 1, 0, 0, 0, 0],
            [0, 0, 1, 0, 0, 0],
          ],
          noiseStd: [0.2, 0.25, 0.3],
          yObs: [1.1, 0.6, 0.35],
        },
        {
          id: 'l2_fee_schedule',
          label: 'L2 Mid-Spread Fee Model',
          jacobian: [[0.6, -0.5, 0, 0, 0, 0]],
          noiseStd: 0.35,
          yObs: [0.32],
        },
      ],
      priorMean: [0, 0, 0, 0, 0, 0],
      altPriorMean: [0.1, 0.1, 0.1, 1.5, -1.8, 1.2],
      priorPrecision: 1.0,
      candidates: [
        {
          id: 'l2_top10_clone',
          label: 'L2 Top-10 Price-Level Clone',
          jacobian: [
            [1, 0, 0, 0, 0, 0],
            [0, 0, 1, 0, 0, 0],
          ],
          noiseStd: [0.25, 0.3],
          costUsd: 250,
          rationale: 'Extra aggregated price levels stay inside range(F_L2) and leave execution risk unmeasured.',
        },
        {
          id: 'ohlcv_1m_bars',
          label: '1-Minute OHLCV Bar Feed',
          jacobian: [[0.8, 0, 0, 0, 0.15, 0]],
          noiseStd: 0.8,
          costUsd: 100,
          rationale: 'Low-cost bars weakly leak metaorder direction but cannot resolve queue priority or refills.',
        },
        {
          id: 'l3_mbo_trade_tape',
          label: 'L3 Message-by-Order + Signed Trade Tape',
          jacobian: [
            [0, 0, 0, 1, 0, 0],
            [0, 0, 0, 0, 1, 0],
            [0, 0, 0, 0, 0, 1],
          ],
          noiseStd: [0.25, 0.2, 0.3],
          costUsd: 400,
          rationale: 'Directly spans queue_position, metaorder_flow, and iceberg_refill_rate inside ker(F_L2).',
        },
      ],
    },
  },
];

const SCENARIO_MAP = new Map<RnKernelScenarioId, ScenarioDefinition>(
  SCENARIO_DEFINITIONS.map((def) => [def.id, def])
);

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

function assertFiniteNumber(val: unknown, label: string): number {
  if (typeof val !== 'number' || !Number.isFinite(val)) {
    throw new RnKernelValidationError(`${label} must be a finite number`);
  }
  return val;
}

function assertPositiveFinite(val: unknown, label: string): number {
  const num = assertFiniteNumber(val, label);
  if (num <= 1e-12) {
    throw new RnKernelValidationError(`${label} must be a positive finite number`);
  }
  return num;
}

function validateVector(raw: unknown, expectedLen: number, label: string): number[] {
  if (!Array.isArray(raw) || raw.length !== expectedLen) {
    throw new RnKernelValidationError(`${label} must be a numeric array of length ${expectedLen}`);
  }
  return raw.map((v, i) => assertFiniteNumber(v, `${label}[${i}]`));
}

function validateJacobian(raw: unknown, stateDim: number, label: string): number[][] {
  if (!Array.isArray(raw) || raw.length === 0) {
    throw new RnKernelValidationError(`${label} must be a non-empty 2D array`);
  }
  if (raw.length > MAX_RN_SENSOR_ROWS) {
    throw new RnKernelValidationError(`${label} exceeds max rows (${MAX_RN_SENSOR_ROWS})`);
  }
  return raw.map((row, i) => {
    if (!Array.isArray(row) || row.length !== stateDim) {
      throw new RnKernelValidationError(
        `${label}[${i}] must have length ${stateDim} matching stateDim`
      );
    }
    return row.map((v, j) => assertFiniteNumber(v, `${label}[${i}][${j}]`));
  });
}

function resolveNoiseStdVector(raw: unknown, rows: number, label: string): number[] {
  if (raw === undefined) {
    return new Array<number>(rows).fill(1.0);
  }
  if (typeof raw === 'number') {
    const std = assertPositiveFinite(raw, label);
    return new Array<number>(rows).fill(std);
  }
  if (Array.isArray(raw)) {
    if (raw.length !== rows) {
      throw new RnKernelValidationError(`${label} array length (${raw.length}) must match rows (${rows})`);
    }
    return raw.map((v, i) => assertPositiveFinite(v, `${label}[${i}]`));
  }
  throw new RnKernelValidationError(`${label} must be a positive number or array of positive numbers`);
}

function buildPrecisionMatrix(
  raw: number | number[] | number[][] | undefined,
  stateDim: number,
  label: string
): number[][] {
  const mat = zeros(stateDim, stateDim);
  if (raw === undefined) {
    for (let i = 0; i < stateDim; i++) mat[i][i] = 1.0;
    return mat;
  }
  if (typeof raw === 'number') {
    const p = assertPositiveFinite(raw, label);
    for (let i = 0; i < stateDim; i++) mat[i][i] = p;
    return mat;
  }
  if (Array.isArray(raw) && raw.length > 0 && typeof raw[0] === 'number') {
    if (raw.length !== stateDim) {
      throw new RnKernelValidationError(`${label} diagonal length (${raw.length}) must match stateDim (${stateDim})`);
    }
    for (let i = 0; i < stateDim; i++) {
      mat[i][i] = assertPositiveFinite(raw[i], `${label}[${i}]`);
    }
    return mat;
  }
  if (Array.isArray(raw)) {
    if (raw.length !== stateDim) {
      throw new RnKernelValidationError(`${label} matrix row count (${raw.length}) must match stateDim (${stateDim})`);
    }
    for (let i = 0; i < stateDim; i++) {
      const row = raw[i];
      if (!Array.isArray(row) || row.length !== stateDim) {
        throw new RnKernelValidationError(`${label}[${i}] must have length ${stateDim}`);
      }
      for (let j = 0; j < stateDim; j++) {
        mat[i][j] = assertFiniteNumber(row[j], `${label}[${i}][${j}]`);
      }
    }
    // Symmetrize and verify SPD via Jacobi eigenvalues
    for (let i = 0; i < stateDim; i++) {
      for (let j = i + 1; j < stateDim; j++) {
        const sym = 0.5 * (mat[i][j] + mat[j][i]);
        mat[i][j] = sym;
        mat[j][i] = sym;
      }
    }
    const eig = jacobiEigenSymmetric(mat);
    if (eig.eigenvalues[eig.eigenvalues.length - 1] <= 1e-12) {
      throw new RnKernelValidationError(`${label} matrix must be symmetric positive definite`);
    }
    return mat;
  }
  throw new RnKernelValidationError(`${label} must be a positive scalar, diagonal vector, or SPD matrix`);
}

function zeros(rows: number, cols: number): number[][] {
  return Array.from({ length: rows }, () => new Array<number>(cols).fill(0));
}

function identity(n: number): number[][] {
  const out = zeros(n, n);
  for (let i = 0; i < n; i++) out[i][i] = 1;
  return out;
}

function matMul(a: number[][], b: number[][]): number[][] {
  const m = a.length;
  const k = a[0]?.length ?? 0;
  const n = b[0]?.length ?? 0;
  const out = zeros(m, n);
  for (let i = 0; i < m; i++) {
    for (let p = 0; p < k; p++) {
      const aip = a[i][p];
      if (aip === 0) continue;
      for (let j = 0; j < n; j++) {
        out[i][j] += aip * b[p][j];
      }
    }
  }
  return out;
}

function matVec(a: number[][], x: number[]): number[] {
  return a.map((row) => {
    let acc = 0;
    for (let j = 0; j < x.length; j++) acc += row[j] * x[j];
    return acc;
  });
}

function matAdd(a: number[][], b: number[][]): number[][] {
  return a.map((row, i) => row.map((v, j) => v + b[i][j]));
}

function matSub(a: number[][], b: number[][]): number[][] {
  return a.map((row, i) => row.map((v, j) => v - b[i][j]));
}

function transposeGram(jMat: number[][], cols: number): number[][] {
  const gram = zeros(cols, cols);
  for (const row of jMat) {
    for (let i = 0; i < cols; i++) {
      const ri = row[i];
      if (ri === 0) continue;
      for (let j = i; j < cols; j++) {
        gram[i][j] += ri * row[j];
      }
    }
  }
  for (let i = 0; i < cols; i++) {
    for (let j = i + 1; j < cols; j++) {
      gram[j][i] = gram[i][j];
    }
  }
  return gram;
}

function trace(mat: number[][]): number {
  let sum = 0;
  for (let i = 0; i < mat.length; i++) sum += mat[i][i];
  return sum;
}

function frobeniusNorm(mat: number[][]): number {
  let sq = 0;
  for (const row of mat) {
    for (const v of row) sq += v * v;
  }
  return Math.sqrt(sq);
}

function vecNorm2(v: number[]): number {
  let sq = 0;
  for (const x of v) sq += x * x;
  return Math.sqrt(sq);
}

function vecQuadForm(v: number[], mat: number[][]): number {
  let acc = 0;
  for (let i = 0; i < v.length; i++) {
    for (let j = 0; j < v.length; j++) {
      acc += v[i] * mat[i][j] * v[j];
    }
  }
  return acc;
}

function symmetricFunc(mat: number[][], fn: (lambda: number) => number): number[][] {
  const n = mat.length;
  const eig = jacobiEigenSymmetric(mat);
  const out = zeros(n, n);
  for (let k = 0; k < n; k++) {
    const w = fn(eig.eigenvalues[k]);
    for (let i = 0; i < n; i++) {
      const uik = eig.eigenvectors[i][k] * w;
      for (let j = i; j < n; j++) {
        out[i][j] += uik * eig.eigenvectors[j][k];
      }
    }
  }
  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) out[j][i] = out[i][j];
  }
  return out;
}

function symmetricLogDet(mat: number[][]): number {
  const eig = jacobiEigenSymmetric(mat);
  let sum = 0;
  for (const lam of eig.eigenvalues) {
    sum += Math.log(Math.max(lam, 1e-12));
  }
  return sum;
}

function matrixRank(mat: number[][], tolerance?: number): number {
  if (mat.length === 0) return 0;
  const eig = jacobiEigenSymmetric(mat);
  const maxLam = eig.eigenvalues[0] ?? 0;
  const tol = tolerance ?? Math.max(1e-9, 1e-9 * Math.max(1, maxLam));
  return eig.eigenvalues.filter((e) => e > tol).length;
}

function classifyHideability(rho: number): RnHideabilityClass {
  if (rho < 0.15) return 'HIDEABLE_IN_NULLSPACE';
  if (rho < 0.45) return 'WEAKLY_OBSERVABLE';
  return 'EVIDENCED';
}

function defaultAltPriorMean(priorMean: number[]): number[] {
  return priorMean.map((v, idx) => v + (idx % 2 === 0 ? 1.0 : -1.0));
}

function roundMatrix(mat: number[][], digits = 6): number[][] {
  return mat.map((row) => row.map((v) => roundNum(v, digits)));
}

export function resolveRnKernelScenarioId(raw?: string): RnKernelScenarioId {
  if (typeof raw === 'string') {
    const cleaned = raw.trim().toLowerCase() as RnKernelScenarioId;
    if (SCENARIO_MAP.has(cleaned)) return cleaned;
  }
  return 'single_sensor_nullspace';
}

function resolveRequest(raw: RnKernelAuditRequest): {
  scenarioId: RnKernelScenarioId | 'custom';
  scenarioLabel: string;
  description: string;
  req: RnKernelAuditRequest;
} {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    throw new RnKernelValidationError('Request payload must be a JSON object');
  }

  const hasCustomSensors = raw.sensors !== undefined;
  const hasScenarioId = typeof raw.scenarioId === 'string' && raw.scenarioId.trim().length > 0;

  if (!hasCustomSensors && hasScenarioId) {
    const cleaned = raw.scenarioId!.trim().toLowerCase() as RnKernelScenarioId;
    const preset = SCENARIO_MAP.get(cleaned);
    if (!preset) {
      throw new RnKernelValidationError(
        `Unknown scenarioId '${raw.scenarioId}'. Expected one of: ${SCENARIO_DEFINITIONS.map((d) => d.id).join(', ')}`
      );
    }
    return {
      scenarioId: preset.id,
      scenarioLabel: preset.label,
      description: preset.description,
      req: {
        ...preset.request,
        ...raw,
        sensors: preset.request.sensors,
        candidates: raw.candidates ?? preset.request.candidates,
        featureNames: raw.featureNames ?? preset.request.featureNames,
        priorMean: raw.priorMean ?? preset.request.priorMean,
        altPriorMean: raw.altPriorMean ?? preset.request.altPriorMean,
        priorPrecision: raw.priorPrecision ?? preset.request.priorPrecision,
        altPriorPrecision: raw.altPriorPrecision ?? preset.request.altPriorPrecision,
      },
    };
  }

  if (!hasCustomSensors) {
    throw new RnKernelValidationError(
      'Either a non-empty sensors array or a valid scenarioId is required'
    );
  }

  return {
    scenarioId: hasScenarioId && SCENARIO_MAP.has(raw.scenarioId!.trim().toLowerCase() as RnKernelScenarioId)
      ? (raw.scenarioId!.trim().toLowerCase() as RnKernelScenarioId)
      : 'custom',
    scenarioLabel: 'Custom RN-Kernel Audit',
    description: 'Caller-supplied sensor Jacobians evaluated under rn_kernel.report.v0.1.',
    req: raw,
  };
}

function buildRnKernelPayload(raw: RnKernelAuditRequest): RnKernelReportPayload {
  const { scenarioId, scenarioLabel, description, req } = resolveRequest(raw);

  if (!Array.isArray(req.sensors) || req.sensors.length === 0) {
    throw new RnKernelValidationError('sensors must be a non-empty array');
  }
  if (req.sensors.length > MAX_RN_SENSORS) {
    throw new RnKernelValidationError(`sensors exceeds max count (${MAX_RN_SENSORS})`);
  }

  const inferredDim =
    Array.isArray(req.sensors[0]?.jacobian) && Array.isArray(req.sensors[0]?.jacobian[0])
      ? req.sensors[0].jacobian[0].length
      : 0;
  const stateDimRaw = req.stateDim ?? inferredDim;
  if (!Number.isInteger(stateDimRaw) || stateDimRaw < 1 || stateDimRaw > MAX_RN_STATE_DIM) {
    throw new RnKernelValidationError(
      `stateDim must be an integer between 1 and ${MAX_RN_STATE_DIM}`
    );
  }
  const stateDim = stateDimRaw;

  const featureNames: string[] =
    req.featureNames !== undefined
      ? (() => {
          if (!Array.isArray(req.featureNames) || req.featureNames.length !== stateDim) {
            throw new RnKernelValidationError(
              `featureNames must be an array of length ${stateDim}`
            );
          }
          return req.featureNames.map((name, i) => {
            if (typeof name !== 'string' || name.trim().length === 0) {
              throw new RnKernelValidationError(`featureNames[${i}] must be a non-empty string`);
            }
            return name.trim().slice(0, 48);
          });
        })()
      : Array.from({ length: stateDim }, (_, i) => `x${i}`);

  const priorMean =
    req.priorMean !== undefined
      ? validateVector(req.priorMean, stateDim, 'priorMean')
      : new Array<number>(stateDim).fill(0);
  const altPriorMean =
    req.altPriorMean !== undefined
      ? validateVector(req.altPriorMean, stateDim, 'altPriorMean')
      : defaultAltPriorMean(priorMean);

  const priorPrecision = buildPrecisionMatrix(req.priorPrecision, stateDim, 'priorPrecision');
  const altPriorPrecision =
    req.altPriorPrecision !== undefined
      ? buildPrecisionMatrix(req.altPriorPrecision, stateDim, 'altPriorPrecision')
      : priorPrecision;

  const chi2Threshold =
    req.chi2Threshold !== undefined
      ? assertPositiveFinite(req.chi2Threshold, 'chi2Threshold')
      : DEFAULT_CHI2_THRESHOLD;
  const zThreshold =
    req.zThreshold !== undefined
      ? assertPositiveFinite(req.zThreshold, 'zThreshold')
      : DEFAULT_Z_THRESHOLD;
  const pfrQuarantineThreshold =
    req.pfrQuarantineThreshold !== undefined
      ? assertFiniteNumber(req.pfrQuarantineThreshold, 'pfrQuarantineThreshold')
      : DEFAULT_PFR_QUARANTINE_THRESHOLD;
  const psdW2QuarantineThreshold =
    req.psdW2QuarantineThreshold !== undefined
      ? assertFiniteNumber(req.psdW2QuarantineThreshold, 'psdW2QuarantineThreshold')
      : DEFAULT_PSD_W2_QUARANTINE_THRESHOLD;

  // Stack whitened Jacobians W^{1/2} J_m and collect whitened observations
  const stackedJ: number[][] = [];
  const stackedY: number[] = [];
  const stackedYPredOverride: Array<number | null> = [];
  const stackedLabels: string[] = [];
  const sensorRanks: RnSensorRankSummary[] = [];
  let hasObservations = false;

  for (let m = 0; m < req.sensors.length; m++) {
    const sensor = req.sensors[m];
    if (!sensor || typeof sensor !== 'object') {
      throw new RnKernelValidationError(`sensors[${m}] must be an object`);
    }
    const id =
      typeof sensor.id === 'string' && sensor.id.trim().length > 0
        ? sensor.id.trim().slice(0, 64)
        : '';
    if (!id) {
      throw new RnKernelValidationError(`sensors[${m}].id must be a non-empty string`);
    }
    const label =
      typeof sensor.label === 'string' && sensor.label.trim().length > 0
        ? sensor.label.trim().slice(0, 96)
        : id;

    const jMat = validateJacobian(sensor.jacobian, stateDim, `sensors[${m}].jacobian`);
    const rows = jMat.length;
    const noiseStd = resolveNoiseStdVector(sensor.noiseStd, rows, `sensors[${m}].noiseStd`);

    const whitenedJ = jMat.map((row, r) => row.map((val) => val / noiseStd[r]));
    const sensorInfo = transposeGram(whitenedJ, stateDim);
    const sensorRank = matrixRank(sensorInfo);
    sensorRanks.push({
      id,
      label,
      obsDim: rows,
      rank: sensorRank,
      nullity: stateDim - sensorRank,
    });

    const yObs =
      sensor.yObs !== undefined
        ? validateVector(sensor.yObs, rows, `sensors[${m}].yObs`)
        : null;
    const yPred =
      sensor.yPred !== undefined
        ? validateVector(sensor.yPred, rows, `sensors[${m}].yPred`)
        : null;

    if (yObs !== null) {
      hasObservations = true;
    }

    for (let r = 0; r < rows; r++) {
      stackedJ.push(whitenedJ[r]);
      stackedLabels.push(`${id}[${r}]`);
      if (yObs !== null) {
        stackedY.push(yObs[r] / noiseStd[r]);
        stackedYPredOverride.push(yPred !== null ? yPred[r] / noiseStd[r] : null);
      }
    }
  }

  // Fisher information matrix I_joint = J_joint^T J_joint
  const iJoint = transposeGram(stackedJ, stateDim);
  const eig = jacobiEigenSymmetric(iJoint);
  const maxLam = eig.eigenvalues[0] ?? 0;
  const rankTol =
    req.rankTolerance !== undefined
      ? assertPositiveFinite(req.rankTolerance, 'rankTolerance')
      : Math.max(1e-9, 1e-9 * Math.max(1, maxLam));

  const positiveEigs = eig.eigenvalues.filter((lam) => lam > rankTol);
  const rank = positiveEigs.length;
  const nullity = stateDim - rank;
  const minPosLam = rank > 0 ? positiveEigs[rank - 1] : 0;
  const hessianConditionNumber =
    rank > 0 && minPosLam > 0 ? roundNum(maxLam / minPosLam, 4) : null;
  const conditionNumber =
    rank > 0 && minPosLam > 0 ? roundNum(Math.sqrt(maxLam / minPosLam), 4) : null;

  // Orthogonal projectors P_meas = range(J_joint^T) and P_null = I - P_meas
  const pMeas = zeros(stateDim, stateDim);
  for (let k = 0; k < stateDim; k++) {
    if (eig.eigenvalues[k] <= rankTol) continue;
    for (let i = 0; i < stateDim; i++) {
      const uik = eig.eigenvectors[i][k];
      for (let j = i; j < stateDim; j++) {
        pMeas[i][j] += uik * eig.eigenvectors[j][k];
      }
    }
  }
  for (let i = 0; i < stateDim; i++) {
    for (let j = i + 1; j < stateDim; j++) {
      pMeas[j][i] = pMeas[i][j];
    }
  }
  const pNull = matSub(identity(stateDim), pMeas);

  const idempotenceErrorMeas = frobeniusNorm(matSub(matMul(pMeas, pMeas), pMeas));
  const orthogonalityError = frobeniusNorm(matMul(pMeas, pNull));
  const traceMeas = trace(pMeas);
  const traceNull = trace(pNull);

  // EER and PFR (exact conservation: eer + pfr === 1)
  let rawEer: number;
  let eerMode: RnKernelReportPayload['eerMode'];
  if (req.probeVector !== undefined) {
    const probe = validateVector(req.probeVector, stateDim, 'probeVector');
    const norm = vecNorm2(probe);
    if (norm <= 1e-12) {
      throw new RnKernelValidationError('probeVector must have positive Euclidean norm');
    }
    const probeUnit = probe.map((x) => x / norm);
    rawEer = clamp(vecQuadForm(probeUnit, pMeas), 0, 1);
    eerMode = 'probe_direction';
  } else {
    rawEer = clamp(traceMeas / stateDim, 0, 1);
    eerMode = 'isotropic_subspace';
  }
  const eer = roundNum(rawEer, 6);
  const pfr = roundNum(1 - eer, 6);

  // Posterior information, Rodgers DFS, and Bayesian precision share
  const iPostA = matAdd(iJoint, priorPrecision);
  const iPostB = matAdd(iJoint, altPriorPrecision);
  const sigmaPostA = symmetricFunc(iPostA, (lam) => 1 / Math.max(lam, 1e-12));
  const sigmaPostB = symmetricFunc(iPostB, (lam) => 1 / Math.max(lam, 1e-12));

  const dfs = roundNum(clamp(trace(matMul(sigmaPostA, iJoint)), 0, stateDim), 6);
  const trJoint = trace(iJoint);
  const trPrior = trace(priorPrecision);
  const bayesianPrecisionShare = roundNum(
    trJoint + trPrior > 1e-12 ? clamp(trJoint / (trJoint + trPrior), 0, 1) : 0,
    6
  );

  // Build whitened observation projection J_joint^T y_w (using only rows with yObs)
  const obsRowsJ: number[][] = [];
  const obsRowLabels: string[] = [];
  let obsCursor = 0;
  for (let m = 0; m < req.sensors.length; m++) {
    const sensor = req.sensors[m];
    const rows = sensor.jacobian.length;
    if (sensor.yObs !== undefined) {
      for (let r = 0; r < rows; r++) {
        obsRowsJ.push(stackedJ[obsCursor + r]);
        obsRowLabels.push(stackedLabels[obsCursor + r]);
      }
    }
    obsCursor += rows;
  }

  const jtyObs = new Array<number>(stateDim).fill(0);
  if (hasObservations) {
    for (let r = 0; r < obsRowsJ.length; r++) {
      const yr = stackedY[r];
      const row = obsRowsJ[r];
      for (let j = 0; j < stateDim; j++) {
        jtyObs[j] += row[j] * yr;
      }
    }
  } else {
    // When no y_obs is supplied, compare two priors on identical zero-residual data y_w = J_joint * priorMean
    const synY = matVec(stackedJ, priorMean);
    for (let r = 0; r < stackedJ.length; r++) {
      const yr = synY[r];
      const row = stackedJ[r];
      for (let j = 0; j < stateDim; j++) {
        jtyObs[j] += row[j] * yr;
      }
    }
  }

  // Exact linear-Gaussian posterior means under prior A and prior B
  const rhsA = matVec(priorPrecision, priorMean).map((v, i) => v + jtyObs[i]);
  const rhsB = matVec(altPriorPrecision, altPriorMean).map((v, i) => v + jtyObs[i]);
  const muPostA = matVec(sigmaPostA, rhsA);
  const muPostB = matVec(sigmaPostB, rhsB);

  // Exact 2-Wasserstein distance (Bures-Wasserstein) between N(muPostA, sigmaPostA) and N(muPostB, sigmaPostB)
  const meanDiff = muPostA.map((v, i) => v - muPostB[i]);
  const meanShiftSq = meanDiff.reduce((acc, d) => acc + d * d, 0);
  const sqrtSigmaA = symmetricFunc(sigmaPostA, (lam) => Math.sqrt(Math.max(lam, 0)));
  const buresInner = matMul(matMul(sqrtSigmaA, sigmaPostB), sqrtSigmaA);
  const sqrtBuresInner = symmetricFunc(buresInner, (lam) => Math.sqrt(Math.max(lam, 0)));
  const buresCovTerm = Math.max(
    0,
    trace(sigmaPostA) + trace(sigmaPostB) - 2 * trace(sqrtBuresInner)
  );
  const psdW2 = roundNum(Math.sqrt(meanShiftSq + buresCovTerm), 6);

  // Anomaly Anchor: whitened residuals against fitted posterior mean (or caller yPred)
  let chi2Stat = 0;
  let maxAbsZ = 0;
  const flaggedIndices: number[] = [];
  const flaggedLabels: string[] = [];

  if (hasObservations && obsRowsJ.length > 0) {
    for (let r = 0; r < obsRowsJ.length; r++) {
      const overridePred = stackedYPredOverride[r];
      const predicted =
        overridePred !== null
          ? overridePred
          : obsRowsJ[r].reduce((acc, val, j) => acc + val * muPostA[j], 0);
      const z = stackedY[r] - predicted;
      const absZ = Math.abs(z);
      chi2Stat += z * z;
      if (absZ > maxAbsZ) maxAbsZ = absZ;
      if (absZ >= zThreshold) {
        flaggedIndices.push(r);
        flaggedLabels.push(obsRowLabels[r]);
      }
    }
  }

  const dof =
    hasObservations && obsRowsJ.length > 0
      ? obsRowsJ.length > rank
        ? obsRowsJ.length - rank
        : obsRowsJ.length
      : 1;
  const chi2Red = hasObservations ? roundNum(chi2Stat / dof, 6) : 0;
  const maxAbsZRounded = roundNum(maxAbsZ, 6);
  const anomalyTriggered =
    hasObservations && (chi2Red >= chi2Threshold || maxAbsZRounded >= zThreshold);

  const anomalyAnchor: RnAnomalyAnchorReport = {
    triggered: anomalyTriggered,
    chi2Stat: roundNum(chi2Stat, 6),
    dof,
    chi2Red,
    maxAbsZ: maxAbsZRounded,
    chi2Threshold: roundNum(chi2Threshold, 4),
    zThreshold: roundNum(zThreshold, 4),
    antiPriorHealingLocked: anomalyTriggered,
    flaggedIndices,
    flaggedLabels,
    hasObservations,
  };

  // Hideability scores rho(v) = ||P_meas v_hat||_2^2
  const hideabilityScores: RnHideabilityEntry[] = [];
  const basisToScore: RnHypothesisInput[] =
    req.hypotheses !== undefined
      ? (() => {
          if (!Array.isArray(req.hypotheses) || req.hypotheses.length > MAX_RN_HYPOTHESES) {
            throw new RnKernelValidationError(
              `hypotheses must be an array of at most ${MAX_RN_HYPOTHESES} entries`
            );
          }
          return req.hypotheses;
        })()
      : featureNames.map((name, idx) => {
          const vec = new Array<number>(stateDim).fill(0);
          vec[idx] = 1;
          return { id: name, label: name, vector: vec };
        });

  for (let i = 0; i < basisToScore.length; i++) {
    const h = basisToScore[i];
    if (!h || typeof h !== 'object') {
      throw new RnKernelValidationError(`hypotheses[${i}] must be an object`);
    }
    const hid =
      typeof h.id === 'string' && h.id.trim().length > 0 ? h.id.trim().slice(0, 64) : `h_${i}`;
    const hlabel =
      typeof h.label === 'string' && h.label.trim().length > 0 ? h.label.trim().slice(0, 96) : hid;
    const vec = validateVector(h.vector, stateDim, `hypotheses[${i}].vector`);
    const norm = vecNorm2(vec);
    if (norm <= 1e-12) {
      throw new RnKernelValidationError(`hypotheses[${i}].vector must have positive norm`);
    }
    const unit = vec.map((x) => x / norm);
    const rho = roundNum(clamp(vecQuadForm(unit, pMeas), 0, 1), 6);
    hideabilityScores.push({
      id: hid,
      label: hlabel,
      vector: unit.map((x) => roundNum(x, 4)),
      rho,
      nullspaceEnergy: roundNum(1 - rho, 6),
      classification: classifyHideability(rho),
    });
  }

  const hideableCount = hideabilityScores.filter((h) => h.classification === 'HIDEABLE_IN_NULLSPACE').length;
  const weaklyObservableCount = hideabilityScores.filter((h) => h.classification === 'WEAKLY_OBSERVABLE').length;
  const evidencedCount = hideabilityScores.filter((h) => h.classification === 'EVIDENCED').length;

  // Active Nullspace Collapse Planner: exact deltaLogdet gain per USD
  const candidateRankings: RnOrthogonalSensorRank[] = [];
  if (req.candidates !== undefined) {
    if (!Array.isArray(req.candidates)) {
      throw new RnKernelValidationError('candidates must be an array');
    }
    if (req.candidates.length > MAX_RN_CANDIDATES) {
      throw new RnKernelValidationError(`candidates exceeds max count (${MAX_RN_CANDIDATES})`);
    }
    const logDetBase = symmetricLogDet(iPostA);

    for (let c = 0; c < req.candidates.length; c++) {
      const cand = req.candidates[c];
      if (!cand || typeof cand !== 'object') {
        throw new RnKernelValidationError(`candidates[${c}] must be an object`);
      }
      const cid =
        typeof cand.id === 'string' && cand.id.trim().length > 0
          ? cand.id.trim().slice(0, 64)
          : '';
      if (!cid) {
        throw new RnKernelValidationError(`candidates[${c}].id must be a non-empty string`);
      }
      const clabel =
        typeof cand.label === 'string' && cand.label.trim().length > 0
          ? cand.label.trim().slice(0, 96)
          : cid;
      const costUsd = assertPositiveFinite(cand.costUsd, `candidates[${c}].costUsd`);
      const cJac = validateJacobian(cand.jacobian, stateDim, `candidates[${c}].jacobian`);
      const cNoise = resolveNoiseStdVector(cand.noiseStd, cJac.length, `candidates[${c}].noiseStd`);
      const whitenedCand = cJac.map((row, r) => row.map((val) => val / cNoise[r]));
      const iCand = transposeGram(whitenedCand, stateDim);

      const logDetNext = symmetricLogDet(matAdd(iPostA, iCand));
      const deltaLogdet = Math.max(0, logDetNext - logDetBase);
      const gainPerUsd = deltaLogdet / costUsd;
      const trCand = trace(iCand);
      const nullspaceOverlap =
        trCand > 1e-12 ? clamp(trace(matMul(pNull, iCand)) / trCand, 0, 1) : 0;
      const projectedRank = matrixRank(matAdd(iJoint, iCand), rankTol);

      candidateRankings.push({
        id: cid,
        label: clabel,
        costUsd: roundNum(costUsd, 2),
        deltaLogdet: roundNum(deltaLogdet, 6),
        gainPerUsd: roundNum(gainPerUsd, 8),
        gainPer1kUsd: roundNum(gainPerUsd * 1000, 4),
        nullspaceOverlap: roundNum(nullspaceOverlap, 4),
        projectedRankGain: Math.max(0, projectedRank - rank),
        rationale:
          typeof cand.rationale === 'string' && cand.rationale.trim().length > 0
            ? cand.rationale.trim().slice(0, 220)
            : `Exact delta logdet = ${deltaLogdet.toFixed(4)} at $${costUsd.toFixed(2)}.`,
      });
    }

    candidateRankings.sort((a, b) => {
      if (b.gainPerUsd !== a.gainPerUsd) return b.gainPerUsd - a.gainPerUsd;
      return b.deltaLogdet - a.deltaLogdet;
    });
  }

  const nextOrthogonalSensor = candidateRankings[0] ?? null;

  // Fail-closed actionVerdict
  const verdictReasons: string[] = [];
  if (anomalyAnchor.triggered) {
    if (chi2Red >= chi2Threshold) {
      verdictReasons.push(`chi2_red ${chi2Red.toFixed(3)} >= ${chi2Threshold.toFixed(2)}`);
    }
    if (maxAbsZRounded >= zThreshold) {
      verdictReasons.push(`max |z| ${maxAbsZRounded.toFixed(3)} >= ${zThreshold.toFixed(2)}`);
    }
    verdictReasons.push('anti_prior_healing_locked=true');
  }
  if (nullity > 0) {
    verdictReasons.push(`nullity=${nullity}/${stateDim}`);
  }
  if (pfr > pfrQuarantineThreshold) {
    verdictReasons.push(`pfr=${pfr.toFixed(3)} > ${pfrQuarantineThreshold.toFixed(2)}`);
  }
  if (psdW2 > psdW2QuarantineThreshold) {
    verdictReasons.push(`psd_w2=${psdW2.toFixed(3)} > ${psdW2QuarantineThreshold.toFixed(2)}`);
  }
  if (hideableCount > 0) {
    verdictReasons.push(`${hideableCount} hideable hypothesis direction(s)`);
  }

  let actionVerdict: RnKernelActionVerdict;
  let summary: string;
  if (anomalyAnchor.triggered) {
    actionVerdict = 'ESCALATE_ANOMALY';
    summary = `Anomaly Anchor triggered (chi2_red ${chi2Red.toFixed(2)}, max |z| ${maxAbsZRounded.toFixed(2)}). Anti-prior-healing lock engaged across ${flaggedIndices.length} flagged residual(s); escalating out of prior smoothing.`;
  } else if (
    nullity > 0 ||
    pfr > pfrQuarantineThreshold ||
    psdW2 > psdW2QuarantineThreshold ||
    hideableCount > 0
  ) {
    actionVerdict = 'QUARANTINE_NULLSPACE';
    const recText = nextOrthogonalSensor
      ? ` Next orthogonal sensor: ${nextOrthogonalSensor.label} (+${nextOrthogonalSensor.deltaLogdet.toFixed(2)} nats, ${nextOrthogonalSensor.gainPer1kUsd.toFixed(2)} nats/$1K).`
      : '';
    summary = `Nullspace quarantine active: rank ${rank}/${stateDim} (nullity ${nullity}), EER ${(eer * 100).toFixed(1)}% vs PFR ${(pfr * 100).toFixed(1)}%, PSD W2 ${psdW2.toFixed(3)}.${recText}`;
  } else {
    actionVerdict = 'ALLOW';
    verdictReasons.push('full rank subspace, low prior sensitivity, anomaly anchor clear');
    summary = `Subspace evidenced (ALLOW, dryRun: true): rank ${rank}/${stateDim} (nullity 0), EER ${(eer * 100).toFixed(1)}%, DFS ${dfs.toFixed(2)}, PSD W2 ${psdW2.toFixed(3)}, chi2_red ${chi2Red.toFixed(2)}.`;
  }

  const evaluatedAt = new Date().toISOString();
  const canonicalCore = {
    schemaVersion: RN_KERNEL_SCHEMA_VERSION,
    engine: RN_KERNEL_ENGINE,
    scenarioId,
    dryRun: true,
    paperTradingOnly: true,
    ordersPlaced: 0,
    provesByteCommitmentOnly: true,
    actionVerdict,
    eer,
    pfr,
    rank,
    nullity,
    conditionNumber,
    dfs,
    bayesianPrecisionShare,
    chi2Red,
    psdW2,
    hideabilityScores,
    anomalyAnchor,
    nextOrthogonalSensor,
  };
  const sha256Digest = sha256Hex(canonicalize(canonicalCore));

  return {
    schemaVersion: RN_KERNEL_SCHEMA_VERSION,
    engine: RN_KERNEL_ENGINE,
    scenarioId,
    scenarioLabel,
    description,
    dryRun: true,
    paperTradingOnly: true,
    ordersPlaced: 0,
    provesByteCommitmentOnly: true,
    pqcReservedAlg: 'ML-DSA-65',
    actionVerdict,
    verdictReasons,
    summary,
    dimensions: {
      stateDim,
      sensorCount: req.sensors.length,
      totalObsDim: stackedJ.length,
      candidateCount: candidateRankings.length,
    },
    featureNames,
    eer,
    pfr,
    eerMode,
    rank,
    nullity,
    conditionNumber,
    hessianConditionNumber,
    dfs,
    bayesianPrecisionShare,
    chi2Red,
    psdW2,
    psdMeanShiftNorm: roundNum(Math.sqrt(meanShiftSq), 6),
    psdBuresCovTerm: roundNum(buresCovTerm, 6),
    eigenvalues: eig.eigenvalues.map((e) => roundNum(e, 6)),
    pMeas: roundMatrix(pMeas, 6),
    pNull: roundMatrix(pNull, 6),
    projectorDiagnostics: {
      idempotenceErrorMeas: roundNum(idempotenceErrorMeas, 10),
      orthogonalityError: roundNum(orthogonalityError, 10),
      traceMeas: roundNum(traceMeas, 6),
      traceNull: roundNum(traceNull, 6),
    },
    sensorRanks,
    hideabilityScores,
    hideableCount,
    weaklyObservableCount,
    evidencedCount,
    anomalyAnchor,
    nextOrthogonalSensor,
    candidateRankings,
    sha256Digest,
    evaluatedAt,
  };
}

/**
 * Evaluates a custom or preset Range-Nullspace Proof-Carrying Kernel audit
 * and signs the canonical payload with persistent Ed25519 ForensicSeal.
 */
export function runRnKernelAudit(req: RnKernelAuditRequest): RnKernelReport {
  const payload = buildRnKernelPayload(req);
  const seal = issuePreCommitSeal('rn_kernel_report', payload);
  return {
    ...payload,
    seal,
  };
}

/**
 * Returns the read-only snapshot across all 4 reproducible RN-Kernel scenarios
 * (3 canonical v0.6.0 scenarios + Market Microstructure L2->L3 Orderbook preset)
 * with a single verifiable Ed25519 seal covering the full snapshot payload.
 */
export function getRnKernelDemoSnapshot(scenarioId?: string): RnKernelDemoSnapshot {
  const activeId = resolveRnKernelScenarioId(scenarioId);
  const scenarioReports = {} as Record<RnKernelScenarioId, RnKernelReportPayload>;
  const scenarios: RnKernelScenarioOverview[] = [];

  for (const def of SCENARIO_DEFINITIONS) {
    const report = buildRnKernelPayload(def.request);
    scenarioReports[def.id] = report;
    scenarios.push({
      id: def.id,
      label: def.label,
      shortLabel: def.shortLabel,
      description: def.description,
      actionVerdict: report.actionVerdict,
      eer: report.eer,
      pfr: report.pfr,
      rank: report.rank,
      nullity: report.nullity,
      stateDim: report.dimensions.stateDim,
      conditionNumber: report.conditionNumber,
      dfs: report.dfs,
      bayesianPrecisionShare: report.bayesianPrecisionShare,
      chi2Red: report.chi2Red,
      psdW2: report.psdW2,
      anomalyTriggered: report.anomalyAnchor.triggered,
      antiPriorHealingLocked: report.anomalyAnchor.antiPriorHealingLocked,
      hideableCount: report.hideableCount,
      nextOrthogonalSensorId: report.nextOrthogonalSensor?.id ?? null,
      nextOrthogonalSensorLabel: report.nextOrthogonalSensor?.label ?? null,
    });
  }

  const activeReport = scenarioReports[activeId];
  const snapshotPayload: RnKernelDemoSnapshotPayload = {
    ...activeReport,
    scenarios,
    scenarioReports,
  };
  const seal = issuePreCommitSeal('rn_kernel_report', snapshotPayload);

  return {
    ...snapshotPayload,
    seal,
  };
}

export { SCENARIO_DEFINITIONS as RN_KERNEL_SCENARIO_DEFINITIONS };
