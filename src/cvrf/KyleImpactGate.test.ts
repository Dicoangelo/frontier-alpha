import { describe, it, expect } from 'vitest';
import {
  evaluateKyleMicrostructure,
  formatKyleResponseRulePrompt,
} from './KyleImpactGate.js';
import type { NormalizedOrderBook } from './PolytopeShadowLogger.js';

describe('KyleImpactGate (arXiv:2612.19340 & arXiv:2612.31148)', () => {
  const thinBook: NormalizedOrderBook = {
    bids: [
      { price: 0.48, size: 150 },
      { price: 0.46, size: 200 },
    ],
    asks: [
      { price: 0.52, size: 150 },
      { price: 0.55, size: 200 },
      { price: 0.60, size: 300 },
    ],
    topBid: 0.48,
    topAsk: 0.52,
    midPrice: 0.50,
    spreadBps: 800,
  };

  const deepBook: NormalizedOrderBook = {
    bids: [
      { price: 0.499, size: 25_000 },
      { price: 0.498, size: 35_000 },
    ],
    asks: [
      { price: 0.501, size: 25_000 },
      { price: 0.502, size: 35_000 },
    ],
    topBid: 0.499,
    topAsk: 0.501,
    midPrice: 0.50,
    spreadBps: 40,
  };

  it('flags IMPACT_EATEN_OVERTRADE on thin CLOB books with oversized clips', () => {
    const thinRes = evaluateKyleMicrostructure(thinBook, 'BUY', 2500, 120);
    const deepRes = evaluateKyleMicrostructure(deepBook, 'BUY', 500, 120);

    expect(thinRes.kyleLambdaBpsPer1kUsd).toBeGreaterThan(deepRes.kyleLambdaBpsPer1kUsd * 5);
    expect(thinRes.optimalKyleClipUsd).toBeLessThan(deepRes.optimalKyleClipUsd);
    expect(thinRes.verdict).toBe('IMPACT_EATEN_OVERTRADE');
    expect(thinRes.overtradeMultiple).toBeGreaterThan(5);
    expect(deepRes.verdict).toBe('CLEAN_IMPACT_BUDGET');
    expect(deepRes.impactAdjustedNetEdgeBps).toBeGreaterThan(0);
  });

  it('computes separated PVSLOB order-book imbalance and explicit Kyle response prompt', () => {
    const skewedBook: NormalizedOrderBook = {
      bids: [{ price: 0.50, size: 1000 }],
      asks: [{ price: 0.51, size: 100 }],
      topBid: 0.50,
      topAsk: 0.51,
      midPrice: 0.505,
      spreadBps: 198,
    };

    const res = evaluateKyleMicrostructure(skewedBook, 'BUY', 200, 150);
    expect(res.orderBookImbalance).toBeGreaterThan(0.7);
    expect(res.responseRulePrompt).toContain('Kyle 1985');
    expect(formatKyleResponseRulePrompt(12.5, 400)).toContain('$400');
  });
});
