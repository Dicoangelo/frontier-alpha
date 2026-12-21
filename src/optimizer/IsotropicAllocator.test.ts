import { describe, it, expect } from 'vitest';
import {
  analyticalLedoitWolfShrinkage,
  auditConstrainedHessianStability,
  computeEffectiveNumberOfBets,
  solveDepressedIrmvCubic,
  solveIrmvAllocation,
} from './IsotropicAllocator.js';

describe('IsotropicAllocator (IRMV arXiv:2612.26674 & Constrained Hessian arXiv:2612.30255)', () => {
  it('solves depressed IRMV cubic 2*lambda*z^3 + z - g = 0 to machine precision', () => {
    for (const [g, lam] of [
      [0.8, 0.5],
      [-1.2, 2.0],
      [0.25, 10.0],
      [3.0, 0.01],
    ]) {
      const z = solveDepressedIrmvCubic(g, lam);
      const residual = 2 * lam * z * z * z + z - g;
      expect(Math.abs(residual)).toBeLessThan(1e-12);
    }
    expect(solveDepressedIrmvCubic(0.75, 0)).toBeCloseTo(0.75, 12);
  });

  it('computes trace-accurate Ledoit-Wolf diagonal target unaffected by off-diagonals', () => {
    const diagOnly = [
      [0.04, 0.0, 0.0],
      [0.0, 0.09, 0.0],
      [0.0, 0.0, 0.16],
    ];
    const withOffDiag = [
      [0.04, 0.03, 0.02],
      [0.03, 0.09, 0.04],
      [0.02, 0.04, 0.16],
    ];

    const resA = analyticalLedoitWolfShrinkage(diagOnly, 0.25);
    const resB = analyticalLedoitWolfShrinkage(withOffDiag, 0.25);
    const expectedMeanVar = (0.04 + 0.09 + 0.16) / 3;

    expect(resA.traceMeanVariance).toBeCloseTo(expectedMeanVar, 12);
    expect(resB.traceMeanVariance).toBeCloseTo(expectedMeanVar, 12);
    expect(resB.shrunk[0][0]).toBeCloseTo(0.75 * 0.04 + 0.25 * expectedMeanVar, 12);
    expect(resB.shrunk[0][1]).toBeCloseTo(0.75 * 0.03, 12);
  });

  it('increases effective number of eigen-bets as isotropyLambda grows', () => {
    const mu = [0.0014, 0.0005, 0.0004, 0.0003];
    const sigma = [
      [0.0004, 0.00028, 0.0001, 0.00005],
      [0.00028, 0.00035, 0.00012, 0.00004],
      [0.0001, 0.00012, 0.0003, 0.00003],
      [0.00005, 0.00004, 0.00003, 0.00025],
    ];

    const mvLike = solveIrmvAllocation(mu, sigma, { isotropyLambda: 0 });
    const balanced = solveIrmvAllocation(mu, sigma, { isotropyLambda: 2.0 });
    const isotropic = solveIrmvAllocation(mu, sigma, { isotropyLambda: 25.0 });

    expect(mvLike.weights.reduce((a, b) => a + b, 0)).toBeCloseTo(1, 6);
    expect(isotropic.weights.reduce((a, b) => a + b, 0)).toBeCloseTo(1, 6);
    expect(balanced.effectiveBets).toBeGreaterThanOrEqual(mvLike.effectiveBets - 1e-6);
    expect(isotropic.effectiveBets).toBeGreaterThan(mvLike.effectiveBets);
    expect(isotropic.stability.locallyStable).toBe(true);
    expect(isotropic.stability.minConstrainedEigenvalue).toBeGreaterThan(0);
  });

  it('flags degenerate singular covariance in constrained Hessian audit', () => {
    const singularSigma = [
      [0.04, 0.04, 0.04],
      [0.04, 0.04, 0.04],
      [0.04, 0.04, 0.04],
    ];
    const stab = auditConstrainedHessianStability([0.34, 0.33, 0.33], [0.001, 0.001, 0.001], singularSigma);
    expect(stab.minConstrainedEigenvalue).toBeLessThanOrEqual(1e-10);
    expect(stab.locallyStable).toBe(false);

    const bets = computeEffectiveNumberOfBets([0.5, 0.5, 0], singularSigma);
    expect(bets.eRankBets).toBeGreaterThanOrEqual(1);
  });
});
