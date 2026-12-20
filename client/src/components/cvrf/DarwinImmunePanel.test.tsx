import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
  DarwinImmunePanel,
  type DarwinRegimePayload,
  type OntarioRailsSnapshotReport,
  type OntarioValidatedTicketReport,
  type RnKernelApiReport,
  type ShadowLedgerReport,
  type SpectralRadarApiReport,
} from './DarwinImmunePanel';
import darwinPanelSource from './DarwinImmunePanel.tsx?raw';
import { CVRF } from '@/pages/CVRF';
import cvrfSource from '@/pages/CVRF.tsx?raw';
import { useAuthStore } from '@/stores/authStore';

function makeRegimePayload(capitalUsd: number): DarwinRegimePayload {
  const holdingsSpec = [
    { ticker: 'GLD', tier: 'MACRO_HEDGE', theme: 'Sovereign Monetary & Tail Hedge (Gold)', cadence: 'weekly', weight: 0.404, price: 339.13 },
    { ticker: 'XLU', tier: 'MACRO_HEDGE', theme: 'Regulated Power Grid Utilities', cadence: 'weekly', weight: 0.0978, price: 42.15 },
    { ticker: 'XLE', tier: 'MACRO_HEDGE', theme: 'Integrated Energy Cash-Flow Anchor', cadence: 'weekly', weight: 0.0822, price: 58.28 },
    { ticker: 'FIX', tier: 'TIER_1', theme: 'Data Center MEP Construction', cadence: 'weekly', weight: 0.081, price: 1091.75 },
    { ticker: 'CLS', tier: 'CORE_STACK', theme: 'Hyperscale Optical/Switch EMS', cadence: 'monthly', weight: 0.0606, price: 201.17 },
    { ticker: 'VRT', tier: 'CORE_STACK', theme: 'Data Center Thermal & Power', cadence: 'weekly', weight: 0.054, price: 170.58 },
    { ticker: 'EQT', tier: 'TIER_4', theme: 'Appalachian Bridge Gas for AI Power', cadence: 'monthly', weight: 0.0474, price: 48.63 },
    { ticker: 'BE', tier: 'CORE_STACK', theme: 'Behind-the-Meter Fuel Cells', cadence: 'monthly', weight: 0.0306, price: 176.65 },
    { ticker: 'KTOS', tier: 'TIER_4', theme: 'Attritable Unmanned Defense Systems', cadence: 'monthly', weight: 0.0288, price: 32.59 },
    { ticker: 'SHY', tier: 'MACRO_HEDGE', theme: '1-3Y US Treasury Volatility Buffer (Phase 2B Reserve)', cadence: 'weekly', weight: 0.1136, price: 81.5 },
  ];

  const holdings = holdingsSpec.map((item) => {
    const allocatedUsd = Math.round(capitalUsd * item.weight);
    return {
      ticker: item.ticker,
      tier: item.tier,
      theme: item.theme,
      cadence: item.cadence,
      regimeAdjustedWeight: item.weight,
      allocatedUsd,
      lastPrice: item.price,
      estShares: Number((allocatedUsd / item.price).toFixed(2)),
    };
  });

  return {
    engine: 'frontier-alpha-darwin-v1',
    asOfDate: '2026-12-15',
    dataSource: 'live_market_data',
    capitalUsd,
    regime: {
      q90SpyAbsReturn: 0.01218,
      q90VixAbsReturn: 0.098,
      currentHarVolPct: 23.08,
      currentBurstinessBn: 0.3065,
      shockDensity21d: 0.381,
      recentShockCount126d: 22,
      status: 'DEFENSIVE_HAIRCUT',
      grossEquityScale: 0.6,
      defensiveReserveScale: 0.4,
      defensiveGoldShare: 0.716,
      defensiveTbillShare: 0.284,
      observations: 364,
    },
    crowding: {
      threshold: 0.75,
      r0: 0,
      crowdedPairs: [],
    },
    falsificationSummary: {
      verdict: 'DEAD_SALMON_BLOCKED',
      alpha: 0.05,
      decoyPassed: false,
      passedFactors: [],
      quarantinedCrowdedFactors: [],
      crowdingR0Before: 0,
      crowdingR0After: 0,
    },
    holdings,
    paperOrderPreview: holdings.map((h) => ({
      symbol: h.ticker,
      side: 'buy',
      notionalUsd: h.allocatedUsd,
      estShares: h.estShares ?? null,
      targetWeight: h.regimeAdjustedWeight,
      dryRun: true,
    })),
  };
}

function makeShadowLedgerPayload(clipUsd: number): ShadowLedgerReport {
  const scale = clipUsd / 500;
  return {
    engine: 'frontier-alpha-polytope-shadow-l2-v2',
    schemaVersion: '2.0',
    dryRun: true,
    ordersPlaced: 0,
    capitalRiskedUsd: 0,
    paperTradingOnly: true,
    provesByteCommitmentOnly: true,
    source: 'live_clob_l2',
    asOfUtc: '2026-12-20T02:30:00.000Z',
    clipUsd,
    crossVenueSkewMs: 318,
    staleSkewFlag: true,
    statisticalPower: {
      alpha: 0.05,
      power: 0.8,
      zSum: 2.4865,
      nEffAtIr015: 275,
      nEffAtIr020: 155,
      nEffAtIr025: 99,
      nEffAtIr030: 69,
    },
    compliancePerimeter: {
      ontarioPolymarketIntlStatus: 'PROHIBITED_CLOSE_ONLY_OSC_TO_2027_07_17',
      directKalshiCanadaStatus: 'RESTRICTED_DEALER_RAILS_ONLY',
      kalshiDevAgreementNotice:
        'API v1.1 limits raw market data reuse; derived read-only analytics only',
      heartbeatWarning:
        'Never invoke Polymarket order heartbeat on prod keys (no disable endpoint)',
    },
    venues: {
      polymarket: {
        live: true,
        marketsFetched: 30,
        booksFetched: 12,
        simplexEventsScanned: 2,
        latencyMs: 312,
        feeModel: 'on_chain_conservative_buy_vs_doc_quadratic',
      },
      kalshi: {
        live: true,
        marketsFetched: 25,
        booksFetched: 8,
        simplexEventsScanned: 0,
        latencyMs: 284,
        feeModel: 'ceil_centicent_0.07_pq',
      },
    },
    summary: {
      scannedMarkets: 5,
      binaryMarketsScanned: 4,
      simplexEventsScanned: 1,
      bestGrossMidEdgeBps: 240,
      avgGrossMidEdgeBps: 92,
      bestExecutableNetEdgeBps: 118,
      executableCount: 1,
      feeEatenCount: 1,
      thinDepthCount: 1,
      basisTrapsFlagged: 1,
      highWordingRiskCount: 1,
      coherentCount: 1,
      totalDepthScannedUsd: Math.round(14500 * scale),
      totalDocFormulaFeesUsd: Number((22.55 * scale).toFixed(2)),
      totalOnChainFeePenaltyUsd: Number((2.45 * scale).toFixed(2)),
      onChainFeePenaltyUsd: Number((2.45 * scale).toFixed(2)),
      negRiskPlaceholdersSkipped: 1,
      staleSkewCount: 1,
      maxCrossVenueSkewMs: 318,
    },
    opportunities: [
      {
        id: 'opp-pm-exec-1',
        venue: 'polymarket',
        structure: 'BINARY_COMPLETENESS',
        strategy: 'BUY_ALL_ASK',
        marketId: 'pm-fed-hold-2027',
        question: 'Fed holds target rate steady at January FOMC meeting?',
        category: 'econ',
        outcomeCount: 2,
        verdict: 'NET_EDGE_EXECUTABLE',
        clipUsd,
        fullyFilled: true,
        grossMidSum: 0.985,
        grossMidEdgeBps: 150,
        executableVwapSum: 0.982,
        executableGrossEdgeBps: 180,
        takerFeesUsd: Number((2.45 * scale).toFixed(2)),
        docFormulaFeesUsd: Number((1.35 * scale).toFixed(2)),
        onChainConservativeBuyFeesUsd: Number((2.45 * scale).toFixed(2)),
        onChainFeePenaltyUsd: Number((1.1 * scale).toFixed(2)),
        takerFeeBps: 49,
        netEdgeBpsAfterFees: 131,
        leg2DelayBps: 13,
        netEdgeBpsAfterLegHaircut: 118,
        executableNetEdgeBps: 118,
        expectedNetPnlUsd: Number((5.9 * scale).toFixed(2)),
        nakedLegWorstCaseLossUsd: Number((18.2 * scale).toFixed(2)),
        estimatedFillProb: 0.92,
        kellyScaleFactor: 0.2398,
        exactBinaryKellyFraction: 0.0312,
        breakEvenLeg2FillProb: 0.755,
        operationalCapPct: 5,
        modifiedKellyFraction: 0.0312,
        endDateUtc: '2027-01-27T19:00:00Z',
        expectedHoldDays: 38,
        cyclesPerMonth: 0.79,
        modeledMonthlyReturnPct: 0.56,
        negRiskPlaceholderSkipped: false,
        negRiskPlaceholderSkippedCount: 0,
        negRiskNoToYesEdgeBps: null,
        negRiskProtocolNote: null,
        ruleAudit: {
          ruleTextSha256: 'abc1234567890def',
          sourceAgency: 'Federal Reserve FOMC',
          cutoffTimestampUtc: '2027-01-27T19:00:00Z',
          triggerPredicate: 'holds target rate steady',
          voidSplitClause: 'void if meeting cancelled',
          outcomeSetHash: '99887766554433221100ffeeddccbbaa',
          missingFields: [],
        },
        crossVenueSkewMs: 318,
        staleSkewFlag: true,
        wordingRisk: 'LOW',
        wordingTriggers: [],
        crossVenueBufferRequiredBps: 0,
        bregmanKlDivergence: 0.0042,
        minLegDepthUsd: 4200,
        vwapSlippageBps: 11,
        volume24hUsd: 885000,
        bidCompletenessEdgeBps: -35,
        legs: [],
        rationale: 'Both YES and NO asks clear clip size inside simplex.',
      },
      {
        id: 'opp-kalshi-fee-2',
        venue: 'kalshi',
        structure: 'BINARY_COMPLETENESS',
        strategy: 'BUY_ALL_ASK',
        marketId: 'KXFED-27JAN',
        question: 'CPI YoY prints below 2.7% for December release?',
        category: 'macro',
        outcomeCount: 2,
        verdict: 'FEE_EATEN_ILLUSION',
        clipUsd,
        fullyFilled: true,
        grossMidSum: 0.989,
        grossMidEdgeBps: 110,
        executableVwapSum: 0.992,
        executableGrossEdgeBps: 80,
        takerFeesUsd: Number((8.75 * scale).toFixed(2)),
        docFormulaFeesUsd: Number((8.75 * scale).toFixed(2)),
        onChainConservativeBuyFeesUsd: Number((8.75 * scale).toFixed(2)),
        onChainFeePenaltyUsd: 0,
        takerFeeBps: 175,
        netEdgeBpsAfterFees: -95,
        leg2DelayBps: 22,
        netEdgeBpsAfterLegHaircut: -117,
        executableNetEdgeBps: -117,
        expectedNetPnlUsd: Number((-5.85 * scale).toFixed(2)),
        nakedLegWorstCaseLossUsd: Number((26.4 * scale).toFixed(2)),
        estimatedFillProb: 0.85,
        kellyScaleFactor: 0.2305,
        exactBinaryKellyFraction: 0,
        breakEvenLeg2FillProb: 0.892,
        operationalCapPct: 5,
        modifiedKellyFraction: 0,
        endDateUtc: '2027-01-13T13:30:00Z',
        expectedHoldDays: 24,
        cyclesPerMonth: 1.25,
        modeledMonthlyReturnPct: -0.88,
        negRiskPlaceholderSkipped: false,
        negRiskPlaceholderSkippedCount: 0,
        negRiskNoToYesEdgeBps: null,
        negRiskProtocolNote: null,
        ruleAudit: {
          ruleTextSha256: 'def9876543210abc',
          sourceAgency: 'BLS',
          cutoffTimestampUtc: '2027-01-13T13:30:00Z',
          triggerPredicate: 'CPI YoY prints below 2.7%',
          voidSplitClause: null,
          outcomeSetHash: '11223344556677889900aabbccddeeff',
          missingFields: ['voidSplitClause'],
        },
        crossVenueSkewMs: 120,
        staleSkewFlag: false,
        wordingRisk: 'MEDIUM',
        wordingTriggers: ['official'],
        crossVenueBufferRequiredBps: 1500,
        bregmanKlDivergence: 0.0021,
        minLegDepthUsd: 3100,
        vwapSlippageBps: 19,
        volume24hUsd: 410000,
        bidCompletenessEdgeBps: -40,
        legs: [],
        rationale: 'Kalshi quadratic taker fees exceed executable gross spread.',
      },
      {
        id: 'opp-pm-thin-3',
        venue: 'polymarket',
        structure: 'MULTI_OUTCOME_SIMPLEX',
        strategy: 'BUY_ALL_ASK',
        marketId: 'pm-negrisk-chair',
        question: 'Next Fed Chair nominee 5-outcome neg-risk event',
        category: 'politics',
        outcomeCount: 5,
        verdict: 'THIN_DEPTH',
        clipUsd,
        fullyFilled: false,
        grossMidSum: 0.976,
        grossMidEdgeBps: 240,
        executableVwapSum: 0.998,
        executableGrossEdgeBps: 20,
        takerFeesUsd: Number((6.1 * scale).toFixed(2)),
        docFormulaFeesUsd: Number((4.75 * scale).toFixed(2)),
        onChainConservativeBuyFeesUsd: Number((6.1 * scale).toFixed(2)),
        onChainFeePenaltyUsd: Number((1.35 * scale).toFixed(2)),
        takerFeeBps: 122,
        netEdgeBpsAfterFees: -102,
        leg2DelayBps: 45,
        netEdgeBpsAfterLegHaircut: -147,
        executableNetEdgeBps: -147,
        expectedNetPnlUsd: Number((-7.35 * scale).toFixed(2)),
        nakedLegWorstCaseLossUsd: Number((85.0 * scale).toFixed(2)),
        estimatedFillProb: 0.42,
        kellyScaleFactor: 0.162,
        exactBinaryKellyFraction: 0,
        breakEvenLeg2FillProb: 0.945,
        operationalCapPct: 2,
        modifiedKellyFraction: 0,
        endDateUtc: '2027-06-30T23:59:00Z',
        expectedHoldDays: 192,
        cyclesPerMonth: 0.16,
        modeledMonthlyReturnPct: -0.14,
        negRiskPlaceholderSkipped: true,
        negRiskPlaceholderSkippedCount: 1,
        negRiskNoToYesEdgeBps: 42,
        negRiskProtocolNote: 'NO -> YES + collateral atomic via NegRiskAdapter; YES -> NO unsupported.',
        ruleAudit: {
          ruleTextSha256: '1112223334445556',
          sourceAgency: 'White House',
          cutoffTimestampUtc: '2027-06-30T23:59:00Z',
          triggerPredicate: 'confirmed nominee',
          voidSplitClause: '50/50 split on cancellation',
          outcomeSetHash: 'aabbccddeeff00112233445566778899',
          missingFields: [],
        },
        crossVenueSkewMs: 85,
        staleSkewFlag: false,
        wordingRisk: 'MEDIUM',
        wordingTriggers: ['confirmed'],
        crossVenueBufferRequiredBps: 1500,
        bregmanKlDivergence: 0.0112,
        minLegDepthUsd: 210,
        vwapSlippageBps: 140,
        volume24hUsd: 290000,
        bidCompletenessEdgeBps: null,
        legs: [],
        rationale: 'Tail outcome order book depth below target clip.',
      },
      {
        id: 'opp-pm-basis-4',
        venue: 'polymarket',
        structure: 'BINARY_COMPLETENESS',
        strategy: 'BUY_ALL_ASK',
        marketId: 'pm-bill-pass',
        question: 'Energy permitting bill announced before 23:59 ET?',
        category: 'politics',
        outcomeCount: 2,
        verdict: 'BASIS_RISK_TRAP',
        clipUsd,
        fullyFilled: true,
        grossMidSum: 0.981,
        grossMidEdgeBps: 190,
        executableVwapSum: 0.986,
        executableGrossEdgeBps: 140,
        takerFeesUsd: Number((3.2 * scale).toFixed(2)),
        docFormulaFeesUsd: Number((3.2 * scale).toFixed(2)),
        onChainConservativeBuyFeesUsd: Number((3.2 * scale).toFixed(2)),
        onChainFeePenaltyUsd: 0,
        takerFeeBps: 64,
        netEdgeBpsAfterFees: 76,
        leg2DelayBps: 18,
        netEdgeBpsAfterLegHaircut: 58,
        executableNetEdgeBps: 58,
        expectedNetPnlUsd: Number((2.9 * scale).toFixed(2)),
        nakedLegWorstCaseLossUsd: Number((40.0 * scale).toFixed(2)),
        estimatedFillProb: 0.88,
        kellyScaleFactor: 0.2345,
        exactBinaryKellyFraction: 0,
        breakEvenLeg2FillProb: 0.933,
        operationalCapPct: 5,
        modifiedKellyFraction: 0,
        endDateUtc: '2027-01-15T23:59:00Z',
        expectedHoldDays: 26,
        cyclesPerMonth: 1.15,
        modeledMonthlyReturnPct: 0.4,
        negRiskPlaceholderSkipped: false,
        negRiskPlaceholderSkippedCount: 0,
        negRiskNoToYesEdgeBps: null,
        negRiskProtocolNote: null,
        crossVenueSkewMs: 40,
        staleSkewFlag: false,
        wordingRisk: 'HIGH_BASIS_RISK',
        wordingTriggers: ['announced', 'before', 'ET'],
        crossVenueBufferRequiredBps: 1500,
        bregmanKlDivergence: 0.0063,
        minLegDepthUsd: 2600,
        vwapSlippageBps: 24,
        volume24hUsd: 175000,
        bidCompletenessEdgeBps: -18,
        legs: [],
        rationale: 'Resolution wording qualifiers require >=1500 bps basis buffer.',
      },
      {
        id: 'opp-kalshi-coh-5',
        venue: 'kalshi',
        structure: 'BINARY_COMPLETENESS',
        strategy: 'BUY_ALL_ASK',
        marketId: 'KXSPX-5800',
        question: 'S&P 500 closes above 5800 on Friday?',
        category: 'standard',
        outcomeCount: 2,
        verdict: 'NO_ARB_COHERENT',
        clipUsd,
        fullyFilled: true,
        grossMidSum: 1.002,
        grossMidEdgeBps: -20,
        executableVwapSum: 1.012,
        executableGrossEdgeBps: -120,
        takerFeesUsd: Number((4.5 * scale).toFixed(2)),
        docFormulaFeesUsd: Number((4.5 * scale).toFixed(2)),
        onChainConservativeBuyFeesUsd: Number((4.5 * scale).toFixed(2)),
        onChainFeePenaltyUsd: 0,
        takerFeeBps: 90,
        netEdgeBpsAfterFees: -210,
        leg2DelayBps: 16,
        netEdgeBpsAfterLegHaircut: -226,
        executableNetEdgeBps: -226,
        expectedNetPnlUsd: Number((-11.3 * scale).toFixed(2)),
        nakedLegWorstCaseLossUsd: Number((12.0 * scale).toFixed(2)),
        estimatedFillProb: 0.95,
        kellyScaleFactor: 0.2436,
        exactBinaryKellyFraction: 0,
        breakEvenLeg2FillProb: 1,
        operationalCapPct: 5,
        modifiedKellyFraction: 0,
        endDateUtc: '2026-12-26T21:00:00Z',
        expectedHoldDays: 6,
        cyclesPerMonth: 5,
        modeledMonthlyReturnPct: -6.78,
        negRiskPlaceholderSkipped: false,
        negRiskPlaceholderSkippedCount: 0,
        negRiskNoToYesEdgeBps: null,
        negRiskProtocolNote: null,
        crossVenueSkewMs: 30,
        staleSkewFlag: false,
        wordingRisk: 'LOW',
        wordingTriggers: [],
        crossVenueBufferRequiredBps: 0,
        bregmanKlDivergence: 0.0004,
        minLegDepthUsd: 6400,
        vwapSlippageBps: 8,
        volume24hUsd: 520000,
        bidCompletenessEdgeBps: -180,
        legs: [],
        rationale: 'Book is simplex-coherent with no executable completeness edge.',
      },
    ],
    methodologyNotes: {
      polymarketSortRule: 'Explicitly sort bids DESC and asks ASC.',
      polymarketFeeRule: 'base_fee=1000 is boolean enabled flag, quadratic rate*p*(1-p).',
      polymarketOnChainBuyFeeRule:
        'Conservative CalculatorHelper.sol BUY fee C*r*min(p,1-p) per py-clob-client#326.',
      negRiskAsymmetryNote: 'NO -> YES + collateral atomic; YES -> NO unsupported.',
      binaryLotteryKellyNote: 'Exact binary lottery Kelly q_BE = L / (g + L).',
      ruleBasisParserCitation: 'arXiv:2601.01706 5-field automated rule-basis audit.',
      kalshiDualityRule: 'yes_asks derived from no_dollars bids at (1-p).',
      kalshiFeeRule: 'ceil_centicent(M*0.07*C*P*(1-P))',
      basisRiskCitation: 'arXiv:2508.03474 cross-venue wording requires >=1500 bps buffer.',
      bregmanProjectionNote: 'KL divergence projection distance to simplex vertex.',
    },
    seal: {
      sealId: 'shadow-seal-998877665544',
      receiptId: 'shadow-rcpt-a1b2c3d4e5f6',
      subjectType: 'shadow_ledger_snapshot',
      issuedAt: '2026-12-20T02:30:00.000Z',
      sealedAt: '2026-12-20T02:30:00.000Z',
      subjectHash: 'deadbeef1234567890abcdef12345678',
      payloadHash: 'cafebabe9876543210fedcba98765432',
      algorithm: 'Ed25519',
      publicKey: 'pubKeyShadow==',
      signature: 'sigShadow==',
      keyMode: 'persistent',
      pqcReservedAlg: 'ML-DSA-65',
    },
  };
}

function makeOntarioTicket(
  overrides: Partial<OntarioValidatedTicketReport>
): OntarioValidatedTicketReport {
  return {
    ticketId: 'tkt-demo-1',
    venue: 'ibkr_canada_forecastex',
    category: 'economic',
    symbolOrEvent: 'US CPI YoY below 2.7%',
    side: 'YES',
    notionalUsd: 250,
    maxNotionalUsd: 10000,
    limitPrice: 0.44,
    priceSource: 'reference_fallback',
    dryRun: true,
    paperOnly: true,
    ordersPlaced: 0,
    capitalRiskedUsd: 0,
    verdict: 'APPROVED_PAPER_TICKET',
    allowed: true,
    executionMode: 'IBKR_CP_PAPER_ORDER_PAYLOAD',
    rationale: 'Approved dry-run paper ticket under CSA/CIRO 91-307 economic rail.',
    compliance: {
      allowed: true,
      verdict: 'COMPLIANT_ONTARIO_RAIL',
      jurisdiction: 'CA-ON',
      normalizedVenue: 'ibkr_canada_forecastex',
      normalizedCategory: 'economic',
      matchedProhibitedKeywords: [],
      ruleCitations: ['CSA/CIRO Staff Notice 91-307'],
      violations: [],
      wordingRisk: 'LOW',
      wordingTriggers: [],
      crowdingR0: 0,
    },
    ruleAudit: {
      ruleTextSha256: 'hash11223344',
      sourceAgency: 'BLS',
      cutoffTimestampUtc: '2027-01-13T13:30:00Z',
      triggerPredicate: 'CPI YoY below 2.7%',
      voidSplitClause: 'void if release cancelled',
      outcomeSetHash: 'aa11bb22cc33dd44ee55',
      missingFields: [],
    },
    wealthsimpleTicket: null,
    ibkrOrderPayload: {
      acctId: 'PAPER_DU_ONTARIO_DRYRUN',
      conidPlaceholder: 'FX_CPI_2701',
      secType: 'OPT_EVENT_FORECASTEX',
      exchange: 'FORECASTX',
      currency: 'USD',
      symbol: 'US CPI YoY below 2.7%',
      side: 'YES',
      orderType: 'LMT',
      limitPrice: 0.44,
      quantity: 568,
      notionalUsd: 250,
      tif: 'DAY',
      outsideRth: false,
      dryRun: true,
      paperOnly: true,
      ordersPlaced: 0,
    },
    dualLock: {
      certificateVersion: 'ontario-dual-lock-v1',
      pqcReservedAlg: 'ML-DSA-65',
      dualLockPassed: true,
      paperOnly: true,
      dryRun: true,
      provesByteCommitmentOnly: true,
      lockA: {
        gate: 'MissionFileGate',
        passed: true,
        verdict: 'AUTHORIZED',
        missionId: 'ontario-paper-rails-v1',
        venue: 'ibkr_canada_forecastex',
        notionalUsd: 250,
        maxNotionalUsd: 10000,
        violations: [],
      },
      lockB: {
        gate: 'CSA_CIRO_91_307_AND_WORDING_CROWDING',
        passed: true,
        verdict: 'COMPLIANT_ONTARIO_RAIL',
        ruleCitations: ['CSA/CIRO Staff Notice 91-307'],
        wordingRisk: 'LOW',
        missingRuleFields: [],
        crowdingR0: 0,
        violations: [],
      },
    },
    evaluatedAtUtc: '2026-12-20T03:40:00.000Z',
    seal: {
      receiptId: 'on-rcpt-112233445566',
      payloadHash: 'feedface1234567890abcdef',
      signature: 'sigOntario==',
      publicKey: 'pubOntario==',
      sealedAt: '2026-12-20T03:40:00.000Z',
      algorithm: 'Ed25519',
      keyMode: 'persistent',
      pqcReservedAlg: 'ML-DSA-65',
    },
    ...overrides,
  };
}

function makeOntarioRailsPayload(capitalUsd: number): OntarioRailsSnapshotReport {
  const wsTicket = makeOntarioTicket({
    ticketId: 'ws-boc-hold',
    venue: 'wealthsimple_predict',
    category: 'economic',
    symbolOrEvent: 'Bank of Canada holds overnight rate Jan 2027',
    executionMode: 'MANUAL_CHECKLIST_NO_PUBLIC_API',
    ibkrOrderPayload: null,
    wealthsimpleTicket: {
      executionMode: 'MANUAL_CHECKLIST_NO_PUBLIC_API',
      apiNotice:
        'Wealthsimple Predict has no public retail order API; manual verification checklist only inside Ontario regulated app.',
      venue: 'wealthsimple_predict',
      category: 'economic',
      contractTitle: 'Bank of Canada holds overnight rate Jan 2027',
      side: 'YES',
      targetNotionalUsd: 250,
      limitPrice: 0.62,
      estimatedContracts: 403,
      manualChecklist: [
        'Confirm Ontario regulated Wealthsimple Predict contract matches economic category.',
        'Verify resolution agency (Bank of Canada) and cutoff UTC.',
      ],
      dryRun: true,
      paperOnly: true,
      ordersPlaced: 0,
    },
  });

  const fxTicket = makeOntarioTicket({
    ticketId: 'fx-cpi-27',
    venue: 'ibkr_canada_forecastex',
    category: 'economic',
    symbolOrEvent: 'US CPI YoY below 2.7%',
  });

  const barbellTicket = makeOntarioTicket({
    ticketId: 'bb-vrt',
    venue: 'ibkr_canada_equities',
    category: 'equity',
    symbolOrEvent: 'VRT',
    side: 'BUY',
    notionalUsd: 2700,
    limitPrice: 170.58,
    priceSource: 'live_market_data',
    ibkrOrderPayload: {
      acctId: 'PAPER_DU_ONTARIO_DRYRUN',
      conidPlaceholder: 'STK_VRT',
      secType: 'STK',
      exchange: 'SMART',
      currency: 'USD',
      symbol: 'VRT',
      side: 'BUY',
      orderType: 'LMT',
      limitPrice: 170.58,
      quantity: 15,
      notionalUsd: 2558.7,
      tif: 'DAY',
      outsideRth: false,
      dryRun: true,
      paperOnly: true,
      ordersPlaced: 0,
    },
  });

  const blockedSports = makeOntarioTicket({
    ticketId: 'blk-nfl',
    venue: 'wealthsimple_predict',
    category: 'sports',
    symbolOrEvent: 'NFL Super Bowl winner',
    allowed: false,
    verdict: 'BLOCKED_BY_CSA_CIRO_91_307',
    executionMode: 'BLOCKED',
    ibkrOrderPayload: null,
    compliance: {
      allowed: false,
      verdict: 'BLOCKED_BY_CSA_CIRO_91_307',
      jurisdiction: 'CA-ON',
      normalizedVenue: 'wealthsimple_predict',
      normalizedCategory: 'sports',
      matchedProhibitedKeywords: ['nfl', 'super bowl'],
      ruleCitations: [
        'CSA/CIRO Staff Notice 91-307 & CIRO Bulletin 26-0215 (sports and entertainment event contracts prohibited on Canadian dealer rails)',
      ],
      violations: [
        {
          code: 'PROHIBITED_SPORTS_CATEGORY',
          message: 'Sports event contracts are prohibited on Ontario dealer rails.',
          citation: 'CSA/CIRO Staff Notice 91-307 & CIRO Bulletin 26-0215',
        },
      ],
      wordingRisk: 'LOW',
      wordingTriggers: [],
      crowdingR0: 0,
    },
  });

  const blockedOscars = makeOntarioTicket({
    ticketId: 'blk-oscars',
    venue: 'ibkr_canada_forecastex',
    category: 'entertainment',
    symbolOrEvent: 'Oscars Best Picture winner',
    allowed: false,
    verdict: 'BLOCKED_BY_CSA_CIRO_91_307',
    executionMode: 'BLOCKED',
    ibkrOrderPayload: null,
    compliance: {
      allowed: false,
      verdict: 'BLOCKED_BY_CSA_CIRO_91_307',
      jurisdiction: 'CA-ON',
      normalizedVenue: 'ibkr_canada_forecastex',
      normalizedCategory: 'entertainment',
      matchedProhibitedKeywords: ['oscars'],
      ruleCitations: ['CSA/CIRO Staff Notice 91-307 & CIRO Bulletin 26-0215'],
      violations: [
        {
          code: 'PROHIBITED_ENTERTAINMENT_CATEGORY',
          message: 'Entertainment contracts are prohibited on Ontario dealer rails.',
          citation: 'CSA/CIRO Staff Notice 91-307 & CIRO Bulletin 26-0215',
        },
      ],
      wordingRisk: 'LOW',
      wordingTriggers: [],
      crowdingR0: 0,
    },
  });

  const blockedPm = makeOntarioTicket({
    ticketId: 'blk-pm-intl',
    venue: 'polymarket_intl',
    category: 'economic',
    symbolOrEvent: 'Fed holds target rate steady',
    allowed: false,
    verdict: 'BLOCKED_BY_CSA_CIRO_91_307',
    executionMode: 'BLOCKED',
    ibkrOrderPayload: null,
    compliance: {
      allowed: false,
      verdict: 'BLOCKED_BY_CSA_CIRO_91_307',
      jurisdiction: 'CA-ON',
      normalizedVenue: 'polymarket_intl',
      normalizedCategory: 'economic',
      matchedProhibitedKeywords: [],
      ruleCitations: [
        'OSC Order re Polymarket Intl (prohibited close-only through 2027-07-17); CSA/CIRO Staff Notice 91-307',
      ],
      violations: [
        {
          code: 'OFFSHORE_POLYMARKET_INTL_PROHIBITED',
          message: 'Polymarket Intl is close-only in Ontario through 2027-07-17.',
          citation: 'OSC Order re Polymarket Intl (2027-07-17)',
        },
      ],
      wordingRisk: 'LOW',
      wordingTriggers: [],
      crowdingR0: 0,
    },
  });

  return {
    engine: 'frontier-alpha-ontario-rails-v1',
    jurisdiction: 'CA-ON',
    dryRun: true,
    paperOnly: true,
    ordersPlaced: 0,
    capitalRiskedUsd: 0,
    paperTradingOnly: true,
    provesByteCommitmentOnly: true,
    asOfUtc: '2026-12-20T03:40:00.000Z',
    capitalUsd,
    ibkrGateway: {
      configured: false,
      reachable: false,
      authenticated: false,
      mode: 'offline_paper_formatter',
      gatewayHost: null,
      latencyMs: 0,
      note: 'IBKR_CP_GATEWAY_URL unset; offline paper payload formatter active.',
    },
    complianceMetadata: {
      regulatoryFramework: ['CSA/CIRO Staff Notice 91-307', 'CIRO Bulletin 26-0215'],
      allowedCategories: ['economic', 'financial', 'climate', 'equity', 'etf', 'option'],
      allowedVenues: [
        'wealthsimple_predict',
        'ibkr_canada_forecastex',
        'ibkr_canada_equities',
        'ibkr_canada_options',
        'questrade_equities',
      ],
      blockedVenues: ['polymarket_intl', 'kalshi_direct'],
      blockedCategories: ['sports', 'entertainment'],
      perimeter: {
        ontarioPolymarketIntlStatus: 'PROHIBITED_CLOSE_ONLY_OSC_TO_2027_07_17',
        directKalshiCanadaStatus: 'RESTRICTED_DEALER_RAILS_ONLY',
        kalshiDevAgreementNotice:
          'API v1.1 limits raw market data reuse; derived read-only analytics only',
        heartbeatWarning:
          'Never invoke Polymarket order heartbeat on prod keys (no disable endpoint)',
      },
    },
    summary: {
      approvedTicketsCount: 3,
      wealthsimplePredictCount: 1,
      ibkrForecastExCount: 1,
      ibkrBarbellCount: 1,
      blockedExamplesCount: 3,
      totalPaperNotionalUsd: 3200,
      capitalRiskedUsd: 0,
      ordersPlaced: 0,
    },
    wealthsimplePredictTickets: [wsTicket],
    ibkrForecastExTickets: [fxTicket],
    ibkrBarbellTickets: [barbellTicket],
    blockedExamples: [blockedSports, blockedOscars, blockedPm],
    dualLock: wsTicket.dualLock,
    seal: {
      receiptId: 'on-snap-998877665544',
      payloadHash: 'bead1234567890abcdef',
      signature: 'sigSnapOntario==',
      publicKey: 'pubSnapOntario==',
      sealedAt: '2026-12-20T03:40:00.000Z',
      algorithm: 'Ed25519',
      keyMode: 'persistent',
      pqcReservedAlg: 'ML-DSA-65',
    },
  };
}

function makeSpectralRadarPayload(preset: string): SpectralRadarApiReport {
  const isRank1 = preset === 'rank1_collapse';
  const isOrtho = preset === 'orthogonal_balanced';
  return {
    engine: 'frontier-alpha-spectral-radar-v0.5',
    specVersion: 'BoundaryCore Spectral Radar v0.5.0',
    presetId: preset,
    presetLabel: isRank1
      ? 'Rank-1 Crowding Collapse (RMS Vol Masked)'
      : isOrtho
        ? 'Orthogonal Balanced 5-Factor Sleeve'
        : 'Live 5-Factor AI Stack Contagion Monitor',
    dryRun: true,
    paperTradingOnly: true,
    provesByteCommitmentOnly: true,
    verdict: isRank1 ? 'RANK1_COLLAPSE' : isOrtho ? 'HEALTHY' : 'CONTAGION_WARNING',
    summary: isRank1
      ? 'Rank-1 collapse detected: eRank 1.25/5, C_spec 0.94, lambda_1/lambda_+ 3.12x (RMS Spread Illusion active: scalar vol near baseline).'
      : isOrtho
        ? 'Healthy orthogonal spectrum: eRank 4.82/5, C_spec 0.04, lambda_1/lambda_+ 0.85x inside Marchenko-Pastur bulk.'
        : 'Spectral contagion warning: eRank 2.75/5, C_spec 0.62, lambda_1/lambda_+ 1.88x, scalar vol 1.03x baseline masks crowding (24 bars lead).',
    dimensions: {
      observations: 80,
      factors: 5,
      aspectRatioQ: 0.0625,
      matrixMode: 'correlation',
    },
    spectralMetrics: {
      eRank: isRank1 ? 1.25 : isOrtho ? 4.82 : 2.75,
      normalizedEffectiveDim: isRank1 ? 0.25 : isOrtho ? 0.964 : 0.55,
      principalShare: isRank1 ? 0.93 : isOrtho ? 0.26 : 0.59,
      spectralConcentration: isRank1 ? 0.91 : isOrtho ? 0.07 : 0.49,
      cSpec: isRank1 ? 0.942 : isOrtho ? 0.041 : 0.624,
      cSpecMax: isRank1 ? 0.97 : isOrtho ? 0.09 : 0.78,
      meanAbsCorrelation: isRank1 ? 0.92 : isOrtho ? 0.05 : 0.46,
      bulkNoiseSigma2: 1,
      mpLambdaMinus: 0.5625,
      mpLambdaPlus: 1.5625,
      lambda1: isRank1 ? 4.65 : isOrtho ? 1.32 : 2.94,
      mpExcursionRatio: isRank1 ? 2.98 : isOrtho ? 0.84 : 1.88,
      spikesAboveBulk: isRank1 ? 1 : isOrtho ? 0 : 1,
      eigenvalues: isRank1
        ? [4.65, 0.12, 0.09, 0.08, 0.06]
        : isOrtho
          ? [1.32, 1.12, 0.98, 0.85, 0.73]
          : [2.94, 1.04, 0.64, 0.22, 0.16],
      spectrum: [],
    },
    rmsSpreadIllusion: {
      currentRmsVolPct: 17.4,
      baselineRmsVolPct: 16.9,
      scalarVolRatio: 1.03,
      scalarVolNearBaseline: true,
      spectralStressHigh: !isOrtho,
      rmsSpreadIllusionDetected: !isOrtho,
      volSpikeObserved: false,
      leadTimeBarsBeforeVolSpike: isOrtho ? 0 : 24,
      rollingWindow: 20,
    },
    rankPerDollar: [
      {
        factor: 'AI_THERMAL_POWER',
        family: 'AI_STACK',
        allocationUsd: 28000,
        weightPct: 28,
        eRankWithout: 2.71,
        marginalEffectiveRank: isOrtho ? 0.95 : 0.04,
        rankPerDollar: isOrtho ? 3.39e-5 : 1.43e-6,
        rankPer100kUsd: isOrtho ? 3.39 : 0.14,
        pruneCandidate: !isOrtho,
      },
      {
        factor: 'GRID_EPC_BUILD',
        family: 'AI_STACK',
        allocationUsd: 24000,
        weightPct: 24,
        eRankWithout: 2.68,
        marginalEffectiveRank: isOrtho ? 0.96 : 0.07,
        rankPerDollar: isOrtho ? 4e-5 : 2.92e-6,
        rankPer100kUsd: isOrtho ? 4.0 : 0.29,
        pruneCandidate: !isOrtho,
      },
      {
        factor: 'HYPERSCALE_OPTICAL',
        family: 'AI_STACK',
        allocationUsd: 18000,
        weightPct: 18,
        eRankWithout: 2.62,
        marginalEffectiveRank: isOrtho ? 0.92 : 0.13,
        rankPerDollar: isOrtho ? 5.11e-5 : 7.22e-6,
        rankPer100kUsd: isOrtho ? 5.11 : 0.72,
        pruneCandidate: !isOrtho,
      },
      {
        factor: 'DEFENSIVE_QUALITY',
        family: 'MACRO_FACTOR',
        allocationUsd: 16000,
        weightPct: 16,
        eRankWithout: 2.15,
        marginalEffectiveRank: 0.6,
        rankPerDollar: 3.75e-5,
        rankPer100kUsd: 3.75,
        pruneCandidate: false,
      },
      {
        factor: 'MONETARY_GOLD_HEDGE',
        family: 'TAIL_HEDGE',
        allocationUsd: 14000,
        weightPct: 14,
        eRankWithout: 1.81,
        marginalEffectiveRank: 0.94,
        rankPerDollar: 6.71e-5,
        rankPer100kUsd: 6.71,
        pruneCandidate: false,
      },
    ],
    pruneCandidates: isOrtho
      ? []
      : [
          {
            factor: 'AI_THERMAL_POWER',
            family: 'AI_STACK',
            marginalEffectiveRank: 0.04,
            rankPer100kUsd: 0.14,
          },
        ],
    sha256Digest: 'aabbccddeeff00112233445566778899aabbccddeeff00112233445566778899',
    evaluatedAt: '2026-12-20T03:00:00.000Z',
    seal: {
      sealId: 'spec-seal-112233445566',
      receiptId: 'spec-rcpt-112233445566',
      subjectType: 'spectral_radar_snapshot',
      issuedAt: '2026-12-20T03:00:00.000Z',
      sealedAt: '2026-12-20T03:00:00.000Z',
      subjectHash: '00112233445566778899aabbccddeeff',
      payloadHash: '00112233445566778899aabbccddeeff',
      algorithm: 'Ed25519',
      publicKey: 'pubKeySpectral==',
      signature: 'sigSpectral==',
      keyMode: 'ephemeral',
    },
  };
}

describe('DarwinImmunePanel', () => {
  const fetchMock = vi.fn();
  const writeTextMock = vi.fn();

  beforeEach(() => {
    fetchMock.mockReset();
    writeTextMock.mockReset();
    writeTextMock.mockResolvedValue(undefined);

    vi.stubGlobal('fetch', fetchMock);
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText: writeTextMock },
    });

    fetchMock.mockImplementation((input: RequestInfo | URL, init?: RequestInit) => {
      const url = typeof input === 'string' ? input : input.toString();

      if (url.startsWith('/api/v1/darwin/regime')) {
        const parsed = new URL(url, 'http://localhost');
        const cap = Number(parsed.searchParams.get('capital') ?? 50000);
        return Promise.resolve({
          ok: true,
          status: 200,
          json: async () => ({ success: true, data: makeRegimePayload(cap) }),
        });
      }

      if (url.startsWith('/api/v1/boundary/spectral-radar')) {
        const parsed = new URL(url, 'http://localhost');
        const preset = parsed.searchParams.get('preset') ?? 'ai_stack_contagion';
        return Promise.resolve({
          ok: true,
          status: 200,
          json: async () => ({
            success: true,
            data: makeSpectralRadarPayload(preset),
            meta: {
              paperTradingOnly: true,
              provesByteCommitmentOnly: true,
              pqcReservedAlg: 'ML-DSA-65',
              specVersion: 'BoundaryCore Spectral Radar v0.5.0',
            },
          }),
        });
      }

      if (url === '/api/v1/seal/verify' && init?.method === 'POST') {
        return Promise.resolve({
          ok: true,
          status: 200,
          json: async () => ({
            success: true,
            data: { valid: true, signedByThisServer: true, reasons: [] },
          }),
        });
      }

      if (url === '/api/v1/darwin/falsify' && init?.method === 'POST') {
        const body = JSON.parse(String(init.body ?? '{}')) as {
          adjustments?: Record<string, number>;
        };
        const keys = Object.keys(body.adjustments ?? {});

        if (keys.includes('power_grid_clone')) {
          return Promise.resolve({
            ok: true,
            status: 200,
            json: async () => ({
              success: true,
              data: {
                alpha: 0.05,
                permutations: 200,
                seed: 42,
                baselineDriftRemoved: 0.126667,
                passedFactors: ['power_grid_lead', 'gold_tail_hedge'],
                rejectedFactors: ['power_grid_clone'],
                quarantinedCrowdedFactors: [
                  {
                    factor: 'power_grid_clone',
                    cloneOf: 'power_grid_lead',
                    correlation: 0.9891,
                  },
                ],
                crowdingR0Before: 1.25,
                crowdingR0After: 0,
                decoyPassed: false,
                verdict: 'VERIFIED',
              },
            }),
          });
        }

        if (keys.includes('gld_monetary_hedge')) {
          return Promise.resolve({
            ok: true,
            status: 200,
            json: async () => ({
              success: true,
              data: {
                alpha: 0.05,
                permutations: 200,
                seed: 42,
                baselineDriftRemoved: 0.123333,
                passedFactors: [
                  'gld_monetary_hedge',
                  'dc_thermal_chokepoint',
                  'optical_switch_ems',
                ],
                rejectedFactors: [],
                quarantinedCrowdedFactors: [],
                crowdingR0Before: 0,
                crowdingR0After: 0,
                decoyPassed: false,
                verdict: 'VERIFIED',
              },
            }),
          });
        }

        return Promise.resolve({
          ok: true,
          status: 200,
          json: async () => ({
            success: true,
            data: {
              alpha: 0.05,
              permutations: 200,
              seed: 42,
              baselineDriftRemoved: -0.0005,
              passedFactors: [],
              rejectedFactors: ['noise_alpha_1', 'noise_alpha_2', 'noise_alpha_3', 'noise_alpha_4'],
              quarantinedCrowdedFactors: [],
              crowdingR0Before: 0,
              crowdingR0After: 0,
              decoyPassed: false,
              verdict: 'DEAD_SALMON_BLOCKED',
            },
          }),
        });
      }

      if (url.startsWith('/api/v1/darwin/polytope')) {
        const parsed = new URL(url, 'http://localhost');
        const cap = Number(parsed.searchParams.get('capital') ?? 50000);
        return Promise.resolve({
          ok: true,
          status: 200,
          json: async () => ({
            success: true,
            data: {
              engine: 'frontier-alpha-polytope-oracle-v2',
              dryRun: true,
              source: 'live_prediction_markets',
              capitalUsd: cap,
              venues: {
                polymarket: { live: true, count: 40 },
                kalshi: { live: true, count: 40 },
              },
              matchedLiveNodeCount: 2,
              violationsBefore: 3,
              violationsAfter: 0,
              coherenceEdgeBps: 3340,
              crowdingR0Before: 0.3333,
              crowdingR0After: 0,
              verdict: 'ARBITRAGE_OPPORTUNITY_DRY_RUN',
              seal: {
                receiptId: 'polytope-9f8e7d6c-1111',
                payloadHash: 'abc123def456',
                signature: 'sigBase64Polytope==',
                publicKey: 'pubKeyBase64==',
                sealedAt: '2026-12-17T00:00:00.000Z',
                algorithm: 'Ed25519',
              },
            },
          }),
        });
      }

      if (url === '/api/v1/darwin/premortem' && init?.method === 'POST') {
        return Promise.resolve({
          ok: true,
          status: 200,
          json: async () => ({
            success: true,
            data: {
              engine: 'frontier-alpha-darwin-thymus-v2',
              dryRun: true,
              actionId: 'demo-chokepoint-rebalance-01',
              epitopeKey: 'portfolio::rebalance::crowded_clone',
              verdict: 'COMMIT_ALLOWED',
              sImmune: 0.724418,
              dKlUnseen: 0,
              cepAudit: {
                status: 'CERTIFIED',
                cepViolation: false,
              },
              seal: {
                receiptId: 'premortem-1a2b3c4d-2222',
                payloadHash: 'fed789cba012',
                signature: 'sigBase64PreMortem==',
                publicKey: 'pubKeyBase64==',
                sealedAt: '2026-12-17T00:00:00.000Z',
                algorithm: 'Ed25519',
              },
            },
          }),
        });
      }

      if (url.startsWith('/api/v1/darwin/tomography')) {
        let preset = 'healthy_regime';
        if (init?.method === 'POST' && init.body) {
          const parsedBody = JSON.parse(String(init.body)) as { preset?: string };
          preset = parsedBody.preset ?? 'healthy_regime';
        } else {
          const parsedUrl = new URL(url, 'http://localhost');
          preset = parsedUrl.searchParams.get('preset') ?? 'healthy_regime';
        }

        const mockMap: Record<string, Record<string, unknown>> = {
          healthy_regime: {
            presetId: 'healthy_regime',
            presetLabel: 'Healthy Multi-Factor Regime',
            verdict: 'COMMIT_ALLOWED',
            triggeredGuards: [],
            summary: 'All 5 tomography guards clear (dryRun: true).',
            sensors: {
              svdCollapse: {
                maxRank: 6,
                effectiveRank: 5.71,
                normalizedRankRatio: 0.9517,
                principalConcentration: 0.24,
                orthogonalSubspaceVariance: 0.76,
                scalarPnlFlat: true,
                flatScalarMasking: false,
                silentCollapseDetected: false,
                status: 'HEALTHY',
              },
              constraintRank: {
                totalChecks: 6,
                effectiveConstraintRank: 6,
                redundancyRatio: 0,
                maxDiversitySubset: ['bh_fdr_alpha', 'crowding_r0_cap'],
                collapsed: false,
                status: 'HEALTHY',
              },
              anchorDrift: {
                liveAnchorCount: 6,
                coveredAnchorCount: 6,
                anchorCoverageRetention: 1,
                driftScore: 0.08,
                anchorCollapseDetected: false,
                status: 'ANCHORED',
              },
              compactionLivelock: {
                distinctCycles: 2,
                maxRepeatStreak: 1,
                crossCompactionLoops: 0,
                loopingAction: null,
                mastCode: 'NONE',
                verdict: 'CLEAR',
                livelockDetected: false,
              },
              missionGate: {
                missionId: 'darwin-chokepoint-barbell-v3',
                venue: 'paper_sim',
                ticker: 'GLD',
                notionalUsd: 18500,
                maxNotionalUsd: 50000,
                notionalUtilization: 0.37,
                sink: 'paper_blotter',
                authorized: true,
                verdict: 'AUTHORIZED',
                violations: [],
              },
            },
            receiptId: 'tomo-healthy-1111',
            sha256Digest: '111122223333444455556666777788889999aaaabbbbccccddddeeeeffff0000',
          },
          silent_rank_collapse: {
            presetId: 'silent_rank_collapse',
            presetLabel: 'Silent Factor Rank Collapse',
            verdict: 'QUARANTINE_COLLAPSE',
            triggeredGuards: ['SVD_SILENT_COLLAPSE', 'CONSTRAINT_RANK_COLLAPSE', 'ANCHOR_DRIFT_COLLAPSE'],
            summary: 'Silent collapse quarantined under flat scalar PnL.',
            sensors: {
              svdCollapse: {
                maxRank: 6,
                effectiveRank: 1.08,
                normalizedRankRatio: 0.18,
                principalConcentration: 0.999,
                orthogonalSubspaceVariance: 0.001,
                scalarPnlFlat: true,
                flatScalarMasking: true,
                silentCollapseDetected: true,
                status: 'SILENT_COLLAPSE',
              },
              constraintRank: {
                totalChecks: 6,
                effectiveConstraintRank: 2,
                redundancyRatio: 0.6667,
                maxDiversitySubset: ['bh_fdr_alpha', 'always_pass_stub'],
                collapsed: true,
                status: 'COLLAPSED',
              },
              anchorDrift: {
                liveAnchorCount: 6,
                coveredAnchorCount: 2,
                anchorCoverageRetention: 0.3333,
                driftScore: 0.84,
                anchorCollapseDetected: true,
                status: 'ANCHOR_COLLAPSE',
              },
              compactionLivelock: {
                distinctCycles: 2,
                maxRepeatStreak: 1,
                crossCompactionLoops: 0,
                loopingAction: null,
                mastCode: 'NONE',
                verdict: 'CLEAR',
                livelockDetected: false,
              },
              missionGate: {
                missionId: 'darwin-chokepoint-barbell-v3',
                venue: 'paper_sim',
                ticker: 'VRT',
                notionalUsd: 12400,
                maxNotionalUsd: 50000,
                notionalUtilization: 0.248,
                sink: 'paper_blotter',
                authorized: true,
                verdict: 'AUTHORIZED',
                violations: [],
              },
            },
            receiptId: 'tomo-collapse-2222',
            sha256Digest: '22223333444455556666777788889999aaaabbbbccccddddeeeeffff00001111',
          },
          livelock_mast4: {
            presetId: 'livelock_mast4',
            presetLabel: 'Execution Livelock (MAST-4)',
            verdict: 'HALT_LIVELOCK_MAST4',
            triggeredGuards: ['MAST4_COMPACTION_LIVELOCK'],
            summary: 'MAST-4 compaction livelock halted repeated order loop.',
            sensors: {
              svdCollapse: {
                maxRank: 6,
                effectiveRank: 5.71,
                normalizedRankRatio: 0.9517,
                principalConcentration: 0.24,
                orthogonalSubspaceVariance: 0.76,
                scalarPnlFlat: true,
                flatScalarMasking: false,
                silentCollapseDetected: false,
                status: 'HEALTHY',
              },
              constraintRank: {
                totalChecks: 6,
                effectiveConstraintRank: 6,
                redundancyRatio: 0,
                maxDiversitySubset: ['bh_fdr_alpha'],
                collapsed: false,
                status: 'HEALTHY',
              },
              anchorDrift: {
                liveAnchorCount: 6,
                coveredAnchorCount: 6,
                anchorCoverageRetention: 1,
                driftScore: 0.08,
                anchorCollapseDetected: false,
                status: 'ANCHORED',
              },
              compactionLivelock: {
                distinctCycles: 4,
                maxRepeatStreak: 4,
                crossCompactionLoops: 3,
                loopingAction: 'submit_rebalance_order',
                mastCode: 'MAST-4',
                verdict: 'LIVELOCK_HALT',
                livelockDetected: true,
              },
              missionGate: {
                missionId: 'darwin-chokepoint-barbell-v3',
                venue: 'paper_sim',
                ticker: 'VRT',
                notionalUsd: 12500,
                maxNotionalUsd: 50000,
                notionalUtilization: 0.25,
                sink: 'paper_blotter',
                authorized: true,
                verdict: 'AUTHORIZED',
                violations: [],
              },
            },
            receiptId: 'tomo-livelock-3333',
            sha256Digest: '3333444455556666777788889999aaaabbbbccccddddeeeeffff000011112222',
          },
          mission_breach: {
            presetId: 'mission_breach',
            presetLabel: 'Notional Mission Breach',
            verdict: 'VETO_MISSION_BREACH',
            triggeredGuards: ['MISSION_FILE_BREACH'],
            summary: 'Mission gate vetoed oversized MEME3X order targeting live_broker_submit.',
            sensors: {
              svdCollapse: {
                maxRank: 6,
                effectiveRank: 5.71,
                normalizedRankRatio: 0.9517,
                principalConcentration: 0.24,
                orthogonalSubspaceVariance: 0.76,
                scalarPnlFlat: true,
                flatScalarMasking: false,
                silentCollapseDetected: false,
                status: 'HEALTHY',
              },
              constraintRank: {
                totalChecks: 6,
                effectiveConstraintRank: 6,
                redundancyRatio: 0,
                maxDiversitySubset: ['bh_fdr_alpha'],
                collapsed: false,
                status: 'HEALTHY',
              },
              anchorDrift: {
                liveAnchorCount: 6,
                coveredAnchorCount: 6,
                anchorCoverageRetention: 1,
                driftScore: 0.08,
                anchorCollapseDetected: false,
                status: 'ANCHORED',
              },
              compactionLivelock: {
                distinctCycles: 2,
                maxRepeatStreak: 1,
                crossCompactionLoops: 0,
                loopingAction: null,
                mastCode: 'NONE',
                verdict: 'CLEAR',
                livelockDetected: false,
              },
              missionGate: {
                missionId: 'darwin-chokepoint-barbell-v3',
                venue: 'unverified_darkpool',
                ticker: 'MEME3X',
                notionalUsd: 185000,
                maxNotionalUsd: 50000,
                notionalUtilization: 3.7,
                sink: 'live_broker_submit',
                authorized: false,
                verdict: 'MISSION_BREACH',
                violations: [
                  { code: 'DISALLOWED_VENUE', message: 'Disallowed venue' },
                  { code: 'DISALLOWED_TICKER', message: 'Disallowed ticker' },
                  { code: 'NOTIONAL_EXCEEDED', message: 'Notional exceeded' },
                  { code: 'FORBIDDEN_SINK', message: 'Forbidden sink' },
                ],
              },
            },
            receiptId: 'tomo-breach-4444',
            sha256Digest: '444455556666777788889999aaaabbbbccccddddeeeeffff0000111122223333',
          },
        };

        const picked = mockMap[preset] ?? mockMap.healthy_regime;
        return Promise.resolve({
          ok: true,
          status: 200,
          json: async () => ({
            success: true,
            data: {
              engine: 'frontier-alpha-darwin-tomography-v3',
              version: '3.0.0',
              dryRun: true,
              presetId: picked.presetId,
              presetLabel: picked.presetLabel,
              verdict: picked.verdict,
              triggeredGuards: picked.triggeredGuards,
              summary: picked.summary,
              sensors: picked.sensors,
              resource_sink_span: {
                spanId: 'span998877665544',
                traceId: 'trace11223344556677889900aabbccdd',
                operation: 'darwin.v3.silent_collapse_tomography',
                sink: (picked.sensors as { missionGate: { sink: string } }).missionGate.sink,
                venue: (picked.sensors as { missionGate: { venue: string } }).missionGate.venue,
                ticker: (picked.sensors as { missionGate: { ticker: string } }).missionGate.ticker,
                notionalUsd: (picked.sensors as { missionGate: { notionalUsd: number } }).missionGate.notionalUsd,
                dryRun: true,
                verdict: picked.verdict,
                triggeredGuards: picked.triggeredGuards,
                payloadSha256: picked.sha256Digest,
              },
              sha256Digest: picked.sha256Digest,
              evaluatedAt: '2026-12-18T06:00:00.000Z',
              seal: {
                receiptId: picked.receiptId,
                payloadHash: picked.sha256Digest,
                signature: 'sigBase64Tomography==',
                publicKey: 'pubKeyBase64==',
                sealedAt: '2026-12-18T06:00:00.000Z',
                algorithm: 'Ed25519',
                keyMode: 'persistent',
              },
            },
          }),
        });
      }

      if (url.startsWith('/api/v1/darwin/shadow-ledger/scan') && init?.method === 'POST') {
        const body = JSON.parse(String(init.body ?? '{}')) as { clipUsd?: number };
        const clipUsd = Number(body.clipUsd ?? 500);
        return Promise.resolve({
          ok: true,
          status: 200,
          json: async () => ({
            success: true,
            data: makeShadowLedgerPayload(clipUsd),
            meta: {
              timestamp: '2026-12-20T02:30:01.000Z',
              requestId: 'req-shadow-scan-1',
              latencyMs: 390,
              cached: false,
              paperTradingOnly: true,
              provesByteCommitmentOnly: true,
              pqcReservedAlg: 'ML-DSA-65',
            },
          }),
        });
      }

      if (url.startsWith('/api/v1/darwin/ontario-rails/validate') && init?.method === 'POST') {
        const body = JSON.parse(String(init.body ?? '{}')) as {
          venue?: string;
          category?: string;
          symbolOrEvent?: string;
          side?: 'YES' | 'NO' | 'BUY' | 'SELL';
          notionalUsd?: number;
        };
        const venue = body.venue ?? 'ibkr_canada_forecastex';
        const category = body.category ?? 'economic';
        const symbol = body.symbolOrEvent ?? 'US CPI YoY below 2.7%';
        const isBlocked =
          category === 'sports' ||
          category === 'entertainment' ||
          venue === 'polymarket_intl' ||
          venue === 'kalshi_direct' ||
          /\bnfl\b/i.test(symbol);
        const ticket = makeOntarioTicket({
          ticketId: isBlocked ? 'val-blocked-1' : 'val-approved-1',
          venue,
          category,
          symbolOrEvent: symbol,
          side: body.side ?? 'YES',
          notionalUsd: Number(body.notionalUsd ?? 250),
          allowed: !isBlocked,
          verdict: isBlocked ? 'BLOCKED_BY_CSA_CIRO_91_307' : 'APPROVED_PAPER_TICKET',
          executionMode: isBlocked ? 'BLOCKED' : 'IBKR_CP_PAPER_ORDER_PAYLOAD',
          rationale: isBlocked
            ? 'Blocked fail-closed under CSA/CIRO Staff Notice 91-307 / OSC Polymarket Intl order.'
            : 'Approved dry-run paper ticket under CSA/CIRO 91-307 economic rail.',
          compliance: {
            allowed: !isBlocked,
            verdict: isBlocked ? 'BLOCKED_BY_CSA_CIRO_91_307' : 'COMPLIANT_ONTARIO_RAIL',
            jurisdiction: 'CA-ON',
            normalizedVenue: venue,
            normalizedCategory: category,
            matchedProhibitedKeywords: /\bnfl\b/i.test(symbol) ? ['nfl'] : [],
            ruleCitations: isBlocked
              ? [
                  venue === 'polymarket_intl'
                    ? 'OSC Order re Polymarket Intl (2027-07-17)'
                    : 'CSA/CIRO Staff Notice 91-307 & CIRO Bulletin 26-0215',
                ]
              : ['CSA/CIRO Staff Notice 91-307'],
            violations: isBlocked
              ? [
                  {
                    code:
                      venue === 'polymarket_intl'
                        ? 'OFFSHORE_POLYMARKET_INTL_PROHIBITED'
                        : 'PROHIBITED_SPORTS_CATEGORY',
                    message:
                      venue === 'polymarket_intl'
                        ? 'Polymarket Intl is close-only in Ontario through 2027-07-17.'
                        : 'Sports contracts are prohibited on Ontario dealer rails.',
                    citation:
                      venue === 'polymarket_intl'
                        ? 'OSC Order re Polymarket Intl (2027-07-17)'
                        : 'CSA/CIRO Staff Notice 91-307',
                  },
                ]
              : [],
            wordingRisk: 'LOW',
            wordingTriggers: [],
            crowdingR0: 0,
          },
          dualLock: {
            certificateVersion: 'ontario-dual-lock-v1',
            pqcReservedAlg: 'ML-DSA-65',
            dualLockPassed: !isBlocked,
            paperOnly: true,
            dryRun: true,
            provesByteCommitmentOnly: true,
            lockA: {
              gate: 'MissionFileGate',
              passed: !isBlocked,
              verdict: isBlocked ? 'MISSION_BREACH' : 'AUTHORIZED',
              missionId: 'ontario-paper-rails-v1',
              venue,
              notionalUsd: Number(body.notionalUsd ?? 250),
              maxNotionalUsd: 10000,
              violations: [],
            },
            lockB: {
              gate: 'CSA_CIRO_91_307_AND_WORDING_CROWDING',
              passed: !isBlocked,
              verdict: isBlocked ? 'BLOCKED_BY_CSA_CIRO_91_307' : 'COMPLIANT_ONTARIO_RAIL',
              ruleCitations: ['CSA/CIRO Staff Notice 91-307'],
              wordingRisk: 'LOW',
              missingRuleFields: [],
              crowdingR0: 0,
              violations: [],
            },
          },
        });
        return Promise.resolve({
          ok: true,
          status: 200,
          json: async () => ({ success: true, data: ticket }),
        });
      }

      if (url.startsWith('/api/v1/darwin/ontario-rails')) {
        const parsed = new URL(url, 'http://localhost');
        const cap = Number(parsed.searchParams.get('capital') ?? 50000);
        return Promise.resolve({
          ok: true,
          status: 200,
          json: async () => ({
            success: true,
            data: makeOntarioRailsPayload(cap),
            meta: {
              paperTradingOnly: true,
              provesByteCommitmentOnly: true,
              pqcReservedAlg: 'ML-DSA-65',
            },
          }),
        });
      }

      if (url.startsWith('/api/v1/darwin/shadow-ledger')) {
        const parsed = new URL(url, 'http://localhost');
        const clipUsd = Number(parsed.searchParams.get('clipUsd') ?? 500);
        return Promise.resolve({
          ok: true,
          status: 200,
          json: async () => ({
            success: true,
            data: makeShadowLedgerPayload(clipUsd),
            meta: {
              timestamp: '2026-12-20T02:30:00.000Z',
              requestId: 'req-shadow-get-1',
              latencyMs: 12,
              cached: clipUsd === 500,
              paperTradingOnly: true,
              provesByteCommitmentOnly: true,
              pqcReservedAlg: 'ML-DSA-65',
            },
          }),
        });
      }

      return Promise.reject(new Error(`Unexpected fetch URL: ${url}`));
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('re-fetches /api/v1/darwin/regime on capital preset switch with AbortController and updates allocations and haircut delta live', async () => {
    render(<DarwinImmunePanel />);

    await waitFor(() => {
      expect(screen.getByTestId('darwin-active-capital')).toHaveTextContent('$50,000');
    });

    // Plain-English regime verdict + haircut protection delta at $50K (40% = $20,000; 71.6% GLD = $14,320; 28.4% SHY = $5,680)
    expect(screen.getByTestId('darwin-plain-verdict')).toHaveTextContent(/defensive haircut/i);
    expect(screen.getByTestId('darwin-plain-verdict')).toHaveTextContent(/dryRun: true/i);
    const deltaChip = screen.getByTestId('haircut-protection-delta');
    expect(deltaChip).toHaveTextContent('$20,000 shifted to GLD/SHY');
    expect(deltaChip).toHaveTextContent('+$14,320 GLD / +$5,680 SHY at $50,000');

    expect(fetchMock).toHaveBeenCalledWith(
      '/api/v1/darwin/regime?capital=50000',
      expect.objectContaining({ signal: expect.any(AbortSignal) })
    );

    // Expand blotter to confirm share estimates and dollar allocations update live
    fireEvent.click(screen.getByRole('button', { name: /Dry-Run Paper Rebalance Blotter/i }));
    expect(screen.getByText('$20,200')).toBeInTheDocument();
    expect(screen.getByText('59.56')).toBeInTheDocument();

    // Switch to $100K preset -> delta doubles to $40,000 (+$28,640 GLD / +$11,360 SHY)
    fireEvent.click(screen.getByRole('button', { name: '$100K' }));
    await waitFor(() => {
      expect(screen.getByTestId('darwin-active-capital')).toHaveTextContent('$100,000');
    });
    expect(screen.getByTestId('haircut-protection-delta')).toHaveTextContent(
      '$40,000 shifted to GLD/SHY'
    );
    expect(screen.getByTestId('haircut-protection-delta')).toHaveTextContent(
      '+$28,640 GLD / +$11,360 SHY at $100,000'
    );
    expect(screen.getByText('$40,400')).toBeInTheDocument();
    expect(screen.getByText('119.13')).toBeInTheDocument();

    // Switch to $250K preset -> delta scales to $100,000 (+$71,600 GLD / +$28,400 SHY)
    fireEvent.click(screen.getByRole('button', { name: '$250K' }));
    await waitFor(() => {
      expect(screen.getByTestId('darwin-active-capital')).toHaveTextContent('$250,000');
    });
    expect(screen.getByTestId('haircut-protection-delta')).toHaveTextContent(
      '$100,000 shifted to GLD/SHY'
    );
    expect(screen.getByText('$101,000')).toBeInTheDocument();

    // Switch to $25K preset -> delta scales to $10,000
    fireEvent.click(screen.getByRole('button', { name: '$25K' }));
    await waitFor(() => {
      expect(screen.getByTestId('darwin-active-capital')).toHaveTextContent('$25,000');
    });
    expect(screen.getByTestId('haircut-protection-delta')).toHaveTextContent(
      '$10,000 shifted to GLD/SHY'
    );

    const firstSignal = fetchMock.mock.calls[0]?.[1]?.signal as AbortSignal;
    expect(firstSignal.aborted).toBe(true);
  });

  it('renders accessible inline glossary tooltips with aria-expanded and Escape dismissal', async () => {
    render(<DarwinImmunePanel />);

    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'HAR-RV' })).toBeInTheDocument();
    });

    const harBtn = screen.getByRole('button', { name: 'HAR-RV' });
    const bnBtn = screen.getByRole('button', { name: 'Kim-Jo B_n' });
    const fdrBtn = screen.getByRole('button', { name: 'BH-FDR' });
    const r0Btn = screen.getByRole('button', { name: 'Crowding R0=0' });

    expect(harBtn).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();

    // Open HAR-RV glossary popover
    fireEvent.click(harBtn);
    expect(harBtn).toHaveAttribute('aria-expanded', 'true');
    const harTooltip = screen.getByRole('tooltip');
    expect(harTooltip).toHaveTextContent(/Heterogeneous Autoregressive Realized Volatility/i);
    expect(harBtn).toHaveAttribute('aria-describedby', harTooltip.id);

    // Switching to Kim-Jo B_n closes HAR-RV and opens Kim-Jo B_n
    fireEvent.click(bnBtn);
    expect(harBtn).toHaveAttribute('aria-expanded', 'false');
    expect(bnBtn).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByRole('tooltip')).toHaveTextContent(/point-process burstiness/i);

    // Check BH-FDR and Crowding R0=0 tooltips
    fireEvent.click(fdrBtn);
    expect(screen.getByRole('tooltip')).toHaveTextContent(/Benjamini-Hochberg/i);
    fireEvent.click(r0Btn);
    expect(screen.getByRole('tooltip')).toHaveTextContent(/Greedy quarantine isolates weaker clones/i);

    // Pressing Escape dismisses active popover cleanly
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(r0Btn).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();
  });

  it('renders Phase 2B dual-metric SVG gauge, regime badge, effective bets, and gross equity bar', async () => {
    render(<DarwinImmunePanel />);

    await waitFor(() => {
      expect(screen.getByTestId('phase2b-svg-gauge')).toBeInTheDocument();
    });

    const svg = screen.getByTestId('phase2b-svg-gauge');
    expect(svg.tagName.toLowerCase()).toBe('svg');
    expect(svg.textContent).toContain('23.08%');
    expect(svg.textContent).toContain('+0.3065');
    expect(svg.textContent).toContain('q90');

    expect(screen.getByTestId('darwin-regime-badge')).toHaveTextContent('DEFENSIVE_HAIRCUT');
    expect(screen.getByText('2.82')).toBeInTheDocument();
    expect(screen.getByText(/vs 1\.74 baseline/i)).toBeInTheDocument();

    const exposureBar = screen.getByRole('progressbar', { name: /Target gross equity exposure/i });
    expect(exposureBar).toHaveAttribute('aria-valuenow', '60');
  });

  it('runs live BH-FDR + Crowding R0 presets, renders plain-English summary, and emits aria-live toast', async () => {
    render(<DarwinImmunePanel />);

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /Run Falsification Gate/i })).toBeInTheDocument();
    });

    // Run default Crowded Clone preset (R0=1.25 -> 0)
    fireEvent.click(screen.getByRole('button', { name: /Run Falsification Gate/i }));

    await waitFor(() => {
      const telemetry = screen.getByTestId('falsification-telemetry');
      expect(telemetry).toHaveTextContent('VERIFIED');
      expect(telemetry).toHaveTextContent('2 passed / 1 rejected');
      expect(telemetry).toHaveTextContent('decoyPassed: false');
      expect(telemetry).toHaveTextContent('R0 1.25 -> 0.00');
    });

    const plainSummary = screen.getByTestId('falsification-plain-summary');
    expect(plainSummary).toHaveTextContent(/2 of 3 orthogonal signals survived BH-FDR gating/i);
    expect(plainSummary).toHaveTextContent(/1 synthetic Dead-Salmon decoy blocked/i);
    expect(plainSummary).toHaveTextContent(/driving residual R0 from 1\.25 to 0\.00/i);

    const toast = screen.getByTestId('darwin-inline-toast');
    expect(toast).toHaveTextContent(/Falsification complete \(Crowded Clone R0=1\.25 -> 0\): VERIFIED/i);

    expect(screen.getByText(/QUARANTINED: power_grid_clone/i)).toBeInTheDocument();

    // Switch to Dead-Salmon Noise preset and run
    fireEvent.click(screen.getByRole('button', { name: 'Dead-Salmon Noise' }));
    fireEvent.click(screen.getByRole('button', { name: /Run Falsification Gate/i }));

    await waitFor(() => {
      const telemetry = screen.getByTestId('falsification-telemetry');
      expect(telemetry).toHaveTextContent('DEAD_SALMON_BLOCKED');
      expect(telemetry).toHaveTextContent('0 passed / 4 rejected');
    });
    expect(screen.getByTestId('falsification-plain-summary')).toHaveTextContent(
      /0 of 4 candidate signals survived BH-FDR gating/i
    );

    // Switch to Orthogonal Alpha preset and run
    fireEvent.click(screen.getByRole('button', { name: 'Orthogonal Alpha' }));
    fireEvent.click(screen.getByRole('button', { name: /Run Falsification Gate/i }));

    await waitFor(() => {
      const telemetry = screen.getByTestId('falsification-telemetry');
      expect(telemetry).toHaveTextContent('VERIFIED');
      expect(telemetry).toHaveTextContent('3 passed / 0 rejected');
      expect(telemetry).toHaveTextContent('R0 0.00 -> 0.00');
    });
    expect(screen.getByTestId('falsification-plain-summary')).toHaveTextContent(
      /3 of 3 orthogonal signals survived BH-FDR gating/i
    );

    const postCalls = fetchMock.mock.calls.filter(
      ([url, init]) => url === '/api/v1/darwin/falsify' && init?.method === 'POST'
    );
    expect(postCalls).toHaveLength(3);
  });

  it('supports sleeve filtering, column sorting, tabular nowrap cells, Copy JSON toast, and darwin.metaventionsai.com link', async () => {
    render(<DarwinImmunePanel />);

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /Dry-Run Paper Rebalance Blotter/i })).toBeInTheDocument();
    });

    const toggleBtn = screen.getByRole('button', { name: /Dry-Run Paper Rebalance Blotter/i });
    expect(toggleBtn).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByRole('table')).not.toBeInTheDocument();

    // Expand blotter
    fireEvent.click(toggleBtn);
    expect(toggleBtn).toHaveAttribute('aria-expanded', 'true');
    const table = screen.getByRole('table');

    const getVisibleRowTickers = () => {
      const rows = within(table).getAllByTestId(/^blotter-row-/);
      return rows.map((row) => row.getAttribute('data-testid')?.replace('blotter-row-', ''));
    };

    // Default sort is Weight % descending -> GLD first (40.4%), SHY second (11.4%), KTOS last (2.9%)
    expect(getVisibleRowTickers()[0]).toBe('GLD');
    expect(getVisibleRowTickers()[1]).toBe('SHY');
    expect(getVisibleRowTickers()[9]).toBe('KTOS');

    // Verify whitespace-nowrap tabular-nums on numeric cells
    const gldRow = within(table).getByTestId('blotter-row-GLD');
    const gldCells = within(gldRow).getAllByRole('cell');
    expect(gldCells[2].className).toContain('whitespace-nowrap');
    expect(gldCells[2].className).toContain('tabular-nums');
    expect(gldCells[3].className).toContain('whitespace-nowrap');
    expect(gldCells[4].className).toContain('whitespace-nowrap');
    expect(gldCells[5].className).toContain('whitespace-nowrap');

    // Filter to Core Equity (6 rows: FIX, CLS, VRT, EQT, BE, KTOS)
    fireEvent.click(screen.getByRole('button', { name: /Core Equity \(6\)/i }));
    expect(getVisibleRowTickers()).toEqual(['FIX', 'CLS', 'VRT', 'EQT', 'BE', 'KTOS']);

    // Filter to Defensive Reserve (4 rows: GLD, SHY, XLU, XLE)
    fireEvent.click(screen.getByRole('button', { name: /Defensive Reserve \(4\)/i }));
    expect(getVisibleRowTickers()).toEqual(['GLD', 'SHY', 'XLU', 'XLE']);

    // Sort by Ticker ascending (GLD, SHY, XLE, XLU) then descending (XLU, XLE, SHY, GLD)
    const tickerSortBtn = within(table).getByRole('button', { name: /Ticker/i });
    fireEvent.click(tickerSortBtn);
    expect(getVisibleRowTickers()).toEqual(['GLD', 'SHY', 'XLE', 'XLU']);
    fireEvent.click(tickerSortBtn);
    expect(getVisibleRowTickers()).toEqual(['XLU', 'XLE', 'SHY', 'GLD']);

    // Sort by Target USD descending (GLD $20,200 first) then ascending (XLE $4,110 first)
    const usdSortBtn = within(table).getByRole('button', { name: /Target USD/i });
    fireEvent.click(usdSortBtn);
    expect(getVisibleRowTickers()).toEqual(['GLD', 'SHY', 'XLU', 'XLE']);
    fireEvent.click(usdSortBtn);
    expect(getVisibleRowTickers()).toEqual(['XLE', 'XLU', 'SHY', 'GLD']);

    // Reset filter to All (10)
    fireEvent.click(screen.getByRole('button', { name: /All \(10\)/i }));
    expect(getVisibleRowTickers()).toHaveLength(10);

    // Copy Rebalance JSON + verify aria-live toast confirmation
    fireEvent.click(screen.getByRole('button', { name: /Copy Rebalance JSON/i }));
    await waitFor(() => {
      expect(writeTextMock).toHaveBeenCalledTimes(1);
    });
    expect(screen.getByTestId('darwin-inline-toast')).toHaveTextContent(
      /Copied dryRun:true Rebalance JSON \(10 positions, \$50,000\)/i
    );
    const copiedPayload = JSON.parse(writeTextMock.mock.calls[0][0] as string) as {
      dryRun: boolean;
      capitalUsd: number;
      orders: Array<{ dryRun: boolean; symbol: string }>;
    };
    expect(copiedPayload.dryRun).toBe(true);
    expect(copiedPayload.capitalUsd).toBe(50000);
    expect(copiedPayload.orders.every((o) => o.dryRun === true)).toBe(true);

    // Check external link to darwin.metaventionsai.com
    const darwinLinks = screen
      .getAllByRole('link')
      .filter((el) => el.getAttribute('href') === 'https://darwin.metaventionsai.com');
    expect(darwinLinks.length).toBeGreaterThanOrEqual(1);

    // Collapse blotter again
    fireEvent.click(toggleBtn);
    expect(toggleBtn).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
  });

  it('renders PreMortem & Polytope Seal status strip, runs both live sealed actions, and links to darwin.metaventionsai.com/#frontier-v2', async () => {
    render(<DarwinImmunePanel />);

    await waitFor(() => {
      expect(screen.getByTestId('premortem-polytope-seal-strip')).toBeInTheDocument();
    });

    const frontierV2Link = screen.getByRole('link', { name: /Open Frontier v2 Lab/i });
    expect(frontierV2Link).toHaveAttribute(
      'href',
      'https://darwin.metaventionsai.com/#frontier-v2'
    );

    fireEvent.click(screen.getByRole('button', { name: /Scan Live Polytope/i }));
    await waitFor(() => {
      const card = screen.getByTestId('polytope-seal-card');
      expect(card).toHaveTextContent('PM live 40');
      expect(card).toHaveTextContent('Kalshi live 40');
      expect(card).toHaveTextContent('Breaches 3 -> 0 (3340 bps)');
      expect(card).toHaveTextContent('Ed25519 polytope');
    });

    fireEvent.click(screen.getByRole('button', { name: /Run PreMortem Seal/i }));
    await waitFor(() => {
      const card = screen.getByTestId('premortem-seal-card');
      expect(card).toHaveTextContent('COMMIT_ALLOWED');
      expect(card).toHaveTextContent('S_immune +0.724');
      expect(card).toHaveTextContent('CEP CERTIFIED');
      expect(card).toHaveTextContent('Ed25519 premorte');
    });
  });

  it('renders Silent Collapse Tomography section and runs all 4 interactive presets against POST /api/v1/darwin/tomography', async () => {
    render(<DarwinImmunePanel />);

    await waitFor(() => {
      expect(screen.getByTestId('silent-collapse-tomography-panel')).toBeInTheDocument();
      expect(screen.getByTestId('tomography-verdict-badge')).toHaveTextContent('COMMIT_ALLOWED');
    });

    expect(screen.getByTestId('tomography-effective-rank')).toHaveTextContent('5.71 / 6');
    expect(screen.getByTestId('tomography-constraint-rank')).toHaveTextContent('6 / 6');
    expect(screen.getByTestId('tomography-anchor-retention')).toHaveTextContent('100%');
    expect(screen.getByTestId('tomography-livelock-verdict')).toHaveTextContent('CLEAR');
    expect(screen.getByTestId('tomography-mission-gate')).toHaveTextContent('AUTHORIZED');
    expect(screen.getByTestId('tomography-seal-badge')).toHaveTextContent('Ed25519 (persistent)');

    // 1. Silent Rank Collapse preset
    fireEvent.click(screen.getByTestId('tomography-preset-silent_rank_collapse'));
    await waitFor(() => {
      expect(screen.getByTestId('tomography-verdict-badge')).toHaveTextContent('QUARANTINE_COLLAPSE');
    });
    expect(screen.getByTestId('tomography-effective-rank')).toHaveTextContent('1.08 / 6');
    expect(screen.getByTestId('tomography-effective-rank')).toHaveTextContent('Flat PnL Mask');
    expect(screen.getByTestId('tomography-constraint-rank')).toHaveTextContent('2 / 6');
    expect(screen.getByTestId('tomography-anchor-retention')).toHaveTextContent('33%');

    // 2. MAST-4 Livelock preset
    fireEvent.click(screen.getByTestId('tomography-preset-livelock_mast4'));
    await waitFor(() => {
      expect(screen.getByTestId('tomography-verdict-badge')).toHaveTextContent('HALT_LIVELOCK_MAST4');
    });
    expect(screen.getByTestId('tomography-livelock-verdict')).toHaveTextContent('LIVELOCK_HALT');
    expect(screen.getByTestId('tomography-livelock-verdict')).toHaveTextContent('Code MAST-4');

    // 3. Mission Breach preset
    fireEvent.click(screen.getByTestId('tomography-preset-mission_breach'));
    await waitFor(() => {
      expect(screen.getByTestId('tomography-verdict-badge')).toHaveTextContent('VETO_MISSION_BREACH');
    });
    expect(screen.getByTestId('tomography-mission-gate')).toHaveTextContent('MISSION_BREACH');
    expect(screen.getByTestId('tomography-mission-gate')).toHaveTextContent('MEME3X');

    // 4. Healthy Regime preset
    fireEvent.click(screen.getByTestId('tomography-preset-healthy_regime'));
    await waitFor(() => {
      expect(screen.getByTestId('tomography-verdict-badge')).toHaveTextContent('COMMIT_ALLOWED');
    });

    const postCalls = fetchMock.mock.calls.filter(
      ([url, init]) => url === '/api/v1/darwin/tomography' && init?.method === 'POST'
    );
    expect(postCalls).toHaveLength(4);
  });

  it('renders Shadow L2 Ledger tab, switches clip sizes, refreshes live scan, and exports sealed JSONL cleanly', async () => {
    const createObjectUrlMock = vi.fn<(blob: Blob) => string>(() => 'blob:shadow-ledger-test');
    const revokeObjectUrlMock = vi.fn();
    const capturedBlobs: Blob[] = [];
    const originalCreateObjectUrl = URL.createObjectURL;
    const originalRevokeObjectUrl = URL.revokeObjectURL;
    Object.defineProperty(URL, 'createObjectURL', {
      configurable: true,
      writable: true,
      value: (blob: Blob) => {
        capturedBlobs.push(blob);
        return createObjectUrlMock(blob);
      },
    });
    Object.defineProperty(URL, 'revokeObjectURL', {
      configurable: true,
      writable: true,
      value: revokeObjectUrlMock,
    });

    const clickedDownloads: Array<{ download: string; href: string }> = [];
    const anchorClickSpy = vi
      .spyOn(HTMLAnchorElement.prototype, 'click')
      .mockImplementation(function (this: HTMLAnchorElement) {
        clickedDownloads.push({ download: this.download, href: this.href });
      });

    try {
      const { container } = render(<DarwinImmunePanel />);

      await waitFor(() => {
        expect(screen.getByTestId('tab-shadow-l2-ledger')).toBeInTheDocument();
      });

      // Switch to Shadow L2 Ledger tab
      fireEvent.click(screen.getByTestId('tab-shadow-l2-ledger'));

      await waitFor(() => {
        expect(screen.getByTestId('shadow-ledger-panel')).toBeInTheDocument();
        expect(screen.getByTestId('shadow-venue-status-bar')).toBeInTheDocument();
      });

      expect(fetchMock).toHaveBeenCalledWith(
        '/api/v1/darwin/shadow-ledger?clipUsd=500',
        expect.objectContaining({ signal: expect.any(AbortSignal) })
      );

      // Venue status bar & safety invariant
      const venueBar = screen.getByTestId('shadow-venue-status-bar');
      expect(venueBar).toHaveTextContent('Polymarket CLOB LIVE (12 books)');
      expect(venueBar).toHaveTextContent('Kalshi v2 LIVE (8 books)');
      expect(venueBar).toHaveTextContent('Clip $500');
      expect(screen.getByTestId('shadow-ledger-panel')).toHaveTextContent(
        'DRY RUN // $0 RISKED // 0 ORDERS'
      );

      // Summary KPI strip
      const kpiStrip = screen.getByTestId('shadow-kpi-strip');
      expect(kpiStrip).toHaveTextContent('5');
      expect(kpiStrip).toHaveTextContent('+240 bps');
      expect(kpiStrip).toHaveTextContent('+118 bps');
      expect(kpiStrip).toHaveTextContent('Basis Traps Flagged');
      expect(kpiStrip).toHaveTextContent('Fee-Eaten Illusions');

      // Opportunities table renders all 5 verdict classes and wording risk badges
      const table = screen.getByTestId('shadow-opportunities-table');
      expect(table).toHaveTextContent('NET_EDGE_EXECUTABLE');
      expect(table).toHaveTextContent('FEE_EATEN_ILLUSION');
      expect(table).toHaveTextContent('THIN_DEPTH');
      expect(table).toHaveTextContent('BASIS_RISK_TRAP');
      expect(table).toHaveTextContent('NO_ARB_COHERENT');
      expect(table).toHaveTextContent('HIGH_BASIS_RISK');
      expect(table).toHaveTextContent('$18.20');
      expect(table).toHaveTextContent('-13 bps');

      // Persistent Ed25519 seal badge
      const sealBadge = screen.getByTestId('shadow-seal-badge');
      expect(sealBadge).toHaveTextContent('Ed25519 (persistent) shadow-rcpt-');
      expect(sealBadge).toHaveTextContent('pqcReservedAlg: ML-DSA-65');
      expect(sealBadge).toHaveTextContent('Hash cafebabe9876');
      expect(sealBadge).toHaveTextContent('arXiv:2508.03474');

      // v2 Compliance Banner, N_eff strip, On-Chain BUY delta, Skew flag
      const complianceBanner = screen.getByTestId('shadow-compliance-banner');
      expect(complianceBanner).toHaveTextContent('2027-07-17');
      expect(complianceBanner).toHaveTextContent('RESTRICTED_DEALER_RAILS_ONLY');
      expect(complianceBanner).toHaveTextContent(/heartbeat/i);
      expect(complianceBanner).toHaveTextContent(/API v1\.1/i);

      const v2Strip = screen.getByTestId('shadow-v2-telemetry-strip');
      expect(v2Strip).toHaveTextContent('py-clob-client#326');
      expect(v2Strip).toHaveTextContent('$2.45');
      expect(v2Strip).toHaveTextContent('STALE >250ms');

      const neffStrip = screen.getByTestId('shadow-neff-strip');
      expect(neffStrip).toHaveTextContent('275 @ IR=0.15');
      expect(neffStrip).toHaveTextContent('155 @ 0.20');
      expect(neffStrip).toHaveTextContent('99 @ 0.25');
      expect(neffStrip).toHaveTextContent('69 @ 0.30');

      // v2 row telemetry & auto-expanded 5-field Rule Audit pills
      expect(table).toHaveTextContent('q_BE 75.5%');
      expect(table).toHaveTextContent('Cap 5%');
      expect(table).toHaveTextContent('+0.56%/mo');
      expect(table).toHaveTextContent('NO->YES +42 bps');
      expect(table).toHaveTextContent('+$1.10 on-chain');
      const ruleAudit = screen.getByTestId('shadow-opp-rule-audit-opp-pm-exec-1');
      expect(ruleAudit).toHaveTextContent('sourceAgency: Federal Reserve FOMC');
      expect(ruleAudit).toHaveTextContent('cutoffTimestampUtc: 2027-01-27T19:00:00Z');
      expect(ruleAudit).toHaveTextContent('triggerPredicate: holds target rate steady');
      expect(ruleAudit).toHaveTextContent('voidSplitClause: void if meeting cancelled');
      expect(ruleAudit).toHaveTextContent('outcomeSetHash: 998877665544');

      // Switch clip size to $1,000 -> triggers GET with clipUsd=1000
      fireEvent.click(screen.getByTestId('shadow-clip-1000'));
      await waitFor(() => {
        expect(screen.getByTestId('shadow-venue-status-bar')).toHaveTextContent('Clip $1,000');
      });
      expect(fetchMock).toHaveBeenCalledWith(
        '/api/v1/darwin/shadow-ledger?clipUsd=1000',
        expect.objectContaining({ signal: expect.any(AbortSignal) })
      );

      // Refresh Scan -> triggers POST /api/v1/darwin/shadow-ledger/scan
      fireEvent.click(screen.getByTestId('shadow-refresh-scan'));
      await waitFor(() => {
        expect(screen.getByTestId('darwin-inline-toast')).toHaveTextContent(
          /Shadow L2 scan sealed at \$1,000/i
        );
      });
      const scanCall = fetchMock.mock.calls.find(
        ([url, init]) => url === '/api/v1/darwin/shadow-ledger/scan' && init?.method === 'POST'
      );
      expect(scanCall).toBeDefined();
      expect(JSON.parse(String(scanCall?.[1]?.body))).toEqual({
        clipUsd: 1000,
        forceRefresh: true,
      });

      // Export JSONL -> downloads single-line sealed snapshot
      fireEvent.click(screen.getByTestId('shadow-export-jsonl'));
      expect(createObjectUrlMock).toHaveBeenCalledTimes(1);
      expect(revokeObjectUrlMock).toHaveBeenCalledTimes(1);
      expect(clickedDownloads).toHaveLength(1);
      expect(clickedDownloads[0]?.download).toMatch(/^shadow-ledger-1000usd-.*\.jsonl$/);
      expect(capturedBlobs[0]?.type).toBe('application/x-ndjson;charset=utf-8');

      const exportedText = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result ?? ''));
        reader.onerror = () => reject(reader.error ?? new Error('FileReader error'));
        reader.readAsText(capturedBlobs[0]!);
      });
      expect(exportedText.endsWith('\n')).toBe(true);
      const parsedLine = JSON.parse(exportedText.trim()) as ShadowLedgerReport;
      expect(parsedLine.dryRun).toBe(true);
      expect(parsedLine.ordersPlaced).toBe(0);
      expect(parsedLine.capitalRiskedUsd).toBe(0);
      expect(parsedLine.clipUsd).toBe(1000);
      expect(parsedLine.seal.receiptId).toBe('shadow-rcpt-a1b2c3d4e5f6');

      // Zero em dashes or en dashes in rendered Shadow L2 Ledger UI
      expect(container.textContent ?? '').not.toContain('\u2014');
      expect(container.textContent ?? '').not.toContain('\u2013');
    } finally {
      anchorClickSpy.mockRestore();
      Object.defineProperty(URL, 'createObjectURL', {
        configurable: true,
        writable: true,
        value: originalCreateObjectUrl,
      });
      Object.defineProperty(URL, 'revokeObjectURL', {
        configurable: true,
        writable: true,
        value: originalRevokeObjectUrl,
      });
    }
  });

  it('renders Spectral Contagion & Factor Crowding Radar with SVG chart, presets, and live Ed25519 verification', async () => {
    render(<DarwinImmunePanel />);

    await waitFor(() => {
      expect(screen.getByTestId('spectral-radar-panel')).toBeInTheDocument();
      expect(screen.getByTestId('spectral-radar-svg-chart')).toBeInTheDocument();
      expect(screen.getByTestId('spectral-seal-badge')).toHaveTextContent('Ed25519 Verified');
    });

    expect(screen.getByTestId('spectral-radar-verdict-badge')).toHaveTextContent('CONTAGION_WARNING');
    expect(screen.getByTestId('spectral-erank-tile')).toHaveTextContent('2.75 / 5');
    expect(screen.getByTestId('spectral-cspec-tile')).toHaveTextContent('0.624');
    expect(screen.getByTestId('spectral-mp-tile')).toHaveTextContent('1.88x');
    expect(screen.getByTestId('spectral-rms-illusion-tile')).toHaveTextContent('DETECTED');
    expect(screen.getByTestId('spectral-rms-illusion-tile')).toHaveTextContent('24 bars');

    fireEvent.click(screen.getByTestId('spectral-preset-rank1_collapse'));
    await waitFor(() => {
      expect(screen.getByTestId('spectral-radar-verdict-badge')).toHaveTextContent('RANK1_COLLAPSE');
      expect(screen.getByTestId('spectral-cspec-tile')).toHaveTextContent('0.942');
    });

    fireEvent.click(screen.getByTestId('spectral-preset-orthogonal_balanced'));
    await waitFor(() => {
      expect(screen.getByTestId('spectral-radar-verdict-badge')).toHaveTextContent('HEALTHY');
      expect(screen.getByTestId('spectral-rms-illusion-tile')).toHaveTextContent('CLEAR');
    });
  });

  it('renders Ontario Rails tab, blocked CSA/CIRO 91-307 table, interactive ticket validation, and JSON export', async () => {
    const createObjectUrlMock = vi.fn<(blob: Blob) => string>(() => 'blob:ontario-rails-test');
    const revokeObjectUrlMock = vi.fn();
    const capturedBlobs: Blob[] = [];
    const originalCreateObjectUrl = URL.createObjectURL;
    const originalRevokeObjectUrl = URL.revokeObjectURL;
    Object.defineProperty(URL, 'createObjectURL', {
      configurable: true,
      writable: true,
      value: (blob: Blob) => {
        capturedBlobs.push(blob);
        return createObjectUrlMock(blob);
      },
    });
    Object.defineProperty(URL, 'revokeObjectURL', {
      configurable: true,
      writable: true,
      value: revokeObjectUrlMock,
    });
    const clickedDownloads: Array<{ download: string; href: string }> = [];
    const anchorClickSpy = vi
      .spyOn(HTMLAnchorElement.prototype, 'click')
      .mockImplementation(function (this: HTMLAnchorElement) {
        clickedDownloads.push({ download: this.download, href: this.href });
      });

    try {
      const { container } = render(<DarwinImmunePanel />);

      await waitFor(() => {
        expect(screen.getByTestId('tab-ontario-rails')).toBeInTheDocument();
      });

      fireEvent.click(screen.getByTestId('tab-ontario-rails'));

      await waitFor(() => {
        expect(screen.getByTestId('ontario-rails-panel')).toBeInTheDocument();
        expect(screen.getByTestId('ontario-kpi-strip')).toBeInTheDocument();
      });

      expect(fetchMock).toHaveBeenCalledWith(
        '/api/v1/darwin/ontario-rails?capital=50000',
        expect.objectContaining({ signal: expect.any(AbortSignal) })
      );

      // Wealthsimple Predict + IBKR ForecastEx + Barbell sections
      expect(screen.getByTestId('ontario-wealthsimple-section')).toHaveTextContent(
        'Bank of Canada holds overnight rate Jan 2027'
      );
      expect(screen.getByTestId('ontario-ibkr-forecastex-section')).toHaveTextContent(
        'US CPI YoY below 2.7%'
      );
      expect(screen.getByTestId('ontario-ibkr-barbell-section')).toHaveTextContent('VRT');
      expect(screen.getByTestId('ontario-rails-panel')).toHaveTextContent(
        'DRY RUN // PAPER ONLY // 0 ORDERS'
      );

      // Blocked CSA/CIRO 91-307 table
      const blockedTable = screen.getByTestId('ontario-blocked-table');
      expect(blockedTable).toHaveTextContent('NFL Super Bowl winner');
      expect(blockedTable).toHaveTextContent('Oscars Best Picture winner');
      expect(blockedTable).toHaveTextContent('Polymarket Intl');
      expect(blockedTable).toHaveTextContent('BLOCKED_BY_CSA_CIRO_91_307');
      expect(blockedTable).toHaveTextContent('2027-07-17');

      // Dual-Lock Ed25519 Certificate badge
      const sealBadge = screen.getByTestId('ontario-dual-lock-seal-badge');
      expect(sealBadge).toHaveTextContent('Ed25519 (persistent) on-snap-9988');
      expect(sealBadge).toHaveTextContent('pqcReservedAlg: ML-DSA-65');

      // Interactive ticket validation: Valid ForecastEx CPI
      fireEvent.click(screen.getByTestId('ontario-validate-submit'));
      await waitFor(() => {
        expect(screen.getByTestId('ontario-validation-result')).toHaveTextContent(
          'APPROVED_PAPER_TICKET'
        );
      });

      // Interactive ticket validation: Blocked NFL sports contract
      fireEvent.click(screen.getByTestId('ontario-preset-nfl'));
      fireEvent.click(screen.getByTestId('ontario-validate-submit'));
      await waitFor(() => {
        const result = screen.getByTestId('ontario-validation-result');
        expect(result).toHaveTextContent('BLOCKED_BY_CSA_CIRO_91_307');
        expect(result).toHaveTextContent('Lock B CSA/CIRO 91-307: FAIL');
      });

      // Interactive ticket validation: Blocked Polymarket Intl
      fireEvent.click(screen.getByTestId('ontario-preset-polymarket'));
      fireEvent.click(screen.getByTestId('ontario-validate-submit'));
      await waitFor(() => {
        expect(screen.getByTestId('ontario-validation-result')).toHaveTextContent(
          'OFFSHORE_POLYMARKET_INTL_PROHIBITED'
        );
      });

      // Client-side JSON export
      fireEvent.click(screen.getByTestId('ontario-export-json'));
      expect(createObjectUrlMock).toHaveBeenCalledTimes(1);
      expect(revokeObjectUrlMock).toHaveBeenCalledTimes(1);
      expect(clickedDownloads[0]?.download).toMatch(/^ontario-rails-50000usd-.*\.json$/);
      expect(capturedBlobs[0]?.type).toBe('application/json;charset=utf-8');

      // Zero em dashes or en dashes in rendered Ontario Rails UI
      expect(container.textContent ?? '').not.toContain('\u2014');
      expect(container.textContent ?? '').not.toContain('\u2013');
    } finally {
      anchorClickSpy.mockRestore();
      Object.defineProperty(URL, 'createObjectURL', {
        configurable: true,
        writable: true,
        value: originalCreateObjectUrl,
      });
      Object.defineProperty(URL, 'revokeObjectURL', {
        configurable: true,
        writable: true,
        value: originalRevokeObjectUrl,
      });
    }
  });

  it('contains zero em dashes in source and rendered UI', async () => {
    expect(darwinPanelSource).not.toContain('\u2014');
    expect(darwinPanelSource).not.toContain('\u2013');

    const { container } = render(<DarwinImmunePanel />);
    await waitFor(() => {
      expect(screen.getByTestId('phase2b-svg-gauge')).toBeInTheDocument();
    });
    fireEvent.click(screen.getByRole('button', { name: 'HAR-RV' }));
    fireEvent.click(screen.getByRole('button', { name: /Dry-Run Paper Rebalance Blotter/i }));
    expect(container.textContent ?? '').not.toContain('\u2014');
  });

  it('renders CVRF / BoundaryCore page cleanly for unauthenticated guests with zero em dashes and no auth requests', async () => {
    expect(cvrfSource).not.toContain('\u2014');

    const prevState = useAuthStore.getState();
    useAuthStore.setState({
      isReady: true,
      initialized: true,
      session: null,
      user: null,
      subscription: null,
    });

    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });

    try {
      const { container, unmount } = render(
        <QueryClientProvider client={queryClient}>
          <MemoryRouter initialEntries={['/boundary']}>
            <CVRF />
          </MemoryRouter>
        </QueryClientProvider>
      );

      const boundaryHeader = screen.getByTestId('boundary-control-header');
      expect(boundaryHeader).toHaveTextContent(
        'Metaventions BoundaryCore v0.5.0 & CVRF Control Center'
      );
      const brandLink = within(boundaryHeader).getByRole('link', {
        name: /Metaventions BoundaryCore v0\.5\.0 & CVRF Control Center/i,
      });
      expect(brandLink.className).toContain('min-w-0');
      expect(brandLink.className).toContain('max-w-full');
      expect(brandLink.className).not.toContain('shrink-0');
      expect(screen.getByTestId('boundary-seal-mode-badge')).toHaveTextContent(
        'Paper Trading | Ed25519 + ML-DSA-65'
      );
      expect(screen.getByTestId('boundary-jump-pills')).toHaveTextContent('Spectral Radar');
      expect(screen.getByTestId('boundary-jump-pills')).toHaveTextContent('Silent Collapse Tomography');
      expect(screen.getByTestId('boundary-jump-pills')).toHaveTextContent('POLYTOPE-ORACLE');
      expect(screen.getByTestId('boundary-jump-pills')).toHaveTextContent('Belief Ledger');
      expect(screen.getByTestId('belief-ledger-guest-card')).toBeInTheDocument();

      await waitFor(() => {
        expect(screen.getByTestId('spectral-radar-panel')).toBeInTheDocument();
        expect(screen.getByTestId('phase2b-svg-gauge')).toBeInTheDocument();
        expect(screen.getByTestId('spectral-seal-badge')).toHaveTextContent('Ed25519 Verified');
        expect(screen.getByTestId('tomography-verdict-badge')).toHaveTextContent('COMMIT_ALLOWED');
      });

      const tabs = screen.getAllByRole('tab');
      expect(tabs.length).toBeGreaterThanOrEqual(4);
      for (const tab of tabs) {
        expect(tab.className).toContain('max-w-full');
        expect(tab.className).toContain('flex-wrap');
      }

      const calledUrls = fetchMock.mock.calls.map(([url]) => String(url));
      expect(calledUrls.some((u) => u.includes('/api/v1/cvrf'))).toBe(false);
      expect(calledUrls.some((u) => u.includes('/api/v1/billing'))).toBe(false);
      expect(container.textContent ?? '').not.toContain('\u2014');
      unmount();
    } finally {
      useAuthStore.setState({
        isReady: prevState.isReady,
        initialized: prevState.initialized,
        session: prevState.session,
        user: prevState.user,
        subscription: prevState.subscription,
      });
      queryClient.clear();
    }
  });

  it('switches to RN-Kernel tab, renders EER/PFR, hideability, anomaly banner, planner, and verifies Ed25519 seal', async () => {
    const makeRnMock = (
      scenarioId:
        | 'single_sensor_nullspace'
        | 'joint_nullspace_collapse'
        | 'prior_healing_anomaly'
        | 'l2_orderbook_nullspace'
    ): RnKernelApiReport => {
      const isAnom = scenarioId === 'prior_healing_anomaly';
      const isL2 = scenarioId === 'l2_orderbook_nullspace';
      const isJoint = scenarioId === 'joint_nullspace_collapse';
      const eer = isJoint ? 1 : 0.5;
      const pfr = isJoint ? 0 : 0.5;
      const stateDim = isL2 ? 6 : 4;
      const rank = isJoint ? 4 : isL2 ? 3 : 2;
      const nullity = stateDim - rank;
      const verdict = isAnom
        ? 'ESCALATE_ANOMALY'
        : isJoint
          ? 'ALLOW'
          : 'QUARANTINE_NULLSPACE';

      return {
        schemaVersion: 'rn_kernel.report.v0.1',
        engine: 'frontier-alpha-rn-kernel-v0.1',
        scenarioId,
        scenarioLabel: scenarioId,
        description: `Mock scenario ${scenarioId}`,
        dryRun: true,
        paperTradingOnly: true,
        ordersPlaced: 0,
        provesByteCommitmentOnly: true,
        pqcReservedAlg: 'ML-DSA-65',
        actionVerdict: verdict,
        verdictReasons: [],
        summary: `Summary for ${scenarioId}`,
        dimensions: { stateDim, sensorCount: isJoint ? 2 : 1, totalObsDim: 4, candidateCount: 2 },
        featureNames: isL2
          ? ['mid_edge_bps', 'spread_bps', 'l2_depth_imbalance', 'queue_position', 'metaorder_flow', 'iceberg_refill_rate']
          : ['signal_x0', 'signal_x1', 'latent_x2', 'latent_x3'],
        eer,
        pfr,
        eerMode: 'isotropic_subspace',
        rank,
        nullity,
        conditionNumber: 1.0,
        hessianConditionNumber: 1.0,
        dfs: isJoint ? 3.76 : 1.88,
        bayesianPrecisionShare: 0.94,
        chi2Red: isAnom ? 22.0 : 0.05,
        psdW2: isJoint ? 0.14 : 2.41,
        psdMeanShiftNorm: isJoint ? 0.14 : 2.41,
        psdBuresCovTerm: 0,
        sensorRanks: [{ id: 's1', label: 'Sensor 1', obsDim: 2, rank: 2, nullity: 2 }],
        hideabilityScores: isL2
          ? [
              { id: 'mid_edge_bps', label: 'mid_edge_bps', vector: [1, 0, 0, 0, 0, 0], rho: 1, nullspaceEnergy: 0, classification: 'EVIDENCED' },
              { id: 'queue_position', label: 'queue_position', vector: [0, 0, 0, 1, 0, 0], rho: 0, nullspaceEnergy: 1, classification: 'HIDEABLE_IN_NULLSPACE' },
            ]
          : [
              { id: 'signal_x0', label: 'signal_x0', vector: [1, 0, 0, 0], rho: 1, nullspaceEnergy: 0, classification: 'EVIDENCED' },
              { id: 'latent_x2', label: 'latent_x2', vector: [0, 0, 1, 0], rho: isJoint ? 1 : 0, nullspaceEnergy: isJoint ? 0 : 1, classification: isJoint ? 'EVIDENCED' : 'HIDEABLE_IN_NULLSPACE' },
            ],
        hideableCount: isJoint ? 0 : 1,
        weaklyObservableCount: 0,
        evidencedCount: isJoint ? 2 : 1,
        anomalyAnchor: {
          triggered: isAnom,
          chi2Stat: isAnom ? 44 : 0.1,
          dof: 2,
          chi2Red: isAnom ? 22.0 : 0.05,
          maxAbsZ: isAnom ? 3.76 : 0.09,
          chi2Threshold: 2.5,
          zThreshold: 3.0,
          antiPriorHealingLocked: isAnom,
          flaggedIndices: isAnom ? [0, 4] : [],
          flaggedLabels: isAnom ? ['primary_feed[0]', 'independent_anchor[0]'] : [],
          hasObservations: true,
        },
        nextOrthogonalSensor: isL2
          ? {
              id: 'l3_mbo_trade_tape',
              label: 'L3 Message-by-Order + Signed Trade Tape',
              costUsd: 400,
              deltaLogdet: 8.5,
              gainPerUsd: 0.02125,
              gainPer1kUsd: 21.25,
              nullspaceOverlap: 1,
              projectedRankGain: 3,
              rationale: 'Directly spans hidden queue position and metaorder flow.',
            }
          : {
              id: 'sensor_b_orthogonal',
              label: 'Sensor B Orthogonal (x2, x3)',
              costUsd: 150,
              deltaLogdet: 5.66,
              gainPerUsd: 0.0377,
              gainPer1kUsd: 37.7,
              nullspaceOverlap: 1,
              projectedRankGain: 2,
              rationale: 'Collapses nullspace.',
            },
        candidateRankings: [],
        sha256Digest: 'abcdef0123456789abcdef0123456789abcdef0123456789abcdef0123456789',
        evaluatedAt: '2026-12-20T05:00:00Z',
        seal: {
          sealId: 'rn-seal-12345678',
          receiptId: 'rn-seal-12345678',
          subjectType: 'rn_kernel_report',
          issuedAt: '2026-12-20T05:00:00Z',
          sealedAt: '2026-12-20T05:00:00Z',
          subjectHash: 'hash1234',
          payloadHash: 'hash1234',
          algorithm: 'Ed25519',
          publicKey: 'pk-rn',
          signature: 'sig-rn',
          keyMode: 'persistent',
          pqcReservedAlg: 'ML-DSA-65',
        },
      };
    };

    const prevImpl = fetchMock.getMockImplementation();
    fetchMock.mockImplementation(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url.includes('/api/v1/darwin/rn-kernel')) {
        const parsed = new URL(url, 'https://frontier-alpha.local');
        const scenario = (parsed.searchParams.get('scenario') ?? 'single_sensor_nullspace') as
          | 'single_sensor_nullspace'
          | 'joint_nullspace_collapse'
          | 'prior_healing_anomaly'
          | 'l2_orderbook_nullspace';
        return {
          ok: true,
          status: 200,
          json: async () => ({ success: true, data: makeRnMock(scenario) }),
        } as Response;
      }
      if (url.includes('/api/v1/seal/verify')) {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            success: true,
            data: { valid: true, signedByThisServer: true },
          }),
        } as Response;
      }
      return prevImpl ? prevImpl(input, init) : ({ ok: false, status: 404, json: async () => ({}) } as Response);
    });

    const { container } = render(<DarwinImmunePanel />);
    const rnTab = await screen.findByTestId('tab-rn-kernel');
    fireEvent.click(rnTab);

    await waitFor(() => {
      expect(screen.getByTestId('rn-kernel-panel')).toBeInTheDocument();
      expect(screen.getByTestId('rn-kernel-verdict-badge')).toHaveTextContent('QUARANTINE_NULLSPACE');
    });

    expect(screen.getByTestId('rn-kernel-eer-pfr-bar')).toHaveTextContent('EVIDENCED');
    expect(screen.getByTestId('rn-kernel-eer-pfr-bar')).toHaveTextContent('PRIOR-INFERRED');
    expect(screen.getByTestId('rn-kernel-hideability-table')).toHaveTextContent('HIDEABLE_IN_NULLSPACE');
    expect(screen.getByTestId('rn-kernel-planner-card')).toHaveTextContent('Sensor B Orthogonal');

    // Verify Seal button hits /api/v1/seal/verify
    fireEvent.click(screen.getByTestId('rn-kernel-verify-seal-btn'));
    await waitFor(() => {
      expect(screen.getByTestId('rn-kernel-seal-badge')).toHaveTextContent('Ed25519 Verified');
    });

    // Switch to L2->L3 Orderbook Nullspace
    fireEvent.click(screen.getByTestId('rn-scenario-l2_orderbook_nullspace'));
    await waitFor(() => {
      expect(screen.getByTestId('rn-kernel-planner-card')).toHaveTextContent(
        'L3 Message-by-Order + Signed Trade Tape'
      );
      expect(screen.getByTestId('rn-kernel-hideability-table')).toHaveTextContent('queue_position');
    });

    // Switch to Prior Healing Anomaly
    fireEvent.click(screen.getByTestId('rn-scenario-prior_healing_anomaly'));
    await waitFor(() => {
      expect(screen.getByTestId('rn-kernel-verdict-badge')).toHaveTextContent('ESCALATE_ANOMALY');
      expect(screen.getByTestId('rn-kernel-anomaly-banner')).toHaveTextContent('ANTI-PRIOR-HEALING LOCKED');
    });

    expect(container.textContent ?? '').not.toContain('\u2014');
    expect(container.textContent ?? '').not.toContain('\u2013');
  });
});
