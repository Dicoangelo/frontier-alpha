import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import {
  RN_KERNEL_SCHEMA_VERSION,
  RnKernelValidationError,
  getRnKernelDemoSnapshot,
  runRnKernelAudit,
} from '../../src/cvrf/RangeNullspaceKernel.js';
import { forensicSeal } from '../../src/forensics/ForensicSeal.js';

describe('RangeNullspaceKernel (rn_kernel.report.v0.1)', () => {
  it('computes single_sensor_nullspace with exact rank-2 nullity, PSD W2, and orthogonal recommendation', () => {
    const snap = getRnKernelDemoSnapshot('single_sensor_nullspace');
    expect(snap.schemaVersion).toBe(RN_KERNEL_SCHEMA_VERSION);
    expect(snap.scenarioId).toBe('single_sensor_nullspace');
    expect(snap.dryRun).toBe(true);
    expect(snap.paperTradingOnly).toBe(true);
    expect(snap.ordersPlaced).toBe(0);
    expect(snap.provesByteCommitmentOnly).toBe(true);
    expect(snap.pqcReservedAlg).toBe('ML-DSA-65');

    expect(snap.rank).toBe(2);
    expect(snap.nullity).toBe(2);
    expect(snap.eer).toBeCloseTo(0.5, 6);
    expect(snap.pfr).toBeCloseTo(0.5, 6);
    expect(snap.eer + snap.pfr).toBe(1);
    expect(snap.conditionNumber).toBeCloseTo(1, 4);
    expect(snap.psdW2).toBeGreaterThan(2.0);
    expect(snap.anomalyAnchor.triggered).toBe(false);
    expect(snap.anomalyAnchor.antiPriorHealingLocked).toBe(false);
    expect(snap.actionVerdict).toBe('QUARANTINE_NULLSPACE');

    expect(snap.projectorDiagnostics.idempotenceErrorMeas).toBeLessThan(1e-8);
    expect(snap.projectorDiagnostics.orthogonalityError).toBeLessThan(1e-8);

    expect(snap.hideableCount).toBe(2);
    expect(snap.evidencedCount).toBe(2);
    const latent = snap.hideabilityScores.find((h) => h.id === 'latent_x2');
    expect(latent?.classification).toBe('HIDEABLE_IN_NULLSPACE');
    expect(latent?.rho).toBe(0);

    expect(snap.nextOrthogonalSensor?.id).toBe('sensor_b_orthogonal');
    expect(snap.nextOrthogonalSensor?.projectedRankGain).toBe(2);
    expect(snap.nextOrthogonalSensor?.deltaLogdet).toBeGreaterThan(5.0);
    expect(snap.candidateRankings[0].gainPerUsd).toBeGreaterThan(
      snap.candidateRankings[1].gainPerUsd
    );

    expect(snap.scenarios).toHaveLength(4);
    const { seal, ...subject } = snap;
    expect(forensicSeal.verify(seal, subject).valid).toBe(true);
  });

  it('collapses rank-2 + rank-2 into exact full rank-4 intersection (ALLOW)', () => {
    const single = getRnKernelDemoSnapshot('single_sensor_nullspace');
    const joint = getRnKernelDemoSnapshot('joint_nullspace_collapse');

    expect(joint.sensorRanks).toHaveLength(2);
    expect(joint.sensorRanks[0].rank).toBe(2);
    expect(joint.sensorRanks[1].rank).toBe(2);
    expect(joint.rank).toBe(4);
    expect(joint.nullity).toBe(0);
    expect(joint.eer).toBe(1);
    expect(joint.pfr).toBe(0);
    expect(joint.eer + joint.pfr).toBe(1);
    expect(joint.conditionNumber).toBeCloseTo(1, 4);
    expect(joint.dfs).toBeCloseTo((4 * 16) / 17, 4);
    expect(joint.bayesianPrecisionShare).toBeCloseTo(16 / 17, 4);
    expect(joint.psdW2).toBeLessThan(single.psdW2 / 10);
    expect(joint.hideableCount).toBe(0);
    expect(joint.evidencedCount).toBe(4);
    expect(joint.anomalyAnchor.triggered).toBe(false);
    expect(joint.actionVerdict).toBe('ALLOW');
  });

  it('locks anti-prior-healing and emits ESCALATE_ANOMALY on contradictory observations', () => {
    const anom = getRnKernelDemoSnapshot('prior_healing_anomaly');
    expect(anom.anomalyAnchor.hasObservations).toBe(true);
    expect(anom.anomalyAnchor.triggered).toBe(true);
    expect(anom.anomalyAnchor.antiPriorHealingLocked).toBe(true);
    expect(anom.chi2Red).toBeGreaterThan(2.5);
    expect(anom.anomalyAnchor.maxAbsZ).toBeGreaterThanOrEqual(3.0);
    expect(anom.anomalyAnchor.flaggedIndices.length).toBeGreaterThanOrEqual(2);
    expect(anom.actionVerdict).toBe('ESCALATE_ANOMALY');
  });

  it('models L2->L3 orderbook nullspace and recommends L3 MBO + Trade Tape', () => {
    const l2 = getRnKernelDemoSnapshot('l2_orderbook_nullspace');
    expect(l2.dimensions.stateDim).toBe(6);
    expect(l2.rank).toBe(3);
    expect(l2.nullity).toBe(3);
    expect(l2.eer).toBe(0.5);
    expect(l2.pfr).toBe(0.5);
    expect(l2.eer + l2.pfr).toBe(1);
    expect(l2.actionVerdict).toBe('QUARANTINE_NULLSPACE');

    const byId = new Map(l2.hideabilityScores.map((h) => [h.id, h]));
    expect(byId.get('mid_edge_bps')?.classification).toBe('EVIDENCED');
    expect(byId.get('spread_bps')?.classification).toBe('EVIDENCED');
    expect(byId.get('l2_depth_imbalance')?.classification).toBe('EVIDENCED');
    expect(byId.get('queue_position')?.classification).toBe('HIDEABLE_IN_NULLSPACE');
    expect(byId.get('metaorder_flow')?.classification).toBe('HIDEABLE_IN_NULLSPACE');
    expect(byId.get('iceberg_refill_rate')?.classification).toBe('HIDEABLE_IN_NULLSPACE');

    expect(l2.nextOrthogonalSensor?.id).toBe('l3_mbo_trade_tape');
    expect(l2.nextOrthogonalSensor?.nullspaceOverlap).toBeCloseTo(1, 3);
    expect(l2.nextOrthogonalSensor?.projectedRankGain).toBe(3);
    const cloneRank = l2.candidateRankings.find((c) => c.id === 'l2_top10_clone');
    expect(cloneRank?.nullspaceOverlap).toBe(0);
    expect(cloneRank?.projectedRankGain).toBe(0);
  });

  it('classifies weakly observable hypotheses (0.15 <= rho < 0.45) and handles probeVector EER+PFR===1', () => {
    const report = runRnKernelAudit({
      stateDim: 3,
      sensors: [
        {
          id: 's1',
          jacobian: [[1, 0, 0]],
          noiseStd: 0.5,
        },
      ],
      probeVector: [1, 2, 0],
      hypotheses: [
        { id: 'hidden', vector: [0, 1, 0] },
        { id: 'weak', vector: [1, Math.sqrt(3), 0] }, // rho = 1/4 = 0.25
        { id: 'strong', vector: [1, 0, 0] },
      ],
    });

    expect(report.eerMode).toBe('probe_direction');
    expect(report.eer).toBeCloseTo(0.2, 6);
    expect(report.pfr).toBeCloseTo(0.8, 6);
    expect(report.eer + report.pfr).toBe(1);

    const byId = new Map(report.hideabilityScores.map((h) => [h.id, h]));
    expect(byId.get('hidden')?.classification).toBe('HIDEABLE_IN_NULLSPACE');
    expect(byId.get('weak')?.rho).toBeCloseTo(0.25, 5);
    expect(byId.get('weak')?.classification).toBe('WEAKLY_OBSERVABLE');
    expect(byId.get('strong')?.classification).toBe('EVIDENCED');

    const { seal, ...subject } = report;
    expect(forensicSeal.verify(seal, subject).valid).toBe(true);
  });

  it('enforces strict input validation bounds', () => {
    expect(() => runRnKernelAudit({})).toThrow(RnKernelValidationError);
    expect(() => runRnKernelAudit({ scenarioId: 'nonexistent' })).toThrow(RnKernelValidationError);
    expect(() =>
      runRnKernelAudit({
        stateDim: 17,
        sensors: [{ id: 's', jacobian: [new Array(17).fill(1)] }],
      })
    ).toThrow(RnKernelValidationError);
    expect(() =>
      runRnKernelAudit({
        stateDim: 2,
        sensors: Array.from({ length: 9 }, (_, i) => ({
          id: `s${i}`,
          jacobian: [[1, 0]],
        })),
      })
    ).toThrow(RnKernelValidationError);
    expect(() =>
      runRnKernelAudit({
        stateDim: 2,
        sensors: [{ id: 's', jacobian: [[1, 0]] }],
        candidates: Array.from({ length: 9 }, (_, i) => ({
          id: `c${i}`,
          jacobian: [[0, 1]],
          costUsd: 100,
        })),
      })
    ).toThrow(RnKernelValidationError);
    expect(() =>
      runRnKernelAudit({
        stateDim: 2,
        sensors: [{ id: 's', jacobian: [[Number.NaN, 0]] }],
      })
    ).toThrow(RnKernelValidationError);
    expect(() =>
      runRnKernelAudit({
        stateDim: 2,
        sensors: [{ id: 's', jacobian: [[1, 0, 0]] }],
      })
    ).toThrow(RnKernelValidationError);
    expect(() =>
      runRnKernelAudit({
        stateDim: 2,
        sensors: [{ id: 's', jacobian: [[1, 0]], noiseStd: 0 }],
      })
    ).toThrow(RnKernelValidationError);
    expect(() =>
      runRnKernelAudit({
        stateDim: 2,
        sensors: [{ id: 's', jacobian: [[1, 0]] }],
        candidates: [{ id: 'c', jacobian: [[0, 1]], costUsd: -5 }],
      })
    ).toThrow(RnKernelValidationError);
    expect(() =>
      runRnKernelAudit({
        stateDim: 2,
        sensors: [{ id: 's', jacobian: [[1, 0]] }],
        priorPrecision: [
          [1, 2],
          [2, 1],
        ], // indefinite
      })
    ).toThrow(RnKernelValidationError);
  });

  it('contains zero em dashes or en dashes in kernel source', () => {
    const src = readFileSync(
      resolve(process.cwd(), 'src/cvrf/RangeNullspaceKernel.ts'),
      'utf-8'
    );
    expect(src).not.toContain('\u2014');
    expect(src).not.toContain('\u2013');
  });
});
