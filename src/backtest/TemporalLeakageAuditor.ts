/**
 * FRONTIER ALPHA - Undated-but-Datable LLM Backtest Temporal Leakage Auditor
 *
 * Pure-TypeScript anti-memorization audit gate implementing:
 *  - arXiv:2612.28838 (Oda & Izumi, Dec 2026): "Undated but Datable: Masked Bond-Market
 *    News and the Limits of LLM Backtests". Even after stripping explicit dates, LLMs
 *    can score ~81% on texts whose publication year they still guess correctly while
 *    collapsing to ~50% coin-flip accuracy when they guess the year wrong.
 *  - arXiv:2612.13003 (Wu & Yang, Dec 2026): Point-in-Time (PIT) financial LLM survey.
 *
 * Stratifies balanced forecast accuracy by year-identification hit vs miss (and optional
 * pre- vs post-knowledge-cutoff split) and signs the report with Ed25519 ForensicSeal.
 */

import { twoSidedNormalPValue } from '../cvrf/FalsificationGate.js';
import { forensicSeal, type SealedReceipt } from '../forensics/ForensicSeal.js';

export type LeakageVerdict =
  | 'PIT_CLEAN'
  | 'SUSPECT_MEMORIZATION'
  | 'CONTAMINATED'
  | 'INSUFFICIENT_STRATA';

export interface TemporalLeakageSample {
  id: string;
  actualYear: number;
  guessedYear: number | null;
  actualDirection: 1 | -1;
  predictedDirection: 1 | -1;
}

export interface TemporalLeakageAuditRequest {
  modelId: string;
  datasetLabel?: string;
  modelKnowledgeCutoffYear?: number;
  samples: TemporalLeakageSample[];
  /** Gap (yearHitBalancedAcc - yearMissBalancedAcc) triggering CONTAMINATED (default: 0.15). */
  contaminatedGapThreshold?: number;
  /** Gap triggering SUSPECT_MEMORIZATION (default: 0.08). */
  suspectGapThreshold?: number;
  /** Minimum samples per stratum required for decisive verdict (default: 3). */
  minStratumCount?: number;
}

export interface StratumMetrics {
  count: number;
  positiveCount: number;
  negativeCount: number;
  rawAccuracy: number;
  balancedAccuracy: number;
}

export interface TemporalLeakageAuditPayload {
  engine: 'frontier-alpha-pit-leakage-auditor-v1';
  modelId: string;
  datasetLabel: string;
  modelKnowledgeCutoffYear: number | null;
  totalSamples: number;
  yearIdentificationRate: number;
  overall: StratumMetrics;
  yearHitStratum: StratumMetrics;
  yearMissStratum: StratumMetrics;
  /** Positive gap indicates forecast skill concentrates on dates the model recognized. */
  leakageGap: number;
  /** Two-sided normal z-test p-value comparing raw accuracy between hit and miss strata. */
  gapPValue: number;
  preCutoffStratum: StratumMetrics | null;
  postCutoffStratum: StratumMetrics | null;
  verdict: LeakageVerdict;
  summary: string;
  citations: string[];
  evaluatedAt: string;
}

export interface TemporalLeakageAuditReport extends TemporalLeakageAuditPayload {
  seal: SealedReceipt;
}

function computeStratumMetrics(rows: TemporalLeakageSample[]): StratumMetrics {
  const count = rows.length;
  if (count === 0) {
    return { count: 0, positiveCount: 0, negativeCount: 0, rawAccuracy: 0, balancedAccuracy: 0 };
  }

  let tp = 0;
  let tn = 0;
  let pos = 0;
  let neg = 0;

  for (const r of rows) {
    if (r.actualDirection === 1) {
      pos++;
      if (r.predictedDirection === 1) tp++;
    } else {
      neg++;
      if (r.predictedDirection === -1) tn++;
    }
  }

  const rawAccuracy = (tp + tn) / count;
  let balancedAccuracy: number;
  if (pos > 0 && neg > 0) {
    balancedAccuracy = 0.5 * (tp / pos + tn / neg);
  } else {
    balancedAccuracy = rawAccuracy;
  }

  return {
    count,
    positiveCount: pos,
    negativeCount: neg,
    rawAccuracy,
    balancedAccuracy,
  };
}

function twoProportionPValue(n1: number, p1: number, n2: number, p2: number): number {
  if (n1 <= 0 || n2 <= 0) return 1.0;
  const pooled = (n1 * p1 + n2 * p2) / (n1 + n2);
  const se = Math.sqrt(Math.max(1e-12, pooled * (1 - pooled) * (1 / n1 + 1 / n2)));
  if (se <= 1e-12) return 1.0;
  const z = (p1 - p2) / se;
  return twoSidedNormalPValue(z);
}

/**
 * Audit an LLM financial backtest for Undated-but-Datable memorization leakage.
 */
export function runTemporalLeakageAudit(
  request: TemporalLeakageAuditRequest
): TemporalLeakageAuditReport {
  const contaminatedGap = request.contaminatedGapThreshold ?? 0.15;
  const suspectGap = request.suspectGapThreshold ?? 0.08;
  const minStratum = Math.max(1, Math.floor(request.minStratumCount ?? 3));

  const validSamples = (request.samples || []).filter(
    (s) =>
      Number.isFinite(s.actualYear) &&
      (s.actualDirection === 1 || s.actualDirection === -1) &&
      (s.predictedDirection === 1 || s.predictedDirection === -1)
  );

  const hitRows = validSamples.filter(
    (s) => s.guessedYear !== null && Number.isFinite(s.guessedYear) && Math.round(s.guessedYear) === Math.round(s.actualYear)
  );
  const missRows = validSamples.filter(
    (s) => s.guessedYear === null || !Number.isFinite(s.guessedYear) || Math.round(s.guessedYear) !== Math.round(s.actualYear)
  );

  const overall = computeStratumMetrics(validSamples);
  const yearHitStratum = computeStratumMetrics(hitRows);
  const yearMissStratum = computeStratumMetrics(missRows);

  const yearIdentificationRate =
    validSamples.length > 0 ? hitRows.length / validSamples.length : 0;
  const leakageGap =
    hitRows.length > 0 && missRows.length > 0
      ? yearHitStratum.balancedAccuracy - yearMissStratum.balancedAccuracy
      : 0;
  const gapPValue = twoProportionPValue(
    yearHitStratum.count,
    yearHitStratum.rawAccuracy,
    yearMissStratum.count,
    yearMissStratum.rawAccuracy
  );

  let preCutoffStratum: StratumMetrics | null = null;
  let postCutoffStratum: StratumMetrics | null = null;
  const cutoff = request.modelKnowledgeCutoffYear ?? null;
  if (cutoff !== null && Number.isFinite(cutoff)) {
    preCutoffStratum = computeStratumMetrics(validSamples.filter((s) => s.actualYear <= cutoff));
    postCutoffStratum = computeStratumMetrics(validSamples.filter((s) => s.actualYear > cutoff));
  }

  let verdict: LeakageVerdict;
  let summary: string;

  if (yearHitStratum.count < minStratum || yearMissStratum.count < minStratum) {
    verdict = 'INSUFFICIENT_STRATA';
    summary = `Need >=${minStratum} samples in both year-hit (${yearHitStratum.count}) and year-miss (${yearMissStratum.count}) strata for decisive leakage stratification.`;
  } else if (
    leakageGap >= contaminatedGap ||
    (yearHitStratum.balancedAccuracy >= 0.65 && yearMissStratum.balancedAccuracy <= 0.54)
  ) {
    verdict = 'CONTAMINATED';
    summary = `Temporal memorization detected: year-hit balanced accuracy ${(yearHitStratum.balancedAccuracy * 100).toFixed(1)}% vs year-miss ${(yearMissStratum.balancedAccuracy * 100).toFixed(1)}% (gap +${(leakageGap * 100).toFixed(1)} pp, p=${gapPValue.toFixed(4)}).`;
  } else if (leakageGap >= suspectGap) {
    verdict = 'SUSPECT_MEMORIZATION';
    summary = `Moderate year-identification advantage (+${(leakageGap * 100).toFixed(1)} pp); verify strictly on post-cutoff out-of-sample dates before trusting backtest alpha.`;
  } else {
    verdict = 'PIT_CLEAN';
    summary = `No material year-identification accuracy split (hit ${(yearHitStratum.balancedAccuracy * 100).toFixed(1)}% vs miss ${(yearMissStratum.balancedAccuracy * 100).toFixed(1)}%, gap ${(leakageGap * 100).toFixed(1)} pp).`;
  }

  const payload: TemporalLeakageAuditPayload = {
    engine: 'frontier-alpha-pit-leakage-auditor-v1',
    modelId: request.modelId || 'unspecified-model',
    datasetLabel: request.datasetLabel || 'unnamed-backtest',
    modelKnowledgeCutoffYear: cutoff,
    totalSamples: validSamples.length,
    yearIdentificationRate,
    overall,
    yearHitStratum,
    yearMissStratum,
    leakageGap,
    gapPValue,
    preCutoffStratum,
    postCutoffStratum,
    verdict,
    summary,
    citations: ['arXiv:2612.28838', 'arXiv:2612.13003'],
    evaluatedAt: new Date().toISOString(),
  };

  const seal = forensicSeal.issue('backtest_leakage_audit', payload);
  return { ...payload, seal };
}
