import { describe, it, expect } from 'vitest';
import {
  computeEarningsSemanticDispersion,
  evaluateEarningsIvShift,
} from './EarningsShiftSignals.js';

describe('EarningsShiftSignals (arXiv:2612.21344, arXiv:2612.14020, arXiv:2612.17923)', () => {
  it('flags EXTREME_DISCONTINUITY and EVENT_LORA_TRANSFER near earnings with elevated IV ratio', () => {
    const nearEvent = evaluateEarningsIvShift('NVDA', 0.35, 0.72, 3);
    const ordinaryDay = evaluateEarningsIvShift('NVDA', 0.35, 0.36, 45);

    expect(nearEvent.regime).toBe('EXTREME_DISCONTINUITY');
    expect(nearEvent.ordinaryModelDegradationWarning).toBe(true);
    expect(nearEvent.recommendedAdapter).toBe('EVENT_LORA_TRANSFER');
    expect(ordinaryDay.regime).toBe('ORDINARY_DAY_CONTINUOUS');
    expect(ordinaryDay.recommendedAdapter).toBe('ORDINARY_BACKBONE');
  });

  it('scores opaque scattered earnings transcripts with higher semantic dispersion than coherent guidance', () => {
    const coherent = [
      'Operating margin expanded strongly with record operating cash flow and strong cloud backlog.',
      'Cloud backlog and operating margin drove strong free cash flow expansion across every region.',
      'Record operating cash flow and raised margin guidance reflect strong enterprise cloud backlog.',
    ].join(' ');

    const scattered = [
      'Regional supply headwinds caused unexpected factory logistics delays in Europe.',
      'Foreign exchange hedging derivatives created accounting volatility in non-core tax reserves.',
      'Executive compensation restructuring and real estate lease write-downs impacted headquarters overhead.',
      'Customer acquisition mix shifted unpredictably across emerging telecom distribution channels.',
    ].join(' ');

    const cohRes = computeEarningsSemanticDispersion(coherent);
    const scatRes = computeEarningsSemanticDispersion(scattered);

    expect(scatRes.semanticDispersionScore).toBeGreaterThan(cohRes.semanticDispersionScore);
    expect(scatRes.car30dSignal).toBe('NEGATIVE_CAR_DRAG_WARNING');
    expect(cohRes.cashFlowToneScore).toBeGreaterThan(scatRes.cashFlowToneScore);
  });
});
