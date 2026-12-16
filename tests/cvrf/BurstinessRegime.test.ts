import { describe, it, expect } from 'vitest';
import {
  DEFAULT_CHOKEPOINT_BARBELL,
  closesToReturns,
  computePhase2BRegime,
  kimJoBurstiness,
} from '../../src/cvrf/BurstinessRegime.js';

describe('Phase 2B BurstinessRegime (HAR-RV + Kim-Jo B_n)', () => {
  it('kimJoBurstiness returns -1 for strictly periodic intervals and > 0 for clustered bursts', () => {
    const periodic = [5, 5, 5, 5, 5, 5, 5, 5, 5, 5];
    expect(kimJoBurstiness(periodic)).toBeCloseTo(-1, 6);

    // Tight burst clusters separated by long quiet stretches -> strongly positive B_n
    const bursty = [1, 1, 1, 1, 1, 40, 1, 1, 1, 1, 35, 1, 1, 1, 45];
    expect(kimJoBurstiness(bursty)).toBeGreaterThan(0.35);
    expect(kimJoBurstiness([1, 2])).toBe(0);
  });

  it('closesToReturns computes exact daily simple returns', () => {
    const rets = closesToReturns([100, 105, 99.75]);
    expect(rets).toHaveLength(2);
    expect(rets[0]).toBeCloseTo(0.05, 6);
    expect(rets[1]).toBeCloseTo(-0.05, 6);
  });

  it('triggers DEFENSIVE_HAIRCUT when extreme shocks cluster in recent 21 days vs calm RISK_ON', () => {
    // 220 calm daily returns (~0.4% daily moves)
    const calmSpy = Array.from({ length: 220 }, (_, i) => (i % 2 === 0 ? 0.004 : -0.0035));
    const calmReport = computePhase2BRegime(calmSpy, [], {
      volTarget: 0.22,
      bnThreshold: 0.16,
      minShockDensity: 0.14,
    });
    expect(calmReport.status).toBe('RISK_ON_VOL_MANAGED');
    expect(calmReport.grossEquityScale).toBeGreaterThanOrEqual(0.8);

    // Calibration window calm (~0.5%), then quiet gap, then clustered extreme shocks (4.5%) in final 21 days
    const stressedSpy = Array.from({ length: 220 }, (_, i) => {
      if (i < 135) return (i % 5 === 0 ? 0.011 : 0.004) * (i % 2 === 0 ? 1 : -1);
      if (i === 145 || i === 180) return -0.04;
      if (i >= 205 && i <= 217) return i % 2 === 0 ? -0.045 : 0.042;
      return 0.002;
    });
    const stressedReport = computePhase2BRegime(stressedSpy, [], {
      volTarget: 0.22,
      bnThreshold: 0.16,
      minShockDensity: 0.14,
    });
    expect(stressedReport.status).toBe('DEFENSIVE_HAIRCUT');
    expect(stressedReport.currentBurstinessBn).toBeGreaterThan(0.16);
    expect(stressedReport.shockDensity21d).toBeGreaterThanOrEqual(0.14);
    expect(stressedReport.grossEquityScale).toBeLessThan(calmReport.grossEquityScale);
    expect(stressedReport.grossEquityScale + stressedReport.defensiveReserveScale).toBeCloseTo(1, 6);
  });

  it('DEFAULT_CHOKEPOINT_BARBELL base weights sum cleanly to 1.0', () => {
    const total = DEFAULT_CHOKEPOINT_BARBELL.reduce((s, h) => s + h.baseWeight, 0);
    expect(total).toBeCloseTo(1.0, 4);
    expect(DEFAULT_CHOKEPOINT_BARBELL).toHaveLength(9);
  });
});
