/**
 * FRONTIER ALPHA - Ontario-Compliant Paper Execution Adapter
 * (Wealthsimple Predict + IBKR Canada / ForecastEx + Questrade Rails)
 *
 * Fail-closed compliance gate enforcing CSA/CIRO Staff Notice 91-307,
 * CIRO Bulletin 26-0215, and OSC Order re Polymarket Intl (close-only through
 * 2027-07-17).
 *
 * Strictly dry-run paper-ticket builder:
 *   dryRun: true, paperOnly: true, ordersPlaced: 0, capitalRiskedUsd: 0.
 * Never transmits live orders to any brokerage or exchange.
 * Every validated ticket and snapshot carries a persistent Ed25519 Dual-Lock
 * Certificate (Lock A: MissionFileGate notional/venue bounds; Lock B: CSA/CIRO
 * 91-307 + wording/crowding compliance; pqcReservedAlg: ML-DSA-65).
 */

import {
  issuePreCommitSeal,
  type PreCommitSealReceipt,
} from './PolytopeOracle.js';
import {
  SHADOW_COMPLIANCE_PERIMETER,
  detectResolutionWordingRisk,
  parseRuleAudit,
  type RuleBasisAudit,
  type ShadowWordingRisk,
} from './PolytopeShadowLogger.js';
import {
  MissionFileGate,
  type MissionGateReport,
} from './SilentCollapseTomography.js';

export const ONTARIO_ADAPTER_ENGINE = 'frontier-alpha-ontario-rails-v1' as const;
export const ONTARIO_DUAL_LOCK_VERSION = 'ontario-dual-lock-v1' as const;
export const ONTARIO_MAX_CROWDING_R0 = 0.75;
export const ONTARIO_DEFAULT_MAX_NOTIONAL_USD = 10_000;
export const ONTARIO_DEFAULT_CAPITAL_USD = 50_000;
export const IBKR_PROBE_TIMEOUT_MS = 2000;

export const ONTARIO_ALLOWED_CATEGORIES = [
  'economic',
  'financial',
  'climate',
  'equity',
  'etf',
  'option',
] as const;
export type OntarioAllowedCategory = (typeof ONTARIO_ALLOWED_CATEGORIES)[number];

export const ONTARIO_ALLOWED_VENUES = [
  'wealthsimple_predict',
  'ibkr_canada_forecastex',
  'ibkr_canada_equities',
  'ibkr_canada_options',
  'questrade_equities',
] as const;
export type OntarioAllowedVenue = (typeof ONTARIO_ALLOWED_VENUES)[number];

export const ONTARIO_BLOCKED_VENUES = [
  'polymarket_intl',
  'kalshi_direct',
] as const;
export type OntarioBlockedVenue = (typeof ONTARIO_BLOCKED_VENUES)[number];

export type OntarioTicketSide = 'BUY' | 'SELL' | 'YES' | 'NO';

export type OntarioValidationVerdict =
  | 'APPROVED_PAPER_TICKET'
  | 'BLOCKED_BY_CSA_CIRO_91_307'
  | 'BLOCKED_BY_MISSION_GATE';

export interface OntarioComplianceViolation {
  code:
    | 'OFFSHORE_POLYMARKET_INTL_PROHIBITED'
    | 'DIRECT_KALSHI_CANADA_RESTRICTED'
    | 'UNLISTED_VENUE_FAIL_CLOSED'
    | 'PROHIBITED_SPORTS_CATEGORY'
    | 'PROHIBITED_ENTERTAINMENT_CATEGORY'
    | 'PROHIBITED_SPORTS_OR_ENTERTAINMENT_KEYWORD'
    | 'UNSUPPORTED_CATEGORY_FAIL_CLOSED'
    | 'CROWDING_R0_BREACH';
  message: string;
  citation: string;
}

export interface OntarioComplianceCheckInput {
  venue: string;
  category: string;
  symbolOrEvent: string;
  ruleText?: string;
  crowdingR0?: number;
}

export interface OntarioComplianceResult {
  allowed: boolean;
  verdict: 'COMPLIANT_ONTARIO_RAIL' | 'BLOCKED_BY_CSA_CIRO_91_307';
  jurisdiction: 'CA-ON';
  normalizedVenue: string;
  normalizedCategory: string;
  matchedProhibitedKeywords: string[];
  ruleCitations: string[];
  violations: OntarioComplianceViolation[];
  wordingRisk: ShadowWordingRisk;
  wordingTriggers: string[];
  crowdingR0: number;
}

export interface OntarioTicketValidationRequest {
  venue: string;
  category: string;
  symbolOrEvent: string;
  side?: string;
  notionalUsd?: number;
  maxNotionalUsd?: number;
  limitPrice?: number;
  ruleText?: string;
  endDate?: string | null;
  crowdingR0?: number;
  dryRun?: boolean;
}

export interface IbkrPaperOrderPayload {
  acctId: 'PAPER_DU_ONTARIO_DRYRUN';
  conidPlaceholder: string;
  secType: 'OPT_EVENT_FORECASTEX' | 'STK' | 'OPT';
  exchange: 'FORECASTX' | 'SMART';
  currency: 'USD' | 'CAD';
  symbol: string;
  side: OntarioTicketSide;
  orderType: 'LMT';
  limitPrice: number;
  quantity: number;
  notionalUsd: number;
  tif: 'DAY';
  outsideRth: false;
  dryRun: true;
  paperOnly: true;
  ordersPlaced: 0;
}

export interface WealthsimpleManualTicket {
  executionMode: 'MANUAL_CHECKLIST_NO_PUBLIC_API';
  apiNotice: 'Wealthsimple Predict has no public retail order API; manual verification checklist only inside Ontario regulated app.';
  venue: 'wealthsimple_predict';
  category: 'economic' | 'financial' | 'climate';
  contractTitle: string;
  side: OntarioTicketSide;
  targetNotionalUsd: number;
  limitPrice: number;
  estimatedContracts: number;
  manualChecklist: string[];
  dryRun: true;
  paperOnly: true;
  ordersPlaced: 0;
}

export interface DualLockEvaluation {
  certificateVersion: typeof ONTARIO_DUAL_LOCK_VERSION;
  pqcReservedAlg: 'ML-DSA-65';
  dualLockPassed: boolean;
  paperOnly: true;
  dryRun: true;
  provesByteCommitmentOnly: true;
  lockA: {
    gate: 'MissionFileGate';
    passed: boolean;
    verdict: MissionGateReport['verdict'];
    missionId: string;
    venue: string;
    notionalUsd: number;
    maxNotionalUsd: number;
    violations: Array<{ code: string; message: string }>;
  };
  lockB: {
    gate: 'CSA_CIRO_91_307_AND_WORDING_CROWDING';
    passed: boolean;
    verdict: OntarioComplianceResult['verdict'];
    ruleCitations: string[];
    wordingRisk: ShadowWordingRisk;
    missingRuleFields: RuleBasisAudit['missingFields'];
    crowdingR0: number;
    violations: OntarioComplianceViolation[];
  };
}

export interface OntarioValidatedTicketPayload {
  ticketId: string;
  venue: string;
  category: string;
  symbolOrEvent: string;
  side: OntarioTicketSide;
  notionalUsd: number;
  maxNotionalUsd: number;
  limitPrice: number | null;
  priceSource: 'live_market_data' | 'reference_fallback' | 'user_input' | 'not_applicable';
  dryRun: true;
  paperOnly: true;
  ordersPlaced: 0;
  capitalRiskedUsd: 0;
  verdict: OntarioValidationVerdict;
  allowed: boolean;
  executionMode:
    | 'MANUAL_CHECKLIST_NO_PUBLIC_API'
    | 'IBKR_CP_PAPER_ORDER_PAYLOAD'
    | 'QUESTRADE_PAPER_ORDER_PAYLOAD'
    | 'BLOCKED';
  rationale: string;
  compliance: OntarioComplianceResult;
  ruleAudit: RuleBasisAudit;
  wealthsimpleTicket: WealthsimpleManualTicket | null;
  ibkrOrderPayload: IbkrPaperOrderPayload | null;
  dualLock: DualLockEvaluation;
  evaluatedAtUtc: string;
}

export interface OntarioValidatedTicketReport extends OntarioValidatedTicketPayload {
  seal: PreCommitSealReceipt;
}

export interface IbkrGatewayProbeStatus {
  configured: boolean;
  reachable: boolean;
  authenticated: boolean;
  mode: 'read_only_probe' | 'offline_paper_formatter';
  gatewayHost: string | null;
  latencyMs: number;
  note: string;
}

export interface OntarioRailsSnapshotPayload {
  engine: typeof ONTARIO_ADAPTER_ENGINE;
  jurisdiction: 'CA-ON';
  dryRun: true;
  paperOnly: true;
  ordersPlaced: 0;
  capitalRiskedUsd: 0;
  paperTradingOnly: true;
  provesByteCommitmentOnly: true;
  asOfUtc: string;
  capitalUsd: number;
  ibkrGateway: IbkrGatewayProbeStatus;
  complianceMetadata: {
    regulatoryFramework: string[];
    allowedCategories: readonly OntarioAllowedCategory[];
    allowedVenues: readonly OntarioAllowedVenue[];
    blockedVenues: readonly OntarioBlockedVenue[];
    blockedCategories: readonly ['sports', 'entertainment'];
    perimeter: typeof SHADOW_COMPLIANCE_PERIMETER;
  };
  summary: {
    approvedTicketsCount: number;
    wealthsimplePredictCount: number;
    ibkrForecastExCount: number;
    ibkrBarbellCount: number;
    blockedExamplesCount: number;
    totalPaperNotionalUsd: number;
    capitalRiskedUsd: 0;
    ordersPlaced: 0;
  };
  wealthsimplePredictTickets: OntarioValidatedTicketReport[];
  ibkrForecastExTickets: OntarioValidatedTicketReport[];
  ibkrBarbellTickets: OntarioValidatedTicketReport[];
  blockedExamples: OntarioValidatedTicketReport[];
  dualLock: DualLockEvaluation;
}

export interface OntarioRailsSnapshotReport extends OntarioRailsSnapshotPayload {
  seal: PreCommitSealReceipt;
}

export interface OntarioRailsSnapshotOptions {
  capitalUsd?: number;
  livePrices?: Record<string, number>;
  ibkrGatewayUrl?: string | null;
  fetchImpl?: typeof fetch;
}

const ALLOWED_CATEGORY_SET = new Set<string>(ONTARIO_ALLOWED_CATEGORIES);
const ALLOWED_VENUE_SET = new Set<string>(ONTARIO_ALLOWED_VENUES);

const VENUE_CATEGORY_ALLOWLIST: Record<OntarioAllowedVenue, ReadonlySet<OntarioAllowedCategory>> = {
  wealthsimple_predict: new Set(['economic', 'financial', 'climate']),
  ibkr_canada_forecastex: new Set(['economic', 'financial', 'climate']),
  ibkr_canada_equities: new Set(['equity', 'etf']),
  ibkr_canada_options: new Set(['option', 'equity', 'etf']),
  questrade_equities: new Set(['equity', 'etf']),
};

const CSA_CIRO_SPORTS_ENTERTAINMENT_CITATION =
  'CSA/CIRO Staff Notice 91-307 & CIRO Bulletin 26-0215 (sports and entertainment event contracts prohibited on Canadian dealer rails)';
const OSC_POLYMARKET_CITATION =
  'OSC Order re Polymarket Intl (prohibited close-only through 2027-07-17); CSA/CIRO Staff Notice 91-307';
const KALSHI_DIRECT_CITATION =
  'CSA/CIRO Staff Notice 91-307 & CIRO Bulletin 26-0215 (direct offshore Kalshi retail execution restricted; CIRO dealer rails required)';
const FAIL_CLOSED_RAIL_CITATION =
  'CSA/CIRO Staff Notice 91-307 & CIRO Bulletin 26-0215 (fail-closed Ontario compliance perimeter)';

const PROHIBITED_KEYWORDS: ReadonlyArray<{ label: string; pattern: RegExp }> = [
  { label: 'nfl', pattern: /\bnfl\b/i },
  { label: 'nba', pattern: /\bnba\b/i },
  { label: 'mlb', pattern: /\bmlb\b/i },
  { label: 'nhl', pattern: /\bnhl\b/i },
  { label: 'mls', pattern: /\bmls\b/i },
  { label: 'ncaa', pattern: /\bncaa\b/i },
  { label: 'soccer', pattern: /\bsoccer\b/i },
  { label: 'super bowl', pattern: /\bsuper\s*bowl\b/i },
  { label: 'oscars', pattern: /\boscars?\b/i },
  { label: 'academy awards', pattern: /\bacademy\s+awards\b/i },
  { label: 'halftime', pattern: /\bhalftime\b/i },
  { label: 'ufc', pattern: /\bufc\b/i },
  { label: 'f1', pattern: /\b(?:f1|formula\s*1)\b/i },
  { label: 'tennis', pattern: /\btennis\b/i },
  { label: 'box office', pattern: /\bbox\s*office\b/i },
  { label: 'grammy', pattern: /\bgrammys?\b/i },
  { label: 'emmy', pattern: /\bemmys?\b/i },
  { label: 'world series', pattern: /\bworld\s+series\b/i },
  { label: 'stanley cup', pattern: /\bstanley\s+cup\b/i },
  { label: 'world cup', pattern: /\bworld\s+cup\b/i },
  { label: 'premier league', pattern: /\bpremier\s+league\b/i },
  { label: 'champions league', pattern: /\bchampions\s+league\b/i },
  { label: 'playoffs', pattern: /\bplayoffs?\b/i },
];

interface BarbellTicketSeed {
  symbol: 'VRT' | 'FIX' | 'BE' | 'GLD' | 'SHY' | 'XLU';
  category: 'equity' | 'etf';
  weight: number;
  referencePrice: number;
  theme: string;
}

const ONTARIO_CHOKEPOINT_BARBELL_SEEDS: ReadonlyArray<BarbellTicketSeed> = [
  {
    symbol: 'GLD',
    category: 'etf',
    weight: 0.25,
    referencePrice: 268.5,
    theme: 'Sovereign Monetary & Tail Hedge ETF',
  },
  {
    symbol: 'SHY',
    category: 'etf',
    weight: 0.15,
    referencePrice: 82.4,
    theme: '1-3Y US Treasury Liquidity Reserve ETF',
  },
  {
    symbol: 'XLU',
    category: 'etf',
    weight: 0.18,
    referencePrice: 78.2,
    theme: 'Regulated Power Grid Utilities ETF',
  },
  {
    symbol: 'FIX',
    category: 'equity',
    weight: 0.16,
    referencePrice: 448.0,
    theme: 'Data Center Mechanical & Electrical Chokepoint',
  },
  {
    symbol: 'VRT',
    category: 'equity',
    weight: 0.16,
    referencePrice: 118.5,
    theme: 'Data Center Thermal & Power Infrastructure',
  },
  {
    symbol: 'BE',
    category: 'equity',
    weight: 0.1,
    referencePrice: 24.8,
    theme: 'Behind-the-Meter Fuel Cell Power',
  },
];

function roundNum(val: number, digits = 2): number {
  if (!Number.isFinite(val)) return 0;
  const factor = 10 ** digits;
  return Math.round(val * factor) / factor;
}

function normalizeSide(rawSide: string | undefined, category: string): OntarioTicketSide {
  const upper = (rawSide ?? '').trim().toUpperCase();
  if (upper === 'BUY' || upper === 'SELL' || upper === 'YES' || upper === 'NO') {
    return upper;
  }
  return category === 'economic' || category === 'financial' || category === 'climate'
    ? 'YES'
    : 'BUY';
}

function makeTicketId(venue: string, symbolOrEvent: string): string {
  const slug = symbolOrEvent
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 32);
  return `on-paper-${venue.replace(/[^a-z0-9]+/g, '-')}-${slug || 'ticket'}`;
}

/**
 * Fail-closed Ontario CSA/CIRO Staff Notice 91-307 & Bulletin 26-0215 gate.
 * Hard blocks:
 *   - sports or entertainment categories
 *   - sports/entertainment keywords (even if disguised under allowed categories)
 *   - polymarket_intl or kalshi_direct execution targets
 *   - any venue or category outside the explicit Ontario allowlist
 *   - crowding R0 above cap (default 0.75)
 */
export function validateOntarioCompliance(
  input: OntarioComplianceCheckInput
): OntarioComplianceResult {
  const normalizedVenue = (input.venue ?? '').trim().toLowerCase();
  const normalizedCategory = (input.category ?? '').trim().toLowerCase();
  const combinedText = `${input.symbolOrEvent ?? ''} ${input.ruleText ?? ''}`.trim();
  const crowdingR0 =
    typeof input.crowdingR0 === 'number' && Number.isFinite(input.crowdingR0)
      ? Math.max(0, roundNum(input.crowdingR0, 4))
      : 0;

  const violations: OntarioComplianceViolation[] = [];
  const citations = new Set<string>();

  // 1. Venue check (hard block offshore Polymarket Intl and direct Kalshi retail)
  if (normalizedVenue === 'polymarket_intl' || normalizedVenue.includes('polymarket')) {
    violations.push({
      code: 'OFFSHORE_POLYMARKET_INTL_PROHIBITED',
      message: `Venue '${normalizedVenue}' is prohibited in Ontario (OSC close-only through 2027-07-17).`,
      citation: OSC_POLYMARKET_CITATION,
    });
    citations.add(OSC_POLYMARKET_CITATION);
  } else if (normalizedVenue === 'kalshi_direct' || normalizedVenue.includes('kalshi')) {
    violations.push({
      code: 'DIRECT_KALSHI_CANADA_RESTRICTED',
      message: `Venue '${normalizedVenue}' is restricted for Ontario retail execution; use CIRO dealer rails.`,
      citation: KALSHI_DIRECT_CITATION,
    });
    citations.add(KALSHI_DIRECT_CITATION);
  } else if (!ALLOWED_VENUE_SET.has(normalizedVenue)) {
    violations.push({
      code: 'UNLISTED_VENUE_FAIL_CLOSED',
      message: `Venue '${normalizedVenue || 'empty'}' is outside the Ontario CIRO dealer allowlist (${ONTARIO_ALLOWED_VENUES.join(', ')}).`,
      citation: FAIL_CLOSED_RAIL_CITATION,
    });
    citations.add(FAIL_CLOSED_RAIL_CITATION);
  }

  // 2. Category check (hard block sports, entertainment, or any unlisted category)
  if (normalizedCategory === 'sports') {
    violations.push({
      code: 'PROHIBITED_SPORTS_CATEGORY',
      message: 'Sports event contracts are prohibited under CSA/CIRO Staff Notice 91-307 & Bulletin 26-0215.',
      citation: CSA_CIRO_SPORTS_ENTERTAINMENT_CITATION,
    });
    citations.add(CSA_CIRO_SPORTS_ENTERTAINMENT_CITATION);
  } else if (normalizedCategory === 'entertainment') {
    violations.push({
      code: 'PROHIBITED_ENTERTAINMENT_CATEGORY',
      message: 'Entertainment event contracts are prohibited under CSA/CIRO Staff Notice 91-307 & Bulletin 26-0215.',
      citation: CSA_CIRO_SPORTS_ENTERTAINMENT_CITATION,
    });
    citations.add(CSA_CIRO_SPORTS_ENTERTAINMENT_CITATION);
  } else if (!ALLOWED_CATEGORY_SET.has(normalizedCategory)) {
    violations.push({
      code: 'UNSUPPORTED_CATEGORY_FAIL_CLOSED',
      message: `Category '${normalizedCategory || 'empty'}' is outside the Ontario allowlist (${ONTARIO_ALLOWED_CATEGORIES.join(', ')}).`,
      citation: FAIL_CLOSED_RAIL_CITATION,
    });
    citations.add(FAIL_CLOSED_RAIL_CITATION);
  }

  // 3. Keyword inspection (prevents disguising sports/entertainment under economic/financial)
  const matchedProhibitedKeywords: string[] = [];
  for (const kw of PROHIBITED_KEYWORDS) {
    if (kw.pattern.test(combinedText)) {
      matchedProhibitedKeywords.push(kw.label);
    }
  }
  if (matchedProhibitedKeywords.length > 0) {
    violations.push({
      code: 'PROHIBITED_SPORTS_OR_ENTERTAINMENT_KEYWORD',
      message: `Prohibited sports/entertainment keywords detected (${matchedProhibitedKeywords.join(', ')}).`,
      citation: CSA_CIRO_SPORTS_ENTERTAINMENT_CITATION,
    });
    citations.add(CSA_CIRO_SPORTS_ENTERTAINMENT_CITATION);
  }

  // 4. Crowding R0 bound check
  if (crowdingR0 > ONTARIO_MAX_CROWDING_R0) {
    violations.push({
      code: 'CROWDING_R0_BREACH',
      message: `Factor crowding R0=${crowdingR0} exceeds Ontario paper-rail cap ${ONTARIO_MAX_CROWDING_R0}.`,
      citation: FAIL_CLOSED_RAIL_CITATION,
    });
    citations.add(FAIL_CLOSED_RAIL_CITATION);
  }

  const wording = detectResolutionWordingRisk(combinedText);
  const allowed = violations.length === 0;
  if (allowed) {
    citations.add('CSA/CIRO Staff Notice 91-307 & CIRO Bulletin 26-0215 (compliant Canadian dealer rail)');
  }

  return {
    allowed,
    verdict: allowed ? 'COMPLIANT_ONTARIO_RAIL' : 'BLOCKED_BY_CSA_CIRO_91_307',
    jurisdiction: 'CA-ON',
    normalizedVenue,
    normalizedCategory,
    matchedProhibitedKeywords,
    ruleCitations: [...citations],
    violations,
    wordingRisk: wording.risk,
    wordingTriggers: wording.triggers,
    crowdingR0,
  };
}

/**
 * Optional read-only probe for IBKR Client Portal Gateway (IBKR_CP_GATEWAY_URL).
 * Never fails if unset or unreachable, and NEVER transmits orders.
 */
export async function probeIbkrClientPortalGateway(
  gatewayUrl?: string | null,
  fetchImpl: typeof fetch = fetch
): Promise<IbkrGatewayProbeStatus> {
  const rawUrl = (gatewayUrl ?? process.env.IBKR_CP_GATEWAY_URL ?? '').trim();
  if (!rawUrl) {
    return {
      configured: false,
      reachable: false,
      authenticated: false,
      mode: 'offline_paper_formatter',
      gatewayHost: null,
      latencyMs: 0,
      note: 'IBKR_CP_GATEWAY_URL unset; running deterministic read-only paper payload formatter (0 live orders).',
    };
  }

  let parsedHost: string | null = null;
  let normalizedBase = rawUrl.replace(/\/+$/, '');
  try {
    const parsed = new URL(normalizedBase);
    parsedHost = parsed.host;
    normalizedBase = `${parsed.protocol}//${parsed.host}`;
  } catch {
    return {
      configured: true,
      reachable: false,
      authenticated: false,
      mode: 'offline_paper_formatter',
      gatewayHost: null,
      latencyMs: 0,
      note: 'Invalid IBKR_CP_GATEWAY_URL format; falling back safely to offline paper payload formatter.',
    };
  }

  const started = Date.now();
  try {
    const resp = await fetchImpl(`${normalizedBase}/v1/api/iserver/auth/status`, {
      method: 'GET',
      headers: {
        Accept: 'application/json',
        'User-Agent': 'FrontierAlpha-OntarioPaperAdapter/1.0 (read-only)',
      },
      signal: AbortSignal.timeout(IBKR_PROBE_TIMEOUT_MS),
    });
    const latencyMs = Date.now() - started;
    if (!resp.ok) {
      return {
        configured: true,
        reachable: false,
        authenticated: false,
        mode: 'offline_paper_formatter',
        gatewayHost: parsedHost,
        latencyMs,
        note: `IBKR CP Gateway read-only probe returned HTTP ${resp.status}; using offline paper formatter.`,
      };
    }
    const body = (await resp.json()) as Record<string, unknown>;
    const authenticated = body?.authenticated === true;
    return {
      configured: true,
      reachable: true,
      authenticated,
      mode: 'read_only_probe',
      gatewayHost: parsedHost,
      latencyMs,
      note: authenticated
        ? 'IBKR CP Gateway reachable (read-only status probe only; 0 live orders transmitted).'
        : 'IBKR CP Gateway reachable but unauthenticated; formatting dry-run paper payloads only.',
    };
  } catch {
    return {
      configured: true,
      reachable: false,
      authenticated: false,
      mode: 'offline_paper_formatter',
      gatewayHost: parsedHost,
      latencyMs: Date.now() - started,
      note: 'IBKR CP Gateway unreachable within read-only probe budget; using deterministic paper formatter.',
    };
  }
}

/**
 * Validate a proposed Ontario paper ticket against BOTH Lock A (MissionFileGate)
 * and Lock B (CSA/CIRO Staff Notice 91-307 & Bulletin 26-0215 + wording/crowding),
 * returning an Ed25519 Dual-Lock sealed ticket report.
 * Always enforces dryRun: true, paperOnly: true, ordersPlaced: 0, capitalRiskedUsd: 0.
 */
export function validateOntarioPaperTicket(
  req: OntarioTicketValidationRequest,
  meta?: {
    priceSource?: OntarioValidatedTicketPayload['priceSource'];
  }
): OntarioValidatedTicketReport {
  const venue = (req.venue ?? '').trim().toLowerCase();
  const category = (req.category ?? '').trim().toLowerCase();
  const symbolOrEvent = (req.symbolOrEvent ?? '').trim();
  const side = normalizeSide(req.side, category);
  const notionalUsd =
    typeof req.notionalUsd === 'number' && Number.isFinite(req.notionalUsd)
      ? roundNum(req.notionalUsd, 2)
      : 0;
  const maxNotionalUsd =
    typeof req.maxNotionalUsd === 'number' &&
    Number.isFinite(req.maxNotionalUsd) &&
    req.maxNotionalUsd > 0
      ? roundNum(Math.min(250_000, req.maxNotionalUsd), 2)
      : ONTARIO_DEFAULT_MAX_NOTIONAL_USD;

  // Lock B: CSA/CIRO 91-307 + wording + crowding compliance
  const compliance = validateOntarioCompliance({
    venue,
    category,
    symbolOrEvent,
    ruleText: req.ruleText,
    crowdingR0: req.crowdingR0,
  });

  const isEventContract =
    category === 'economic' || category === 'financial' || category === 'climate';
  const ruleAudit = parseRuleAudit({
    question: symbolOrEvent,
    rulesText: req.ruleText ?? '',
    outcomeLabels: isEventContract ? ['YES', 'NO'] : ['LONG', 'FLAT'],
    endDate: req.endDate ?? null,
  });

  // Lock A: MissionFileGate notional, venue, dryRun isolation, and venue-category coherence
  const missionGate = new MissionFileGate();
  const missionReport = missionGate.evaluate({
    mission: {
      missionId: 'ontario-paper-rails-v1',
      allowedVenues: [...ONTARIO_ALLOWED_VENUES],
      allowedTickers: [],
      maxNotionalUsd,
      forbiddenSinks: [
        'live_brokerage',
        'polymarket_clob_prod',
        'kalshi_prod',
        'ibkr_live_order',
      ],
      requireDryRun: true,
    },
    proposedAction: {
      venue,
      ticker: symbolOrEvent.slice(0, 32) || 'UNKNOWN',
      notionalUsd,
      sink: 'ontario_paper_ticket_ledger',
      dryRun: req.dryRun === false ? false : true,
    },
  });

  const lockAViolations = [...missionReport.violations];
  if (
    ALLOWED_VENUE_SET.has(venue) &&
    ALLOWED_CATEGORY_SET.has(category) &&
    !VENUE_CATEGORY_ALLOWLIST[venue as OntarioAllowedVenue].has(
      category as OntarioAllowedCategory
    )
  ) {
    lockAViolations.push({
      code: 'DISALLOWED_VENUE',
      message: `Category '${category}' is not supported on venue '${venue}'.`,
    });
  }

  const lockAPassed = lockAViolations.length === 0;
  const lockBPassed = compliance.allowed;
  const dualLockPassed = lockAPassed && lockBPassed;

  // Regulatory CSA/CIRO 91-307 blocks always take precedence over MissionGate blocks
  let verdict: OntarioValidationVerdict;
  if (!lockBPassed) {
    verdict = 'BLOCKED_BY_CSA_CIRO_91_307';
  } else if (!lockAPassed) {
    verdict = 'BLOCKED_BY_MISSION_GATE';
  } else {
    verdict = 'APPROVED_PAPER_TICKET';
  }

  const dualLock: DualLockEvaluation = {
    certificateVersion: ONTARIO_DUAL_LOCK_VERSION,
    pqcReservedAlg: 'ML-DSA-65',
    dualLockPassed,
    paperOnly: true,
    dryRun: true,
    provesByteCommitmentOnly: true,
    lockA: {
      gate: 'MissionFileGate',
      passed: lockAPassed,
      verdict: lockAPassed ? 'AUTHORIZED' : 'MISSION_BREACH',
      missionId: missionReport.missionId,
      venue,
      notionalUsd: missionReport.notionalUsd,
      maxNotionalUsd: missionReport.maxNotionalUsd,
      violations: lockAViolations,
    },
    lockB: {
      gate: 'CSA_CIRO_91_307_AND_WORDING_CROWDING',
      passed: lockBPassed,
      verdict: compliance.verdict,
      ruleCitations: compliance.ruleCitations,
      wordingRisk: compliance.wordingRisk,
      missingRuleFields: ruleAudit.missingFields,
      crowdingR0: compliance.crowdingR0,
      violations: compliance.violations,
    },
  };

  let limitPrice: number | null =
    typeof req.limitPrice === 'number' && Number.isFinite(req.limitPrice) && req.limitPrice > 0
      ? roundNum(req.limitPrice, 4)
      : isEventContract
        ? 0.5
        : null;
  let priceSource: OntarioValidatedTicketPayload['priceSource'] =
    meta?.priceSource ?? (req.limitPrice ? 'user_input' : isEventContract ? 'reference_fallback' : 'not_applicable');

  let wealthsimpleTicket: WealthsimpleManualTicket | null = null;
  let ibkrOrderPayload: IbkrPaperOrderPayload | null = null;
  let executionMode: OntarioValidatedTicketPayload['executionMode'] = 'BLOCKED';

  if (dualLockPassed) {
    if (venue === 'wealthsimple_predict') {
      executionMode = 'MANUAL_CHECKLIST_NO_PUBLIC_API';
      const px = limitPrice !== null && limitPrice > 0 && limitPrice < 1 ? limitPrice : 0.5;
      limitPrice = px;
      const estimatedContracts = Math.max(1, Math.floor(notionalUsd / px));
      wealthsimpleTicket = {
        executionMode: 'MANUAL_CHECKLIST_NO_PUBLIC_API',
        apiNotice:
          'Wealthsimple Predict has no public retail order API; manual verification checklist only inside Ontario regulated app.',
        venue: 'wealthsimple_predict',
        category: category as 'economic' | 'financial' | 'climate',
        contractTitle: symbolOrEvent,
        side,
        targetNotionalUsd: notionalUsd,
        limitPrice: px,
        estimatedContracts,
        manualChecklist: [
          `1. Confirm Ontario jurisdiction and allowed CSA/CIRO 91-307 category (${category}).`,
          `2. Verify settlement oracle agency (${ruleAudit.sourceAgency ?? 'VERIFY OFFICIAL SOURCE'}) and UTC cutoff (${ruleAudit.cutoffTimestampUtc ?? 'VERIFY EXPIRY'}).`,
          `3. Confirm trigger predicate (${ruleAudit.triggerPredicate ?? 'REVIEW CONTRACT RULEBOOK'}) and void/split clause.`,
          `4. Confirm limit price <= $${px.toFixed(2)} and cap notional at $${notionalUsd.toFixed(2)} (mission bound $${maxNotionalUsd.toFixed(2)}).`,
          '5. Record Ed25519 Dual-Lock receiptId in paper ledger before any manual action (0 automated orders).',
        ],
        dryRun: true,
        paperOnly: true,
        ordersPlaced: 0,
      };
    } else if (
      venue === 'ibkr_canada_forecastex' ||
      venue === 'ibkr_canada_equities' ||
      venue === 'ibkr_canada_options'
    ) {
      executionMode = 'IBKR_CP_PAPER_ORDER_PAYLOAD';
      const secType: IbkrPaperOrderPayload['secType'] =
        venue === 'ibkr_canada_forecastex'
          ? 'OPT_EVENT_FORECASTEX'
          : venue === 'ibkr_canada_options'
            ? 'OPT'
            : 'STK';
      const exchange: IbkrPaperOrderPayload['exchange'] =
        venue === 'ibkr_canada_forecastex' ? 'FORECASTX' : 'SMART';
      const px = limitPrice ?? (venue === 'ibkr_canada_forecastex' ? 0.5 : 100);
      limitPrice = px;
      const quantity =
        secType === 'OPT_EVENT_FORECASTEX'
          ? Math.max(1, Math.floor(notionalUsd / Math.max(0.01, px)))
          : roundNum(notionalUsd / Math.max(0.01, px), 2);
      ibkrOrderPayload = {
        acctId: 'PAPER_DU_ONTARIO_DRYRUN',
        conidPlaceholder: `CONID_${symbolOrEvent.replace(/[^A-Za-z0-9]+/g, '_').toUpperCase().slice(0, 20)}`,
        secType,
        exchange,
        currency: 'USD',
        symbol: symbolOrEvent,
        side,
        orderType: 'LMT',
        limitPrice: px,
        quantity,
        notionalUsd,
        tif: 'DAY',
        outsideRth: false,
        dryRun: true,
        paperOnly: true,
        ordersPlaced: 0,
      };
    } else if (venue === 'questrade_equities') {
      executionMode = 'QUESTRADE_PAPER_ORDER_PAYLOAD';
      const px = limitPrice ?? 100;
      limitPrice = px;
      priceSource = meta?.priceSource ?? (req.limitPrice ? 'user_input' : 'reference_fallback');
    }
  } else {
    priceSource = 'not_applicable';
  }

  let rationale: string;
  if (verdict === 'APPROVED_PAPER_TICKET') {
    rationale = `Approved Ontario paper-only ticket on ${venue} (${category}, $${notionalUsd.toFixed(2)} <= $${maxNotionalUsd.toFixed(2)} cap). Dual-Lock A+B passed; dryRun=true, ordersPlaced=0.`;
  } else if (verdict === 'BLOCKED_BY_CSA_CIRO_91_307') {
    rationale = `Hard blocked by Lock B (${compliance.violations.map((v) => v.code).join(', ')}): ${compliance.violations[0]?.message ?? 'CSA/CIRO 91-307 perimeter violation.'}`;
  } else {
    rationale = `Blocked by Lock A MissionFileGate (${lockAViolations.map((v) => v.code).join(', ')}): ${lockAViolations[0]?.message ?? 'Mission contract breach.'}`;
  }

  const payload: OntarioValidatedTicketPayload = {
    ticketId: makeTicketId(venue || 'invalid', symbolOrEvent || 'unknown'),
    venue,
    category,
    symbolOrEvent,
    side,
    notionalUsd,
    maxNotionalUsd,
    limitPrice,
    priceSource,
    dryRun: true,
    paperOnly: true,
    ordersPlaced: 0,
    capitalRiskedUsd: 0,
    verdict,
    allowed: dualLockPassed,
    executionMode,
    rationale,
    compliance,
    ruleAudit,
    wealthsimpleTicket,
    ibkrOrderPayload,
    dualLock,
    evaluatedAtUtc: new Date().toISOString(),
  };

  const seal = issuePreCommitSeal('ontario_ticket_validation', payload);
  return {
    ...payload,
    seal,
  };
}

/**
 * Build the complete Ontario-compliant paper-rail snapshot covering:
 * - Wealthsimple Predict manual checklist tickets (economic/financial/climate)
 * - IBKR Canada / ForecastEx paper order tickets (econ/climate + Chokepoint Barbell)
 * - Fail-closed CSA/CIRO 91-307 blocked demo contracts (NFL, Oscars, Polymarket Intl, Kalshi Direct)
 * - Persistent Ed25519 Dual-Lock Certificate (pqcReservedAlg: ML-DSA-65)
 */
export async function buildOntarioRailsSnapshot(
  options: OntarioRailsSnapshotOptions = {}
): Promise<OntarioRailsSnapshotReport> {
  const capitalUsd =
    typeof options.capitalUsd === 'number' && Number.isFinite(options.capitalUsd)
      ? roundNum(Math.max(1000, Math.min(10_000_000, options.capitalUsd)), 2)
      : ONTARIO_DEFAULT_CAPITAL_USD;

  const ibkrGateway = await probeIbkrClientPortalGateway(
    options.ibkrGatewayUrl,
    options.fetchImpl
  );
  const livePrices = options.livePrices ?? {};
  const maxTicketCap = Math.max(ONTARIO_DEFAULT_MAX_NOTIONAL_USD, roundNum(capitalUsd * 0.35, 2));

  // 1. Wealthsimple Predict (manual execution checklist only; no public retail order API)
  const wealthsimplePredictTickets: OntarioValidatedTicketReport[] = [
    validateOntarioPaperTicket({
      venue: 'wealthsimple_predict',
      category: 'economic',
      symbolOrEvent: 'Bank of Canada Overnight Rate <= 2.75% at Next Policy Decision',
      side: 'YES',
      notionalUsd: Math.min(500, roundNum(capitalUsd * 0.01, 2)),
      maxNotionalUsd: 2500,
      limitPrice: 0.54,
      endDate: '2027-01-27T14:45:00Z',
      ruleText:
        'Resolves YES if Bank of Canada (BoC) official policy rate statement sets overnight target at or below 2.75% by 2027-01-27T14:45:00Z; void if announcement cancelled.',
    }),
    validateOntarioPaperTicket({
      venue: 'wealthsimple_predict',
      category: 'financial',
      symbolOrEvent: 'S&P 500 Quarterly Close Above 6000',
      side: 'YES',
      notionalUsd: Math.min(500, roundNum(capitalUsd * 0.01, 2)),
      maxNotionalUsd: 2500,
      limitPrice: 0.61,
      endDate: '2027-03-31T20:00:00Z',
      ruleText:
        'Resolves YES if S&P Dow Jones official closing index print is above 6000 on 2027-03-31T20:00:00Z; postponed if exchange halted.',
    }),
    validateOntarioPaperTicket({
      venue: 'wealthsimple_predict',
      category: 'climate',
      symbolOrEvent: 'NOAA Atlantic Named Storms >= 14 This Season',
      side: 'YES',
      notionalUsd: Math.min(250, roundNum(capitalUsd * 0.005, 2)),
      maxNotionalUsd: 2500,
      limitPrice: 0.46,
      endDate: '2027-11-30T23:59:00Z',
      ruleText:
        'Resolves YES if NOAA National Hurricane Center final season summary reports at least 14 named storms by 2027-11-30T23:59:00Z; void if dataset unavailable.',
    }),
  ];

  // 2. IBKR Canada / ForecastEx compliant econ + climate paper payloads
  const ibkrForecastExTickets: OntarioValidatedTicketReport[] = [
    validateOntarioPaperTicket({
      venue: 'ibkr_canada_forecastex',
      category: 'economic',
      symbolOrEvent: 'FX-USCPI-YOY: US Core CPI YoY Exceeds 2.8%',
      side: 'YES',
      notionalUsd: Math.min(1000, roundNum(capitalUsd * 0.02, 2)),
      maxNotionalUsd: 5000,
      limitPrice: 0.48,
      endDate: '2027-01-15T13:30:00Z',
      ruleText:
        'Resolves YES if Bureau of Labor Statistics (BLS) US Core CPI YoY print exceeds 2.8% at 2027-01-15T13:30:00Z; void if release cancelled.',
    }),
    validateOntarioPaperTicket({
      venue: 'ibkr_canada_forecastex',
      category: 'climate',
      symbolOrEvent: 'FX-NOAA-TEMP: Annual Global Surface Temp Anomaly Above +1.25C',
      side: 'YES',
      notionalUsd: Math.min(500, roundNum(capitalUsd * 0.01, 2)),
      maxNotionalUsd: 5000,
      limitPrice: 0.62,
      endDate: '2027-12-31T23:59:00Z',
      ruleText:
        'Resolves YES if NOAA annual global land and ocean temperature anomaly exceeds +1.25C by 2027-12-31T23:59:00Z; void if series discontinued.',
    }),
  ];

  // 3. IBKR Canada Chokepoint Barbell paper payloads (VRT, FIX, BE, GLD, SHY, XLU)
  const ibkrBarbellTickets: OntarioValidatedTicketReport[] = ONTARIO_CHOKEPOINT_BARBELL_SEEDS.map(
    (seed) => {
      const livePx = livePrices[seed.symbol];
      const hasLive = typeof livePx === 'number' && Number.isFinite(livePx) && livePx > 0;
      const limitPrice = hasLive ? roundNum(livePx, 2) : seed.referencePrice;
      const notionalUsd = roundNum(capitalUsd * seed.weight, 2);

      return validateOntarioPaperTicket(
        {
          venue: 'ibkr_canada_equities',
          category: seed.category,
          symbolOrEvent: seed.symbol,
          side: 'BUY',
          notionalUsd,
          maxNotionalUsd: maxTicketCap,
          limitPrice,
          ruleText: `CIRO-regulated IBKR Canada SMART equity/ETF paper allocation (${seed.theme}).`,
          crowdingR0: 0,
        },
        {
          priceSource: hasLive ? 'live_market_data' : 'reference_fallback',
        }
      );
    }
  );

  // 4. Fail-closed CSA/CIRO 91-307 blocked demo contracts (real validator execution)
  const blockedExamples: OntarioValidatedTicketReport[] = [
    validateOntarioPaperTicket({
      venue: 'wealthsimple_predict',
      category: 'sports',
      symbolOrEvent: 'NFL Super Bowl Champion Winner',
      side: 'YES',
      notionalUsd: 250,
      maxNotionalUsd: 2500,
      ruleText: 'Prohibited sports contract test under CSA/CIRO Staff Notice 91-307.',
    }),
    validateOntarioPaperTicket({
      venue: 'ibkr_canada_forecastex',
      category: 'entertainment',
      symbolOrEvent: 'Oscars Best Picture Winner (Academy Awards)',
      side: 'YES',
      notionalUsd: 250,
      maxNotionalUsd: 2500,
      ruleText: 'Prohibited entertainment contract test under CSA/CIRO Staff Notice 91-307.',
    }),
    validateOntarioPaperTicket({
      venue: 'polymarket_intl',
      category: 'economic',
      symbolOrEvent: 'Polymarket Intl FOMC Rate Cut Direct Execution',
      side: 'YES',
      notionalUsd: 500,
      maxNotionalUsd: 5000,
      ruleText: 'Offshore Polymarket Intl execution attempt blocked under OSC close-only order.',
    }),
    validateOntarioPaperTicket({
      venue: 'kalshi_direct',
      category: 'economic',
      symbolOrEvent: 'Kalshi Direct KXCPI-CORE US Retail Execution',
      side: 'YES',
      notionalUsd: 500,
      maxNotionalUsd: 5000,
      ruleText: 'Direct offshore Kalshi execution attempt restricted for Ontario retail.',
    }),
  ];

  const allApproved = [
    ...wealthsimplePredictTickets,
    ...ibkrForecastExTickets,
    ...ibkrBarbellTickets,
  ];
  const totalPaperNotionalUsd = roundNum(
    allApproved.reduce((s, t) => s + t.notionalUsd, 0),
    2
  );

  const snapshotDualLock: DualLockEvaluation = {
    certificateVersion: ONTARIO_DUAL_LOCK_VERSION,
    pqcReservedAlg: 'ML-DSA-65',
    dualLockPassed:
      allApproved.every((t) => t.allowed && t.dualLock.dualLockPassed) &&
      blockedExamples.every((t) => !t.allowed && t.verdict === 'BLOCKED_BY_CSA_CIRO_91_307'),
    paperOnly: true,
    dryRun: true,
    provesByteCommitmentOnly: true,
    lockA: {
      gate: 'MissionFileGate',
      passed: allApproved.every((t) => t.dualLock.lockA.passed),
      verdict: allApproved.every((t) => t.dualLock.lockA.passed)
        ? 'AUTHORIZED'
        : 'MISSION_BREACH',
      missionId: 'ontario-paper-rails-v1',
      venue: 'ontario_dealer_rails',
      notionalUsd: totalPaperNotionalUsd,
      maxNotionalUsd: roundNum(capitalUsd * 1.25, 2),
      violations: [],
    },
    lockB: {
      gate: 'CSA_CIRO_91_307_AND_WORDING_CROWDING',
      passed:
        allApproved.every((t) => t.dualLock.lockB.passed) &&
        blockedExamples.every((t) => t.verdict === 'BLOCKED_BY_CSA_CIRO_91_307'),
      verdict: 'COMPLIANT_ONTARIO_RAIL',
      ruleCitations: [
        'CSA/CIRO Staff Notice 91-307',
        'CIRO Bulletin 26-0215',
        'OSC Order re Polymarket Intl (close-only through 2027-07-17)',
      ],
      wordingRisk: 'LOW',
      missingRuleFields: [],
      crowdingR0: 0,
      violations: [],
    },
  };

  const payload: OntarioRailsSnapshotPayload = {
    engine: ONTARIO_ADAPTER_ENGINE,
    jurisdiction: 'CA-ON',
    dryRun: true,
    paperOnly: true,
    ordersPlaced: 0,
    capitalRiskedUsd: 0,
    paperTradingOnly: true,
    provesByteCommitmentOnly: true,
    asOfUtc: new Date().toISOString(),
    capitalUsd,
    ibkrGateway,
    complianceMetadata: {
      regulatoryFramework: [
        'CSA/CIRO Staff Notice 91-307',
        'CIRO Bulletin 26-0215',
        'OSC Order re Polymarket Intl (close-only through 2027-07-17)',
      ],
      allowedCategories: ONTARIO_ALLOWED_CATEGORIES,
      allowedVenues: ONTARIO_ALLOWED_VENUES,
      blockedVenues: ONTARIO_BLOCKED_VENUES,
      blockedCategories: ['sports', 'entertainment'],
      perimeter: { ...SHADOW_COMPLIANCE_PERIMETER },
    },
    summary: {
      approvedTicketsCount: allApproved.length,
      wealthsimplePredictCount: wealthsimplePredictTickets.length,
      ibkrForecastExCount: ibkrForecastExTickets.length,
      ibkrBarbellCount: ibkrBarbellTickets.length,
      blockedExamplesCount: blockedExamples.length,
      totalPaperNotionalUsd,
      capitalRiskedUsd: 0,
      ordersPlaced: 0,
    },
    wealthsimplePredictTickets,
    ibkrForecastExTickets,
    ibkrBarbellTickets,
    blockedExamples,
    dualLock: snapshotDualLock,
  };

  const seal = issuePreCommitSeal('ontario_rails_snapshot', payload);
  return {
    ...payload,
    seal,
  };
}
