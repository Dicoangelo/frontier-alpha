import { describe, it, expect } from 'vitest';
import {
  classifyPhaseJepaModelingRegime,
  computeFbpaGaps,
  decomposeFactorsViaLexiconOT,
  solveBalancedSinkhornTransport,
} from './LexiconAnchorTransport.js';
import type { FactorExposure } from '../types/index.js';

describe('LexiconAnchorTransport (LEXICON 2612.23417, PhaseJEPA 2612.26644, FBPA 2612.19943)', () => {
  it('converges Sinkhorn Balanced Optimal Transport marginals within 1e-6', () => {
    const cost = [
      [0.1, 1.0, 1.0],
      [1.0, 0.1, 1.0],
      [1.0, 1.0, 0.1],
      [0.2, 0.8, 1.0],
    ];
    const a = [0.25, 0.25, 0.25, 0.25];
    const b = [0.4, 0.3, 0.3];

    const ot = solveBalancedSinkhornTransport(cost, a, b, 0.2, 100, 1e-7);
    expect(ot.maxMarginalError).toBeLessThan(1e-6);
  });

  it('conserves exact additive systematic score across anchors (<1e-9 error)', () => {
    const exposures: FactorExposure[] = [
      { factor: 'momentum_12m', exposure: 1.2, tStat: 3.1, confidence: 0.9, contribution: 0.042 },
      { factor: 'value_pe', exposure: -0.4, tStat: -1.4, confidence: 0.7, contribution: -0.011 },
      { factor: 'quality_roe', exposure: 0.8, tStat: 2.5, confidence: 0.85, contribution: 0.028 },
      { factor: 'volatility_30d', exposure: -0.3, tStat: -1.2, confidence: 0.65, contribution: 0.009 },
      { factor: 'macro_credit', exposure: 0.2, tStat: 0.9, confidence: 0.5, contribution: -0.004 },
    ];

    const dec = decomposeFactorsViaLexiconOT(exposures, undefined, 0.007);
    const expectedTotal = 0.042 - 0.011 + 0.028 + 0.009 - 0.004 + 0.007;

    expect(dec.totalSystematicScore).toBeCloseTo(expectedTotal, 10);
    expect(dec.conservationError).toBeLessThan(1e-9);
    expect(dec.anchors.length).toBe(5);
    const momAnchor = dec.anchors.find((a) => a.anchorId === 'anchor_trend_momentum')!;
    expect(momAnchor.topFactors).toContain('momentum_12m');
  });

  it('classifies PhaseJEPA modeling regime by normalized effective rank and computes FBPA gaps', () => {
    expect(classifyPhaseJepaModelingRegime(0.20)).toBe('PREFER_LINEAR_ANCHOR');
    expect(classifyPhaseJepaModelingRegime(0.50)).toBe('HYBRID_REGULARIZED');
    expect(classifyPhaseJepaModelingRegime(0.82)).toBe('ALLOW_NONLINEAR_MODEL');

    const hype = computeFbpaGaps(0.35, 0.80, 0.75);
    expect(hype.actionPosture).toBe('HYPE_CHASING_CAUTION');
    expect(hype.hypeGap).toBeCloseTo(0.45, 6);

    const edge = computeFbpaGaps(0.75, 0.50, 0.45);
    expect(edge.actionPosture).toBe('UNDERPRICED_FACT_EDGE');
    expect(edge.mispricingGap).toBeCloseTo(0.30, 6);
  });
});
