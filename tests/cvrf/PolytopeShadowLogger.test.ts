import { describe, it, expect, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { forensicSeal } from '../../src/forensics/ForensicSeal.js';
import {
  CROSS_VENUE_WORDING_BUFFER_BPS,
  auditShadowMarket,
  ceilCenticent,
  clampShadowClipUsd,
  computeBregmanSimplexDivergence,
  computeKalshiTakerFee,
  computePolymarketTakerFee,
  detectResolutionWordingRisk,
  parseKalshiOrderBook,
  parsePolymarketBaseFeeFlag,
  parsePolymarketOrderBook,
  resolvePolymarketFeeRate,
  runPolytopeShadowScan,
  walkBookForClip,
} from '../../src/cvrf/PolytopeShadowLogger.js';

function makeMockJsonResponse(payload: unknown, ok = true, status = 200): Response {
  return {
    ok,
    status,
    json: async () => payload,
  } as unknown as Response;
}

describe('POLYTOPE-ORACLE Live L2 Shadow Ledger (src/cvrf/PolytopeShadowLogger.ts)', () => {
  it('prevents Polymarket live ASC/DESC sorting bug by explicitly sorting bids DESC and asks ASC', () => {
    // Live Polymarket /book returns bids ASCENDING and asks DESCENDING
    const liveUnsortedBook = {
      bids: [
        { price: '0.01', size: '50000' },
        { price: '0.25', size: '4000' },
        { price: '0.42', size: '1200' },
      ],
      asks: [
        { price: '0.99', size: '80000' },
        { price: '0.60', size: '5000' },
        { price: '0.43', size: '800' },
        { price: '0.44', size: '1500' },
      ],
    };

    const parsed = parsePolymarketOrderBook(liveUnsortedBook);
    expect(parsed.bids.map((b) => b.price)).toEqual([0.42, 0.25, 0.01]);
    expect(parsed.asks.map((a) => a.price)).toEqual([0.43, 0.44, 0.6, 0.99]);
    expect(parsed.topBid).toBe(0.42);
    expect(parsed.topAsk).toBe(0.43);
    expect(parsed.midPrice).toBe(0.425);
    expect(parsed.spreadBps).toBe(100);

    // Walking $500 clip on BUY must hit 0.43 first (800 * 0.43 = $344) then 0.44 ($156), NEVER 0.99
    const walk = walkBookForClip(parsed.asks, 500, 'BUY');
    expect(walk.fullyFilled).toBe(true);
    expect(walk.topOfBookPrice).toBe(0.43);
    expect(walk.worstLevelPrice).toBe(0.44);
    expect(walk.levelsConsumed).toBe(2);
    expect(walk.avgFillPrice).toBeGreaterThan(0.43);
    expect(walk.avgFillPrice).toBeLessThan(0.44);
    expect(walk.vwapSlippageBps).toBeGreaterThan(0);

    // Even if raw unsorted asks are passed directly to walkBookForClip, it defensively sorts ASC
    const defensiveWalk = walkBookForClip(
      [
        { price: 0.99, size: 10000 },
        { price: 0.43, size: 2000 },
      ],
      500,
      'BUY'
    );
    expect(defensiveWalk.topOfBookPrice).toBe(0.43);
    expect(defensiveWalk.avgFillPrice).toBe(0.43);
    expect(defensiveWalk.vwapSlippageBps).toBe(0);
  });

  it('treats Polymarket base_fee: 1000 as a binary enabled flag (NOT 10%) and computes quadratic taker fees', () => {
    const enabled = parsePolymarketBaseFeeFlag({ base_fee: 1000 });
    expect(enabled.baseFeeRaw).toBe(1000);
    expect(enabled.feesEnabled).toBe(true);

    const disabled = parsePolymarketBaseFeeFlag({ base_fee: 0 });
    expect(disabled.baseFeeRaw).toBe(0);
    expect(disabled.feesEnabled).toBe(false);

    // Category defaults and Gamma feeSchedule.rate override
    expect(resolvePolymarketFeeRate('standard', null)).toBe(0.05);
    expect(resolvePolymarketFeeRate('crypto', null)).toBe(0.07);
    expect(resolvePolymarketFeeRate('econ', null)).toBe(0.01);
    expect(resolvePolymarketFeeRate('standard', 0.03)).toBe(0.03);

    // Quadratic formula: shares * rate * p * (1 - p) rounded to 5 decimals
    // 100 shares @ p=0.50, rate=0.05 -> 100 * 0.05 * 0.25 = $1.25 (NOT 10% = $5.00!)
    const feeAtHalf = computePolymarketTakerFee(100, 0.5, 0.05, true, false);
    expect(feeAtHalf).toBe(1.25);
    expect(feeAtHalf).toBeLessThan(5.0);

    // Rounded to 5 decimals
    const feePrecise = computePolymarketTakerFee(13.3333, 0.37, 0.07, true, false);
    expect(feePrecise).toBe(Number((13.3333 * 0.07 * 0.37 * 0.63).toFixed(5)));

    // Zero fee when base_fee === 0 or maker
    expect(computePolymarketTakerFee(100, 0.5, 0.05, false, false)).toBe(0);
    expect(computePolymarketTakerFee(100, 0.5, 0.05, true, true)).toBe(0);
  });

  it('enforces Kalshi binary duality (yes_asks from no_dollars bids, no_asks from yes_dollars bids)', () => {
    const rawKalshiOb = {
      orderbook_fp: {
        yes_dollars: [
          ['0.0800', '116.10'],
          ['0.0900', '20.20'],
        ],
        no_dollars: [
          ['0.8500', '12.60'],
          ['0.8600', '400.00'],
        ],
      },
    };

    const { yesBook, noBook } = parseKalshiOrderBook(rawKalshiOb);

    // Bids sorted DESC
    expect(yesBook.bids.map((b) => b.price)).toEqual([0.09, 0.08]);
    expect(noBook.bids.map((b) => b.price)).toEqual([0.86, 0.85]);

    // Buying YES walks yes_asks derived from no_dollars bids at (1 - p_no), sorted ASC
    expect(yesBook.asks.map((a) => a.price)).toEqual([0.14, 0.15]);
    expect(yesBook.asks[0].size).toBe(400);

    // Buying NO walks no_asks derived from yes_dollars bids at (1 - p_yes), sorted ASC
    expect(noBook.asks.map((a) => a.price)).toEqual([0.91, 0.92]);
    expect(noBook.asks[0].size).toBe(20.2);

    expect(yesBook.topAsk! + noBook.topAsk!).toBeCloseTo(1.05, 6);
  });

  it('computes exact Kalshi taker fee ceil_centicent(M * 0.07 * C * P * (1 - P)) peaking at $0.0175 at P=0.50', () => {
    expect(computeKalshiTakerFee(1, 0.5, 1, false)).toBe(0.0175);
    expect(computeKalshiTakerFee(100, 0.5, 1, false)).toBe(1.75);
    // Peak property: P=0.50 is strictly >= P=0.40 and P=0.60
    expect(computeKalshiTakerFee(1, 0.5)).toBeGreaterThan(computeKalshiTakerFee(1, 0.4));
    expect(computeKalshiTakerFee(1, 0.5)).toBeGreaterThan(computeKalshiTakerFee(1, 0.6));
    // Centicent ceiling rounds fractional sub-centicent values UP
    expect(ceilCenticent(0.0175001)).toBe(0.0176);
    expect(computeKalshiTakerFee(10, 0.33, 1, false)).toBe(0.1548);
    // Maker fee = $0
    expect(computeKalshiTakerFee(500, 0.5, 1, true)).toBe(0);
  });

  it('clamps clipUsd to [$50, $10,000] and flags THIN_DEPTH on partial fills', () => {
    expect(clampShadowClipUsd(undefined)).toBe(500);
    expect(clampShadowClipUsd(10)).toBe(50);
    expect(clampShadowClipUsd(50_000)).toBe(10_000);
    expect(clampShadowClipUsd(1250)).toBe(1250);

    const thinOpp = auditShadowMarket({
      id: 'thin-test',
      venue: 'polymarket',
      structure: 'BINARY_COMPLETENESS',
      marketId: 'thin-1',
      question: 'Will clean asset X exceed $100?',
      rulesText: 'Simple spot close settlement.',
      category: 'standard',
      volume24hUsd: 2500,
      clipUsd: 500,
      legs: [
        {
          outcomeLabel: 'YES',
          tokenId: 'yes-1',
          book: parsePolymarketOrderBook({
            bids: [{ price: '0.44', size: '50' }],
            asks: [{ price: '0.45', size: '100' }], // only $45 available
          }),
          feeRate: 0.05,
          baseFeeEnabled: true,
        },
        {
          outcomeLabel: 'NO',
          tokenId: 'no-1',
          book: parsePolymarketOrderBook({
            bids: [{ price: '0.49', size: '1000' }],
            asks: [{ price: '0.50', size: '2000' }],
          }),
          feeRate: 0.05,
          baseFeeEnabled: true,
        },
      ],
    });

    expect(thinOpp.fullyFilled).toBe(false);
    expect(thinOpp.verdict).toBe('THIN_DEPTH');
    expect(thinOpp.modifiedKellyFraction).toBe(0);
  });

  it('flags FEE_EATEN_ILLUSION when gross mid edge > 0 is erased by L2 VWAP, fees, and Leg-2 delay', () => {
    // Mid sum = 0.485 + 0.495 = 0.98 (+200 bps gross mid illusion),
    // but ask sum = 0.495 + 0.505 = 1.00 (0 bps before fees) and taker fees + Leg-2 delay make net < 0.
    const illusion = auditShadowMarket({
      id: 'illusion-test',
      venue: 'polymarket',
      structure: 'BINARY_COMPLETENESS',
      marketId: 'ill-1',
      question: 'Will spot gold close above $3000?',
      rulesText: 'Clean COMEX close settlement.',
      category: 'standard',
      volume24hUsd: 150_000,
      clipUsd: 500,
      legs: [
        {
          outcomeLabel: 'YES',
          tokenId: 'ill-yes',
          book: parsePolymarketOrderBook({
            bids: [{ price: '0.475', size: '5000' }],
            asks: [{ price: '0.495', size: '5000' }],
          }),
          feeRate: 0.05,
          baseFeeEnabled: true,
        },
        {
          outcomeLabel: 'NO',
          tokenId: 'ill-no',
          book: parsePolymarketOrderBook({
            bids: [{ price: '0.485', size: '5000' }],
            asks: [{ price: '0.505', size: '5000' }],
          }),
          feeRate: 0.05,
          baseFeeEnabled: true,
        },
      ],
    });

    expect(illusion.fullyFilled).toBe(true);
    expect(illusion.grossMidEdgeBps).toBeGreaterThan(0);
    expect(illusion.netEdgeBpsAfterLegHaircut).toBeLessThanOrEqual(0);
    expect(illusion.verdict).toBe('FEE_EATEN_ILLUSION');
    expect(illusion.takerFeesUsd).toBeGreaterThan(0);
    expect(illusion.leg2DelayBps).toBeGreaterThan(0);
  });

  it('flags resolution-wording BASIS_RISK_TRAP (arXiv:2508.03474 >= 1500 bps) vs clean NET_EDGE_EXECUTABLE', () => {
    const lowWording = detectResolutionWordingRisk('Will Team A score more than 100 points?');
    expect(lowWording.risk).toBe('LOW');
    expect(lowWording.crossVenueBufferRequiredBps).toBe(0);

    const medWording = detectResolutionWordingRisk('Will inflation fall by December?');
    expect(medWording.risk).toBe('MEDIUM');
    expect(medWording.triggers).toContain('by');

    const highWording = detectResolutionWordingRisk(
      'Resolves YES if officially announced and confirmed before 11:59 PM ET based on preliminary certified data, subject to dispute.'
    );
    expect(highWording.risk).toBe('HIGH_BASIS_RISK');
    expect(highWording.crossVenueBufferRequiredBps).toBe(CROSS_VENUE_WORDING_BUFFER_BPS);
    expect(highWording.triggers).toEqual(
      expect.arrayContaining(['official', 'announced', 'confirmed', 'before', 'ET', 'preliminary', 'certified', 'dispute'])
    );

    const deepDislocatedLegs = [
      {
        outcomeLabel: 'YES',
        tokenId: 'exec-yes',
        book: parsePolymarketOrderBook({
          bids: [{ price: '0.41', size: '20000' }],
          asks: [{ price: '0.42', size: '20000' }],
        }),
        feeRate: 0.01,
        baseFeeEnabled: true,
      },
      {
        outcomeLabel: 'NO',
        tokenId: 'exec-no',
        book: parsePolymarketOrderBook({
          bids: [{ price: '0.47', size: '20000' }],
          asks: [{ price: '0.48', size: '20000' }],
        }),
        feeRate: 0.01,
        baseFeeEnabled: true,
      },
    ];

    // Clean wording -> NET_EDGE_EXECUTABLE with positive modified fractional Kelly
    const executable = auditShadowMarket({
      id: 'exec-clean',
      venue: 'polymarket',
      structure: 'BINARY_COMPLETENESS',
      marketId: 'exec-clean',
      question: 'Will index level finish above 5000?',
      rulesText: 'Objective closing print.',
      category: 'econ',
      volume24hUsd: 800_000,
      clipUsd: 500,
      legs: deepDislocatedLegs,
    });
    expect(executable.verdict).toBe('NET_EDGE_EXECUTABLE');
    expect(executable.netEdgeBpsAfterLegHaircut).toBeGreaterThan(0);
    expect(executable.modifiedKellyFraction).toBeGreaterThan(0);
    expect(executable.kellyScaleFactor).toBeCloseTo(0.25 * Math.sqrt(executable.estimatedFillProb), 3);

    // Same prices with HIGH_BASIS_RISK wording -> BASIS_RISK_TRAP (never NET_EDGE_EXECUTABLE!)
    const trap = auditShadowMarket({
      id: 'exec-trap',
      venue: 'polymarket',
      structure: 'BINARY_COMPLETENESS',
      marketId: 'exec-trap',
      question: 'Will policy be officially announced before 5 PM ET?',
      rulesText: 'Preliminary certified confirmation subject to dispute.',
      category: 'econ',
      volume24hUsd: 800_000,
      clipUsd: 500,
      legs: deepDislocatedLegs,
    });
    expect(trap.wordingRisk).toBe('HIGH_BASIS_RISK');
    expect(trap.verdict).toBe('BASIS_RISK_TRAP');
    expect(trap.modifiedKellyFraction).toBe(0);

    // Bregman KL divergence: 0 on coherent simplex, > 0 on incoherent ask sum
    expect(computeBregmanSimplexDivergence([0.4, 0.6], [0.4, 0.6])).toBe(0);
    expect(computeBregmanSimplexDivergence([0.42, 0.48], [0.415, 0.475])).toBeGreaterThan(0);
  });

  it('runs end-to-end mocked live scan (binary + 3-outcome simplex + Kalshi duality) with verifiable Ed25519 seal', async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes('gamma-api.polymarket.com/markets')) {
        return makeMockJsonResponse([
          {
            id: 'pm-101',
            question: 'Will US CPI YoY exceed 3.0%?',
            description: 'Clean CPI index print.',
            outcomes: '["Yes", "No"]',
            outcomePrices: '["0.46", "0.54"]',
            clobTokenIds: '["tok-yes-101", "tok-no-101"]',
            volume24hr: 500000,
            feeSchedule: { rate: 0.01, exponent: 1, takerOnly: true },
            feesEnabled: true,
          },
        ]);
      }
      if (url.includes('gamma-api.polymarket.com/events')) {
        return makeMockJsonResponse([
          {
            id: 'ev-simplex-3',
            title: 'Fed January Rate Decision',
            description: 'Mutually exclusive FOMC decision outcomes.',
            negRisk: true,
            volume24hr: 900000,
            markets: [
              {
                id: 'sx-1',
                groupItemTitle: 'Cut 25 bps',
                active: true,
                closed: false,
                clobTokenIds: '["sx-tok-1", "sx-no-1"]',
                outcomePrices: '["0.20", "0.80"]',
                feeSchedule: { rate: 0.01 },
                feesEnabled: true,
              },
              {
                id: 'sx-2',
                groupItemTitle: 'Hold',
                active: true,
                closed: false,
                clobTokenIds: '["sx-tok-2", "sx-no-2"]',
                outcomePrices: '["0.70", "0.30"]',
                feeSchedule: { rate: 0.01 },
                feesEnabled: true,
              },
              {
                id: 'sx-3',
                groupItemTitle: 'Hike 25 bps',
                active: true,
                closed: false,
                clobTokenIds: '["sx-tok-3", "sx-no-3"]',
                outcomePrices: '["0.10", "0.90"]',
                feeSchedule: { rate: 0.01 },
                feesEnabled: true,
              },
            ],
          },
        ]);
      }
      if (url.includes('clob.polymarket.com/fee-rate')) {
        return makeMockJsonResponse({ base_fee: 1000 });
      }
      if (url.includes('clob.polymarket.com/book?token_id=tok-yes-101')) {
        return makeMockJsonResponse({
          bids: [{ price: '0.45', size: '4000' }],
          asks: [{ price: '0.99', size: '4000' }, { price: '0.47', size: '4000' }],
        });
      }
      if (url.includes('clob.polymarket.com/book?token_id=tok-no-101')) {
        return makeMockJsonResponse({
          bids: [{ price: '0.53', size: '4000' }],
          asks: [{ price: '0.99', size: '4000' }, { price: '0.55', size: '4000' }],
        });
      }
      if (url.includes('clob.polymarket.com/book?token_id=sx-tok-1')) {
        return makeMockJsonResponse({
          bids: [{ price: '0.19', size: '5000' }],
          asks: [{ price: '0.21', size: '5000' }],
        });
      }
      if (url.includes('clob.polymarket.com/book?token_id=sx-tok-2')) {
        return makeMockJsonResponse({
          bids: [{ price: '0.69', size: '5000' }],
          asks: [{ price: '0.71', size: '5000' }],
        });
      }
      if (url.includes('clob.polymarket.com/book?token_id=sx-tok-3')) {
        return makeMockJsonResponse({
          bids: [{ price: '0.09', size: '5000' }],
          asks: [{ price: '0.11', size: '5000' }],
        });
      }
      if (url.includes('kalshi.com/trade-api/v2/markets?')) {
        return makeMockJsonResponse({
          markets: [
            {
              ticker: 'KXCPI-DEC',
              title: 'Will December CPI come in above 2.9%?',
              rules_primary: 'Settled on official BLS print.',
              yes_bid_dollars: '0.4400',
              no_bid_dollars: '0.5400',
              volume_24h_fp: '15000.00',
            },
          ],
        });
      }
      if (url.includes('kalshi.com/trade-api/v2/events?')) {
        return makeMockJsonResponse({ events: [] });
      }
      if (url.includes('kalshi.com/trade-api/v2/markets/KXCPI-DEC/orderbook')) {
        return makeMockJsonResponse({
          orderbook_fp: {
            yes_dollars: [['0.4300', '3000.00'], ['0.4400', '3000.00']],
            no_dollars: [['0.5300', '3000.00'], ['0.5400', '3000.00']],
          },
        });
      }
      throw new Error(`Unexpected URL: ${url}`);
    });

    const report = await runPolytopeShadowScan({
      clipUsd: 500,
      fetchImpl: fetchMock as unknown as typeof fetch,
    });

    expect(report.dryRun).toBe(true);
    expect(report.ordersPlaced).toBe(0);
    expect(report.capitalRiskedUsd).toBe(0);
    expect(report.paperTradingOnly).toBe(true);
    expect(report.provesByteCommitmentOnly).toBe(true);
    expect(report.source).toBe('live_clob_l2');
    expect(report.venues.polymarket.live).toBe(true);
    expect(report.venues.kalshi.live).toBe(true);
    expect(report.summary.binaryMarketsScanned).toBe(2);
    expect(report.summary.simplexEventsScanned).toBe(1);
    expect(report.opportunities).toHaveLength(3);

    // Verify Ed25519 seal matches ForensicSeal exactly
    expect(report.seal.algorithm).toBe('Ed25519');
    expect(report.seal.subjectType).toBe('shadow_ledger_snapshot');
    const { seal, ...subject } = report;
    const verified = forensicSeal.verify(seal, subject);
    expect(verified.valid).toBe(true);
    expect(verified.signedByThisServer).toBe(true);
  });

  it('falls back cleanly with live: false when venues fail, and contains zero em/en dashes', async () => {
    const failingFetch = vi.fn(async () => {
      throw new Error('network timeout');
    });

    const fallback = await runPolytopeShadowScan({
      clipUsd: 500,
      fetchImpl: failingFetch as unknown as typeof fetch,
    });
    expect(fallback.source).toBe('deterministic_offline_fallback');
    expect(fallback.venues.polymarket.live).toBe(false);
    expect(fallback.venues.kalshi.live).toBe(false);
    expect(fallback.opportunities.length).toBeGreaterThanOrEqual(3);
    expect(fallback.dryRun).toBe(true);
    expect(fallback.ordersPlaced).toBe(0);
    expect(fallback.capitalRiskedUsd).toBe(0);

    const { seal, ...subject } = fallback;
    expect(forensicSeal.verify(seal, subject).valid).toBe(true);

    // Zero em dashes (\u2014) or en dashes (\u2013) in source and serialized output
    const srcPath = fileURLToPath(new URL('../../src/cvrf/PolytopeShadowLogger.ts', import.meta.url));
    const srcText = readFileSync(srcPath, 'utf-8');
    expect(srcText).not.toMatch(/[\u2013\u2014]/);
    expect(JSON.stringify(fallback)).not.toMatch(/[\u2013\u2014]/);
  });
});
