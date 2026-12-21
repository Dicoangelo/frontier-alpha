/**
 * FRONTIER ALPHA - LEXICON Single-Path Anchored Factor Transport & FBPA Gap Engine
 *
 * Pure-TypeScript, zero-external-dependency interpretable factor module implementing:
 *  1. LEXICON (arXiv:2612.23417, Kim et al., Dec 2026):
 *     Prediction and explanation share ONE computation path. Maps Frontier Alpha's
 *     quantitative factors onto a frozen canonical dictionary of atomic natural-language
 *     financial anchors via Sinkhorn-Knopp Balanced Optimal Transport so every systematic
 *     score decomposes exactly into additive anchor contributions plus bounded residual.
 *  2. FBPA Fact-Belief-Price Decoupling (arXiv:2612.19943, Shen et al., Dec 2026):
 *     Aligns grounded corroboration probability (Fact), crowd consensus (Belief), and
 *     market-implied expectation (Price) onto [0, 1] to expose hype vs mispricing gaps.
 *  3. PhaseJEPA Effective-Rank Model-Selection Switch (arXiv:2612.26644, Dec 2026):
 *     Classifies whether current spectral effective rank favors linear anchors vs
 *     nonlinear models based on the empirical rank law (r = -0.68).
 */

import type { FactorExposure } from '../types/index.js';

export interface CanonicalFinancialAnchor {
  id: string;
  label: string;
  proposition: string;
  keywords: string[];
}

export const FROZEN_LEXICON_ANCHORS: ReadonlyArray<CanonicalFinancialAnchor> = [
  {
    id: 'anchor_cashflow_quality',
    label: 'Cash-Flow Quality & Profitability',
    proposition: 'Firm generates durable free cash flow and high return on invested capital.',
    keywords: ['quality', 'roe', 'roa', 'profit', 'margin', 'fcf', 'cash', 'earnings_quality', 'accrual', 'leverage'],
  },
  {
    id: 'anchor_trend_momentum',
    label: 'Cross-Sectional Price & Earnings Momentum',
    proposition: 'Asset exhibits persistent medium-term trend continuation and positive revisions.',
    keywords: ['momentum', 'trend', 'rsi', 'macd', 'breakout', 'revision', 'surprise', 'growth'],
  },
  {
    id: 'anchor_valuation_anchor',
    label: 'Fundamental Valuation Cushion',
    proposition: 'Asset trades at a discount relative to book, earnings, or enterprise cash flow.',
    keywords: ['value', 'pe', 'pb', 'ev', 'yield', 'dividend', 'book', 'cheap', 'mean_reversion'],
  },
  {
    id: 'anchor_volatility_tail',
    label: 'Volatility Compression & Tail Stability',
    proposition: 'Return dispersion and downside beta remain contained relative to market shocks.',
    keywords: ['vol', 'beta', 'drawdown', 'skew', 'kurtosis', 'idio', 'downside', 'tail', 'liquidity'],
  },
  {
    id: 'anchor_macro_crowding',
    label: 'Macro Regime & Sentiment Positioning',
    proposition: 'Exposure reflects macro rate/inflation sensitivity and institutional crowding.',
    keywords: ['macro', 'rate', 'inflation', 'credit', 'sentiment', 'sector', 'size', 'smb', 'hml', 'market'],
  },
];

export interface LexiconAnchorContribution {
  anchorId: string;
  label: string;
  proposition: string;
  transportMass: number;
  contribution: number;
  topFactors: string[];
}

export interface LexiconDecompositionResult {
  totalSystematicScore: number;
  anchorContributionSum: number;
  idiosyncraticResidual: number;
  conservationError: number;
  sinkhornIterations: number;
  sinkhornMaxMarginalError: number;
  anchors: LexiconAnchorContribution[];
  citations: string[];
}

export type PhaseJepaModelingRegime =
  | 'PREFER_LINEAR_ANCHOR'
  | 'HYBRID_REGULARIZED'
  | 'ALLOW_NONLINEAR_MODEL';

export interface FbpaGapReport {
  factProb: number;
  crowdBeliefProb: number;
  marketImpliedProb: number;
  /** Positive hypeGap = crowd belief exceeds corroborated fact (chasing risk). */
  hypeGap: number;
  /** Positive mispricingGap = corroborated fact exceeds market-implied expectation (underpriced). */
  mispricingGap: number;
  /** Dislocation between crowd narrative and market pricing. */
  crowdPriceDislocation: number;
  actionPosture: 'UNDERPRICED_FACT_EDGE' | 'HYPE_CHASING_CAUTION' | 'PRICED_IN_HOLD';
  citations: string[];
}

/**
 * Pure-TS Sinkhorn-Knopp Balanced Optimal Transport solver over cost matrix C (m x k).
 * Finds doubly-balanced coupling P >= 0 with row sums = a and col sums = b.
 */
export function solveBalancedSinkhornTransport(
  costMatrix: number[][],
  rowMarginals: number[],
  colMarginals: number[],
  epsilon = 0.25,
  maxIterations = 80,
  tolerance = 1e-7
): { plan: number[][]; iterations: number; maxMarginalError: number } {
  const m = costMatrix.length;
  const k = costMatrix[0]?.length ?? 0;
  if (m === 0 || k === 0) {
    return { plan: [], iterations: 0, maxMarginalError: 0 };
  }

  const eps = Math.max(0.02, epsilon);
  const kernel: number[][] = costMatrix.map((row) =>
    row.map((c) => Math.exp(-Math.max(0, c) / eps))
  );

  const u = new Array<number>(m).fill(1 / m);
  const v = new Array<number>(k).fill(1 / k);
  let iterations = 0;
  let maxErr = 1;

  for (let iter = 0; iter < maxIterations; iter++) {
    iterations = iter + 1;
    // Update u_i = a_i / (K v)_i
    for (let i = 0; i < m; i++) {
      let kv = 0;
      for (let j = 0; j < k; j++) kv += kernel[i][j] * v[j];
      u[i] = rowMarginals[i] / Math.max(1e-15, kv);
    }
    // Update v_j = b_j / (K^T u)_j
    for (let j = 0; j < k; j++) {
      let ktu = 0;
      for (let i = 0; i < m; i++) ktu += kernel[i][j] * u[i];
      v[j] = colMarginals[j] / Math.max(1e-15, ktu);
    }

    // Check marginal convergence
    maxErr = 0;
    for (let i = 0; i < m; i++) {
      let rowSum = 0;
      for (let j = 0; j < k; j++) rowSum += u[i] * kernel[i][j] * v[j];
      maxErr = Math.max(maxErr, Math.abs(rowSum - rowMarginals[i]));
    }
    for (let j = 0; j < k; j++) {
      let colSum = 0;
      for (let i = 0; i < m; i++) colSum += u[i] * kernel[i][j] * v[j];
      maxErr = Math.max(maxErr, Math.abs(colSum - colMarginals[j]));
    }
    if (maxErr <= tolerance) break;
  }

  const plan: number[][] = Array.from({ length: m }, (_, i) =>
    Array.from({ length: k }, (__, j) => u[i] * kernel[i][j] * v[j])
  );

  return { plan, iterations, maxMarginalError: maxErr };
}

function factorAnchorAffinityCost(factorName: string, anchor: CanonicalFinancialAnchor): number {
  const lower = factorName.toLowerCase();
  for (const kw of anchor.keywords) {
    if (lower.includes(kw)) return 0.1; // Strong semantic match -> low transport cost
  }
  return 1.0; // Non-matching anchor -> high transport cost
}

/**
 * Decomposes quantitative factor exposures into exact additive anchor contributions
 * via Sinkhorn Balanced Optimal Transport (arXiv:2612.23417).
 */
export function decomposeFactorsViaLexiconOT(
  exposures: FactorExposure[],
  anchors: ReadonlyArray<CanonicalFinancialAnchor> = FROZEN_LEXICON_ANCHORS,
  idiosyncraticAlpha = 0
): LexiconDecompositionResult {
  const valid = (exposures || []).filter(
    (e) => Number.isFinite(e.contribution) && Number.isFinite(e.exposure)
  );
  const m = valid.length;
  const k = anchors.length;

  if (m === 0 || k === 0) {
    return {
      totalSystematicScore: idiosyncraticAlpha,
      anchorContributionSum: 0,
      idiosyncraticResidual: idiosyncraticAlpha,
      conservationError: 0,
      sinkhornIterations: 0,
      sinkhornMaxMarginalError: 0,
      anchors: anchors.map((a) => ({
        anchorId: a.id,
        label: a.label,
        proposition: a.proposition,
        transportMass: 0,
        contribution: 0,
        topFactors: [],
      })),
      citations: ['arXiv:2612.23417'],
    };
  }

  // Row marginals proportional to |contribution| (or uniform if all zero)
  const absContribs = valid.map((e) => Math.abs(e.contribution));
  const absSum = absContribs.reduce((a, b) => a + b, 0);
  const rowMarginals =
    absSum > 1e-12 ? absContribs.map((v) => v / absSum) : valid.map(() => 1 / m);

  // Target balanced anchor marginals: soft-weighted toward matched factors to prevent empty-bucket distortion
  const costMatrix = valid.map((f) =>
    anchors.map((anchor) => factorAnchorAffinityCost(f.factor, anchor))
  );
  const rawColAffinity = anchors.map((_, j) => {
    let s = 0.05; // Small uniform floor keeps OT balanced
    for (let i = 0; i < m; i++) {
      if (costMatrix[i][j] < 0.5) s += rowMarginals[i];
    }
    return s;
  });
  const colSum = rawColAffinity.reduce((a, b) => a + b, 0);
  const colMarginals = rawColAffinity.map((v) => v / colSum);

  const ot = solveBalancedSinkhornTransport(costMatrix, rowMarginals, colMarginals);

  // Exact mass-conserving conditional distribution P(anchor j | factor i) = P_{ij} / sum_l P_{il}
  const anchorSums = new Array<number>(k).fill(0);
  const anchorMass = new Array<number>(k).fill(0);
  const factorByAnchor: Array<Array<{ name: string; mag: number }>> = Array.from(
    { length: k },
    () => []
  );

  for (let i = 0; i < m; i++) {
    const rowTotal = Math.max(1e-15, ot.plan[i].reduce((a, b) => a + b, 0));
    const contrib = valid[i].contribution;
    for (let j = 0; j < k; j++) {
      const share = ot.plan[i][j] / rowTotal;
      const alloc = contrib * share;
      anchorSums[j] += alloc;
      anchorMass[j] += ot.plan[i][j];
      if (share >= 0.15) {
        factorByAnchor[j].push({ name: valid[i].factor, mag: Math.abs(alloc) });
      }
    }
  }

  const anchorContributionSum = anchorSums.reduce((a, b) => a + b, 0);
  const rawFactorSum = valid.reduce((a, b) => a + b.contribution, 0);
  const totalSystematicScore = rawFactorSum + idiosyncraticAlpha;
  const conservationError = Math.abs(anchorContributionSum + idiosyncraticAlpha - totalSystematicScore);

  return {
    totalSystematicScore,
    anchorContributionSum,
    idiosyncraticResidual: idiosyncraticAlpha,
    conservationError,
    sinkhornIterations: ot.iterations,
    sinkhornMaxMarginalError: ot.maxMarginalError,
    anchors: anchors.map((anchor, j) => ({
      anchorId: anchor.id,
      label: anchor.label,
      proposition: anchor.proposition,
      transportMass: anchorMass[j],
      contribution: anchorSums[j],
      topFactors: factorByAnchor[j]
        .sort((a, b) => b.mag - a.mag)
        .slice(0, 3)
        .map((x) => x.name),
    })),
    citations: ['arXiv:2612.23417'],
  };
}

/**
 * Classifies linear-vs-nonlinear modeling regime from normalized effective rank (arXiv:2612.26644).
 * Low normalized eRank signals ambient stochasticity where linear baselines win (r = -0.68).
 */
export function classifyPhaseJepaModelingRegime(
  normalizedEffectiveDim: number
): PhaseJepaModelingRegime {
  const norm = Math.max(0, Math.min(1, Number.isFinite(normalizedEffectiveDim) ? normalizedEffectiveDim : 0));
  if (norm < 0.35) return 'PREFER_LINEAR_ANCHOR';
  if (norm < 0.65) return 'HYBRID_REGULARIZED';
  return 'ALLOW_NONLINEAR_MODEL';
}

/**
 * Decouples Fact corroboration, Crowd Belief, and Market-Implied Price (FBPA, arXiv:2612.19943).
 */
export function computeFbpaGaps(
  factProb: number,
  crowdBeliefProb: number,
  marketImpliedProb: number,
  edgeThreshold = 0.08
): FbpaGapReport {
  const clamp01 = (v: number) => Math.max(0, Math.min(1, Number.isFinite(v) ? v : 0.5));
  const f = clamp01(factProb);
  const b = clamp01(crowdBeliefProb);
  const p = clamp01(marketImpliedProb);

  const hypeGap = b - f;
  const mispricingGap = f - p;
  const crowdPriceDislocation = b - p;

  let actionPosture: FbpaGapReport['actionPosture'];
  if (hypeGap >= edgeThreshold && mispricingGap <= 0) {
    actionPosture = 'HYPE_CHASING_CAUTION';
  } else if (mispricingGap >= edgeThreshold && hypeGap < edgeThreshold) {
    actionPosture = 'UNDERPRICED_FACT_EDGE';
  } else {
    actionPosture = 'PRICED_IN_HOLD';
  }

  return {
    factProb: f,
    crowdBeliefProb: b,
    marketImpliedProb: p,
    hypeGap,
    mispricingGap,
    crowdPriceDislocation,
    actionPosture,
    citations: ['arXiv:2612.19943'],
  };
}
