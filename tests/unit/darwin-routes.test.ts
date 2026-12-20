import { describe, it, expect, vi, afterEach } from 'vitest';
import Fastify from 'fastify';
import { darwinRoutes } from '../../src/routes/darwin.js';
import { sealRoutes } from '../../src/routes/seal.js';
import { forensicSeal } from '../../src/forensics/ForensicSeal.js';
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

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('GET /api/v1/darwin/polytope returns Ed25519-sealed polytope scan, dryRun=true Kelly legs, and CORS header', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL) => {
        const url = String(input);
        if (url.includes('gamma-api.polymarket.com')) {
          return {
            ok: true,
            status: 200,
            json: async () => [
              {
                id: '3215013',
                question: 'Will the Fed increase interest rates by 25 bps after the January 2027 meeting?',
                outcomePrices: '["0.78", "0.22"]',
                volume24hr: 245000,
                liquidity: 900000,
              },
            ],
          };
        }
        if (url.includes('kalshi.com')) {
          return {
            ok: true,
            status: 200,
            json: async () => ({
              markets: [
                {
                  ticker: 'KXGRID-SHORTAGE',
                  title: 'Will US power grid shortage exceed 15GW?',
                  yes_bid_dollars: '0.66',
                  yes_ask_dollars: '0.70',
                  volume_24h_fp: '42000',
                },
              ],
            }),
          };
        }
        throw new Error(`Unexpected fetch URL: ${url}`);
      })
    );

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

    const resp = await app.inject({
      method: 'GET',
      url: '/api/v1/darwin/polytope?capital=100000',
      headers: { origin: 'https://darwin.metaventionsai.com' },
    });

    expect(resp.statusCode).toBe(200);
    expect(resp.headers['access-control-allow-origin']).toBe('https://darwin.metaventionsai.com');
    const body = resp.json();
    expect(body.success).toBe(true);
    expect(body.data.dryRun).toBe(true);
    expect(body.data.capitalUsd).toBe(100000);
    expect(body.data.venues.polymarket.live).toBe(true);
    expect(body.data.venues.kalshi.live).toBe(true);
    expect(body.data.violationsAfter).toBe(0);
    expect(body.data.crowdingR0After).toBe(0);
    expect(body.data.seal.algorithm).toBe('Ed25519');
    expect(typeof body.data.seal.receiptId).toBe('string');
    expect(typeof body.data.seal.payloadHash).toBe('string');
    expect(typeof body.data.seal.signature).toBe('string');
    expect(typeof body.data.seal.publicKey).toBe('string');
    expect(typeof body.data.seal.sealedAt).toBe('string');

    const { seal, ...subject } = body.data;
    expect(forensicSeal.verify(seal, subject).valid).toBe(true);
    await app.close();
  });

  it('POST /api/v1/darwin/premortem runs clean demo on empty {}, enforces veto/CEP verdicts, CORS, and Ed25519 seal', async () => {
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

    // 1. Empty {} demo request
    const demoResp = await app.inject({
      method: 'POST',
      url: '/api/v1/darwin/premortem',
      headers: { origin: 'https://grokbot-command-mcp.vercel.app' },
      payload: {},
    });
    expect(demoResp.statusCode).toBe(200);
    expect(demoResp.headers['access-control-allow-origin']).toBe(
      'https://grokbot-command-mcp.vercel.app'
    );
    const demoBody = demoResp.json();
    expect(demoBody.success).toBe(true);
    expect(demoBody.data.dryRun).toBe(true);
    expect(demoBody.data.verdict).toBe('COMMIT_ALLOWED');
    expect(demoBody.data.dKlUnseen).toBe(0);
    expect(demoBody.data.cepAudit.status).toBe('CERTIFIED');
    const { seal: demoSeal, ...demoSubject } = demoBody.data;
    expect(forensicSeal.verify(demoSeal, demoSubject).valid).toBe(true);

    // 2. Vetoed pre-execution
    const vetoResp = await app.inject({
      method: 'POST',
      url: '/api/v1/darwin/premortem',
      payload: {
        actionId: 'veto-test-01',
        epitopeKey: 'portfolio::rebalance::crowded_clone',
        pClean: 0.6,
        pAnti: 0.92,
        antibodyQ: 0.01,
        lambda: 1.0,
        vetoThreshold: 0.0,
      },
    });
    expect(vetoResp.statusCode).toBe(200);
    expect(vetoResp.json().data.verdict).toBe('VETOED_PRE_EXECUTION');

    // 3. Metamorphic CEP quarantine
    const cepResp = await app.inject({
      method: 'POST',
      url: '/api/v1/darwin/premortem',
      payload: {
        actionId: 'cep-unfair-01',
        cepWitnessPass: true,
        cepPerturbedPass: false,
      },
    });
    expect(cepResp.statusCode).toBe(200);
    const cepData = cepResp.json().data;
    expect(cepData.verdict).toBe('QUARANTINE_VERIFIER');
    expect(cepData.cepAudit.status).toBe('UNFAIR_TEST');
    await app.close();
  });

  it('GET & POST /api/v1/darwin/tomography return all 4 presets, resource_sink_span, and valid Ed25519 seals', async () => {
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

    // 1. GET demo snapshot with 4 presets
    const getResp = await app.inject({
      method: 'GET',
      url: '/api/v1/darwin/tomography',
      headers: { origin: 'https://darwin.metaventionsai.com' },
    });
    expect(getResp.statusCode).toBe(200);
    expect(getResp.headers['access-control-allow-origin']).toBe('https://darwin.metaventionsai.com');
    const getBody = getResp.json();
    expect(getBody.success).toBe(true);
    expect(getBody.data.engine).toBe('frontier-alpha-darwin-tomography-v3');
    expect(getBody.data.dryRun).toBe(true);
    expect(getBody.data.verdict).toBe('COMMIT_ALLOWED');
    expect(getBody.data.presets).toHaveLength(4);
    expect(getBody.data.resource_sink_span.operation).toBe('darwin.v3.silent_collapse_tomography');
    expect(getBody.data.seal.algorithm).toBe('Ed25519');
    const { seal: getSeal, ...getSubject } = getBody.data;
    expect(forensicSeal.verify(getSeal, getSubject).valid).toBe(true);

    // 2. POST all 4 presets and verify each verdict + Ed25519 seal
    const expectedVerdicts: Record<string, string> = {
      healthy_regime: 'COMMIT_ALLOWED',
      silent_rank_collapse: 'QUARANTINE_COLLAPSE',
      livelock_mast4: 'HALT_LIVELOCK_MAST4',
      mission_breach: 'VETO_MISSION_BREACH',
    };

    for (const [preset, expectedVerdict] of Object.entries(expectedVerdicts)) {
      const postResp = await app.inject({
        method: 'POST',
        url: '/api/v1/darwin/tomography',
        payload: { preset },
      });
      expect(postResp.statusCode).toBe(200);
      const postBody = postResp.json();
      expect(postBody.success).toBe(true);
      expect(postBody.data.verdict).toBe(expectedVerdict);
      expect(postBody.data.dryRun).toBe(true);
      expect(postBody.data.sha256Digest).toMatch(/^[a-f0-9]{64}$/);
      expect(postBody.data.seal.algorithm).toBe('Ed25519');
      const { seal: postSeal, ...postSubject } = postBody.data;
      expect(forensicSeal.verify(postSeal, postSubject).valid).toBe(true);
    }

    // 3. Verify /api/v1/boundary/tomography alias + paper-trading/byte-commitment meta
    const aliasResp = await app.inject({
      method: 'GET',
      url: '/api/v1/boundary/tomography?preset=healthy_regime',
    });
    expect(aliasResp.statusCode).toBe(200);
    const aliasBody = aliasResp.json();
    expect(aliasBody.success).toBe(true);
    expect(aliasBody.data.verdict).toBe('COMMIT_ALLOWED');
    expect(aliasBody.meta.paperTradingOnly).toBe(true);
    expect(aliasBody.meta.provesByteCommitmentOnly).toBe(true);
    expect(aliasBody.meta.pqcReservedAlg).toBe('ML-DSA-65');
    const { seal: aliasSeal, ...aliasSubject } = aliasBody.data;
    expect(forensicSeal.verify(aliasSeal, aliasSubject).valid).toBe(true);

    await app.close();
  });

  it('GET /api/v1/darwin/shadow-ledger and POST /api/v1/darwin/shadow-ledger/scan return live L2 audits, cache semantics, overrides, and Ed25519 seal verification', async () => {
    let fetchCalls = 0;
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL) => {
        fetchCalls += 1;
        const url = String(input);
        if (url.includes('gamma-api.polymarket.com/markets')) {
          return {
            ok: true,
            status: 200,
            json: async () => [
              {
                id: 'pm-route-1',
                question: 'Will US GDP growth exceed 2.5% in Q1?',
                description: 'Official BEA advance estimate.',
                outcomes: '["Yes", "No"]',
                outcomePrices: '["0.48", "0.52"]',
                clobTokenIds: '["rt-yes-1", "rt-no-1"]',
                volume24hr: 310000,
                feeSchedule: { rate: 0.01 },
                feesEnabled: true,
              },
            ],
          };
        }
        if (url.includes('gamma-api.polymarket.com/events')) {
          return { ok: true, status: 200, json: async () => [] };
        }
        if (url.includes('clob.polymarket.com/fee-rate')) {
          return { ok: true, status: 200, json: async () => ({ base_fee: 1000 }) };
        }
        if (url.includes('clob.polymarket.com/book?token_id=rt-yes-1')) {
          return {
            ok: true,
            status: 200,
            json: async () => ({
              bids: [{ price: '0.47', size: '3000' }],
              asks: [{ price: '0.99', size: '5000' }, { price: '0.49', size: '3000' }],
            }),
          };
        }
        if (url.includes('clob.polymarket.com/book?token_id=rt-no-1')) {
          return {
            ok: true,
            status: 200,
            json: async () => ({
              bids: [{ price: '0.51', size: '3000' }],
              asks: [{ price: '0.99', size: '5000' }, { price: '0.53', size: '3000' }],
            }),
          };
        }
        if (url.includes('kalshi.com/trade-api/v2/markets?')) {
          return {
            ok: true,
            status: 200,
            json: async () => ({
              markets: [
                {
                  ticker: 'KXGDP-Q1',
                  title: 'Will Q1 GDP beat 2.5%?',
                  rules_primary: 'BEA advance release.',
                  yes_bid_dollars: '0.4500',
                  no_bid_dollars: '0.5300',
                  volume_24h_fp: '22000.00',
                },
              ],
            }),
          };
        }
        if (url.includes('kalshi.com/trade-api/v2/events?')) {
          return { ok: true, status: 200, json: async () => ({ events: [] }) };
        }
        if (url.includes('kalshi.com/trade-api/v2/markets/KXGDP-Q1/orderbook')) {
          return {
            ok: true,
            status: 200,
            json: async () => ({
              orderbook_fp: {
                yes_dollars: [['0.4500', '2500.00']],
                no_dollars: [['0.5300', '2500.00']],
              },
            }),
          };
        }
        throw new Error(`Unexpected fetch URL: ${url}`);
      })
    );

    const app = Fastify({ logger: false });
    await app.register(sealRoutes);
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

    // 1. GET initial live scan
    const getResp = await app.inject({
      method: 'GET',
      url: '/api/v1/darwin/shadow-ledger?clipUsd=500',
      headers: { origin: 'https://darwin.metaventionsai.com' },
    });
    expect(getResp.statusCode).toBe(200);
    expect(getResp.headers['access-control-allow-origin']).toBe('https://darwin.metaventionsai.com');
    const getBody = getResp.json();
    expect(getBody.success).toBe(true);
    expect(getBody.meta.cached).toBe(false);
    expect(getBody.data.dryRun).toBe(true);
    expect(getBody.data.ordersPlaced).toBe(0);
    expect(getBody.data.capitalRiskedUsd).toBe(0);
    expect(getBody.data.venues.polymarket.live).toBe(true);
    expect(getBody.data.venues.kalshi.live).toBe(true);
    expect(getBody.data.opportunities).toHaveLength(2);
    // Shadow Ledger v2 deep-research telemetry
    expect(getBody.data.engine).toBe('frontier-alpha-polytope-shadow-l2-v2');
    expect(getBody.data.statisticalPower.nEffAtIr015).toBe(275);
    expect(getBody.data.compliancePerimeter.ontarioPolymarketIntlStatus).toBe(
      'PROHIBITED_CLOSE_ONLY_OSC_TO_2027_07_17'
    );
    expect(getBody.data.opportunities[0].ruleAudit.ruleTextSha256).toMatch(/^[a-f0-9]{64}$/);
    expect(typeof getBody.data.opportunities[0].breakEvenLeg2FillProb).toBe('number');
    expect(getBody.data.seal.pqcReservedAlg).toBe('ML-DSA-65');

    // Verify receipt through /api/v1/seal/verify endpoint
    const { seal: getSeal, ...getSubject } = getBody.data;
    const verifyResp = await app.inject({
      method: 'POST',
      url: '/api/v1/seal/verify',
      payload: { receipt: getSeal, subject: getSubject },
    });
    expect(verifyResp.statusCode).toBe(200);
    const verifyBody = verifyResp.json();
    expect(verifyBody.data.valid).toBe(true);
    expect(verifyBody.data.signedByThisServer).toBe(true);

    // 2. Second GET hits 60s cache with zero extra upstream fetches
    const callsAfterFirst = fetchCalls;
    const cachedResp = await app.inject({
      method: 'GET',
      url: '/api/v1/darwin/shadow-ledger?clipUsd=500',
    });
    expect(cachedResp.statusCode).toBe(200);
    const cachedBody = cachedResp.json();
    expect(cachedBody.meta.cached).toBe(true);
    expect(cachedBody.data.seal.receiptId).toBe(getSeal.receiptId);
    expect(fetchCalls).toBe(callsAfterFirst);

    // 3. ?refresh=1 bypasses cache
    const refreshResp = await app.inject({
      method: 'GET',
      url: '/api/v1/darwin/shadow-ledger?clipUsd=500&refresh=1',
    });
    expect(refreshResp.statusCode).toBe(200);
    expect(refreshResp.json().meta.cached).toBe(false);
    expect(fetchCalls).toBeGreaterThan(callsAfterFirst);

    // 4. POST /api/v1/darwin/shadow-ledger/scan with marketOverrides
    const postResp = await app.inject({
      method: 'POST',
      url: '/api/v1/darwin/shadow-ledger/scan',
      payload: {
        clipUsd: 1000,
        forceRefresh: true,
        marketOverrides: [
          {
            id: 'override-exec-1',
            venue: 'polymarket',
            marketId: 'ov-1',
            question: 'Will spot index settle above 6000?',
            rulesText: 'Clean closing print.',
            category: 'econ',
            volume24hUsd: 400000,
            legs: [
              {
                outcomeLabel: 'YES',
                tokenId: 'ov-y',
                bids: [{ price: 0.41, size: 10000 }],
                asks: [{ price: 0.42, size: 10000 }],
                feeRate: 0.01,
                baseFeeEnabled: true,
              },
              {
                outcomeLabel: 'NO',
                tokenId: 'ov-n',
                bids: [{ price: 0.47, size: 10000 }],
                asks: [{ price: 0.48, size: 10000 }],
                feeRate: 0.01,
                baseFeeEnabled: true,
              },
            ],
          },
        ],
      },
    });
    expect(postResp.statusCode).toBe(200);
    const postBody = postResp.json();
    expect(postBody.data.source).toBe('custom_override');
    expect(postBody.data.clipUsd).toBe(1000);
    expect(postBody.data.opportunities[0].verdict).toBe('NET_EDGE_EXECUTABLE');
    const { seal: postSeal, ...postSubject } = postBody.data;
    expect(forensicSeal.verify(postSeal, postSubject).valid).toBe(true);

    // 5. Invalid marketOverrides returns 400
    const badResp = await app.inject({
      method: 'POST',
      url: '/api/v1/darwin/shadow-ledger/scan',
      payload: { marketOverrides: 'not-an-array' },
    });
    expect(badResp.statusCode).toBe(400);

    await app.close();
  });

  it('GET /api/v1/darwin/ontario-rails and POST /api/v1/darwin/ontario-rails/validate enforce CSA/CIRO 91-307 with Ed25519 Dual-Lock seals', async () => {
    const app = Fastify({ logger: false });
    await app.register(sealRoutes);
    await app.register(darwinRoutes, {
      server: {
        dataProvider: {
          async getHistoricalPrices(symbol: string) {
            return makeSyntheticPrices(symbol, 10, 0.001, 0.01, 77);
          },
        },
      },
    });
    await app.ready();

    // 1. GET full compliant Ontario Rails snapshot
    const getResp = await app.inject({
      method: 'GET',
      url: '/api/v1/darwin/ontario-rails?capital=50000',
      headers: { origin: 'https://frontier-alpha.metaventionsai.com' },
    });
    expect(getResp.statusCode).toBe(200);
    expect(getResp.headers['access-control-allow-origin']).toBe(
      'https://frontier-alpha.metaventionsai.com'
    );
    const getBody = getResp.json();
    expect(getBody.success).toBe(true);
    expect(getBody.meta.pqcReservedAlg).toBe('ML-DSA-65');
    expect(getBody.data.dryRun).toBe(true);
    expect(getBody.data.paperOnly).toBe(true);
    expect(getBody.data.ordersPlaced).toBe(0);
    expect(getBody.data.capitalRiskedUsd).toBe(0);
    expect(getBody.data.wealthsimplePredictTickets).toHaveLength(3);
    expect(getBody.data.ibkrForecastExTickets).toHaveLength(2);
    expect(getBody.data.ibkrBarbellTickets).toHaveLength(6);
    expect(getBody.data.blockedExamples).toHaveLength(4);
    expect(getBody.data.dualLock.dualLockPassed).toBe(true);

    // Verify GET snapshot Ed25519 receipt via /api/v1/seal/verify
    const { seal: snapSeal, ...snapSubject } = getBody.data;
    const snapVerify = await app.inject({
      method: 'POST',
      url: '/api/v1/seal/verify',
      payload: { receipt: snapSeal, subject: snapSubject },
    });
    expect(snapVerify.statusCode).toBe(200);
    expect(snapVerify.json().data.valid).toBe(true);
    expect(snapVerify.json().data.signedByThisServer).toBe(true);

    // 2. POST validate: approves IBKR Canada ForecastEx CPI contract
    const okResp = await app.inject({
      method: 'POST',
      url: '/api/v1/darwin/ontario-rails/validate',
      payload: {
        venue: 'ibkr_canada_forecastex',
        category: 'economic',
        symbolOrEvent: 'US Core CPI YoY > 2.8%',
        side: 'YES',
        notionalUsd: 500,
        maxNotionalUsd: 5000,
        ruleText:
          'Resolves YES if official Bureau of Labor Statistics (BLS) Core CPI YoY exceeds 2.8% at 2027-01-15T13:30:00Z; void if cancelled.',
      },
    });
    expect(okResp.statusCode).toBe(200);
    const okBody = okResp.json();
    expect(okBody.data.verdict).toBe('APPROVED_PAPER_TICKET');
    expect(okBody.data.allowed).toBe(true);
    expect(okBody.data.dryRun).toBe(true);
    expect(okBody.data.ordersPlaced).toBe(0);
    expect(okBody.data.ibkrOrderPayload.exchange).toBe('FORECASTX');
    const { seal: okSeal, ...okSubject } = okBody.data;
    const okVerify = await app.inject({
      method: 'POST',
      url: '/api/v1/seal/verify',
      payload: { receipt: okSeal, subject: okSubject },
    });
    expect(okVerify.statusCode).toBe(200);
    expect(okVerify.json().data.valid).toBe(true);

    // 3. POST validate: hard blocks NFL sports contract under CSA/CIRO 91-307
    const nflResp = await app.inject({
      method: 'POST',
      url: '/api/v1/darwin/ontario-rails/validate',
      payload: {
        venue: 'wealthsimple_predict',
        category: 'sports',
        symbolOrEvent: 'NFL Super Bowl Winner',
        side: 'YES',
        notionalUsd: 250,
        maxNotionalUsd: 2500,
      },
    });
    expect(nflResp.statusCode).toBe(200);
    const nflBody = nflResp.json();
    expect(nflBody.data.verdict).toBe('BLOCKED_BY_CSA_CIRO_91_307');
    expect(nflBody.data.allowed).toBe(false);
    expect(nflBody.data.wealthsimpleTicket).toBeNull();
    expect(nflBody.data.ordersPlaced).toBe(0);
    const { seal: nflSeal, ...nflSubject } = nflBody.data;
    expect(forensicSeal.verify(nflSeal, nflSubject).valid).toBe(true);

    // 4. POST validate: blocks offshore Polymarket Intl attempt
    const pmResp = await app.inject({
      method: 'POST',
      url: '/api/v1/darwin/ontario-rails/validate',
      payload: {
        venue: 'polymarket_intl',
        category: 'economic',
        symbolOrEvent: 'FOMC Cut 25 bps',
        side: 'YES',
        notionalUsd: 500,
        maxNotionalUsd: 5000,
      },
    });
    expect(pmResp.statusCode).toBe(200);
    expect(pmResp.json().data.verdict).toBe('BLOCKED_BY_CSA_CIRO_91_307');

    // 5. POST validate: blocks notional breach via Lock A MissionFileGate
    const capResp = await app.inject({
      method: 'POST',
      url: '/api/v1/darwin/ontario-rails/validate',
      payload: {
        venue: 'ibkr_canada_equities',
        category: 'equity',
        symbolOrEvent: 'VRT',
        side: 'BUY',
        notionalUsd: 20_000,
        maxNotionalUsd: 5_000,
      },
    });
    expect(capResp.statusCode).toBe(200);
    expect(capResp.json().data.verdict).toBe('BLOCKED_BY_MISSION_GATE');

    // 6. POST validate: returns 400 when required fields missing
    const badReq = await app.inject({
      method: 'POST',
      url: '/api/v1/darwin/ontario-rails/validate',
      payload: { venue: 'wealthsimple_predict' },
    });
    expect(badReq.statusCode).toBe(400);

    await app.close();
  });
});
