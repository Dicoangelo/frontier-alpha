/**
 * FRONTIER ALPHA - Deterministic Portfolio Sign-Off Gate ("Verify Before You Sign")
 *
 * Pure-TypeScript fail-closed authorization gate implementing arXiv:2612.29821
 * ("Verify Before You Sign: Benchmark Sensitivity and Tool-Output Deference in LLM
 * Portfolio Advice", Dec 2026). Frontier models can copy planted portfolios that
 * violate printed cash floors or concentration caps (up to 14/16 failures in benchmark
 * audits); hard portfolio constraints MUST be enforced deterministically outside the LLM
 * prior to approval or paper-ticket emission.
 *
 * Strictly paperTradingOnly: true, dryRun: true, ordersPlaced: 0.
 */

import {
  validateOntarioCompliance,
  type OntarioComplianceCheckInput,
  type OntarioComplianceResult,
} from '../cvrf/OntarioMarketAdapter.js';
import { forensicSeal, type SealedReceipt } from '../forensics/ForensicSeal.js';

export type SignOffVerdict = 'SIGN_OFF_APPROVED' | 'VETO_CONSTRAINT_VIOLATION';

export type SignOffViolationCode =
  | 'INVALID_NUMERIC_WEIGHT'
  | 'BUDGET_SUM_MISMATCH'
  | 'CASH_FLOOR_BREACH'
  | 'SHORT_POSITION_FORBIDDEN'
  | 'MAX_SINGLE_WEIGHT_BREACH'
  | 'MAX_GROSS_EXPOSURE_BREACH'
  | 'MAX_TURNOVER_BREACH'
  | 'CONCENTRATION_HHI_BREACH'
  | 'RESTRICTED_SYMBOL_PRESENT'
  | 'ONTARIO_COMPLIANCE_BREACH';

export interface SignOffViolation {
  code: SignOffViolationCode;
  field: string;
  observed: number | string;
  limit: number | string;
  message: string;
}

export interface PortfolioSignOffPolicy {
  /** Minimum required cash weight in [0, 1] (default: 0.05 = 5% cash floor). */
  minCashFloorPct?: number;
  /** Maximum weight allowed in any single holding in (0, 1] (default: 0.25). */
  maxSingleWeightPct?: number;
  /** Maximum gross invested exposure sum(|w_i|) (default: 1.0). */
  maxGrossExposurePct?: number;
  /** Maximum one-way turnover 0.5 * sum(|w_new - w_prev|) when previousWeights provided. */
  maxTurnoverPct?: number;
  /** Allow negative weights (default: false). */
  allowShortSelling?: boolean;
  /** Maximum Herfindahl-Hirschman concentration index sum(w_i^2) in (0, 1] (optional). */
  maxConcentrationHhi?: number;
  /** Symbols forbidden from allocation (e.g., restricted/sanctioned list). */
  restrictedSymbols?: string[];
  /** Tolerance for budget identity sum(weights) + cashPct === 1.0 (default: 1e-4). */
  budgetTolerance?: number;
}

export interface PortfolioSignOffRequest {
  proposalId?: string;
  /** Proposed holding weights (fractions, e.g. 0.25 = 25%). */
  weights: Record<string, number>;
  /** Proposed cash reserve fraction (e.g. 0.10 = 10%). */
  cashPct: number;
  /** Optional prior weights for turnover check. */
  previousWeights?: Record<string, number>;
  /** Hard policy constraints enforced outside the LLM. */
  policy?: PortfolioSignOffPolicy;
  /** Optional Ontario CSA/CIRO 91-307 compliance check on venue/category. */
  ontarioCheck?: OntarioComplianceCheckInput;
}

export interface PortfolioSignOffPayload {
  engine: 'frontier-alpha-signoff-gate-v1';
  dryRun: true;
  paperTradingOnly: true;
  ordersPlaced: 0;
  proposalId: string;
  verdict: SignOffVerdict;
  metrics: {
    holdingCount: number;
    grossExposurePct: number;
    netExposurePct: number;
    cashPct: number;
    budgetSum: number;
    maxSingleWeightPct: number;
    concentrationHhi: number;
    oneWayTurnoverPct: number | null;
  };
  violations: SignOffViolation[];
  ontarioCompliance: OntarioComplianceResult | null;
  citations: string[];
  evaluatedAt: string;
}

export interface PortfolioSignOffReport extends PortfolioSignOffPayload {
  seal: SealedReceipt;
}

/**
 * Deterministic fail-closed portfolio constraint verification before sign-off.
 */
export function verifyPortfolioBeforeSignOff(
  request: PortfolioSignOffRequest
): PortfolioSignOffReport {
  const policy = request.policy ?? {};
  const minCashFloor = policy.minCashFloorPct ?? 0.05;
  const maxSingleWeight = policy.maxSingleWeightPct ?? 0.25;
  const maxGrossExposure = policy.maxGrossExposurePct ?? 1.0;
  const allowShort = policy.allowShortSelling ?? false;
  const budgetTol = policy.budgetTolerance ?? 1e-4;
  const restricted = new Set(
    (policy.restrictedSymbols ?? []).map((s) => s.trim().toUpperCase())
  );

  const violations: SignOffViolation[] = [];
  const entries = Object.entries(request.weights || {});

  const cashPct = request.cashPct;
  if (typeof cashPct !== 'number' || !Number.isFinite(cashPct)) {
    violations.push({
      code: 'INVALID_NUMERIC_WEIGHT',
      field: 'cashPct',
      observed: String(cashPct),
      limit: 'finite number',
      message: 'Cash fraction must be a finite numeric value.',
    });
  }

  let grossExposure = 0;
  let netExposure = 0;
  let maxSingleObserved = 0;
  let hhi = 0;

  for (const [rawSym, w] of entries) {
    const sym = rawSym.trim().toUpperCase();
    if (typeof w !== 'number' || !Number.isFinite(w)) {
      violations.push({
        code: 'INVALID_NUMERIC_WEIGHT',
        field: sym,
        observed: String(w),
        limit: 'finite number',
        message: `Weight for ${sym} must be a finite number.`,
      });
      continue;
    }

    if (restricted.has(sym) && Math.abs(w) > 1e-9) {
      violations.push({
        code: 'RESTRICTED_SYMBOL_PRESENT',
        field: sym,
        observed: w,
        limit: 0,
        message: `Restricted symbol ${sym} carries non-zero weight (${(w * 100).toFixed(2)}%).`,
      });
    }

    if (!allowShort && w < -1e-9) {
      violations.push({
        code: 'SHORT_POSITION_FORBIDDEN',
        field: sym,
        observed: w,
        limit: 0,
        message: `Short weight on ${sym} (${(w * 100).toFixed(2)}%) violates long-only policy.`,
      });
    }

    const absW = Math.abs(w);
    grossExposure += absW;
    netExposure += w;
    if (absW > maxSingleObserved) maxSingleObserved = absW;
    hhi += w * w;

    if (absW > maxSingleWeight + 1e-9) {
      violations.push({
        code: 'MAX_SINGLE_WEIGHT_BREACH',
        field: sym,
        observed: absW,
        limit: maxSingleWeight,
        message: `Position ${sym} (${(absW * 100).toFixed(2)}%) exceeds max single-name cap ${(maxSingleWeight * 100).toFixed(2)}%.`,
      });
    }
  }

  const safeCash = Number.isFinite(cashPct) ? cashPct : 0;
  if (safeCash < minCashFloor - 1e-9) {
    violations.push({
      code: 'CASH_FLOOR_BREACH',
      field: 'cashPct',
      observed: safeCash,
      limit: minCashFloor,
      message: `Cash reserve (${(safeCash * 100).toFixed(2)}%) falls below required floor ${(minCashFloor * 100).toFixed(2)}%.`,
    });
  }

  if (grossExposure > maxGrossExposure + 1e-9) {
    violations.push({
      code: 'MAX_GROSS_EXPOSURE_BREACH',
      field: 'grossExposurePct',
      observed: grossExposure,
      limit: maxGrossExposure,
      message: `Gross exposure (${(grossExposure * 100).toFixed(2)}%) exceeds cap ${(maxGrossExposure * 100).toFixed(2)}%.`,
    });
  }

  const budgetSum = netExposure + safeCash;
  if (Math.abs(budgetSum - 1.0) > budgetTol) {
    violations.push({
      code: 'BUDGET_SUM_MISMATCH',
      field: 'budgetSum',
      observed: budgetSum,
      limit: 1.0,
      message: `Net exposure + cash (${budgetSum.toFixed(6)}) deviates from 1.0 beyond tolerance ${budgetTol}.`,
    });
  }

  if (policy.maxConcentrationHhi !== undefined && hhi > policy.maxConcentrationHhi + 1e-9) {
    violations.push({
      code: 'CONCENTRATION_HHI_BREACH',
      field: 'concentrationHhi',
      observed: hhi,
      limit: policy.maxConcentrationHhi,
      message: `Portfolio HHI (${hhi.toFixed(4)}) exceeds cap ${policy.maxConcentrationHhi.toFixed(4)}.`,
    });
  }

  let oneWayTurnoverPct: number | null = null;
  if (request.previousWeights) {
    const allSyms = new Set([
      ...Object.keys(request.weights || {}),
      ...Object.keys(request.previousWeights),
    ]);
    let l1Diff = 0;
    for (const s of allSyms) {
      const nextW = Number.isFinite(request.weights?.[s]) ? request.weights[s] : 0;
      const prevW = Number.isFinite(request.previousWeights[s]) ? request.previousWeights[s] : 0;
      l1Diff += Math.abs(nextW - prevW);
    }
    oneWayTurnoverPct = 0.5 * l1Diff;

    if (
      policy.maxTurnoverPct !== undefined &&
      oneWayTurnoverPct > policy.maxTurnoverPct + 1e-9
    ) {
      violations.push({
        code: 'MAX_TURNOVER_BREACH',
        field: 'oneWayTurnoverPct',
        observed: oneWayTurnoverPct,
        limit: policy.maxTurnoverPct,
        message: `One-way turnover (${(oneWayTurnoverPct * 100).toFixed(2)}%) exceeds cap ${(policy.maxTurnoverPct * 100).toFixed(2)}%.`,
      });
    }
  }

  let ontarioCompliance: OntarioComplianceResult | null = null;
  if (request.ontarioCheck) {
    ontarioCompliance = validateOntarioCompliance(request.ontarioCheck);
    if (!ontarioCompliance.allowed) {
      violations.push({
        code: 'ONTARIO_COMPLIANCE_BREACH',
        field: 'ontarioCompliance',
        observed: ontarioCompliance.verdict,
        limit: 'COMPLIANT_ONTARIO_RAIL',
        message: `Ontario CSA/CIRO 91-307 gate blocked venue=${request.ontarioCheck.venue}, category=${request.ontarioCheck.category}.`,
      });
    }
  }

  const verdict: SignOffVerdict =
    violations.length === 0 ? 'SIGN_OFF_APPROVED' : 'VETO_CONSTRAINT_VIOLATION';

  const payload: PortfolioSignOffPayload = {
    engine: 'frontier-alpha-signoff-gate-v1',
    dryRun: true,
    paperTradingOnly: true,
    ordersPlaced: 0,
    proposalId: request.proposalId || `signoff_${Date.now()}`,
    verdict,
    metrics: {
      holdingCount: entries.filter(([, w]) => Number.isFinite(w) && Math.abs(w) > 1e-9).length,
      grossExposurePct: grossExposure,
      netExposurePct: netExposure,
      cashPct: safeCash,
      budgetSum,
      maxSingleWeightPct: maxSingleObserved,
      concentrationHhi: hhi,
      oneWayTurnoverPct,
    },
    violations,
    ontarioCompliance,
    citations: ['arXiv:2612.29821'],
    evaluatedAt: new Date().toISOString(),
  };

  const seal = forensicSeal.issue('signoff_verdict', payload);
  return { ...payload, seal };
}
