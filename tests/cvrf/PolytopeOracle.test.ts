import { describe, it, expect, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { forensicSeal } from '../../src/forensics/ForensicSeal.js';
import {
  DEFAULT_POLYTOPE_CONSTRAINTS,
  detectPolytopeViolations,
  parseKalshiMarkets,
  parsePolymarketMarkets,
  projectCoherentProbabilities,
  runPolytopeOracleScan,
} from '../../src/cvrf/PolytopeOracle.js';
import {
  evaluateThymusPreMortem,
  logit,
} from '../../src/cvrf/ThymusPreMortem.js';

function makeMockJsonResponse(payload: unknown, ok = true, status = 200): Response {
  return {
    ok,
    status,
    json: async () => payload,
  } as unknown as Response;
}

describe('POLYTOPE-ORACLE (src/cvrf/PolytopeOracle.ts)', () => {
  it('parses Polymarket and Kalshi live market payloads while filtering sports noise', () => {
    const pmRaw = [
      {
        id: 'pm-sports-1',
        question: 'Clippers vs. Hornets',
        outcomePrices: '["0.42", "0.58"]',
        volume24hr: 900000,
        liquidity: 150000,
      },
      {
        id: 'pm-fed-hike',
        question: 'Will the Fed increase interest rates by 25 bps after the January 2027 meeting?',
        outcomePrices: '["0.785", "0.215"]',
        volume24hr: 240000,
        liquidity: 980000,
      },
      {
        id: 'pm-fed-cut',
        question: 'Will the Fed decrease interest rates by 25 bps after the January 2027 meeting?',
        outcomePrices: ['0.32', '0.68'],
        volume24hr: 180000,
        liquidity: 420000,
      },
    ];
    const parsedPm = parsePolymarketMarkets(pmRaw);
    expect(parsedPm.totalCount).toBe(3);
    expect(parsedPm.pricedCount).toBe(3);
    expect(parsedPm.quotes).toHaveLength(2);
    expect(parsedPm.quotes[0].marketId).toBe('pm-fed-hike');
    expect(parsedPm.quotes[0].yesProb).toBe(0.785);
    expect(parsedPm.quotes[0].category).toBe('rates');

    const kalshiRaw = {
      markets: [
        {
          ticker: 'KXMVECROSSCATEGORY-S2026PARLAY-1',
          title: 'yes Cleveland,yes Boston,yes Anthony Davis: 20+',
          yes_bid_dollars: '0.0000',
          yes_ask_dollars: '1.0000',
        },
        {
          ticker: 'KXAI-CAPEX-2026',
          title: 'Will NVIDIA and hyperscaler AI capex delay past Q4 2026?',
          yes_bid_dollars: '0.4600',
          yes_ask_dollars: '0.5000',
          volume_24h_fp: '55000',
          open_interest_fp: '120000',
        },
        {
          ticker: 'KXPOWER-GRID-2026',
          title: 'Will US data center power grid shortage exceed 15GW in 2026?',
          yes_bid: 64,
          yes_ask: 68,
          volume_24h: 32000,
          liquidity: 88000,
        },
      ],
    };
    const parsedKa = parseKalshiMarkets(kalshiRaw);
    expect(parsedKa.totalCount).toBe(3);
    expect(parsedKa.pricedCount).toBe(2);
    expect(parsedKa.quotes).toHaveLength(2);
    expect(parsedKa.quotes[0].marketId).toBe('KXAI-CAPEX-2026');
    expect(parsedKa.quotes[0].yesProb).toBe(0.48);
    expect(parsedKa.quotes[1].marketId).toBe('KXPOWER-GRID-2026');
    expect(parsedKa.quotes[1].yesProb).toBe(0.66);
  });

  it('maps live Polymarket + Kalshi markets into the 6-node polytope, repairs all breaches, enforces R0=0 and dryRun=true, and issues a verifiable Ed25519 seal', async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes('gamma-api.polymarket.com')) {
        return makeMockJsonResponse([
          {
            id: '3215013',
            question: 'Will the Fed increase interest rates by 25 bps after the January 2027 meeting?',
            outcomePrices: '["0.76", "0.24"]',
            volume24hr: 310000,
            liquidity: 900000,
          },
          {
            id: '3215011',
            question: 'Will the Fed decrease interest rates by 25 bps after the January 2027 meeting?',
            outcomePrices: '["0.38", "0.62"]',
            volume24hr: 210000,
            liquidity: 500000,
          },
        ]);
      }
      if (url.includes('kalshi.com')) {
        return makeMockJsonResponse({
          markets: [
            {
              ticker: 'KXGRID-15GW',
              title: 'Will US data center power grid shortage exceed 15GW?',
              yes_bid_dollars: '0.6700',
              yes_ask_dollars: '0.7100',
              volume_24h_fp: '95000',
            },
            {
              ticker: 'KXHYPE-CAPEX',
              title: 'Will hyperscaler AI capex delay in 2026?',
              yes_bid_dollars: '0.4900',
              yes_ask_dollars: '0.5300',
              volume_24h_fp: '80000',
            },
          ],
        });
      }
      throw new Error(`Unexpected URL: ${url}`);
    }) as unknown as typeof fetch;

    const report = await runPolytopeOracleScan({
      capitalUsd: 100_000,
      fetchImpl: fetchMock,
    });

    expect(report.dryRun).toBe(true);
    expect(report.source).toBe('live_prediction_markets');
    expect(report.venues.polymarket.live).toBe(true);
    expect(report.venues.polymarket.count).toBe(2);
    expect(report.venues.kalshi.live).toBe(true);
    expect(report.venues.kalshi.count).toBe(2);
    expect(report.matchedLiveNodeCount).toBe(4);
    expect(report.nodeCount).toBe(6);
    expect(report.violationsBefore).toBeGreaterThanOrEqual(3);
    expect(report.violationsAfter).toBe(0);
    expect(report.coherenceEdgeBps).toBeGreaterThan(0);
    expect(report.crowdingR0After).toBe(0);
    expect(report.kellyFraction).toBe(0.25);
    expect(report.maxSingleWeight).toBe(0.2);

    // Every hedge leg must enforce dryRun=true and single-node cap <= 0.20
    expect(report.hedgeLegs.every((leg) => leg.dryRun === true)).toBe(true);
    expect(report.hedgeLegs.every((leg) => leg.deltaWeight <= 0.2 + 1e-9)).toBe(true);
    expect(report.grossAllocatedWeight).toBeLessThanOrEqual(0.8 + 1e-9);

    // Verify Ed25519 ForensicSeal against exact pre-commit payload
    const { seal, ...subject } = report;
    expect(seal.algorithm).toBe('Ed25519');
    expect(seal.receiptId).toBe(seal.sealId);
    expect(seal.payloadHash).toBe(seal.subjectHash);
    expect(seal.sealedAt).toBe(seal.issuedAt);
    expect(seal.signature.length).toBeGreaterThan(32);
    expect(seal.publicKey.length).toBeGreaterThan(32);

    const verification = forensicSeal.verify(seal, subject);
    expect(verification.valid).toBe(true);
    expect(verification.reasons).toEqual([]);
    expect(verification.signedByThisServer).toBe(true);
  });

  it('gracefully falls back to verified_fallback_snapshot when both upstream venues fail or time out', async () => {
    const failingFetch = vi.fn(async () => {
      throw new Error('AbortError: venue timeout');
    }) as unknown as typeof fetch;

    const report = await runPolytopeOracleScan({
      capitalUsd: 100_000,
      fetchImpl: failingFetch,
    });

    expect(report.dryRun).toBe(true);
    expect(report.source).toBe('verified_fallback_snapshot');
    expect(report.venues.polymarket.live).toBe(false);
    expect(report.venues.polymarket.count).toBe(0);
    expect(report.venues.kalshi.live).toBe(false);
    expect(report.venues.kalshi.count).toBe(0);
    expect(report.matchedLiveNodeCount).toBe(0);
    expect(report.violationsBefore).toBe(4);
    expect(report.violationsAfter).toBe(0);
    expect(report.coherenceEdgeBps).toBe(3340);
    expect(report.crowdingR0Before).toBeGreaterThan(0);
    expect(report.crowdingR0After).toBe(0);
    expect(report.hedgeLegs.some((leg) => leg.quarantined && leg.cluster === 'POWER_THERMAL')).toBe(
      true
    );

    const { seal, ...subject } = report;
    expect(forensicSeal.verify(seal, subject).valid).toBe(true);
  });

  it('detects Frechet lower-bound violations and projects them to zero residual violations', () => {
    const probs = {
      grid_power_shortage: 0.85,
      hyperscaler_capex_delay: 0.9,
      dc_thermal_backlog: 0.9,
      fed_emergency_cut: 0.8,
      fed_rate_hike: 0.1,
      grid_and_cut_stagflation: 0.2, // < max(0, 0.85 + 0.80 - 1.0) = 0.65
    };
    const before = detectPolytopeViolations(probs, DEFAULT_POLYTOPE_CONSTRAINTS);
    expect(before.some((v) => v.violationType === 'FRECHET_LOWER_VIOLATION')).toBe(true);

    const projected = projectCoherentProbabilities(probs, DEFAULT_POLYTOPE_CONSTRAINTS);
    const after = detectPolytopeViolations(projected, DEFAULT_POLYTOPE_CONSTRAINTS, 1e-4);
    expect(after).toHaveLength(0);
    expect(projected.grid_and_cut_stagflation).toBeGreaterThanOrEqual(0.65 - 1e-4);
  });
});

describe('DARWIN-THYMUS PreMortem Gate (src/cvrf/ThymusPreMortem.ts)', () => {
  it('computes exact S_immune(x) log-odds equation and allows safe demo commits with Ed25519 seal', () => {
    const report = evaluateThymusPreMortem({});
    const expected = logit(0.78) - 0.85 * (1 - 0.04) * logit(0.66);

    expect(report.dryRun).toBe(true);
    expect(report.verdict).toBe('COMMIT_ALLOWED');
    expect(report.sImmune).toBeCloseTo(expected, 5);
    expect(report.dKlUnseen).toBe(0);
    expect(report.epitopeMatched).toBe(true);
    expect(report.matchedAntibodies).toHaveLength(1);
    expect(report.cepAudit.status).toBe('CERTIFIED');

    const { seal, ...subject } = report;
    const verification = forensicSeal.verify(seal, subject);
    expect(verification.valid).toBe(true);
    expect(verification.signedByThisServer).toBe(true);
  });

  it('vetoes high-risk matched actions pre-execution when S_immune < vetoThreshold', () => {
    const report = evaluateThymusPreMortem({
      actionId: 'trade-risky-clone-99',
      epitopeKey: 'portfolio::rebalance::crowded_clone',
      pClean: 0.62,
      pAnti: 0.9,
      antibodyQ: 0.02,
      lambda: 1.0,
      vetoThreshold: 0.0,
    });

    const expected = logit(0.62) - 1.0 * (1 - 0.02) * logit(0.9);
    expect(expected).toBeLessThan(0);
    expect(report.verdict).toBe('VETOED_PRE_EXECUTION');
    expect(report.sImmune).toBeCloseTo(expected, 5);
    expect(report.matchedAntibodies).toHaveLength(1);
    expect(report.dryRun).toBe(true);
  });

  it('guarantees exact D_KL = 0 and zero penalty on unseen non-matching structural epitopes', () => {
    const report = evaluateThymusPreMortem({
      actionId: 'unseen-task-01',
      epitopeKey: 'unseen_domain::novel_surface::clean_locus',
      pClean: 0.72,
      pAnti: 0.95,
      lambda: 1.5,
    });

    expect(report.epitopeMatched).toBe(false);
    expect(report.matchedAntibodies).toHaveLength(0);
    expect(report.maxAntibodyPenalty).toBe(0);
    expect(report.sImmune).toBeCloseTo(logit(0.72), 5);
    expect(report.dKlUnseen).toBe(0);
    expect(report.dKlFromFreehand).toBe(0);
    expect(report.verdict).toBe('COMMIT_ALLOWED');
  });

  it('quarantines unfair verifiers via Metamorphic CEP when V(w+)=1 and V(T(w+))=0', () => {
    const report = evaluateThymusPreMortem({
      actionId: 'verifier-cep-check-01',
      pClean: 0.9,
      pAnti: 0.55,
      cepWitnessPass: true,
      cepPerturbedPass: false,
    });

    expect(report.cepAudit.status).toBe('UNFAIR_TEST');
    expect(report.cepAudit.cepViolation).toBe(true);
    expect(report.verdict).toBe('QUARANTINE_VERIFIER');
    expect(report.dryRun).toBe(true);
  });

  it('contains zero em dashes across PolytopeOracle.ts and ThymusPreMortem.ts', () => {
    const polytopeSrc = readFileSync(
      fileURLToPath(new URL('../../src/cvrf/PolytopeOracle.ts', import.meta.url)),
      'utf-8'
    );
    const premortemSrc = readFileSync(
      fileURLToPath(new URL('../../src/cvrf/ThymusPreMortem.ts', import.meta.url)),
      'utf-8'
    );
    expect(polytopeSrc).not.toContain('\u2014');
    expect(premortemSrc).not.toContain('\u2014');
  });
});
