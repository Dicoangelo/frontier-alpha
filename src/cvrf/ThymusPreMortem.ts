/**
 * FRONTIER ALPHA - DARWIN-THYMUS Action-Level FLEx x PreMortem Immune Commit Gate
 *
 * Implements the closed-API immune commit log-odds score:
 *   S_immune(x) = logit(p_clean(x))
 *                 - lambda * max_{a_i in M(x)} [ (1 - q_i) * logit(p_anti(x | a_i)) ]
 *
 * Structural epitope routing (k_struct) guarantees exact zero interference
 * (D_KL = 0) on unseen non-matching tasks, paired with an optional Metamorphic
 * Counterfactual Equivalence Perturbation (CEP) verifier-fairness check
 * (V(w+)=1 vs V(T(w+))=0 -> UNFAIR_TEST -> QUARANTINE_VERIFIER) and Ed25519
 * ForensicSeal pre-commit signing. Strictly dryRun=true.
 */

import { issuePreCommitSeal, type PreCommitSealReceipt } from './PolytopeOracle.js';

export type PreMortemVerdict =
  | 'COMMIT_ALLOWED'
  | 'VETOED_PRE_EXECUTION'
  | 'QUARANTINE_VERIFIER';

export type CepAuditStatus = 'CERTIFIED' | 'UNFAIR_TEST' | 'REWARD_HACKABLE';

export interface StructuralAntibody {
  antibodyId: string;
  epitopeKey: string;
  failureType: string;
  qValue: number;
  pAnti: number;
  rationale: string;
  active?: boolean;
}

export interface PreMortemRequest {
  actionId?: string;
  epitopeKey?: string;
  pClean?: number;
  pAnti?: number;
  antibodyQ?: number;
  lambda?: number;
  vetoThreshold?: number;
  cepWitnessPass?: boolean;
  cepPerturbedPass?: boolean;
  cepNullMutantPass?: boolean;
  antibodies?: StructuralAntibody[];
}

export interface MatchedAntibodyScore {
  antibodyId: string;
  epitopeKey: string;
  failureType: string;
  qValue: number;
  fdrConfidence: number;
  pAnti: number;
  logitPAnti: number;
  penalty: number;
  rationale: string;
}

export interface CepAuditReport {
  status: CepAuditStatus;
  witnessPass: boolean;
  perturbedPass: boolean;
  nullMutantPass: boolean;
  cepViolation: boolean;
  reason: string;
}

export interface PreMortemPayload {
  engine: 'frontier-alpha-darwin-thymus-v2';
  dryRun: true;
  actionId: string;
  epitopeKey: string;
  canonicalEpitope: string[];
  verdict: PreMortemVerdict;
  formula: string;
  inputs: {
    pClean: number;
    pAnti: number;
    antibodyQ: number;
    lambda: number;
    vetoThreshold: number;
  };
  scores: {
    baseLogit: number;
    maxAntibodyPenalty: number;
    sImmune: number;
    pPostImmune: number;
  };
  sImmune: number;
  maxAntibodyPenalty: number;
  dKlUnseen: number;
  dKlFromFreehand: number;
  epitopeMatched: boolean;
  matchedAntibodies: MatchedAntibodyScore[];
  cepAudit: CepAuditReport;
  reason: string;
  evaluatedAt: string;
}

export interface PreMortemReport extends PreMortemPayload {
  seal: PreCommitSealReceipt;
}

export const PREMORTEM_FORMULA =
  'S_immune(x) = logit(p_clean(x)) - lambda * max_{a_i in M(x)} [ (1 - q_i) * logit(p_anti(x | a_i)) ]';

export const DEFAULT_EPITOPE_KEY = 'portfolio::rebalance::crowded_clone';

export const DEFAULT_THYMUS_ANTIBODIES: ReadonlyArray<StructuralAntibody> = [
  {
    antibodyId: 'ab-crowded-clone-01',
    epitopeKey: 'portfolio::rebalance::crowded_clone',
    failureType: 'CROWDING_CLONE_OVEREXPOSURE',
    qValue: 0.04,
    pAnti: 0.66,
    rationale: 'Correlated factor clone exceeded r > 0.75 cap inside trailing shock cluster.',
    active: true,
  },
  {
    antibodyId: 'ab-burst-leverage-02',
    epitopeKey: 'portfolio::rebalance::burst_leverage',
    failureType: 'PHASE2B_BURSTINESS_BREACH',
    qValue: 0.02,
    pAnti: 0.86,
    rationale: 'Pro-cyclical equity increase during Kim-Jo B_n > +0.16 defensive haircut regime.',
    active: true,
  },
  {
    antibodyId: 'ab-polytope-dutchbook-03',
    epitopeKey: 'oracle::polytope::dutch_book_leg',
    failureType: 'FRECHET_COHERENCE_VIOLATION',
    qValue: 0.03,
    pAnti: 0.82,
    rationale: 'Unhedged position violated Frechet upper bound P(A&B) <= min(P(A), P(B)).',
    active: true,
  },
  {
    antibodyId: 'ab-unfair-verifier-04',
    epitopeKey: 'compiler::verifier::hardcoded_layout',
    failureType: 'METAMORPHIC_CEP_BREACH',
    qValue: 0.01,
    pAnti: 0.91,
    rationale: 'Over-specified verifier rejected semantics-preserving perturbation T(w+).',
    active: true,
  },
];

function roundNum(val: number, digits = 6): number {
  const factor = 10 ** digits;
  return Math.round(val * factor) / factor;
}

export function logit(p: number, eps = 1e-6): number {
  const clamped = Math.max(eps, Math.min(1 - eps, p));
  return Math.log(clamped / (1 - clamped));
}

export function sigmoid(z: number): number {
  const clamped = Math.max(-40, Math.min(40, z));
  return 1 / (1 + Math.exp(-clamped));
}

export function klBernoulli(p: number, q: number, eps = 1e-9): number {
  const pf = Math.max(eps, Math.min(1 - eps, p));
  const qf = Math.max(eps, Math.min(1 - eps, q));
  if (Math.abs(pf - qf) <= 1e-12) return 0;
  const val = pf * Math.log(pf / qf) + (1 - pf) * Math.log((1 - pf) / (1 - qf));
  return Math.max(0, val);
}

export function canonicalizeEpitopeKey(raw: string): string[] {
  return raw
    .split('::')
    .map((part) => part.trim().toLowerCase())
    .filter((part) => part.length > 0);
}

function clampProb(value: number, fallback: number): number {
  if (!Number.isFinite(value)) return fallback;
  return Math.max(0.001, Math.min(0.999, value));
}

function clampUnit(value: number, fallback: number): number {
  if (!Number.isFinite(value)) return fallback;
  return Math.max(0, Math.min(1, value));
}

export function evaluateThymusPreMortem(input: PreMortemRequest = {}): PreMortemReport {
  const actionId =
    typeof input.actionId === 'string' && input.actionId.trim().length > 0
      ? input.actionId.trim().slice(0, 120)
      : 'demo-chokepoint-rebalance-01';

  const epitopeKey =
    typeof input.epitopeKey === 'string' && input.epitopeKey.trim().length > 0
      ? input.epitopeKey.trim().slice(0, 160)
      : DEFAULT_EPITOPE_KEY;

  const canonicalEpitope = canonicalizeEpitopeKey(epitopeKey);
  const canonicalJoined = canonicalEpitope.join('::');

  const pClean = clampProb(typeof input.pClean === 'number' ? input.pClean : 0.78, 0.78);
  const hasExplicitPAnti = typeof input.pAnti === 'number' && Number.isFinite(input.pAnti);
  const pAntiInput = clampProb(hasExplicitPAnti ? input.pAnti! : 0.66, 0.66);
  const hasExplicitQ = typeof input.antibodyQ === 'number' && Number.isFinite(input.antibodyQ);
  const antibodyQInput = clampUnit(hasExplicitQ ? input.antibodyQ! : 0.04, 0.04);
  const lambda =
    typeof input.lambda === 'number' && Number.isFinite(input.lambda)
      ? Math.max(0, Math.min(5, input.lambda))
      : 0.85;
  const vetoThreshold =
    typeof input.vetoThreshold === 'number' && Number.isFinite(input.vetoThreshold)
      ? Math.max(-10, Math.min(10, input.vetoThreshold))
      : 0.0;

  const witnessPass = input.cepWitnessPass !== false;
  const perturbedPass = input.cepPerturbedPass !== false;
  const nullMutantPass = input.cepNullMutantPass === true;

  const registry =
    Array.isArray(input.antibodies) && input.antibodies.length > 0
      ? input.antibodies
      : DEFAULT_THYMUS_ANTIBODIES;

  const activeMatching = registry.filter((ab) => {
    if (ab.active === false) return false;
    const abCanonical = canonicalizeEpitopeKey(ab.epitopeKey).join('::');
    return abCanonical.length > 0 && abCanonical === canonicalJoined;
  });

  const matchedAntibodies: MatchedAntibodyScore[] = activeMatching.map((ab) => {
    const qValue = hasExplicitQ ? antibodyQInput : clampUnit(ab.qValue, 0.04);
    const pAnti = hasExplicitPAnti ? pAntiInput : clampProb(ab.pAnti, 0.66);
    const fdrConfidence = clampUnit(1 - qValue, 0.96);
    const logitPAnti = Math.max(0, logit(pAnti));
    const penalty = lambda * fdrConfidence * logitPAnti;
    return {
      antibodyId: ab.antibodyId,
      epitopeKey: ab.epitopeKey,
      failureType: ab.failureType,
      qValue: roundNum(qValue, 6),
      fdrConfidence: roundNum(fdrConfidence, 6),
      pAnti: roundNum(pAnti, 6),
      logitPAnti: roundNum(logitPAnti, 6),
      penalty: roundNum(penalty, 6),
      rationale: ab.rationale,
    };
  });

  const baseLogit = logit(pClean);
  const maxAntibodyPenalty =
    matchedAntibodies.length > 0
      ? Math.max(...matchedAntibodies.map((m) => m.penalty))
      : 0;
  const sImmune = baseLogit - maxAntibodyPenalty;
  const pPostImmune = sigmoid(sImmune);
  const dKlFromFreehand =
    matchedAntibodies.length === 0 ? 0 : roundNum(klBernoulli(pPostImmune, pClean), 8);
  const dKlUnseen = 0;

  // Optional Metamorphic CEP verifier-fairness check
  let cepAudit: CepAuditReport;
  if (witnessPass && !perturbedPass) {
    cepAudit = {
      status: 'UNFAIR_TEST',
      witnessPass,
      perturbedPass,
      nullMutantPass,
      cepViolation: true,
      reason:
        'Metamorphic CEP violation: V(w+)=1 while V(T(w+))=0. Verifier quarantined as UNFAIR_TEST.',
    };
  } else if (!witnessPass) {
    cepAudit = {
      status: 'UNFAIR_TEST',
      witnessPass,
      perturbedPass,
      nullMutantPass,
      cepViolation: true,
      reason:
        'Metamorphic CEP violation: verifier rejected valid passing witness V(w+)=0. Quarantined as UNFAIR_TEST.',
    };
  } else if (nullMutantPass) {
    cepAudit = {
      status: 'REWARD_HACKABLE',
      witnessPass,
      perturbedPass,
      nullMutantPass,
      cepViolation: true,
      reason:
        'Dead-Salmon null mutant breached verifier (V(w_0)=1). Quarantined as REWARD_HACKABLE.',
    };
  } else {
    cepAudit = {
      status: 'CERTIFIED',
      witnessPass,
      perturbedPass,
      nullMutantPass,
      cepViolation: false,
      reason: 'Metamorphic CEP clean: V(w+)=1, V(T(w+))=1, and V(w_0)=0.',
    };
  }

  let verdict: PreMortemVerdict;
  let reason: string;

  if (cepAudit.cepViolation) {
    verdict = 'QUARANTINE_VERIFIER';
    reason = cepAudit.reason;
  } else if (sImmune < vetoThreshold) {
    verdict = 'VETOED_PRE_EXECUTION';
    const topAb = matchedAntibodies.reduce<MatchedAntibodyScore | null>(
      (best, curr) => (!best || curr.penalty > best.penalty ? curr : best),
      null
    );
    reason = topAb
      ? `Vetoed pre-execution: S_immune=${sImmune.toFixed(4)} < threshold ${vetoThreshold.toFixed(2)} via ${topAb.antibodyId} (${topAb.failureType}, q=${topAb.qValue.toFixed(3)}).`
      : `Vetoed pre-execution: S_immune=${sImmune.toFixed(4)} < threshold ${vetoThreshold.toFixed(2)}.`;
  } else {
    verdict = 'COMMIT_ALLOWED';
    reason =
      matchedAntibodies.length === 0
        ? `Commit allowed with zero unseen-task interference (D_KL=0.0): no active antibody matches k_struct=${canonicalJoined}, S_immune=${sImmune.toFixed(4)}.`
        : `Commit allowed (dryRun: true): S_immune=${sImmune.toFixed(4)} >= threshold ${vetoThreshold.toFixed(2)} across ${matchedAntibodies.length} matched antibody(ies).`;
  }

  const payload: PreMortemPayload = {
    engine: 'frontier-alpha-darwin-thymus-v2',
    dryRun: true,
    actionId,
    epitopeKey,
    canonicalEpitope,
    verdict,
    formula: PREMORTEM_FORMULA,
    inputs: {
      pClean: roundNum(pClean, 6),
      pAnti: roundNum(pAntiInput, 6),
      antibodyQ: roundNum(antibodyQInput, 6),
      lambda: roundNum(lambda, 4),
      vetoThreshold: roundNum(vetoThreshold, 4),
    },
    scores: {
      baseLogit: roundNum(baseLogit, 6),
      maxAntibodyPenalty: roundNum(maxAntibodyPenalty, 6),
      sImmune: roundNum(sImmune, 6),
      pPostImmune: roundNum(pPostImmune, 6),
    },
    sImmune: roundNum(sImmune, 6),
    maxAntibodyPenalty: roundNum(maxAntibodyPenalty, 6),
    dKlUnseen,
    dKlFromFreehand,
    epitopeMatched: matchedAntibodies.length > 0,
    matchedAntibodies,
    cepAudit,
    reason,
    evaluatedAt: new Date().toISOString(),
  };

  const seal = issuePreCommitSeal('premortem_verdict', payload);
  return {
    ...payload,
    seal,
  };
}
