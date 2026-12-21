import { describe, it, expect } from 'vitest';
import {
  buildDeltaVegaNullProjector,
  computeFnugOptionHedge,
} from './FactorNeutralHedgeGate.js';
import { forensicSeal } from '../forensics/ForensicSeal.js';

describe('FactorNeutralHedgeGate (FNUG arXiv:2612.30542)', () => {
  it('enforces exact delta-vega null-space orthogonality across 27 synthetic option chains', () => {
    for (let seed = 0; seed < 27; seed++) {
      const instruments = [
        { id: 'ATM_C', delta: 0.52 + (seed % 3) * 0.02, vega: 0.18, spreadCost: 0.02, proposedAdjustment: 0.6 },
        { id: 'OTM_C', delta: 0.28, vega: 0.14 + (seed % 4) * 0.01, spreadCost: 0.015, proposedAdjustment: -0.4 },
        { id: 'ATM_P', delta: -0.48, vega: 0.17, spreadCost: 0.02, proposedAdjustment: 0.35 },
        { id: 'OTM_P', delta: -0.22, vega: 0.12, spreadCost: 0.01, proposedAdjustment: -0.5 },
        { id: 'FAR_C', delta: 0.12, vega: 0.09, spreadCost: 0.01, proposedAdjustment: 0.25 },
      ];

      const report = computeFnugOptionHedge({
        symbol: 'SPX',
        targetDelta: -0.5,
        targetVega: -0.2,
        instruments,
        trustGate: 0.75,
        maxAdjustmentNorm: 0.4,
      });

      expect(report.nullSpaceDimension).toBe(3);
      expect(report.greeksVerification.deltaDriftFromAnchor).toBeLessThan(1e-9);
      expect(report.greeksVerification.vegaDriftFromAnchor).toBeLessThan(1e-9);
      expect(report.greeksVerification.factorNeutralVerified).toBe(true);
      expect(report.ordersPlaced).toBe(0);
    }
  });

  it('produces idempotent null-space projector and valid Ed25519 seal', () => {
    const { pNull, rank, nullity } = buildDeltaVegaNullProjector(
      [0.5, 0.25, -0.5, -0.25],
      [0.2, 0.15, 0.2, 0.1]
    );
    expect(rank).toBe(2);
    expect(nullity).toBe(2);
    // Verify P_null^2 === P_null
    for (let i = 0; i < 4; i++) {
      for (let j = 0; j < 4; j++) {
        let sq = 0;
        for (let k = 0; k < 4; k++) sq += pNull[i][k] * pNull[k][j];
        expect(sq).toBeCloseTo(pNull[i][j], 8);
      }
    }

    const report = computeFnugOptionHedge({
      symbol: 'NVDA',
      targetDelta: 0.4,
      targetVega: 0.15,
      instruments: [
        { id: 'C1', delta: 0.5, vega: 0.2, proposedAdjustment: 0.3 },
        { id: 'C2', delta: 0.3, vega: 0.15, proposedAdjustment: -0.2 },
        { id: 'P1', delta: -0.45, vega: 0.18, proposedAdjustment: 0.4 },
      ],
    });
    const { seal, ...subject } = report;
    expect(forensicSeal.verify(seal, subject).valid).toBe(true);
  });
});
