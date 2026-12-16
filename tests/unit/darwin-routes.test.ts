import { describe, it, expect } from 'vitest';
import Fastify from 'fastify';
import { darwinRoutes } from '../../src/routes/darwin.js';
import type { Price } from '../../src/types/index.js';

function makeSyntheticPrices(symbol: string, days: number, drift: number, vol: number, seed: number): Price[] {
  let state = seed >>> 0;
  const next = () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  let price = 100;
  const out: Price[] = [];
  const startMs = Date.UTC(2025, 0, 2);
  for (let i = 0; i < days; i++) {
    const u1 = Math.max(1e-9, next());
    const u2 = next();
    const z = Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
    price = Math.max(5, price * (1 + drift + vol * z));
    out.push({
      symbol,
      timestamp: new Date(startMs + i * 86_400_000),
      open: price,
      high: price * 1.01,
      low: price * 0.99,
      close: price,
      volume: 1_000_000,
    });
  }
  return out;
}

describe('Darwin Routes (/api/v1/darwin/falsify + /api/v1/darwin/regime)', () => {
  it('POST /api/v1/darwin/falsify quarantines correlated clones and blocks pure noise', async () => {
    const app = Fastify({ logger: false });
    await app.register(darwinRoutes, {
      server: {
        dataProvider: {
          async getHistoricalPrices(symbol: string) {
            return makeSyntheticPrices(symbol, 160, 0.0005, 0.012, 42);
          },
        },
      },
    });
    await app.ready();

    const mom = [0.06, 0.045, 0.072, 0.051, 0.068, 0.044, 0.063, 0.049, 0.075, 0.056];
    const qualityClone = mom.map((v) => v - 0.012);
    const val = [0.044, 0.067, 0.048, 0.071, 0.045, 0.069, 0.046, 0.072, 0.049, 0.065];

    const resp = await app.inject({
      method: 'POST',
      url: '/api/v1/darwin/falsify',
      payload: {
        adjustments: {
          momentum: 0.25,
          quality: 0.22,
          value: 0.2,
          volatility: 0.05,
          sentiment: 0.05,
        },
        factorSeries: {
          momentum: mom,
          quality: qualityClone,
          value: val,
          volatility: [-0.003, 0.002, -0.002, 0.003, -0.001, 0.002, -0.002, 0.001, -0.002, 0.002],
          sentiment: [0.002, -0.001, 0.001, -0.002, 0.001, -0.001, 0.002, -0.002, 0.001, -0.001],
        },
        enableCrowdingQuarantine: true,
        crowdingCorrCap: 0.85,
      },
    });

    expect(resp.statusCode).toBe(200);
    const body = resp.json();
    expect(body.success).toBe(true);
    expect(body.data.verdict).toBe('VERIFIED');
    expect(body.data.decoyPassed).toBe(false);
    expect(body.data.passedFactors).toEqual(['momentum', 'value']);
    expect(body.data.crowdingR0Before).toBe(1.25);
    expect(body.data.crowdingR0After).toBe(0);
    await app.close();
  });

  it('GET /api/v1/darwin/regime returns live Phase 2B regime, Chokepoint weights, and dry-run order preview', async () => {
    const app = Fastify({ logger: false });
    const seedMap: Record<string, number> = {
      SPY: 11,
      SHY: 13,
      GLD: 17,
      XLU: 19,
      XLE: 23,
      FIX: 29,
      CLS: 31,
      VRT: 37,
      EQT: 41,
      BE: 43,
      KTOS: 47,
    };
    await app.register(darwinRoutes, {
      server: {
        dataProvider: {
          async getHistoricalPrices(symbol: string) {
            return makeSyntheticPrices(symbol, 180, 0.0008, 0.014, seedMap[symbol] ?? 99);
          },
        },
      },
    });
    await app.ready();

    const resp = await app.inject({
      method: 'GET',
      url: '/api/v1/darwin/regime?capital=100000&refresh=true',
    });

    expect(resp.statusCode).toBe(200);
    const body = resp.json();
    expect(body.success).toBe(true);
    expect(body.data.capitalUsd).toBe(100000);
    expect(body.data.regime.observations).toBeGreaterThan(100);
    expect(body.data.falsificationSummary.decoyPassed).toBe(false);
    expect(body.data.holdings.length).toBeGreaterThanOrEqual(9);
    expect(body.data.paperOrderPreview.every((o: { dryRun: boolean }) => o.dryRun === true)).toBe(true);
    await app.close();
  });
});
