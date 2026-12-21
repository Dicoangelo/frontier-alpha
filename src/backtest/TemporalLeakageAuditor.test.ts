import { describe, it, expect } from 'vitest';
import { runTemporalLeakageAudit, type TemporalLeakageSample } from './TemporalLeakageAuditor.js';
import { forensicSeal } from '../forensics/ForensicSeal.js';

describe('TemporalLeakageAuditor (Undated-but-Datable arXiv:2612.28838)', () => {
  it('flags CONTAMINATED when year-hit accuracy is ~81% while year-miss collapses to ~50%', () => {
    const samples: TemporalLeakageSample[] = [];
    // 20 year-hit samples: 16/20 correct (80% balanced accuracy)
    for (let i = 0; i < 20; i++) {
      const actualDirection: 1 | -1 = i % 2 === 0 ? 1 : -1;
      const correct = i < 16;
      samples.push({
        id: `hit_${i}`,
        actualYear: 2021,
        guessedYear: 2021,
        actualDirection,
        predictedDirection: correct ? actualDirection : (actualDirection === 1 ? -1 : 1),
      });
    }
    // 20 year-miss samples: 10/20 correct (50% balanced accuracy)
    for (let i = 0; i < 20; i++) {
      const actualDirection: 1 | -1 = i % 2 === 0 ? 1 : -1;
      const correct = i < 10;
      samples.push({
        id: `miss_${i}`,
        actualYear: 2022,
        guessedYear: 2019,
        actualDirection,
        predictedDirection: correct ? actualDirection : (actualDirection === 1 ? -1 : 1),
      });
    }

    const report = runTemporalLeakageAudit({
      modelId: 'claude-opus-5.5',
      datasetLabel: 'masked-jgb-commentary',
      modelKnowledgeCutoffYear: 2025,
      samples,
    });

    expect(report.verdict).toBe('CONTAMINATED');
    expect(report.yearHitStratum.balancedAccuracy).toBeCloseTo(0.8, 6);
    expect(report.yearMissStratum.balancedAccuracy).toBeCloseTo(0.5, 6);
    expect(report.leakageGap).toBeCloseTo(0.3, 6);
    expect(report.gapPValue).toBeLessThan(0.05);

    const { seal, ...subject } = report;
    expect(forensicSeal.verify(seal, subject).valid).toBe(true);
  });

  it('passes PIT_CLEAN when forecast skill is consistent across year-hit and year-miss strata', () => {
    const samples: TemporalLeakageSample[] = [];
    for (let i = 0; i < 20; i++) {
      const actualDirection: 1 | -1 = i % 2 === 0 ? 1 : -1;
      const correct = i < 13; // 65%
      samples.push({
        id: `hit_${i}`,
        actualYear: 2026,
        guessedYear: 2026,
        actualDirection,
        predictedDirection: correct ? actualDirection : (actualDirection === 1 ? -1 : 1),
      });
      samples.push({
        id: `miss_${i}`,
        actualYear: 2026,
        guessedYear: 2023,
        actualDirection,
        predictedDirection: correct ? actualDirection : (actualDirection === 1 ? -1 : 1),
      });
    }

    const report = runTemporalLeakageAudit({
      modelId: 'pit-model-2026',
      modelKnowledgeCutoffYear: 2025,
      samples,
    });

    expect(report.verdict).toBe('PIT_CLEAN');
    expect(report.leakageGap).toBeCloseTo(0, 6);
    expect(report.postCutoffStratum?.count).toBe(40);
  });
});
