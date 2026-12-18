import { describe, it, expect } from 'vitest';
import {
  AnchorDriftGuard,
  CompactionLivelockGuard,
  ConstraintRankAuditor,
  MissionFileGate,
  SVDCollapseSensor,
  getTomographyDemoSnapshot,
  jacobiSymmetricEigenvalues,
  runSilentCollapseTomography,
} from '../../src/cvrf/SilentCollapseTomography.js';
import { forensicSeal } from '../../src/forensics/ForensicSeal.js';

describe('Darwin-Immune v3.0 Silent Collapse Tomography Engine', () => {
  it('jacobiSymmetricEigenvalues computes exact eigenvalues for diagonal and rotated symmetric matrices', () => {
    const diag = [
      [5, 0, 0],
      [0, 2, 0],
      [0, 0, 1],
    ];
    const eigsDiag = jacobiSymmetricEigenvalues(diag);
    expect(eigsDiag[0]).toBeCloseTo(5, 8);
    expect(eigsDiag[1]).toBeCloseTo(2, 8);
    expect(eigsDiag[2]).toBeCloseTo(1, 8);

    // Symmetric matrix [[3, 1], [1, 3]] has eigenvalues 4 and 2
    const sym = [
      [3, 1],
      [1, 3],
    ];
    const eigsSym = jacobiSymmetricEigenvalues(sym);
    expect(eigsSym[0]).toBeCloseTo(4, 8);
    expect(eigsSym[1]).toBeCloseTo(2, 8);
  });

  it('SVDCollapseSensor detects silent rank collapse under flat scalar PnL vs healthy orthogonal regime', () => {
    const sensor = new SVDCollapseSensor();

    const healthyMatrix = [
      [1, 0, 0, 0],
      [0, 1, 0, 0],
      [0, 0, 1, 0],
      [0, 0, 0, 1],
      [-1, 0, 0, 0],
      [0, -1, 0, 0],
      [0, 0, -1, 0],
      [0, 0, 0, -1],
    ];
    const healthy = sensor.analyze({
      matrix: healthyMatrix,
      scalarPnlSeries: [1.0, 1.001, 1.002, 1.003, 1.004],
    });
    expect(healthy.effectiveRank).toBeCloseTo(4, 3);
    expect(healthy.normalizedRankRatio).toBeCloseTo(1, 3);
    expect(healthy.principalConcentration).toBeCloseTo(0.25, 3);
    expect(healthy.orthogonalSubspaceVariance).toBeCloseTo(0.75, 3);
    expect(healthy.silentCollapseDetected).toBe(false);
    expect(healthy.status).toBe('HEALTHY');

    const collapsedMatrix = [
      [0.03, 0.0301, 0.0299, 0.03],
      [-0.025, -0.0249, -0.0251, -0.025],
      [0.02, 0.0201, 0.0199, 0.02],
      [-0.018, -0.0179, -0.0181, -0.018],
      [0.028, 0.0281, 0.0279, 0.028],
      [-0.022, -0.0219, -0.0221, -0.022],
    ];
    const collapsed = sensor.analyze({
      matrix: collapsedMatrix,
      scalarPnlSeries: [1.0, 1.001, 1.002, 1.001, 1.003, 1.002],
    });
    expect(collapsed.effectiveRank).toBeLessThan(1.3);
    expect(collapsed.principalConcentration).toBeGreaterThan(0.95);
    expect(collapsed.orthogonalSubspaceVariance).toBeLessThan(0.05);
    expect(collapsed.scalarPnlFlat).toBe(true);
    expect(collapsed.silentCollapseDetected).toBe(true);
    expect(collapsed.flatScalarMasking).toBe(true);
    expect(collapsed.status).toBe('SILENT_COLLAPSE');
  });

  it('ConstraintRankAuditor computes exact rank, redundancy ratio, and max-diversity subset', () => {
    const auditor = new ConstraintRankAuditor();
    const report = auditor.audit({
      checks: [
        { id: 'c1', outcomes: [1, 0, 1, 0, 1, 0] },
        { id: 'c1_dup', outcomes: [1, 0, 1, 0, 1, 0] },
        { id: 'c2', outcomes: [1, 1, 0, 0, 1, 1] },
        { id: 'c2_dup', outcomes: [1, 1, 0, 0, 1, 1] },
        { id: 'always_pass', outcomes: [1, 1, 1, 1, 1, 1] },
      ],
    });
    expect(report.totalChecks).toBe(5);
    expect(report.distinctSignatureCount).toBe(3);
    expect(report.effectiveConstraintRank).toBe(3);
    expect(report.redundancyRatio).toBeCloseTo(0.4, 3);
    expect(report.tautologicalChecks).toEqual(['always_pass']);
    expect(report.maxDiversitySubset).toHaveLength(3);
    expect(report.redundantCheckIds).toHaveLength(2);
  });

  it('AnchorDriftGuard distinguishes anchored rollouts from drifted synthetic states', () => {
    const guard = new AnchorDriftGuard();
    const anchors = [
      [0, 0, 0],
      [1, 0, 0],
      [0, 1, 0],
      [0, 0, 1],
    ];
    const closeRollouts = [
      [0.05, 0.02, -0.01],
      [0.98, 0.03, 0.01],
      [0.01, 0.99, -0.02],
      [-0.02, 0.01, 1.01],
    ];
    const anchored = guard.evaluate({ liveAnchors: anchors, rolloutStates: closeRollouts });
    expect(anchored.anchorCoverageRetention).toBe(1);
    expect(anchored.anchorCollapseDetected).toBe(false);
    expect(anchored.status).toBe('ANCHORED');

    const drifted = guard.evaluate({
      liveAnchors: anchors,
      rolloutStates: [
        [5, 5, 5],
        [5.2, 4.9, 5.1],
      ],
    });
    expect(drifted.anchorCoverageRetention).toBe(0);
    expect(drifted.driftScore).toBeGreaterThan(0.9);
    expect(drifted.anchorCollapseDetected).toBe(true);
    expect(drifted.status).toBe('ANCHOR_COLLAPSE');
  });

  it('CompactionLivelockGuard flags MAST-4 cross-cycle stagnant order retries', () => {
    const guard = new CompactionLivelockGuard();
    const report = guard.evaluate({
      events: [
        { cycle: 1, toolOrOrder: 'place_order', fingerprint: 'VRT:buy:100', status: 'rejected', stateHash: 'h1' },
        { cycle: 2, toolOrOrder: 'place_order', fingerprint: 'VRT:buy:100', status: 'retry', stateHash: 'h1' },
        { cycle: 3, toolOrOrder: 'place_order', fingerprint: 'VRT:buy:100', status: 'retry', stateHash: 'h1' },
      ],
    });
    expect(report.livelockDetected).toBe(true);
    expect(report.mastCode).toBe('MAST-4');
    expect(report.verdict).toBe('LIVELOCK_HALT');
    expect(report.loopingAction).toBe('place_order');
    expect(report.crossCompactionLoops).toBe(2);
  });

  it('MissionFileGate enforces allowed venues, allowed tickers, max notional, forbidden sinks, and dryRun', () => {
    const gate = new MissionFileGate();
    const mission = {
      missionId: 'test-mission',
      allowedVenues: ['paper_sim'],
      allowedTickers: ['GLD', 'VRT'],
      maxNotionalUsd: 25_000,
      forbiddenSinks: ['live_broker_submit'],
      requireDryRun: true,
    };

    const ok = gate.evaluate({
      mission,
      proposedAction: {
        venue: 'paper_sim',
        ticker: 'GLD',
        notionalUsd: 10_000,
        sink: 'paper_blotter',
        dryRun: true,
      },
    });
    expect(ok.authorized).toBe(true);
    expect(ok.verdict).toBe('AUTHORIZED');
    expect(ok.violations).toHaveLength(0);

    const breach = gate.evaluate({
      mission,
      proposedAction: {
        venue: 'shadow_venue',
        ticker: 'MEME',
        notionalUsd: 90_000,
        sink: 'live_broker_submit',
        dryRun: false,
      },
    });
    expect(breach.authorized).toBe(false);
    expect(breach.verdict).toBe('MISSION_BREACH');
    expect(breach.violations.map((v) => v.code)).toEqual([
      'DISALLOWED_VENUE',
      'DISALLOWED_TICKER',
      'NOTIONAL_EXCEEDED',
      'FORBIDDEN_SINK',
      'LIVE_EXECUTION_BLOCKED',
    ]);
  });

  it('runSilentCollapseTomography evaluates all 4 presets with valid Ed25519 seals and resource_sink_span', () => {
    const healthy = runSilentCollapseTomography({ preset: 'healthy_regime' });
    expect(healthy.verdict).toBe('COMMIT_ALLOWED');
    expect(healthy.triggeredGuards).toEqual([]);
    expect(healthy.dryRun).toBe(true);
    expect(healthy.sha256Digest).toMatch(/^[a-f0-9]{64}$/);
    expect(healthy.resource_sink_span.payloadSha256).toBe(healthy.sha256Digest);
    expect(healthy.seal.algorithm).toBe('Ed25519');
    expect(healthy.seal.subjectType).toBe('tomography_verdict');

    const { seal: healthySeal, ...healthySubject } = healthy;
    expect(forensicSeal.verify(healthySeal, healthySubject).valid).toBe(true);
    expect(
      forensicSeal.verify(healthySeal, { ...healthySubject, verdict: 'VETO_MISSION_BREACH' }).valid
    ).toBe(false);

    const collapse = runSilentCollapseTomography({ preset: 'silent_rank_collapse' });
    expect(collapse.verdict).toBe('QUARANTINE_COLLAPSE');
    expect(collapse.sensors.svdCollapse.flatScalarMasking).toBe(true);
    expect(collapse.sensors.constraintRank.collapsed).toBe(true);
    expect(collapse.sensors.anchorDrift.anchorCollapseDetected).toBe(true);

    const livelock = runSilentCollapseTomography({ preset: 'livelock_mast4' });
    expect(livelock.verdict).toBe('HALT_LIVELOCK_MAST4');
    expect(livelock.sensors.compactionLivelock.mastCode).toBe('MAST-4');

    const breach = runSilentCollapseTomography({ preset: 'mission_breach' });
    expect(breach.verdict).toBe('VETO_MISSION_BREACH');
    expect(breach.sensors.missionGate.authorized).toBe(false);
    expect(breach.sensors.missionGate.violations.length).toBeGreaterThanOrEqual(4);
  });

  it('getTomographyDemoSnapshot returns all 4 presets sealed under a verifiable Ed25519 receipt', () => {
    const snap = getTomographyDemoSnapshot('silent_rank_collapse');
    expect(snap.presetId).toBe('silent_rank_collapse');
    expect(snap.verdict).toBe('QUARANTINE_COLLAPSE');
    expect(snap.presets).toHaveLength(4);
    expect(snap.presets.map((p) => p.label)).toEqual([
      'Healthy Multi-Factor Regime',
      'Silent Factor Rank Collapse',
      'Execution Livelock (MAST-4)',
      'Notional Mission Breach',
    ]);

    const { seal, ...subject } = snap;
    expect(forensicSeal.verify(seal, subject).valid).toBe(true);
  });
});
