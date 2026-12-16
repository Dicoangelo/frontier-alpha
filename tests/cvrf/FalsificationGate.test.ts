import { describe, it, expect } from 'vitest';
import { BeliefUpdater } from '../../src/cvrf/BeliefUpdater.js';
import {
  benjaminiHochbergFDR,
  centerFactorAdjustments,
  computeCrowdingR0,
  pearsonCorrelation,
  quarantineCrowdedFactors,
  runDeadSalmonFalsificationGate,
} from '../../src/cvrf/FalsificationGate.js';
import type { Episode, EpisodeComparison, MetaPrompt } from '../../src/cvrf/types.js';

function makeEpisode(id: string, ret: number, drawdown: number): Episode {
  return {
    id,
    startDate: new Date('2026-10-01T00:00:00Z'),
    endDate: new Date('2026-10-21T00:00:00Z'),
    decisions: [],
    portfolioReturn: ret,
    sharpeRatio: ret * 10,
    maxDrawdown: drawdown,
    volatility: 0.12,
    factorExposures: [],
  };
}

function makeComparison(): EpisodeComparison {
  return {
    betterEpisode: makeEpisode('ep-better', 0.06, 0.04),
    worseEpisode: makeEpisode('ep-worse', -0.02, 0.08),
    performanceDelta: 0.08,
    decisionOverlap: 0.25,
    profitableTrades: [],
    losingTrades: [],
  };
}

function makeSeededNormal(seed: number): () => number {
  let state = seed >>> 0;
  const next = () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return () => {
    const u1 = Math.max(1e-9, next());
    const u2 = next();
    return Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
  };
}

describe('CVRF FalsificationGate (arXiv:2512.18792 + arXiv:2609.20807)', () => {
  it('Score Centering removes common episode drift while preserving relative factor order', () => {
    // Global beta drift (+0.10) added to every factor
    const raw = new Map<string, number>([
      ['momentum', 0.18],
      ['value', 0.12],
      ['quality', 0.10],
      ['volatility', 0.06],
      ['sentiment', 0.04],
    ]);
    const { centered, baselineMean } = centerFactorAdjustments(raw);
    expect(baselineMean).toBeCloseTo(0.1, 6);

    const sum = Array.from(centered.values()).reduce((a, b) => a + b, 0);
    expect(sum).toBeCloseTo(0, 8);
    expect(centered.get('momentum')).toBeCloseTo(0.08, 6);
    expect(centered.get('sentiment')).toBeCloseTo(-0.06, 6);
    expect((centered.get('momentum') ?? 0) > (centered.get('value') ?? 0)).toBe(true);
  });

  it('Score Centering preserves targeted single-factor updates without zeroing them', () => {
    const raw = new Map<string, number>([['momentum', 0.12]]);
    const { centered, baselineMean } = centerFactorAdjustments(raw);
    expect(baselineMean).toBe(0);
    expect(centered.get('momentum')).toBe(0.12);
  });

  it('Benjamini-Hochberg FDR enforces monotonic adjusted q-values and exact cutoff', () => {
    const res = benjaminiHochbergFDR(
      [
        { factor: 'f1', pValue: 0.001 },
        { factor: 'f2', pValue: 0.015 },
        { factor: 'f3', pValue: 0.045 },
        { factor: 'f4', pValue: 0.40 },
        { factor: 'f5', pValue: 0.85 },
      ],
      0.05
    );
    expect(res.get('f1')?.passed).toBe(true);
    expect(res.get('f2')?.passed).toBe(true);
    expect(res.get('f3')?.passed).toBe(false);
    expect(res.get('f4')?.passed).toBe(false);
    expect((res.get('f1')?.qValue ?? 1) <= (res.get('f2')?.qValue ?? 0)).toBe(true);
    expect((res.get('f2')?.qValue ?? 1) <= (res.get('f3')?.qValue ?? 0)).toBe(true);
  });

  it('Dead-Salmon 76-factor pure-noise simulation blocks spurious belief overfitting', () => {
    const randn = makeSeededNormal(2026);
    const adjustments = new Map<string, number>();
    const series = new Map<string, number[]>();

    for (let f = 1; f <= 76; f++) {
      const name = `factor_${f}`;
      const obs = Array.from({ length: 24 }, () => randn() * 0.02);
      const mean = obs.reduce((a, b) => a + b, 0) / obs.length;
      adjustments.set(name, mean);
      series.set(name, obs);
    }

    const report = runDeadSalmonFalsificationGate(adjustments, {
      alpha: 0.05,
      permutations: 200,
      seed: 42,
      factorSeries: series,
    });

    expect(report.decoyPassed).toBe(false);
    // Pure zero-mean noise across 76 factors must not trigger widespread false discoveries.
    expect(report.passedFactors.length).toBeLessThanOrEqual(1);
    expect(report.rejectedFactors.length).toBeGreaterThanOrEqual(75);
  });

  it('recovers genuine high-SNR alpha factors amid 73 noise factors while rejecting decoy', () => {
    const randn = makeSeededNormal(99);
    const adjustments = new Map<string, number>();
    const series = new Map<string, number[]>();
    const trueAlpha = new Set(['factor_1', 'factor_2', 'factor_3']);

    for (let f = 1; f <= 76; f++) {
      const name = `factor_${f}`;
      const drift = trueAlpha.has(name) ? 0.045 : 0.0;
      const obs = Array.from({ length: 24 }, () => drift + randn() * 0.015);
      const mean = obs.reduce((a, b) => a + b, 0) / obs.length;
      adjustments.set(name, mean);
      series.set(name, obs);
    }

    const report = runDeadSalmonFalsificationGate(adjustments, {
      alpha: 0.05,
      permutations: 200,
      seed: 42,
      factorSeries: series,
    });

    expect(report.verdict).toBe('VERIFIED');
    expect(report.decoyPassed).toBe(false);
    for (const alphaFactor of trueAlpha) {
      expect(report.passedFactors).toContain(alphaFactor);
    }
    expect(report.rejectedFactors.length).toBeGreaterThanOrEqual(70);
  });

  it('BeliefUpdater blocks noisy episodes when enableDeadSalmonFDR is enabled', () => {
    const updater = new BeliefUpdater({
      enableDeadSalmonFDR: true,
      enableScoreCentering: true,
      fdrAlpha: 0.05,
      fdrPermutations: 200,
      fdrSeed: 42,
    });
    const beforeWeights = new Map(updater.getCurrentBeliefs().factorWeights);

    const noisySeries = new Map<string, number[]>([
      ['momentum', [0.01, -0.012, 0.008, -0.009, 0.005, -0.006, 0.003, -0.004]],
      ['value', [-0.005, 0.006, -0.004, 0.005, -0.003, 0.004, -0.002, 0.003]],
      ['quality', [0.002, -0.003, 0.004, -0.005, 0.002, -0.001, 0.003, -0.002]],
      ['volatility', [-0.004, 0.003, -0.002, 0.004, -0.003, 0.002, -0.001, 0.002]],
      ['sentiment', [0.003, -0.002, 0.001, -0.003, 0.002, -0.001, 0.002, -0.001]],
    ]);
    const metaPrompt: MetaPrompt = {
      optimizationDirection: 'Noisy episode test',
      keyLearnings: [],
      factorAdjustments: new Map([
        ['momentum', 0.04],
        ['value', -0.03],
        ['quality', 0.02],
        ['volatility', -0.02],
        ['sentiment', 0.01],
      ]),
      riskGuidance: 'hold',
      timingInsights: 'hold',
      generatedAt: new Date(),
    };

    const { newBeliefs, updates } = updater.updateBeliefs(
      makeComparison(),
      [],
      metaPrompt,
      undefined,
      noisySeries
    );

    const report = updater.getLastFalsificationReport();
    expect(report?.verdict).toBe('DEAD_SALMON_BLOCKED');
    expect(updates.filter((u) => String(u.field).startsWith('factorWeights.'))).toHaveLength(0);
    for (const [k, v] of beforeWeights) {
      expect(newBeliefs.factorWeights.get(k)).toBeCloseTo(v, 8);
    }
  });

  it('BeliefUpdater promotes genuine centered alpha with FDR q-value provenance', () => {
    const updater = new BeliefUpdater({
      enableDeadSalmonFDR: true,
      enableScoreCentering: true,
      fdrAlpha: 0.05,
      fdrPermutations: 200,
      fdrSeed: 42,
    });

    const signalSeries = new Map<string, number[]>([
      ['momentum', [0.05, 0.042, 0.061, 0.048, 0.055, 0.049, 0.053, 0.047, 0.058, 0.051]],
      ['value', [-0.002, 0.003, -0.001, 0.002, -0.003, 0.001, -0.002, 0.002, -0.001, 0.001]],
      ['quality', [0.001, -0.002, 0.002, -0.001, 0.001, -0.002, 0.001, -0.001, 0.002, -0.002]],
      ['volatility', [-0.003, 0.002, -0.002, 0.003, -0.001, 0.002, -0.002, 0.001, -0.002, 0.002]],
      ['sentiment', [0.002, -0.001, 0.001, -0.002, 0.001, -0.001, 0.002, -0.002, 0.001, -0.001]],
    ]);
    const metaPrompt: MetaPrompt = {
      optimizationDirection: 'Strong momentum alpha',
      keyLearnings: ['Momentum outperformed consistently across 10 windows'],
      factorAdjustments: new Map([
        ['momentum', 0.25],
        ['value', 0.05],
        ['quality', 0.05],
        ['volatility', 0.05],
        ['sentiment', 0.05],
      ]),
      riskGuidance: 'maintain',
      timingInsights: 'maintain',
      generatedAt: new Date(),
    };

    const { newBeliefs, updates } = updater.updateBeliefs(
      makeComparison(),
      [],
      metaPrompt,
      undefined,
      signalSeries
    );

    const report = updater.getLastFalsificationReport();
    expect(report?.verdict).toBe('VERIFIED');
    expect(report?.passedFactors).toEqual(['momentum']);
    expect(report?.baselineDriftRemoved).toBeCloseTo(0.09, 4);

    const factorUpdates = updates.filter((u) => String(u.field).startsWith('factorWeights.'));
    expect(factorUpdates).toHaveLength(1);
    expect(factorUpdates[0].field).toBe('factorWeights.momentum');
    expect(factorUpdates[0].metaPrompt).toContain('[FDR q=');
    expect((newBeliefs.factorWeights.get('momentum') ?? 0) > 0.2).toBe(true);
  });

  it('quarantineCrowdedFactors eliminates correlated clone factors and drops crowding R0 to 0', () => {
    const mom = [0.060, 0.045, 0.072, 0.051, 0.068, 0.044, 0.063, 0.049, 0.075, 0.056];
    const momClone = mom.map((v, i) => v - 0.012 + (i % 2 === 0 ? 0.0004 : -0.0004));
    const val = [0.044, 0.067, 0.048, 0.071, 0.045, 0.069, 0.046, 0.072, 0.049, 0.065];
    const valClone = val.map((v, i) => v - 0.010 + (i % 2 === 0 ? -0.0003 : 0.0003));

    expect(pearsonCorrelation(mom, momClone)).toBeGreaterThan(0.95);
    expect(pearsonCorrelation(mom, val)).toBeLessThan(0.2);

    const series = new Map<string, number[]>([
      ['momentum', mom],
      ['momentum_clone', momClone],
      ['value', val],
      ['value_clone', valClone],
    ]);

    const r0Initial = computeCrowdingR0(['momentum', 'momentum_clone', 'value', 'value_clone'], series, 0.85);
    expect(r0Initial.r0).toBe(2.5);
    expect(r0Initial.crowdedPairs).toHaveLength(2);

    const res = quarantineCrowdedFactors(['momentum', 'momentum_clone', 'value', 'value_clone'], series, 0.85);
    expect(res.r0Before).toBe(2.5);
    expect(res.r0After).toBe(0);
    expect(res.kept).toEqual(['momentum', 'value']);
    expect(res.quarantined).toHaveLength(2);
    expect(res.quarantined[0].factor).toBe('momentum_clone');
    expect(res.quarantined[0].cloneOf).toBe('momentum');
    expect(res.quarantined[1].factor).toBe('value_clone');
    expect(res.quarantined[1].cloneOf).toBe('value');
  });

  it('BeliefUpdater with enableCrowdingQuarantine promotes uncorrelated alpha while quarantining correlated clones', () => {
    const mom = [0.060, 0.045, 0.072, 0.051, 0.068, 0.044, 0.063, 0.049, 0.075, 0.056];
    // Constant shift preserves Pearson r = 1.0 while yielding strictly lower z-score than momentum
    const qualityClone = mom.map((v) => v - 0.012);
    const val = [0.044, 0.067, 0.048, 0.071, 0.045, 0.069, 0.046, 0.072, 0.049, 0.065];

    const series = new Map<string, number[]>([
      ['momentum', mom],
      ['quality', qualityClone],
      ['value', val],
      ['volatility', [-0.003, 0.002, -0.002, 0.003, -0.001, 0.002, -0.002, 0.001, -0.002, 0.002]],
      ['sentiment', [0.002, -0.001, 0.001, -0.002, 0.001, -0.001, 0.002, -0.002, 0.001, -0.001]],
    ]);

    const metaPrompt: MetaPrompt = {
      optimizationDirection: 'Promote uncorrelated alpha and quarantine crowded clones',
      keyLearnings: ['Momentum and value independently outperformed; quality duplicated momentum'],
      factorAdjustments: new Map([
        ['momentum', 0.25],
        ['quality', 0.22],
        ['value', 0.20],
        ['volatility', 0.05],
        ['sentiment', 0.05],
      ]),
      riskGuidance: 'maintain',
      timingInsights: 'maintain',
      generatedAt: new Date(),
    };

    // Baseline check: with quarantine off, crowding R0 is reported diagnostically and all 3 pass
    const diagUpdater = new BeliefUpdater({
      enableDeadSalmonFDR: true,
      enableScoreCentering: true,
      enableCrowdingQuarantine: false,
      crowdingCorrCap: 0.85,
      fdrAlpha: 0.05,
      fdrPermutations: 200,
      fdrSeed: 42,
    });
    diagUpdater.updateBeliefs(makeComparison(), [], metaPrompt, undefined, series);
    const diagReport = diagUpdater.getLastFalsificationReport();
    expect(diagReport?.passedFactors).toEqual(['momentum', 'quality', 'value']);
    expect(diagReport?.crowdingR0Before).toBe(1.25);
    expect(diagReport?.crowdingR0After).toBe(1.25);

    // Active quarantine: drops quality clone so residual crowding R0 = 0
    const immuneUpdater = new BeliefUpdater({
      enableDeadSalmonFDR: true,
      enableScoreCentering: true,
      enableCrowdingQuarantine: true,
      crowdingCorrCap: 0.85,
      fdrAlpha: 0.05,
      fdrPermutations: 200,
      fdrSeed: 42,
    });
    const { updates } = immuneUpdater.updateBeliefs(
      makeComparison(),
      [],
      metaPrompt,
      undefined,
      series
    );

    const report = immuneUpdater.getLastFalsificationReport();
    expect(report?.verdict).toBe('VERIFIED');
    expect(report?.passedFactors).toEqual(['momentum', 'value']);
    expect(report?.crowdingR0Before).toBe(1.25);
    expect(report?.crowdingR0After).toBe(0);
    expect(report?.quarantinedCrowdedFactors).toHaveLength(1);
    expect(report?.quarantinedCrowdedFactors[0].factor).toBe('quality');
    expect(report?.quarantinedCrowdedFactors[0].cloneOf).toBe('momentum');
    expect(
      report?.factorResults.find((r) => r.factor === 'quality')?.quarantinedAsCloneOf
    ).toBe('momentum');

    const factorUpdates = updates.filter((u) => String(u.field).startsWith('factorWeights.'));
    expect(factorUpdates.map((u) => u.field).sort()).toEqual([
      'factorWeights.momentum',
      'factorWeights.value',
    ]);
  });
});
