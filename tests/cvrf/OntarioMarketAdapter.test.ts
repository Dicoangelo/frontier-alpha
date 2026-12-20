import { describe, it, expect, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { forensicSeal } from '../../src/forensics/ForensicSeal.js';
import {
  ONTARIO_ALLOWED_CATEGORIES,
  ONTARIO_ALLOWED_VENUES,
  ONTARIO_BLOCKED_VENUES,
  buildOntarioRailsSnapshot,
  probeIbkrClientPortalGateway,
  validateOntarioCompliance,
  validateOntarioPaperTicket,
} from '../../src/cvrf/OntarioMarketAdapter.js';

describe('Ontario-Compliant Market Adapter (src/cvrf/OntarioMarketAdapter.ts)', () => {
  it('enforces fail-closed CSA/CIRO Staff Notice 91-307 & Bulletin 26-0215 gate', () => {
    // Allowed venues and categories pass
    expect(
      validateOntarioCompliance({
        venue: 'wealthsimple_predict',
        category: 'economic',
        symbolOrEvent: 'Bank of Canada Overnight Rate <= 2.75%',
      }).allowed
    ).toBe(true);
    expect(
      validateOntarioCompliance({
        venue: 'ibkr_canada_forecastex',
        category: 'climate',
        symbolOrEvent: 'NOAA Atlantic Named Storms >= 14',
      }).allowed
    ).toBe(true);
    expect(
      validateOntarioCompliance({
        venue: 'ibkr_canada_equities',
        category: 'equity',
        symbolOrEvent: 'VRT',
      }).allowed
    ).toBe(true);
    expect(
      validateOntarioCompliance({
        venue: 'ibkr_canada_options',
        category: 'option',
        symbolOrEvent: 'GLD 2027-01-15 280C',
      }).allowed
    ).toBe(true);
    expect(
      validateOntarioCompliance({
        venue: 'questrade_equities',
        category: 'etf',
        symbolOrEvent: 'XLU',
      }).allowed
    ).toBe(true);

    // Hard block sports & entertainment categories
    const sportsRes = validateOntarioCompliance({
      venue: 'wealthsimple_predict',
      category: 'sports',
      symbolOrEvent: 'Toronto Maple Leafs Stanley Cup',
    });
    expect(sportsRes.allowed).toBe(false);
    expect(sportsRes.verdict).toBe('BLOCKED_BY_CSA_CIRO_91_307');
    expect(sportsRes.violations.some((v) => v.code === 'PROHIBITED_SPORTS_CATEGORY')).toBe(true);

    const entRes = validateOntarioCompliance({
      venue: 'ibkr_canada_forecastex',
      category: 'entertainment',
      symbolOrEvent: 'Oscars Best Picture Winner',
    });
    expect(entRes.allowed).toBe(false);
    expect(entRes.verdict).toBe('BLOCKED_BY_CSA_CIRO_91_307');
    expect(entRes.violations.some((v) => v.code === 'PROHIBITED_ENTERTAINMENT_CATEGORY')).toBe(true);

    // Keyword filter blocks disguised sports/entertainment contracts even under category='economic'
    const disguisedKeywords = [
      'NFL Week 10 Winner',
      'NBA Finals MVP',
      'MLB World Series',
      'NHL Playoffs',
      'Soccer World Cup',
      'Super Bowl Halftime Audience',
      'Oscars Best Director',
      'UFC Main Event',
      'F1 Constructors Title',
      'Tennis Wimbledon Final',
      'Summer Box Office Total',
      'Grammy Album of the Year',
    ];
    for (const label of disguisedKeywords) {
      const check = validateOntarioCompliance({
        venue: 'wealthsimple_predict',
        category: 'economic',
        symbolOrEvent: label,
      });
      expect(check.allowed).toBe(false);
      expect(check.verdict).toBe('BLOCKED_BY_CSA_CIRO_91_307');
      expect(check.matchedProhibitedKeywords.length).toBeGreaterThan(0);
    }

    // Hard block offshore Polymarket Intl and direct Kalshi retail venues
    const pmBlocked = validateOntarioCompliance({
      venue: 'polymarket_intl',
      category: 'economic',
      symbolOrEvent: 'US CPI > 2.8%',
    });
    expect(pmBlocked.allowed).toBe(false);
    expect(pmBlocked.verdict).toBe('BLOCKED_BY_CSA_CIRO_91_307');
    expect(pmBlocked.violations[0].code).toBe('OFFSHORE_POLYMARKET_INTL_PROHIBITED');

    const kalshiBlocked = validateOntarioCompliance({
      venue: 'kalshi_direct',
      category: 'economic',
      symbolOrEvent: 'KXCPI-CORE',
    });
    expect(kalshiBlocked.allowed).toBe(false);
    expect(kalshiBlocked.verdict).toBe('BLOCKED_BY_CSA_CIRO_91_307');
    expect(kalshiBlocked.violations[0].code).toBe('DIRECT_KALSHI_CANADA_RESTRICTED');

    // Fail-closed on unknown venue, unknown category, and crowding R0 > 0.75
    expect(
      validateOntarioCompliance({
        venue: 'unregulated_offshore_dex',
        category: 'economic',
        symbolOrEvent: 'CPI',
      }).allowed
    ).toBe(false);
    expect(
      validateOntarioCompliance({
        venue: 'wealthsimple_predict',
        category: 'celebrity_gossip',
        symbolOrEvent: 'Event',
      }).allowed
    ).toBe(false);
    expect(
      validateOntarioCompliance({
        venue: 'ibkr_canada_equities',
        category: 'equity',
        symbolOrEvent: 'VRT',
        crowdingR0: 1.2,
      }).allowed
    ).toBe(false);
  });

  it('enforces Lock A MissionFileGate + Lock B CSA/CIRO 91-307 with verifiable Ed25519 Dual-Lock seals', () => {
    // 1. Approved IBKR ForecastEx CPI ticket
    const approved = validateOntarioPaperTicket({
      venue: 'ibkr_canada_forecastex',
      category: 'economic',
      symbolOrEvent: 'FX-USCPI-YOY > 2.8%',
      side: 'YES',
      notionalUsd: 500,
      maxNotionalUsd: 5000,
      limitPrice: 0.48,
      endDate: '2027-01-15T13:30:00Z',
      ruleText:
        'Resolves YES if Bureau of Labor Statistics (BLS) US Core CPI YoY exceeds 2.8% at 2027-01-15T13:30:00Z; void if cancelled.',
    });
    expect(approved.verdict).toBe('APPROVED_PAPER_TICKET');
    expect(approved.allowed).toBe(true);
    expect(approved.dryRun).toBe(true);
    expect(approved.paperOnly).toBe(true);
    expect(approved.ordersPlaced).toBe(0);
    expect(approved.capitalRiskedUsd).toBe(0);
    expect(approved.ibkrOrderPayload?.exchange).toBe('FORECASTX');
    expect(approved.ibkrOrderPayload?.dryRun).toBe(true);
    expect(approved.dualLock.dualLockPassed).toBe(true);
    expect(approved.dualLock.pqcReservedAlg).toBe('ML-DSA-65');
    expect(approved.ruleAudit.missingFields).toEqual([]);
    expect(approved.seal.algorithm).toBe('Ed25519');
    expect(approved.seal.pqcReservedAlg).toBe('ML-DSA-65');
    const { seal: appSeal, ...appSubject } = approved;
    expect(forensicSeal.verify(appSeal, appSubject).valid).toBe(true);

    // 2. Approved Wealthsimple Predict ticket returns manual checklist (no public API)
    const wsTicket = validateOntarioPaperTicket({
      venue: 'wealthsimple_predict',
      category: 'financial',
      symbolOrEvent: 'S&P 500 Quarterly Close Above 6000',
      side: 'YES',
      notionalUsd: 250,
      maxNotionalUsd: 2500,
      limitPrice: 0.6,
    });
    expect(wsTicket.verdict).toBe('APPROVED_PAPER_TICKET');
    expect(wsTicket.executionMode).toBe('MANUAL_CHECKLIST_NO_PUBLIC_API');
    expect(wsTicket.wealthsimpleTicket?.manualChecklist.length).toBeGreaterThanOrEqual(5);
    expect(wsTicket.ibkrOrderPayload).toBeNull();

    // 3. Notional cap breach fails Lock A (BLOCKED_BY_MISSION_GATE) while Lock B passes
    const breach = validateOntarioPaperTicket({
      venue: 'ibkr_canada_equities',
      category: 'equity',
      symbolOrEvent: 'VRT',
      side: 'BUY',
      notionalUsd: 25_000,
      maxNotionalUsd: 5_000,
    });
    expect(breach.verdict).toBe('BLOCKED_BY_MISSION_GATE');
    expect(breach.allowed).toBe(false);
    expect(breach.dualLock.lockB.passed).toBe(true);
    expect(breach.dualLock.lockA.passed).toBe(false);
    expect(breach.ibkrOrderPayload).toBeNull();
    const { seal: breachSeal, ...breachSubject } = breach;
    expect(forensicSeal.verify(breachSeal, breachSubject).valid).toBe(true);

    // 4. Attempting dryRun: false fails Lock A LIVE_EXECUTION_BLOCKED
    const liveAttempt = validateOntarioPaperTicket({
      venue: 'ibkr_canada_equities',
      category: 'equity',
      symbolOrEvent: 'GLD',
      side: 'BUY',
      notionalUsd: 500,
      maxNotionalUsd: 5000,
      dryRun: false,
    });
    expect(liveAttempt.verdict).toBe('BLOCKED_BY_MISSION_GATE');
    expect(liveAttempt.dryRun).toBe(true);
    expect(liveAttempt.ordersPlaced).toBe(0);
    expect(
      liveAttempt.dualLock.lockA.violations.some((v) => v.code === 'LIVE_EXECUTION_BLOCKED')
    ).toBe(true);
  });

  it('probes IBKR_CP_GATEWAY_URL gracefully (never fails if unset or unreachable)', async () => {
    const unset = await probeIbkrClientPortalGateway('');
    expect(unset.configured).toBe(false);
    expect(unset.reachable).toBe(false);
    expect(unset.mode).toBe('offline_paper_formatter');

    const failFetch = vi.fn(async () => {
      throw new Error('ECONNREFUSED');
    });
    const offline = await probeIbkrClientPortalGateway(
      'https://127.0.0.1:5000',
      failFetch as unknown as typeof fetch
    );
    expect(offline.configured).toBe(true);
    expect(offline.reachable).toBe(false);

    const okFetch = vi.fn(async () => ({
      ok: true,
      status: 200,
      json: async () => ({ authenticated: true }),
    }));
    const online = await probeIbkrClientPortalGateway(
      'https://127.0.0.1:5000',
      okFetch as unknown as typeof fetch
    );
    expect(online.configured).toBe(true);
    expect(online.reachable).toBe(true);
    expect(online.authenticated).toBe(true);
    expect(online.mode).toBe('read_only_probe');
  });

  it('builds complete Ed25519-sealed Ontario Rails snapshot with Chokepoint Barbell, blocked examples, and zero em/en dashes', async () => {
    const snap = await buildOntarioRailsSnapshot({
      capitalUsd: 50_000,
      livePrices: { VRT: 121.4, FIX: 452.1, BE: 26.2, GLD: 271.0, SHY: 82.6, XLU: 79.1 },
      ibkrGatewayUrl: '',
    });

    expect(snap.dryRun).toBe(true);
    expect(snap.paperOnly).toBe(true);
    expect(snap.ordersPlaced).toBe(0);
    expect(snap.capitalRiskedUsd).toBe(0);
    expect(snap.jurisdiction).toBe('CA-ON');
    expect(snap.complianceMetadata.allowedCategories).toEqual(ONTARIO_ALLOWED_CATEGORIES);
    expect(snap.complianceMetadata.allowedVenues).toEqual(ONTARIO_ALLOWED_VENUES);
    expect(snap.complianceMetadata.blockedVenues).toEqual(ONTARIO_BLOCKED_VENUES);

    expect(snap.wealthsimplePredictTickets).toHaveLength(3);
    expect(snap.ibkrForecastExTickets).toHaveLength(2);
    expect(snap.ibkrBarbellTickets).toHaveLength(6);
    expect(snap.ibkrBarbellTickets.map((t) => t.symbolOrEvent).sort()).toEqual([
      'BE',
      'FIX',
      'GLD',
      'SHY',
      'VRT',
      'XLU',
    ]);
    expect(snap.ibkrBarbellTickets.every((t) => t.priceSource === 'live_market_data')).toBe(true);
    expect(snap.blockedExamples).toHaveLength(4);
    expect(snap.blockedExamples.every((b) => b.verdict === 'BLOCKED_BY_CSA_CIRO_91_307')).toBe(true);
    expect(snap.dualLock.dualLockPassed).toBe(true);
    expect(snap.seal.algorithm).toBe('Ed25519');
    expect(snap.seal.subjectType).toBe('ontario_rails_snapshot');
    expect(snap.seal.pqcReservedAlg).toBe('ML-DSA-65');

    const { seal, ...subject } = snap;
    const verified = forensicSeal.verify(seal, subject);
    expect(verified.valid).toBe(true);
    expect(verified.signedByThisServer).toBe(true);

    // Zero em dashes (\u2014) or en dashes (\u2013) in source and serialized output
    const srcPath = fileURLToPath(new URL('../../src/cvrf/OntarioMarketAdapter.ts', import.meta.url));
    const srcText = readFileSync(srcPath, 'utf-8');
    expect(srcText).not.toMatch(/[\u2013\u2014]/);
    expect(JSON.stringify(snap)).not.toMatch(/[\u2013\u2014]/);
  });
});
