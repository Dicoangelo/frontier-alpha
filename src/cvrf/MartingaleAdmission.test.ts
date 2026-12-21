import { describe, it, expect } from 'vitest';
import {
  computeNonstationaryTauGate,
  evaluateMartingaleAdmission,
  type MartingaleRuleCandidate,
} from './MartingaleAdmission.js';

function seededGaussian(seed: number, n: number, mean = 0, std = 1): number[] {
  let state = seed >>> 0;
  const rand = () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const out: number[] = [];
  for (let i = 0; i < n; i++) {
    const u1 = Math.max(1e-12, rand());
    const u2 = rand();
    const z = Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
    out.push(mean + std * z);
  }
  return out;
}

describe('Martingale-CEGAR Sequential Admission (arXiv:2612.26143)', () => {
  it('controls empirical SupFDR <= alpha uniformly across seeded null streams', () => {
    let falseDiscoveryTrials = 0;
    const trials = 120;
    for (let trial = 0; trial < trials; trial++) {
      const candidates: MartingaleRuleCandidate[] = Array.from({ length: 6 }, (_, idx) => ({
        id: `null_${idx}`,
        observations: seededGaussian(1000 + trial * 31 + idx * 7, 90, 0, 0.02),
      }));
      const report = evaluateMartingaleAdmission(candidates, {
        alpha: 0.05,
        settlementLag: 5,
        minSettledObservations: 15,
      });
      if (report.admittedIds.length > 0) {
        falseDiscoveryTrials++;
      }
    }
    expect(falseDiscoveryTrials / trials).toBeLessThanOrEqual(0.05);
  });

  it('formally admits genuine persistent alpha while holding weaker signal in reversible probation', () => {
    const strongSignal = seededGaussian(77, 160, 0.025, 0.01);
    const weakSignal = seededGaussian(88, 40, 0.008, 0.015);
    const noiseSignal = seededGaussian(99, 160, -0.005, 0.02);

    const report = evaluateMartingaleAdmission(
      [
        { id: 'strong_alpha', observations: strongSignal },
        { id: 'weak_probation', observations: weakSignal },
        { id: 'noise_factor', observations: noiseSignal },
      ],
      { alpha: 0.05, settlementLag: 5, maxProbationWeight: 0.15 }
    );

    const strongRes = report.results.find((r) => r.id === 'strong_alpha')!;
    const weakRes = report.results.find((r) => r.id === 'weak_probation')!;
    const noiseRes = report.results.find((r) => r.id === 'noise_factor')!;

    expect(strongRes.status).toBe('FORMALLY_ADMITTED');
    expect(strongRes.participationWeight).toBe(1.0);
    expect(noiseRes.status).toBe('REJECTED');
    expect(noiseRes.participationWeight).toBe(0);
    expect(weakRes.participationWeight).toBeLessThanOrEqual(0.15);
  });

  it('strictly excludes unsettled trailing observations from e-process calculation', () => {
    const settledBase = seededGaussian(123, 30, 0.0, 0.01);
    const hugeUnsettledTail = [5.0, 5.0, 5.0, 5.0, 5.0];

    const clean = evaluateMartingaleAdmission([{ id: 'r1', observations: settledBase }], {
      settlementLag: 5,
    });
    const withUnsettled = evaluateMartingaleAdmission(
      [{ id: 'r1', observations: [...settledBase, ...hugeUnsettledTail], unsettledTailCount: 5 }],
      { settlementLag: 5 }
    );

    expect(withUnsettled.results[0].settledCount).toBe(30);
    expect(withUnsettled.results[0].unsettledExcludedCount).toBe(5);
    expect(withUnsettled.results[0].calAbsEValue).toBeCloseTo(clean.results[0].calAbsEValue, 12);
  });

  it('enforces CalIUT paired parent gain when requirePairedParentGain is enabled', () => {
    const parent = seededGaussian(55, 160, 0.025, 0.01);
    const noise = seededGaussian(56, 160, 0.0, 0.003);
    const cloneChild = parent.map((v, i) => v + noise[i]); // No true incremental skill over parent

    const report = evaluateMartingaleAdmission(
      [{ id: 'clone_child', observations: cloneChild, parentObservations: parent }],
      { alpha: 0.05, settlementLag: 5, requirePairedParentGain: true }
    );

    expect(report.results[0].calAbsEValue).toBeGreaterThan(20);
    expect(report.results[0].status).not.toBe('FORMALLY_ADMITTED');
  });
});

describe('Nonstationary Environment Tau Gate (arXiv:2612.30728)', () => {
  it('damps tau under pure variance drift when top factor ranking is unchanged', () => {
    const gate = computeNonstationaryTauGate({
      baseTau: 0.25,
      previousFactorScores: { momentum: 0.9, quality: 0.6, value: 0.3, volatility: 0.1 },
      currentFactorScores: { momentum: 0.85, quality: 0.55, value: 0.28, volatility: 0.12 },
      currentVolPct: 30,
      baselineVolPct: 15,
    });

    expect(gate.regimeShiftType).toBe('VARIANCE_DRIFT_ONLY');
    expect(gate.topRankFlipped).toBe(false);
    expect(gate.dampingFactor).toBeLessThanOrEqual(0.5);
    expect(gate.effectiveTau).toBeLessThan(0.25);
  });

  it('allows rapid adaptation when optimal factor leadership genuinely flips', () => {
    const gate = computeNonstationaryTauGate({
      baseTau: 0.25,
      previousFactorScores: { momentum: 0.9, quality: 0.6, value: 0.2 },
      currentFactorScores: { momentum: 0.1, quality: 0.4, value: 0.95 },
      currentVolPct: 28,
      baselineVolPct: 15,
    });

    expect(gate.regimeShiftType).toBe('RANK_REVERSAL');
    expect(gate.topRankFlipped).toBe(true);
    expect(gate.dampingFactor).toBeGreaterThanOrEqual(1.0);
    expect(gate.effectiveTau).toBeGreaterThan(0.25);
  });
});
