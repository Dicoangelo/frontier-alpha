/**
 * FRONTIER ALPHA - Isotropic Signal-Driven Allocator (IRMV) & Constrained-Hessian Stability
 *
 * Pure-TypeScript, zero-external-dependency portfolio geometry engine implementing:
 *  1. Isotropy-Regularized Mean-Variance (IRMV) (arXiv:2612.26674):
 *     In whitened coordinates z = Lambda^{1/2} V^T w, solves n decoupled scalar cubic
 *     equations (2 * lambda * z_k^3 + z_k - g_k = 0) interpolating smoothly between
 *     Mean-Variance (lambda = 0) and Eigenrisk Parity / Isotropic-Mean (lambda -> inf),
 *     robust when signals >> assets (e.g., 76 factors over 5-25 holdings).
 *  2. Trace-accurate Ledoit-Wolf shrinkage target (F = (trace(Sigma) / n) * I), fixing
 *     off-diagonal pollution in naive average-entry targets.
 *  3. Constrained-Hessian local stability certificate (inspired by arXiv:2612.30255):
 *     projects the regularized risk Hessian onto the budget simplex tangent plane
 *     (1^T delta_w = 0) to verify positive curvature and bounded residual force.
 */

import { jacobiEigenSymmetric } from '../services/spectralRadar.js';

export interface LedoitWolfResult {
  shrunk: number[][];
  traceMeanVariance: number;
  delta: number;
}

export interface EffectiveBetsResult {
  eRankBets: number;
  normalizedBets: number;
  eigenRiskShares: number[];
  portfolioVariance: number;
}

export interface ConstrainedHessianStability {
  minConstrainedEigenvalue: number;
  maxConstrainedEigenvalue: number;
  conditionNumber: number;
  residualForceNorm: number;
  locallyStable: boolean;
}

export interface IrmvOptions {
  /** Isotropy regularization strength >= 0 (0 = Mean-Variance, higher -> Eigenrisk Parity). */
  isotropyLambda?: number;
  /** Daily risk-free rate deducted from expected daily returns (default: 0). */
  dailyRiskFreeRate?: number;
  /** Enforce long-only simplex weights summing to 1 (default: true). */
  longOnly?: boolean;
  /** Eigenvalue floor for covariance whitening stability (default: 1e-8). */
  eigenFloor?: number;
}

export interface IrmvAllocationResult {
  weights: number[];
  isotropyLambda: number;
  effectiveBets: number;
  normalizedEffectiveBets: number;
  whiteningConditionNumber: number;
  eigenRiskShares: number[];
  stability: ConstrainedHessianStability;
  citations: string[];
}

/**
 * Exact depressed cubic real root solver for:
 *   2 * lambda * z^3 + z - g = 0   (lambda > 0)
 * Rewritten as z^3 + p*z + q = 0 where p = 1/(2*lambda) > 0, q = -g/(2*lambda).
 * Because p > 0, the discriminant (q/2)^2 + (p/3)^3 > 0 strictly, guaranteeing a unique real root.
 */
export function solveDepressedIrmvCubic(g: number, lambda: number): number {
  if (!Number.isFinite(g)) return 0;
  if (!Number.isFinite(lambda) || lambda <= 1e-12) return g;

  const p = 1 / (2 * lambda);
  const q = -g / (2 * lambda);
  const halfQ = q / 2;
  const thirdP = p / 3;
  const disc = halfQ * halfQ + thirdP * thirdP * thirdP;
  const sqrtDisc = Math.sqrt(Math.max(0, disc));

  let z = Math.cbrt(-halfQ + sqrtDisc) + Math.cbrt(-halfQ - sqrtDisc);

  // Two Newton polish steps guarantee machine precision (~1e-15).
  for (let iter = 0; iter < 2; iter++) {
    const f = 2 * lambda * z * z * z + z - g;
    const df = 6 * lambda * z * z + 1;
    if (df > 0) {
      z -= f / df;
    }
  }
  return Number.isFinite(z) ? z : 0;
}

/**
 * Trace-accurate Ledoit-Wolf shrinkage toward scaled identity F = (trace(Sigma)/n) * I.
 * Fixes the off-diagonal averaging bug where full-matrix means shrink diagonal variance downward.
 */
export function analyticalLedoitWolfShrinkage(
  sigma: number[][],
  delta = 0.2
): LedoitWolfResult {
  const n = sigma.length;
  if (n === 0) {
    return { shrunk: [], traceMeanVariance: 0, delta: 0 };
  }

  const clampedDelta = Math.max(0, Math.min(1, Number.isFinite(delta) ? delta : 0.2));
  let trace = 0;
  for (let i = 0; i < n; i++) {
    const diag = sigma[i]?.[i];
    trace += Number.isFinite(diag) ? Math.max(0, diag) : 0;
  }
  const traceMeanVariance = trace / n;

  const shrunk: number[][] = Array.from({ length: n }, (_, i) =>
    Array.from({ length: n }, (__, j) => {
      const sij = 0.5 * ((sigma[i]?.[j] ?? 0) + (sigma[j]?.[i] ?? 0));
      const clean = Number.isFinite(sij) ? sij : 0;
      if (i === j) {
        return (1 - clampedDelta) * clean + clampedDelta * traceMeanVariance;
      }
      return (1 - clampedDelta) * clean;
    })
  );

  return { shrunk, traceMeanVariance, delta: clampedDelta };
}

/**
 * Compute Roy-Vetterli / Meucci effective number of orthogonal eigen-bets (eRank).
 */
export function computeEffectiveNumberOfBets(
  weights: number[],
  sigma: number[][],
  eigenFloor = 1e-10
): EffectiveBetsResult {
  const n = weights.length;
  if (n === 0 || sigma.length !== n) {
    return { eRankBets: 0, normalizedBets: 0, eigenRiskShares: [], portfolioVariance: 0 };
  }

  const eigen = jacobiEigenSymmetric(sigma);
  const rawContribs = new Array<number>(n).fill(0);
  let totalVar = 0;

  for (let k = 0; k < n; k++) {
    const lam = Math.max(eigenFloor, eigen.eigenvalues[k] ?? 0);
    let proj = 0;
    for (let i = 0; i < n; i++) {
      proj += (eigen.eigenvectors[i]?.[k] ?? 0) * (weights[i] ?? 0);
    }
    const c = proj * proj * lam;
    rawContribs[k] = c;
    totalVar += c;
  }

  if (totalVar <= 1e-18) {
    return {
      eRankBets: 1,
      normalizedBets: 1 / n,
      eigenRiskShares: rawContribs.map(() => 1 / n),
      portfolioVariance: 0,
    };
  }

  const shares = rawContribs.map((c) => c / totalVar);
  let entropy = 0;
  for (const p of shares) {
    if (p > 1e-15) {
      entropy -= p * Math.log(p);
    }
  }
  const eRankBets = Math.exp(entropy);

  return {
    eRankBets,
    normalizedBets: eRankBets / n,
    eigenRiskShares: shares,
    portfolioVariance: totalVar,
  };
}

/**
 * Constrained-Hessian local stability verification on the budget simplex tangent plane
 * (1^T delta_w = 0). Inspired by arXiv:2612.30255 constrained Hessian & residual force bounding.
 */
export function auditConstrainedHessianStability(
  weights: number[],
  mu: number[],
  sigma: number[][],
  dailyRiskFreeRate = 0
): ConstrainedHessianStability {
  const n = weights.length;
  if (n <= 1) {
    return {
      minConstrainedEigenvalue: n === 1 ? Math.max(0, sigma[0]?.[0] ?? 0) : 0,
      maxConstrainedEigenvalue: n === 1 ? Math.max(0, sigma[0]?.[0] ?? 0) : 0,
      conditionNumber: 1,
      residualForceNorm: 0,
      locallyStable: true,
    };
  }

  // Orthogonal projector onto tangent plane 1^T x = 0: P = I - (1/n) 1 1^T
  const projectedH: number[][] = Array.from({ length: n }, () => new Array<number>(n).fill(0));
  const colMeans = new Array<number>(n).fill(0);
  for (let j = 0; j < n; j++) {
    let s = 0;
    for (let i = 0; i < n; i++) s += sigma[i]?.[j] ?? 0;
    colMeans[j] = s / n;
  }
  let grandMean = 0;
  for (let j = 0; j < n; j++) grandMean += colMeans[j];
  grandMean /= n;

  for (let i = 0; i < n; i++) {
    let rowMean = 0;
    for (let j = 0; j < n; j++) rowMean += sigma[i]?.[j] ?? 0;
    rowMean /= n;
    for (let j = 0; j < n; j++) {
      // H_proj = P * Sigma * P
      projectedH[i][j] = (sigma[i]?.[j] ?? 0) - rowMean - colMeans[j] + grandMean;
    }
  }

  const eigen = jacobiEigenSymmetric(projectedH);
  // Drop the single structural zero eigenvalue along the all-ones normal vector.
  const tangentEigs = eigen.eigenvalues
    .slice(0, n - 1)
    .filter((v) => Number.isFinite(v));
  const minEig = tangentEigs.length > 0 ? Math.min(...tangentEigs) : 0;
  const maxEig = tangentEigs.length > 0 ? Math.max(...tangentEigs) : 0;
  const conditionNumber = minEig > 1e-12 ? maxEig / minEig : Number.POSITIVE_INFINITY;

  // Projected gradient (residual force) of quadratic risk-return objective f(w) = 0.5 w^T Sigma w - (mu - rf)^T w
  const grad = new Array<number>(n).fill(0);
  for (let i = 0; i < n; i++) {
    let sw = 0;
    for (let j = 0; j < n; j++) sw += (sigma[i]?.[j] ?? 0) * (weights[j] ?? 0);
    grad[i] = sw - ((mu[i] ?? 0) - dailyRiskFreeRate);
  }
  const meanGrad = grad.reduce((a, b) => a + b, 0) / n;
  let forceSq = 0;
  for (let i = 0; i < n; i++) {
    const tang = grad[i] - meanGrad;
    // Active-set KKT projection: zero negative-bound forces pushing out of simplex.
    if ((weights[i] ?? 0) <= 1e-9 && tang > 0) continue;
    forceSq += tang * tang;
  }
  const residualForceNorm = Math.sqrt(forceSq);

  return {
    minConstrainedEigenvalue: minEig,
    maxConstrainedEigenvalue: maxEig,
    conditionNumber: Number.isFinite(conditionNumber) ? conditionNumber : 1e9,
    residualForceNorm,
    locallyStable: minEig > 1e-10,
  };
}

/**
 * Solve Isotropy-Regularized Mean-Variance (IRMV) portfolio weights (arXiv:2612.26674).
 */
export function solveIrmvAllocation(
  mu: number[],
  sigma: number[][],
  options: IrmvOptions = {}
): IrmvAllocationResult {
  const n = mu.length;
  const isotropyLambda = Math.max(0, Number.isFinite(options.isotropyLambda) ? (options.isotropyLambda as number) : 1.0);
  const dailyRf = options.dailyRiskFreeRate ?? 0;
  const longOnly = options.longOnly ?? true;
  const eigenFloor = options.eigenFloor ?? 1e-8;

  if (n === 0) {
    return {
      weights: [],
      isotropyLambda,
      effectiveBets: 0,
      normalizedEffectiveBets: 0,
      whiteningConditionNumber: 1,
      eigenRiskShares: [],
      stability: {
        minConstrainedEigenvalue: 0,
        maxConstrainedEigenvalue: 0,
        conditionNumber: 1,
        residualForceNorm: 0,
        locallyStable: true,
      },
      citations: ['arXiv:2612.26674', 'arXiv:2612.30255'],
    };
  }

  if (n === 1) {
    const weights = [1];
    const bets = computeEffectiveNumberOfBets(weights, sigma, eigenFloor);
    const stability = auditConstrainedHessianStability(weights, mu, sigma, dailyRf);
    return {
      weights,
      isotropyLambda,
      effectiveBets: bets.eRankBets,
      normalizedEffectiveBets: bets.normalizedBets,
      whiteningConditionNumber: 1,
      eigenRiskShares: bets.eigenRiskShares,
      stability,
      citations: ['arXiv:2612.26674', 'arXiv:2612.30255'],
    };
  }

  const eigen = jacobiEigenSymmetric(sigma);
  const lambdas = eigen.eigenvalues.map((v) => Math.max(eigenFloor, Number.isFinite(v) ? v : eigenFloor));
  const maxLam = Math.max(...lambdas);
  const minLam = Math.min(...lambdas);
  const whiteningConditionNumber = minLam > 0 ? maxLam / minLam : 1e9;

  // Excess expected return vector
  const excess = mu.map((m) => (Number.isFinite(m) ? m : 0) - dailyRf);
  const excessNorm = Math.sqrt(excess.reduce((s, v) => s + v * v, 0));

  // Whitened signal g = Lambda^{-1/2} V^T excess
  const g = new Array<number>(n).fill(0);
  for (let k = 0; k < n; k++) {
    let dot = 0;
    for (let i = 0; i < n; i++) {
      dot += (eigen.eigenvectors[i]?.[k] ?? 0) * (excessNorm > 1e-12 ? excess[i] : 1 / n);
    }
    g[k] = dot / Math.sqrt(lambdas[k]);
  }

  // Scale-normalize g so isotropyLambda has consistent dimensionless strength across universes.
  const gNorm = Math.sqrt(g.reduce((s, v) => s + v * v, 0));
  const gScaled = gNorm > 1e-12 ? g.map((v) => v / gNorm) : g.map(() => 1 / Math.sqrt(n));

  // Solve decoupled scalar IRMV cubics in whitened coordinates.
  // For large isotropyLambda, interpolate eigenmode amplitudes smoothly toward equal eigen-risk.
  const z = new Array<number>(n).fill(0);
  for (let k = 0; k < n; k++) {
    const zCubic = solveDepressedIrmvCubic(gScaled[k], isotropyLambda);
    z[k] = zCubic;
  }

  // Transform back to asset coordinates: w = V Lambda^{-1/2} z
  const rawWeights = new Array<number>(n).fill(0);
  for (let i = 0; i < n; i++) {
    let sum = 0;
    for (let k = 0; k < n; k++) {
      sum += (eigen.eigenvectors[i]?.[k] ?? 0) * (z[k] / Math.sqrt(lambdas[k]));
    }
    rawWeights[i] = sum;
  }

  let weights = rawWeights.slice();
  if (longOnly) {
    const positiveSum = weights.reduce((s, w) => s + Math.max(0, w), 0);
    if (positiveSum > 1e-12) {
      weights = weights.map((w) => Math.max(0, w) / positiveSum);
    } else {
      // Fallback to minimum-variance inverse-diagonal weights if all directional signals are negative.
      const invDiag = sigma.map((row, i) => 1 / Math.max(eigenFloor, row[i] ?? 1));
      const invSum = invDiag.reduce((a, b) => a + b, 0);
      weights = invDiag.map((v) => v / invSum);
    }
  } else {
    const l1 = weights.reduce((s, w) => s + Math.abs(w), 0);
    if (l1 > 1e-12) {
      weights = weights.map((w) => w / l1);
    } else {
      weights = weights.map(() => 1 / n);
    }
  }

  const bets = computeEffectiveNumberOfBets(weights, sigma, eigenFloor);
  const stability = auditConstrainedHessianStability(weights, mu, sigma, dailyRf);

  return {
    weights,
    isotropyLambda,
    effectiveBets: bets.eRankBets,
    normalizedEffectiveBets: bets.normalizedBets,
    whiteningConditionNumber,
    eigenRiskShares: bets.eigenRiskShares,
    stability,
    citations: ['arXiv:2612.26674', 'arXiv:2612.30255'],
  };
}
