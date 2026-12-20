/**
 * FRONTIER ALPHA - POLYTOPE-ORACLE Live L2 Executable-Depth Shadow Ledger v2
 *
 * Strictly read-only public CLOB microstructure auditor ($0 risked, 0 orders placed)
 * with persistent Ed25519 pre-commit seals.
 *
 * Live venue invariants verified against public endpoints and Dec 2026 research:
 * - Polymarket /book returns bids ASCENDING and asks DESCENDING; this module
 *   explicitly sorts bids DESC and asks ASC before walking any ladder.
 * - Polymarket /fee-rate returns { base_fee: 1000 } as a binary enabled flag,
 *   NOT a 10% rate (base_fee / 10000). Official docs claim C * r * p * (1 - p),
 *   whereas live CalculatorHelper.sol (Polymarket/py-clob-client#326) charges
 *   (feeRateBps * min(p, 1 - p) * tokens) / (p * BPS_DIVISOR) in shares for BUY
 *   fills (USD value = C * r * min(p, 1 - p), equal to C * r * (1 - p) for p >= 0.50).
 *   This v2 engine exposes both fees and uses the conservative higher fee.
 * - Augmented NegRisk events skip unnamed placeholder outcomes ("Other", "Field",
 *   "Unnamed", empty) and evaluate NO -> YES + collateral asymmetry (arXiv:2608.00666).
 * - Exact binary lottery Kelly f* = max(0, (q*g - (1-q)*L) / (g*L)), q_BE = L / (g + L),
 *   operational cap (5% <=90d, 2% >90d), and 60%-utilization lockup turnover ROI.
 * - 5-field automated rule-basis parser (arXiv:2601.01706) + cross-venue skew (>250ms).
 * - Kalshi /orderbook returns orderbook_fp: { yes_dollars, no_dollars } strings.
 *   Binary duality: buying YES walks yes_asks derived from no_dollars bids at
 *   (1 - p_no); buying NO walks no_asks derived from yes_dollars bids at (1 - p_yes).
 * - Kalshi taker fee: ceil_centicent(M * 0.07 * C * P * (1 - P)), M = 1
 *   (peaks at $0.0175/contract at P = 0.50; maker = $0).
 * - Cross-venue wording/oracle basis trap detector cites arXiv:2508.03474
 *   (requiring >= 1500 bps buffer on HIGH_BASIS_RISK resolution wording).
 */

import { createHash } from 'node:crypto';
import { issuePreCommitSeal, type PreCommitSealReceipt } from './PolytopeOracle.js';

export const POLYMARKET_SHADOW_MARKETS_URL =
  'https://gamma-api.polymarket.com/markets?active=true&closed=false&limit=30&order=volume24hr&ascending=false';
export const POLYMARKET_SHADOW_EVENTS_URL =
  'https://gamma-api.polymarket.com/events?active=true&closed=false&limit=25&order=volume24hr&ascending=false';
export const POLYMARKET_CLOB_BOOK_URL = 'https://clob.polymarket.com/book';
export const POLYMARKET_CLOB_FEE_RATE_URL = 'https://clob.polymarket.com/fee-rate';

export const KALSHI_SHADOW_MARKETS_URL =
  'https://api.elections.kalshi.com/trade-api/v2/markets?status=open&limit=25&mve_filter=exclude';
export const KALSHI_SHADOW_EVENTS_URL =
  'https://api.elections.kalshi.com/trade-api/v2/events?status=open&limit=15&with_nested_markets=true';
export const KALSHI_SHADOW_ORDERBOOK_BASE =
  'https://api.elections.kalshi.com/trade-api/v2/markets';

export const SHADOW_VENUE_TIMEOUT_MS = 3500;
export const MIN_SHADOW_CLIP_USD = 50;
export const MAX_SHADOW_CLIP_USD = 10_000;
export const DEFAULT_SHADOW_CLIP_USD = 500;
export const CROSS_VENUE_WORDING_BUFFER_BPS = 1500;
export const CROSS_VENUE_STALE_SKEW_MS = 250;
export const DEFAULT_EXPECTED_HOLD_DAYS = 14;
export const LOCKUP_UTILIZATION_ASSUMED = 0.6;

export const SHADOW_STATISTICAL_POWER = {
  alpha: 0.05,
  power: 0.80,
  zSum: 2.4865,
  nEffAtIr015: 275,
  nEffAtIr020: 155,
  nEffAtIr025: 99,
  nEffAtIr030: 69,
} as const;

export const SHADOW_COMPLIANCE_PERIMETER = {
  ontarioPolymarketIntlStatus: 'PROHIBITED_CLOSE_ONLY_OSC_TO_2027_07_17',
  directKalshiCanadaStatus: 'RESTRICTED_DEALER_RAILS_ONLY',
  kalshiDevAgreementNotice: 'API v1.1 limits raw market data reuse; derived read-only analytics only',
  heartbeatWarning: 'Never invoke Polymarket order heartbeat on prod keys (no disable endpoint)',
} as const;

export type ShadowVenue = 'polymarket' | 'kalshi';
export type ShadowMarketStructure = 'BINARY_COMPLETENESS' | 'MULTI_OUTCOME_SIMPLEX';
export type ShadowStrategy = 'BUY_ALL_ASK' | 'SELL_ALL_BID';
export type ShadowMarketCategory =
  | 'standard'
  | 'crypto'
  | 'crypto_other'
  | 'econ'
  | 'politics'
  | 'elections'
  | 'finance'
  | 'tech'
  | 'weather'
  | 'mentions'
  | 'geopolitics'
  | 'macro'
  | 'sports';
export type ShadowWordingRisk = 'LOW' | 'MEDIUM' | 'HIGH_BASIS_RISK';
export type ShadowVerdict =
  | 'NET_EDGE_EXECUTABLE'
  | 'FEE_EATEN_ILLUSION'
  | 'THIN_DEPTH'
  | 'NO_ARB_COHERENT'
  | 'BASIS_RISK_TRAP';

export type RuleAuditFieldName =
  | 'sourceAgency'
  | 'cutoffTimestampUtc'
  | 'triggerPredicate'
  | 'voidSplitClause'
  | 'outcomeSetHash';

export interface RuleBasisAudit {
  ruleTextSha256: string;
  sourceAgency: string | null;
  cutoffTimestampUtc: string | null;
  triggerPredicate: string | null;
  voidSplitClause: string | null;
  outcomeSetHash: string;
  missingFields: RuleAuditFieldName[];
}

export interface PolymarketOnChainFeeBreakdown {
  docFormulaFeeUsd: number;
  onChainConservativeBuyFeeUsd: number;
  onChainFeeShares: number;
  onChainFeePenaltyUsd: number;
  conservativeTakerFeeUsd: number;
}

export interface BinaryLotteryKellyResult {
  exactBinaryKellyFraction: number;
  breakEvenLeg2FillProb: number;
  operationalCapPct: number;
  cappedModifiedKellyFraction: number;
}

export interface LockupTurnoverRoiResult {
  endDateUtc: string | null;
  expectedHoldDays: number;
  cyclesPerMonth: number;
  utilization: number;
  modeledMonthlyReturnPct: number;
}

export interface NegRiskNoToYesEdgeResult {
  edgeBps: number;
  subsetSize: number;
  complementSize: number;
  bidNoSubsetSum: number;
  askYesCompSum: number;
}

export interface ShadowStatisticalPower {
  alpha: number;
  power: number;
  zSum: number;
  nEffAtIr015: number;
  nEffAtIr020: number;
  nEffAtIr025: number;
  nEffAtIr030: number;
}

export interface ShadowCompliancePerimeter {
  ontarioPolymarketIntlStatus: 'PROHIBITED_CLOSE_ONLY_OSC_TO_2027_07_17';
  directKalshiCanadaStatus: 'RESTRICTED_DEALER_RAILS_ONLY';
  kalshiDevAgreementNotice: string;
  heartbeatWarning: string;
}

export interface OrderBookLevel {
  price: number;
  size: number;
}

export interface NormalizedOrderBook {
  bids: OrderBookLevel[];
  asks: OrderBookLevel[];
  topBid: number | null;
  topAsk: number | null;
  midPrice: number | null;
  spreadBps: number;
}

export interface BookWalkFillLevel {
  price: number;
  shares: number;
  notionalUsd: number;
}

export interface BookWalkResult {
  side: 'BUY' | 'SELL';
  targetClipUsd: number;
  sharesFilled: number;
  notionalFilledUsd: number;
  avgFillPrice: number;
  worstLevelPrice: number;
  topOfBookPrice: number;
  vwapSlippageBps: number;
  depthAvailableUsd: number;
  levelsConsumed: number;
  fullyFilled: boolean;
  fills: BookWalkFillLevel[];
}

export interface ShadowLegExecution {
  outcomeLabel: string;
  tokenId: string;
  side: 'BUY' | 'SELL';
  topOfBookPrice: number;
  midPrice: number;
  spreadBps: number;
  avgFillPrice: number;
  worstLevelPrice: number;
  sharesFilled: number;
  notionalUsd: number;
  depthAvailableUsd: number;
  vwapSlippageBps: number;
  levelsConsumed: number;
  fullyFilled: boolean;
  takerFeeUsd: number;
  docFormulaFeeUsd: number;
  onChainConservativeBuyFeeUsd: number;
  onChainFeePenaltyUsd: number;
  onChainFeeShares: number;
  feeRateApplied: number;
  baseFeeEnabled: boolean;
}

export interface ShadowOpportunity {
  id: string;
  venue: ShadowVenue;
  structure: ShadowMarketStructure;
  strategy: ShadowStrategy;
  marketId: string;
  question: string;
  category: ShadowMarketCategory;
  outcomeCount: number;
  verdict: ShadowVerdict;
  clipUsd: number;
  fullyFilled: boolean;
  grossMidSum: number;
  grossMidEdgeBps: number;
  executableVwapSum: number;
  executableGrossEdgeBps: number;
  takerFeesUsd: number;
  docFormulaFeesUsd: number;
  onChainConservativeBuyFeesUsd: number;
  onChainFeePenaltyUsd: number;
  takerFeeBps: number;
  netEdgeBpsAfterFees: number;
  leg2DelayBps: number;
  netEdgeBpsAfterLegHaircut: number;
  executableNetEdgeBps: number;
  expectedNetPnlUsd: number;
  nakedLegWorstCaseLossUsd: number;
  estimatedFillProb: number;
  kellyScaleFactor: number;
  exactBinaryKellyFraction: number;
  breakEvenLeg2FillProb: number;
  operationalCapPct: number;
  modifiedKellyFraction: number;
  endDateUtc: string | null;
  expectedHoldDays: number;
  cyclesPerMonth: number;
  modeledMonthlyReturnPct: number;
  negRiskPlaceholderSkipped: boolean;
  negRiskPlaceholderSkippedCount: number;
  negRiskNoToYesEdgeBps: number | null;
  negRiskProtocolNote: string | null;
  ruleAudit: RuleBasisAudit;
  crossVenueSkewMs: number;
  staleSkewFlag: boolean;
  wordingRisk: ShadowWordingRisk;
  wordingTriggers: string[];
  crossVenueBufferRequiredBps: number;
  bregmanKlDivergence: number;
  minLegDepthUsd: number;
  vwapSlippageBps: number;
  volume24hUsd: number;
  bidCompletenessEdgeBps: number | null;
  legs: ShadowLegExecution[];
  rationale: string;
}

export interface ShadowVenueStatus {
  live: boolean;
  marketsFetched: number;
  booksFetched: number;
  simplexEventsScanned: number;
  latencyMs: number;
  feeModel: string;
  error?: string;
}

export interface ShadowLedgerSummary {
  scannedMarkets: number;
  binaryMarketsScanned: number;
  simplexEventsScanned: number;
  bestGrossMidEdgeBps: number;
  avgGrossMidEdgeBps: number;
  bestExecutableNetEdgeBps: number;
  executableCount: number;
  feeEatenCount: number;
  thinDepthCount: number;
  basisTrapsFlagged: number;
  highWordingRiskCount: number;
  coherentCount: number;
  totalDepthScannedUsd: number;
  totalDocFormulaFeesUsd: number;
  totalOnChainFeePenaltyUsd: number;
  onChainFeePenaltyUsd: number;
  negRiskPlaceholdersSkipped: number;
  staleSkewCount: number;
  maxCrossVenueSkewMs: number;
}

export interface ShadowLedgerPayload {
  engine: 'frontier-alpha-polytope-shadow-l2-v2';
  schemaVersion: '2.0';
  dryRun: true;
  ordersPlaced: 0;
  capitalRiskedUsd: 0;
  paperTradingOnly: true;
  provesByteCommitmentOnly: true;
  source: 'live_clob_l2' | 'partial_live_fallback' | 'deterministic_offline_fallback' | 'custom_override';
  asOfUtc: string;
  clipUsd: number;
  crossVenueSkewMs: number;
  staleSkewFlag: boolean;
  statisticalPower: ShadowStatisticalPower;
  compliancePerimeter: ShadowCompliancePerimeter;
  venues: {
    polymarket: ShadowVenueStatus;
    kalshi: ShadowVenueStatus;
  };
  summary: ShadowLedgerSummary;
  opportunities: ShadowOpportunity[];
  methodologyNotes: {
    polymarketSortRule: string;
    polymarketFeeRule: string;
    polymarketOnChainBuyFeeRule: string;
    negRiskAsymmetryNote: string;
    binaryLotteryKellyNote: string;
    ruleBasisParserCitation: string;
    kalshiDualityRule: string;
    kalshiFeeRule: string;
    basisRiskCitation: string;
    bregmanProjectionNote: string;
  };
}

export interface ShadowLedgerReport extends ShadowLedgerPayload {
  seal: PreCommitSealReceipt;
}

export interface ShadowMarketOverrideLeg {
  outcomeLabel: string;
  tokenId: string;
  bids: OrderBookLevel[];
  asks: OrderBookLevel[];
  noBids?: OrderBookLevel[];
  feeRate?: number;
  baseFeeEnabled?: boolean;
}

export interface ShadowMarketOverride {
  id: string;
  venue: ShadowVenue;
  structure?: ShadowMarketStructure;
  marketId: string;
  question: string;
  rulesText?: string;
  category?: ShadowMarketCategory;
  volume24hUsd?: number;
  endDate?: string | null;
  crossVenueSkewMs?: number;
  legs: ShadowMarketOverrideLeg[];
}

export interface ShadowLedgerScanOptions {
  clipUsd?: number;
  timeoutMs?: number;
  fetchImpl?: typeof fetch;
  forceFallback?: boolean;
  maxPolymarketBinary?: number;
  maxPolymarketSimplex?: number;
  maxKalshiMarkets?: number;
  marketOverrides?: ShadowMarketOverride[];
}

interface RawPolymarketMarket {
  id: string;
  question: string;
  description: string;
  category: ShadowMarketCategory;
  yesTokenId: string;
  noTokenId: string;
  outcomeLabels: [string, string];
  yesProb: number;
  volume24hUsd: number;
  endDate: string | null;
  feeScheduleRate: number | null;
  feesEnabledHint: boolean | null;
}

interface RawPolymarketSimplexEvent {
  eventId: string;
  title: string;
  description: string;
  category: ShadowMarketCategory;
  volume24hUsd: number;
  endDate: string | null;
  placeholderSkippedCount: number;
  outcomes: Array<{
    marketId: string;
    label: string;
    yesTokenId: string;
    noTokenId: string | null;
    yesProb: number;
    feeScheduleRate: number | null;
    feesEnabledHint: boolean | null;
  }>;
}

interface RawKalshiMarket {
  ticker: string;
  title: string;
  rulesText: string;
  category: ShadowMarketCategory;
  volume24hUsd: number;
  openInterestUsd: number;
  endDate: string | null;
  hasTwoSidedQuote: boolean;
}

const GEOPOLITICS_CATEGORY_RE =
  /\b(geopolitic|ceasefire|invasion|nato|treaty|sanctions|un security council|ukraine|taiwan|gaza|israel|iran|russia|strait)\b/i;
const WEATHER_CATEGORY_RE =
  /\b(hurricane|temperature|rainfall|snowfall|tornado|noaa|weather|heatwave|celsius|fahrenheit|tropical storm)\b/i;
const MENTIONS_CATEGORY_RE =
  /\b(mention|say the word|tweet|truth social|post on x|speech transcript)\b/i;
const CRYPTO_OTHER_CATEGORY_RE =
  /\b(etf approval|staking|defi|airdrop|fdv|market cap|altcoin|memecoin)\b/i;
const CRYPTO_CATEGORY_RE =
  /\b(bitcoin|btc|ethereum|eth|solana|sol|crypto|doge|xrp|token|coinbase|binance)\b/i;
const ECON_CATEGORY_RE =
  /\b(cpi|gdp|inflation|fed|fomc|interest rate|payroll|unemployment|recession|pce|treasury|yield|tariff|bank of canada)\b/i;
const ELECTIONS_CATEGORY_RE =
  /\b(election|presidential|primary|ballot|senate race|house race|midterm|electoral)\b/i;
const FINANCE_CATEGORY_RE =
  /\b(s&p\s*500|nasdaq|dow jones|earnings|ipo|stock price|sofr|gold|oil|wti|nvda|aapl|tsla|msft)\b/i;
const TECH_CATEGORY_RE =
  /\b(openai|anthropic|gpt|gemini|claude|spacex|starship|nvidia|ai model|benchmark|agi)\b/i;
const POLITICS_CATEGORY_RE =
  /\b(president|senate|house|nominee|congress|governor|prime minister|parliament|g7)\b/i;
const SPORTS_CATEGORY_RE =
  /\b(vs\.?|spread:|o\/u|nba|nfl|nhl|mlb|ufc|ncaa|premier league|epl|champions league|match|game|super bowl|playoffs)\b/i;

const NEGRISK_PLACEHOLDER_RE =
  /^(other|field|unnamed|placeholder|tbd|any other|none of the above|other\s*\/?\s*field|person\s+[a-z0-9]|candidate\s+[a-z0-9]|option\s+[a-z0-9])$/i;

const SOURCE_AGENCY_PATTERNS: ReadonlyArray<{ label: string; pattern: RegExp }> = [
  { label: 'Bureau of Labor Statistics (BLS)', pattern: /\b(bureau of labor statistics|bls)\b/i },
  { label: 'Federal Reserve / FOMC', pattern: /\b(federal reserve|fomc)\b/i },
  { label: 'Bureau of Economic Analysis (BEA)', pattern: /\b(bureau of economic analysis|bea)\b/i },
  { label: 'Bank of Canada (BoC)', pattern: /\b(bank of canada|boc)\b/i },
  { label: 'Statistics Canada (StatCan)', pattern: /\b(statistics canada|statcan)\b/i },
  { label: 'US Department of the Treasury', pattern: /\b(u\.?s\.?\s+treasury|department of the treasury)\b/i },
  { label: 'SEC', pattern: /\b(securities and exchange commission|sec)\b/i },
  { label: 'CFTC', pattern: /\bcftc\b/i },
  { label: 'CSA / CIRO / OSC', pattern: /\b(csa|ciro|osc|ontario securities commission)\b/i },
  { label: 'NOAA / National Hurricane Center', pattern: /\b(noaa|national hurricane center|nhc|national weather service|nws)\b/i },
  { label: 'Environment Canada', pattern: /\benvironment(?: and climate change)? canada\b/i },
  { label: 'Associated Press (AP)', pattern: /\bassociated press\b/i },
  { label: 'Federal Election Commission (FEC)', pattern: /\b(federal election commission|fec)\b/i },
  { label: 'COMEX / CME Group', pattern: /\b(comex|cme group|cme)\b/i },
  { label: 'Nasdaq / NYSE', pattern: /\b(nasdaq|nyse|s&p dow jones)\b/i },
  { label: 'UMA Optimistic Oracle', pattern: /\b(uma optimistic oracle|uma oracle)\b/i },
  { label: 'Coinbase / Binance Spot', pattern: /\b(coinbase|binance|coingecko)\b/i },
];

const VOID_SPLIT_PATTERNS: ReadonlyArray<RegExp> = [
  /(?:void(?:ed)?|cancel(?:led|ed)?|50[\s/-]?50|split|refund(?:ed)?|dispute(?:d|s)?|postpone(?:d)?|tie|invalid|ambiguous|resolves?\s+(?:to\s+)?50(?:%|\/50))[^.;\n]{0,90}/i,
];

const TRIGGER_PREDICATE_PATTERNS: ReadonlyArray<RegExp> = [
  /resolves?\s+(?:to\s+)?yes\s+if\s+(?:[^.;\n]|\.(?=\d)){4,120}/i,
  /(?:exceed|above|below|at least|at most|greater than|less than|more than|higher than|lower than|cut(?:s)?(?:\s+rates)?\s+by|hike(?:s)?(?:\s+rates)?\s+by|reach|finish above|close above|beat|>=|<=|>|<)\s+(?:[^.;?\n]|\.(?=\d)){1,75}/i,
];

const CUTOFF_TIME_PATTERNS: ReadonlyArray<RegExp> = [
  /\b\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2})?(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})?\b/,
  /\b\d{1,2}:\d{2}\s*(?:AM|PM)?\s*(?:UTC|GMT|ET|EST|EDT|CT|PT)\b/i,
  /\b(?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:tember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\s+\d{1,2},?\s+\d{4}\b/i,
  /\b\d{4}-\d{2}-\d{2}\b/,
];

const WORDING_TRIGGERS_CI: ReadonlyArray<{ label: string; pattern: RegExp }> = [
  { label: 'announced', pattern: /\bannounced\b/i },
  { label: 'confirmed', pattern: /\bconfirmed\b/i },
  { label: 'certified', pattern: /\bcertified\b/i },
  { label: 'official', pattern: /\bofficial(?:ly)?\b/i },
  { label: 'before', pattern: /\bbefore\b/i },
  { label: 'by', pattern: /\bby\b/i },
  { label: 'dispute', pattern: /\bdispute[ds]?\b/i },
  { label: 'preliminary', pattern: /\bpreliminary\b/i },
];

const WORDING_TRIGGERS_CS: ReadonlyArray<{ label: string; pattern: RegExp }> = [
  { label: 'ET', pattern: /\b(?:ET|EST|EDT)\b/ },
  { label: 'UTC', pattern: /\bUTC\b/ },
];

function roundNum(val: number, digits = 6): number {
  if (!Number.isFinite(val)) return 0;
  const factor = 10 ** digits;
  return Math.round(val * factor) / factor;
}

function parseFinite(value: unknown): number | null {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'string' && value.trim() !== '') {
    const parsed = Number(value);
    if (Number.isFinite(parsed)) return parsed;
  }
  return null;
}

export function clampShadowClipUsd(raw?: number): number {
  if (typeof raw !== 'number' || !Number.isFinite(raw)) {
    return DEFAULT_SHADOW_CLIP_USD;
  }
  return roundNum(Math.max(MIN_SHADOW_CLIP_USD, Math.min(MAX_SHADOW_CLIP_USD, raw)), 2);
}

export function classifyShadowCategory(text: string): ShadowMarketCategory {
  if (GEOPOLITICS_CATEGORY_RE.test(text)) return 'geopolitics';
  if (WEATHER_CATEGORY_RE.test(text)) return 'weather';
  if (MENTIONS_CATEGORY_RE.test(text)) return 'mentions';
  if (CRYPTO_OTHER_CATEGORY_RE.test(text)) return 'crypto_other';
  if (CRYPTO_CATEGORY_RE.test(text)) return 'crypto';
  if (ECON_CATEGORY_RE.test(text)) return 'econ';
  if (ELECTIONS_CATEGORY_RE.test(text)) return 'elections';
  if (FINANCE_CATEGORY_RE.test(text)) return 'finance';
  if (TECH_CATEGORY_RE.test(text)) return 'tech';
  if (POLITICS_CATEGORY_RE.test(text)) return 'politics';
  if (SPORTS_CATEGORY_RE.test(text)) return 'sports';
  return 'standard';
}

/**
 * Resolve Polymarket taker rate from Gamma metadata when available,
 * returning 0 when feesEnabled === false, otherwise category defaults:
 * - 0.00 geopolitics
 * - 0.01 econ / crypto_other / weather / mentions
 * - 0.07 crypto (short-horizon high-vol)
 * - 0.05 standard / sports / tech / elections / finance / politics / macro
 */
export function resolvePolymarketFeeRate(
  category: ShadowMarketCategory,
  gammaFeeScheduleRate?: number | null,
  feesEnabled?: boolean | null
): number {
  if (feesEnabled === false) return 0;
  if (
    typeof gammaFeeScheduleRate === 'number' &&
    Number.isFinite(gammaFeeScheduleRate) &&
    gammaFeeScheduleRate >= 0 &&
    gammaFeeScheduleRate <= 0.25
  ) {
    return roundNum(gammaFeeScheduleRate, 6);
  }
  if (category === 'geopolitics') return 0;
  if (category === 'crypto') return 0.07;
  if (
    category === 'econ' ||
    category === 'crypto_other' ||
    category === 'weather' ||
    category === 'mentions'
  ) {
    return 0.01;
  }
  return 0.05;
}

/**
 * Identify unnamed placeholder outcomes in augmented NegRisk events
 * ("Other", "Field", "Unnamed", empty label, "Person A", etc.).
 */
export function isNegRiskPlaceholderOutcome(label: string): boolean {
  const trimmed = typeof label === 'string' ? label.trim() : '';
  if (!trimmed) return true;
  return NEGRISK_PLACEHOLDER_RE.test(trimmed);
}

/**
 * Parse Polymarket /fee-rate response.
 * CRITICAL LIVE RULE: base_fee: 1000 is a binary enabled flag (base_fee > 0),
 * NOT base_fee / 10000 (10%).
 */
export function parsePolymarketBaseFeeFlag(raw: unknown): {
  baseFeeRaw: number;
  feesEnabled: boolean;
} {
  if (raw && typeof raw === 'object') {
    const rec = raw as Record<string, unknown>;
    const val = parseFinite(rec.base_fee) ?? parseFinite(rec.baseFee);
    if (val !== null) {
      return { baseFeeRaw: val, feesEnabled: val > 0 };
    }
  }
  return { baseFeeRaw: 1000, feesEnabled: true };
}

/**
 * Official Polymarket doc quadratic taker fee:
 * Fee = shares * rate * p * (1 - p), rounded to 5 decimals.
 * Maker fee = 0; when base_fee === 0 (feesEnabled === false), fee = 0.
 */
export function computePolymarketTakerFee(
  shares: number,
  price: number,
  rate: number,
  feesEnabled = true,
  isMaker = false
): number {
  if (isMaker || !feesEnabled || !Number.isFinite(shares) || shares <= 0) return 0;
  if (!Number.isFinite(rate) || rate <= 0) return 0;
  if (!Number.isFinite(price) || price <= 0 || price >= 1) return 0;
  return roundNum(shares * rate * price * (1 - price), 5);
}

/**
 * Polymarket On-Chain BUY Fee Discrepancy (Polymarket/py-clob-client#326):
 * Official docs claim C * r * p * (1 - p), whereas live CalculatorHelper.sol
 * deducts (feeRateBps * min(p, 1 - p) * tokens) / (p * BPS_DIVISOR) in shares
 * on BUY fills, whose execution-price USD cost is C * r * min(p, 1 - p)
 * (equal to C * r * (1 - p) for p >= 0.50). Always returns the conservative
 * higher fee alongside the doc formula fee and exact penalty delta.
 */
export function computePolymarketOnChainBuyFee(
  shares: number,
  price: number,
  rate: number,
  feesEnabled = true,
  isMaker = false
): PolymarketOnChainFeeBreakdown {
  if (
    isMaker ||
    !feesEnabled ||
    !Number.isFinite(shares) ||
    shares <= 0 ||
    !Number.isFinite(rate) ||
    rate <= 0 ||
    !Number.isFinite(price) ||
    price <= 0 ||
    price >= 1
  ) {
    return {
      docFormulaFeeUsd: 0,
      onChainConservativeBuyFeeUsd: 0,
      onChainFeeShares: 0,
      onChainFeePenaltyUsd: 0,
      conservativeTakerFeeUsd: 0,
    };
  }

  const docFormulaFeeUsd = roundNum(shares * rate * price * (1 - price), 5);
  const minP = Math.min(price, 1 - price);
  const onChainFeeShares = roundNum((rate * minP * shares) / price, 6);
  // Execution-price USD equivalent of shares deducted on-chain:
  // onChainFeeShares * price = shares * rate * min(p, 1 - p) = C * r * (1 - p) for p >= 0.50
  const onChainConservativeBuyFeeUsd = roundNum(shares * rate * minP, 5);
  const conservativeTakerFeeUsd = roundNum(
    Math.max(docFormulaFeeUsd, onChainConservativeBuyFeeUsd),
    5
  );
  const onChainFeePenaltyUsd = roundNum(
    Math.max(0, conservativeTakerFeeUsd - docFormulaFeeUsd),
    5
  );

  return {
    docFormulaFeeUsd,
    onChainConservativeBuyFeeUsd,
    onChainFeeShares,
    onChainFeePenaltyUsd,
    conservativeTakerFeeUsd,
  };
}

/**
 * Required effective independent sample size N_eff for one-sided alpha = 0.05,
 * power = 0.80 (zSum = 2.4865) at target Information Ratio IR.
 */
export function computeRequiredEffectiveSampleSize(
  targetIr: number,
  zSum = SHADOW_STATISTICAL_POWER.zSum
): number {
  if (!Number.isFinite(targetIr) || targetIr <= 0) return 0;
  return Math.ceil((zSum / targetIr) ** 2);
}

/**
 * Exact binary lottery Kelly sizing for two-leg non-atomic arb:
 *   f* = max(0, (q * g - (1 - q) * L) / (g * L))
 *   q_BE = L / (g + L)
 * Operational cap: 5% bankroll for <= 90d hold, 2% for > 90d hold.
 */
export function computeBinaryLotteryKelly(params: {
  fillProb: number;
  netGainFraction: number;
  nakedLossFraction: number;
  expectedHoldDays: number;
  kellyScaleFactor?: number;
}): BinaryLotteryKellyResult {
  const operationalCapPct = params.expectedHoldDays <= 90 ? 5 : 2;
  const q = Number.isFinite(params.fillProb) ? Math.max(0, Math.min(1, params.fillProb)) : 0;
  const g = Number.isFinite(params.netGainFraction) ? Math.max(0, params.netGainFraction) : 0;
  const L = Number.isFinite(params.nakedLossFraction)
    ? Math.max(0.01, Math.min(1, params.nakedLossFraction))
    : 1;

  if (g <= 0) {
    return {
      exactBinaryKellyFraction: 0,
      breakEvenLeg2FillProb: 1,
      operationalCapPct,
      cappedModifiedKellyFraction: 0,
    };
  }

  const breakEvenLeg2FillProb = roundNum(L / (g + L), 4);
  const rawKelly = (q * g - (1 - q) * L) / (g * L);
  const exactBinaryKellyFraction = roundNum(Math.max(0, rawKelly), 4);
  const scale =
    typeof params.kellyScaleFactor === 'number' && Number.isFinite(params.kellyScaleFactor)
      ? Math.max(0, params.kellyScaleFactor)
      : roundNum(0.25 * Math.sqrt(q), 4);
  const cappedModifiedKellyFraction = roundNum(
    Math.min(operationalCapPct / 100, scale * exactBinaryKellyFraction),
    4
  );

  return {
    exactBinaryKellyFraction,
    breakEvenLeg2FillProb,
    operationalCapPct,
    cappedModifiedKellyFraction,
  };
}

/**
 * Compute capital lockup horizon, monthly cycle turnover, and modeled monthly
 * return percentage assuming 60% capital utilization.
 */
export function computeLockupTurnoverRoi(params: {
  netEdgeBps: number;
  endDate?: string | null;
  nowMs?: number;
  utilization?: number;
  fullyFilled?: boolean;
}): LockupTurnoverRoiResult {
  const nowMs = params.nowMs ?? Date.now();
  const utilization =
    typeof params.utilization === 'number' && Number.isFinite(params.utilization)
      ? Math.max(0, Math.min(1, params.utilization))
      : LOCKUP_UTILIZATION_ASSUMED;

  let endDateUtc: string | null = null;
  let expectedHoldDays = DEFAULT_EXPECTED_HOLD_DAYS;

  if (typeof params.endDate === 'string' && params.endDate.trim() !== '') {
    const parsedMs = Date.parse(params.endDate.trim());
    if (Number.isFinite(parsedMs)) {
      endDateUtc = new Date(parsedMs).toISOString();
      const diffDays = (parsedMs - nowMs) / 86_400_000;
      if (diffDays > 0) {
        expectedHoldDays = roundNum(Math.max(1, Math.min(365, diffDays)), 1);
      } else {
        expectedHoldDays = 1;
      }
    }
  }

  const cyclesPerMonth = roundNum(30 / expectedHoldDays, 2);
  const fullyFilled = params.fullyFilled ?? true;
  const rawMonthlyPct = fullyFilled ? (params.netEdgeBps / 100) * cyclesPerMonth * utilization : 0;
  const modeledMonthlyReturnPct = roundNum(Math.max(-100, Math.min(500, rawMonthlyPct)), 2);

  return {
    endDateUtc,
    expectedHoldDays,
    cyclesPerMonth,
    utilization,
    modeledMonthlyReturnPct,
  };
}

/**
 * Multi-outcome NegRisk NO -> YES + collateral asymmetry edge (arXiv:2608.00666):
 *   edge = bid(N_S) - ask(Y_comp) - (|S| - 1) - fees
 * NegRiskAdapter supports atomic NO -> YES + collateral conversion;
 * YES -> NO conversion is unsupported natively.
 */
export function computeNegRiskNoToYesEdgeBps(params: {
  legs: ReadonlyArray<{
    askPrice: number;
    noBidPrice?: number | null;
    feePerShareUsd: number;
  }>;
}): NegRiskNoToYesEdgeResult | null {
  const n = params.legs.length;
  if (n < 3) return null;

  const items = params.legs.map((leg, idx) => {
    const askY = Number.isFinite(leg.askPrice) && leg.askPrice > 0 ? leg.askPrice : 0;
    const bidN =
      typeof leg.noBidPrice === 'number' &&
      Number.isFinite(leg.noBidPrice) &&
      leg.noBidPrice > 0 &&
      leg.noBidPrice < 1
        ? leg.noBidPrice
        : askY > 0 && askY < 1
          ? roundNum(1 - askY, 6)
          : 0;
    const fee = Number.isFinite(leg.feePerShareUsd) && leg.feePerShareUsd > 0 ? leg.feePerShareUsd : 0;
    return {
      idx,
      askY,
      bidN,
      fee,
      delta: bidN + askY - 1,
    };
  });

  if (items.some((it) => it.askY <= 0)) return null;

  // Global optimum over subsets S with 2 <= |S| <= N - 1:
  // bid(N_S) - ask(Y_comp) - (|S| - 1) = 1 - sum(ask_all) + sum_{i in S}(bidN_i + askY_i - 1)
  const ordered = [...items].sort((a, b) => b.delta - a.delta);
  let targetSize = ordered.filter((it) => it.delta > 0).length;
  targetSize = Math.max(2, Math.min(n - 1, targetSize));

  const subset = ordered.slice(0, targetSize);
  const comp = ordered.slice(targetSize);

  const bidNoSubsetSum = subset.reduce((s, it) => s + it.bidN, 0);
  const askYesCompSum = comp.reduce((s, it) => s + it.askY, 0);
  const totalFeesPerShare = items.reduce((s, it) => s + it.fee, 0);

  const netEdge = bidNoSubsetSum - askYesCompSum - (subset.length - 1) - totalFeesPerShare;
  return {
    edgeBps: roundNum(netEdge * 10_000, 2),
    subsetSize: subset.length,
    complementSize: comp.length,
    bidNoSubsetSum: roundNum(bidNoSubsetSum, 6),
    askYesCompSum: roundNum(askYesCompSum, 6),
  };
}

/**
 * 5-field automated rule-basis parser (arXiv:2601.01706):
 * Extracts ruleTextSha256, sourceAgency, cutoffTimestampUtc, triggerPredicate,
 * voidSplitClause, outcomeSetHash, and enumerates any missingFields.
 */
export function parseRuleAudit(params: {
  question: string;
  rulesText?: string;
  outcomeLabels: ReadonlyArray<string>;
  endDate?: string | null;
}): RuleBasisAudit {
  const question = typeof params.question === 'string' ? params.question.trim() : '';
  const rulesText = typeof params.rulesText === 'string' ? params.rulesText.trim() : '';
  const combined = `${question}\n${rulesText}`.trim();
  const ruleTextSha256 = createHash('sha256').update(combined).digest('hex');

  let sourceAgency: string | null = null;
  for (const item of SOURCE_AGENCY_PATTERNS) {
    if (item.pattern.test(combined)) {
      sourceAgency = item.label;
      break;
    }
  }
  if (!sourceAgency) {
    const genericAgency = combined.match(
      /(?:according to|published by|reported by|determined by|settled by|source:)\s+([A-Z][A-Za-z0-9&.,' -]{2,48})/
    );
    if (genericAgency?.[1]) {
      sourceAgency = genericAgency[1].trim().replace(/[.,;]+$/, '');
    }
  }

  let cutoffTimestampUtc: string | null = null;
  if (typeof params.endDate === 'string' && params.endDate.trim() !== '') {
    const parsedMs = Date.parse(params.endDate.trim());
    if (Number.isFinite(parsedMs)) {
      cutoffTimestampUtc = new Date(parsedMs).toISOString();
    }
  }
  if (!cutoffTimestampUtc) {
    for (const pat of CUTOFF_TIME_PATTERNS) {
      const m = combined.match(pat);
      if (m?.[0]) {
        const parsedMs = Date.parse(m[0]);
        cutoffTimestampUtc = Number.isFinite(parsedMs) ? new Date(parsedMs).toISOString() : m[0].trim();
        break;
      }
    }
  }

  let triggerPredicate: string | null = null;
  for (const pat of TRIGGER_PREDICATE_PATTERNS) {
    const m = combined.match(pat);
    if (m?.[0]) {
      triggerPredicate = m[0].trim();
      break;
    }
  }

  let voidSplitClause: string | null = null;
  for (const pat of VOID_SPLIT_PATTERNS) {
    const m = combined.match(pat);
    if (m?.[0]) {
      voidSplitClause = m[0].trim();
      break;
    }
  }

  const cleanOutcomes = params.outcomeLabels
    .map((l) => (typeof l === 'string' ? l.trim().toLowerCase() : ''))
    .filter((l) => l.length > 0)
    .sort();
  const outcomeSetHash = createHash('sha256')
    .update(JSON.stringify(cleanOutcomes))
    .digest('hex');

  const missingFields: RuleAuditFieldName[] = [];
  if (!sourceAgency) missingFields.push('sourceAgency');
  if (!cutoffTimestampUtc) missingFields.push('cutoffTimestampUtc');
  if (!triggerPredicate) missingFields.push('triggerPredicate');
  if (!voidSplitClause) missingFields.push('voidSplitClause');
  if (cleanOutcomes.length < 2) missingFields.push('outcomeSetHash');

  return {
    ruleTextSha256,
    sourceAgency,
    cutoffTimestampUtc,
    triggerPredicate,
    voidSplitClause,
    outcomeSetHash,
    missingFields,
  };
}

/**
 * Ceiling to 1/100th of a cent ($0.0001 centicent), avoiding IEEE-754 overshoot
 * on exact values like 0.07 * 1 * 0.5 * 0.5 = 0.0175.
 */
export function ceilCenticent(val: number): number {
  if (!Number.isFinite(val) || val <= 0) return 0;
  const scaled = Number((val * 10_000).toFixed(8));
  return Math.ceil(scaled) / 10_000;
}

/**
 * Exact Kalshi taker fee formula:
 * Fee = ceil_centicent(M * 0.07 * C * P * (1 - P)), M = 1
 * Peaks at $0.0175 per contract at P = 0.50. Maker fee = $0.
 */
export function computeKalshiTakerFee(
  contracts: number,
  price: number,
  multiplier = 1,
  isMaker = false
): number {
  if (isMaker || !Number.isFinite(contracts) || contracts <= 0) return 0;
  if (!Number.isFinite(multiplier) || multiplier <= 0) return 0;
  if (!Number.isFinite(price) || price <= 0 || price >= 1) return 0;
  return ceilCenticent(multiplier * 0.07 * contracts * price * (1 - price));
}

function buildNormalizedBook(
  rawBids: ReadonlyArray<OrderBookLevel>,
  rawAsks: ReadonlyArray<OrderBookLevel>
): NormalizedOrderBook {
  const bids = rawBids
    .filter((l) => Number.isFinite(l.price) && Number.isFinite(l.size) && l.price > 0 && l.price < 1 && l.size > 0)
    .map((l) => ({ price: roundNum(l.price, 6), size: roundNum(l.size, 6) }))
    .sort((a, b) => b.price - a.price);

  const asks = rawAsks
    .filter((l) => Number.isFinite(l.price) && Number.isFinite(l.size) && l.price > 0 && l.price < 1 && l.size > 0)
    .map((l) => ({ price: roundNum(l.price, 6), size: roundNum(l.size, 6) }))
    .sort((a, b) => a.price - b.price);

  const topBid = bids[0]?.price ?? null;
  const topAsk = asks[0]?.price ?? null;
  let midPrice: number | null = null;
  let spreadBps = 0;

  if (topBid !== null && topAsk !== null) {
    midPrice = roundNum((topBid + topAsk) / 2, 6);
    spreadBps = roundNum(Math.max(0, (topAsk - topBid) * 10_000), 2);
  } else if (topAsk !== null) {
    midPrice = topAsk;
  } else if (topBid !== null) {
    midPrice = topBid;
  }

  return { bids, asks, topBid, topAsk, midPrice, spreadBps };
}

function parseRawLevelArray(raw: unknown): OrderBookLevel[] {
  if (!Array.isArray(raw)) return [];
  const out: OrderBookLevel[] = [];
  for (const item of raw) {
    if (Array.isArray(item) && item.length >= 2) {
      const p = parseFinite(item[0]);
      const s = parseFinite(item[1]);
      if (p !== null && s !== null && p > 0 && p < 1 && s > 0) {
        out.push({ price: p, size: s });
      }
    } else if (item && typeof item === 'object') {
      const rec = item as Record<string, unknown>;
      const p = parseFinite(rec.price);
      const s = parseFinite(rec.size);
      if (p !== null && s !== null && p > 0 && p < 1 && s > 0) {
        out.push({ price: p, size: s });
      }
    }
  }
  return out;
}

/**
 * Parse Polymarket CLOB /book payload.
 * CRITICAL LIVE RULE: Polymarket returns bids ASCENDING and asks DESCENDING.
 * This parser ALWAYS explicitly sorts bids DESC and asks ASC.
 */
export function parsePolymarketOrderBook(raw: unknown): NormalizedOrderBook {
  if (!raw || typeof raw !== 'object') {
    return buildNormalizedBook([], []);
  }
  const rec = raw as Record<string, unknown>;
  const bids = parseRawLevelArray(rec.bids);
  const asks = parseRawLevelArray(rec.asks);
  return buildNormalizedBook(bids, asks);
}

/**
 * Parse Kalshi v2 /markets/{ticker}/orderbook payload.
 * CRITICAL LIVE SCHEMA & DUALITY RULE:
 * Kalshi returns orderbook_fp: { yes_dollars: [[price, count_fp]...], no_dollars: [[price, count_fp]...] }.
 * Buying YES walks yes_asks derived from no_dollars bids at (1 - p_no).
 * Buying NO walks no_asks derived from yes_dollars bids at (1 - p_yes).
 */
export function parseKalshiOrderBook(raw: unknown): {
  yesBook: NormalizedOrderBook;
  noBook: NormalizedOrderBook;
} {
  if (!raw || typeof raw !== 'object') {
    return {
      yesBook: buildNormalizedBook([], []),
      noBook: buildNormalizedBook([], []),
    };
  }
  const rec = raw as Record<string, unknown>;
  const fp =
    rec.orderbook_fp && typeof rec.orderbook_fp === 'object'
      ? (rec.orderbook_fp as Record<string, unknown>)
      : null;

  let yesBids: OrderBookLevel[] = [];
  let noBids: OrderBookLevel[] = [];

  if (fp) {
    yesBids = parseRawLevelArray(fp.yes_dollars);
    noBids = parseRawLevelArray(fp.no_dollars);
  } else if (rec.orderbook && typeof rec.orderbook === 'object') {
    const legacy = rec.orderbook as Record<string, unknown>;
    const normalizeLegacy = (arr: unknown): OrderBookLevel[] => {
      if (!Array.isArray(arr)) return [];
      const out: OrderBookLevel[] = [];
      for (const item of arr) {
        if (!Array.isArray(item) || item.length < 2) continue;
        const pRaw = parseFinite(item[0]);
        const s = parseFinite(item[1]);
        if (pRaw === null || s === null || s <= 0) continue;
        const p = pRaw > 1 ? pRaw / 100 : pRaw;
        if (p > 0 && p < 1) out.push({ price: p, size: s });
      }
      return out;
    };
    yesBids = normalizeLegacy(legacy.yes);
    noBids = normalizeLegacy(legacy.no);
  }

  // Binary duality: resting NO bids at p_no create YES asks at (1 - p_no),
  // and resting YES bids at p_yes create NO asks at (1 - p_yes).
  const yesAsks: OrderBookLevel[] = noBids.map((l) => ({
    price: roundNum(1 - l.price, 6),
    size: l.size,
  }));
  const noAsks: OrderBookLevel[] = yesBids.map((l) => ({
    price: roundNum(1 - l.price, 6),
    size: l.size,
  }));

  return {
    yesBook: buildNormalizedBook(yesBids, yesAsks),
    noBook: buildNormalizedBook(noBids, noAsks),
  };
}

/**
 * Exact L2 executable VWAP walker for a USD clip (clamped $50..$10,000, default $500).
 * Explicitly sorts levels defensively (asks ASC for BUY, bids DESC for SELL)
 * and NEVER uses mid-price or last trade as fill price.
 */
export function walkBookForClip(
  levels: ReadonlyArray<OrderBookLevel>,
  clipUsd = DEFAULT_SHADOW_CLIP_USD,
  side: 'BUY' | 'SELL' = 'BUY'
): BookWalkResult {
  const targetClipUsd = clampShadowClipUsd(clipUsd);
  const sorted = levels
    .filter((l) => Number.isFinite(l.price) && Number.isFinite(l.size) && l.price > 0 && l.price < 1 && l.size > 0)
    .map((l) => ({ price: roundNum(l.price, 6), size: roundNum(l.size, 6) }))
    .sort((a, b) => (side === 'BUY' ? a.price - b.price : b.price - a.price));

  const depthAvailableUsd = roundNum(
    sorted.reduce((sum, l) => sum + l.price * l.size, 0),
    4
  );

  if (sorted.length === 0) {
    return {
      side,
      targetClipUsd,
      sharesFilled: 0,
      notionalFilledUsd: 0,
      avgFillPrice: 0,
      worstLevelPrice: 0,
      topOfBookPrice: 0,
      vwapSlippageBps: 0,
      depthAvailableUsd: 0,
      levelsConsumed: 0,
      fullyFilled: false,
      fills: [],
    };
  }

  let remainingUsd = targetClipUsd;
  let sharesFilled = 0;
  let notionalFilledUsd = 0;
  let worstLevelPrice = sorted[0].price;
  const fills: BookWalkFillLevel[] = [];

  for (const level of sorted) {
    if (remainingUsd <= 1e-8) break;
    const levelUsd = level.price * level.size;
    if (levelUsd >= remainingUsd) {
      const takeShares = remainingUsd / level.price;
      fills.push({
        price: level.price,
        shares: roundNum(takeShares, 6),
        notionalUsd: roundNum(remainingUsd, 6),
      });
      sharesFilled += takeShares;
      notionalFilledUsd += remainingUsd;
      worstLevelPrice = level.price;
      remainingUsd = 0;
      break;
    } else {
      fills.push({
        price: level.price,
        shares: level.size,
        notionalUsd: roundNum(levelUsd, 6),
      });
      sharesFilled += level.size;
      notionalFilledUsd += levelUsd;
      worstLevelPrice = level.price;
      remainingUsd -= levelUsd;
    }
  }

  const topOfBookPrice = sorted[0].price;
  const avgFillPrice = sharesFilled > 0 ? notionalFilledUsd / sharesFilled : 0;
  const rawSlippage =
    side === 'BUY'
      ? Math.max(0, (avgFillPrice - topOfBookPrice) * 10_000)
      : Math.max(0, (topOfBookPrice - avgFillPrice) * 10_000);

  return {
    side,
    targetClipUsd,
    sharesFilled: roundNum(sharesFilled, 6),
    notionalFilledUsd: roundNum(notionalFilledUsd, 4),
    avgFillPrice: roundNum(avgFillPrice, 6),
    worstLevelPrice: roundNum(worstLevelPrice, 6),
    topOfBookPrice: roundNum(topOfBookPrice, 6),
    vwapSlippageBps: roundNum(rawSlippage, 2),
    depthAvailableUsd,
    levelsConsumed: fills.length,
    fullyFilled: remainingUsd <= 1e-4 && sharesFilled > 0,
    fills,
  };
}

/**
 * Walk a sorted L2 ladder for an exact target share count so every leg of a
 * complete-set arbitrage executes matched share quantities.
 */
function walkBookForShares(
  levels: ReadonlyArray<OrderBookLevel>,
  targetShares: number,
  side: 'BUY' | 'SELL'
): BookWalkResult {
  const sorted = levels
    .filter((l) => Number.isFinite(l.price) && Number.isFinite(l.size) && l.price > 0 && l.price < 1 && l.size > 0)
    .map((l) => ({ price: roundNum(l.price, 6), size: roundNum(l.size, 6) }))
    .sort((a, b) => (side === 'BUY' ? a.price - b.price : b.price - a.price));

  const depthAvailableUsd = roundNum(
    sorted.reduce((sum, l) => sum + l.price * l.size, 0),
    4
  );

  if (sorted.length === 0 || !Number.isFinite(targetShares) || targetShares <= 0) {
    return {
      side,
      targetClipUsd: 0,
      sharesFilled: 0,
      notionalFilledUsd: 0,
      avgFillPrice: 0,
      worstLevelPrice: 0,
      topOfBookPrice: 0,
      vwapSlippageBps: 0,
      depthAvailableUsd,
      levelsConsumed: 0,
      fullyFilled: false,
      fills: [],
    };
  }

  let remainingShares = targetShares;
  let sharesFilled = 0;
  let notionalFilledUsd = 0;
  let worstLevelPrice = sorted[0].price;
  const fills: BookWalkFillLevel[] = [];

  for (const level of sorted) {
    if (remainingShares <= 1e-8) break;
    const takeShares = Math.min(remainingShares, level.size);
    const takeUsd = takeShares * level.price;
    fills.push({
      price: level.price,
      shares: roundNum(takeShares, 6),
      notionalUsd: roundNum(takeUsd, 6),
    });
    sharesFilled += takeShares;
    notionalFilledUsd += takeUsd;
    worstLevelPrice = level.price;
    remainingShares -= takeShares;
  }

  const topOfBookPrice = sorted[0].price;
  const avgFillPrice = sharesFilled > 0 ? notionalFilledUsd / sharesFilled : 0;
  const rawSlippage =
    side === 'BUY'
      ? Math.max(0, (avgFillPrice - topOfBookPrice) * 10_000)
      : Math.max(0, (topOfBookPrice - avgFillPrice) * 10_000);

  return {
    side,
    targetClipUsd: roundNum(targetShares * topOfBookPrice, 4),
    sharesFilled: roundNum(sharesFilled, 6),
    notionalFilledUsd: roundNum(notionalFilledUsd, 4),
    avgFillPrice: roundNum(avgFillPrice, 6),
    worstLevelPrice: roundNum(worstLevelPrice, 6),
    topOfBookPrice: roundNum(topOfBookPrice, 6),
    vwapSlippageBps: roundNum(rawSlippage, 2),
    depthAvailableUsd,
    levelsConsumed: fills.length,
    fullyFilled: remainingShares <= 1e-4 && sharesFilled > 0,
    fills,
  };
}

/**
 * Inspect question / rules_primary / description for oracle and timing qualifiers.
 * Cross-venue basis traps require >= 1500 bps buffer per arXiv:2508.03474.
 */
export function detectResolutionWordingRisk(text: string): {
  risk: ShadowWordingRisk;
  triggers: string[];
  crossVenueBufferRequiredBps: number;
} {
  const clean = typeof text === 'string' ? text : '';
  const triggers: string[] = [];

  for (const item of WORDING_TRIGGERS_CI) {
    if (item.pattern.test(clean)) triggers.push(item.label);
  }
  for (const item of WORDING_TRIGGERS_CS) {
    if (item.pattern.test(clean)) triggers.push(item.label);
  }

  const hasSevereOracle = triggers.includes('dispute') || triggers.includes('preliminary');
  if (triggers.length >= 3 || (hasSevereOracle && triggers.length >= 2)) {
    return {
      risk: 'HIGH_BASIS_RISK',
      triggers,
      crossVenueBufferRequiredBps: CROSS_VENUE_WORDING_BUFFER_BPS,
    };
  }
  if (triggers.length >= 1) {
    return {
      risk: 'MEDIUM',
      triggers,
      crossVenueBufferRequiredBps: 500,
    };
  }
  return {
    risk: 'LOW',
    triggers,
    crossVenueBufferRequiredBps: 0,
  };
}

/**
 * Closed-form Bregman / Frank-Wolfe KL divergence distance between top-of-book
 * prices and the coherent probability simplex vertex:
 *   D_I(q_simplex || p_top) + D_KL(p_norm || q_vertex)
 * Equals 0 if and only if sum(p_top) === 1 and p_norm matches q_vertex.
 */
export function computeBregmanSimplexDivergence(
  topPrices: ReadonlyArray<number>,
  referenceMids?: ReadonlyArray<number>
): number {
  const valid = topPrices.filter((p) => Number.isFinite(p) && p > 0);
  if (valid.length === 0) return 0;

  const sumP = valid.reduce((s, p) => s + p, 0);
  if (sumP <= 0) return 0;

  // Generalized Bregman I-divergence from unnormalized vector p to its simplex projection p / sumP
  const simplexGapI = Math.max(0, sumP - 1 - Math.log(sumP));

  // KL divergence between normalized top-of-book distribution and coherent simplex vertex
  const pNorm = valid.map((p) => p / sumP);
  let qVertex: number[];
  if (referenceMids && referenceMids.length === valid.length) {
    const validMids = referenceMids.map((m, idx) => (Number.isFinite(m) && m > 0 ? m : valid[idx]));
    const sumMid = validMids.reduce((s, m) => s + m, 0);
    qVertex = sumMid > 0 ? validMids.map((m) => m / sumMid) : valid.map(() => 1 / valid.length);
  } else {
    qVertex = valid.map(() => 1 / valid.length);
  }

  let kl = 0;
  for (let i = 0; i < pNorm.length; i++) {
    const pi = Math.max(1e-9, pNorm[i]);
    const qi = Math.max(1e-9, qVertex[i]);
    kl += pi * Math.log(pi / qi);
  }

  return roundNum(Math.max(0, simplexGapI + Math.max(0, kl)), 6);
}

interface LegAuditSpec {
  outcomeLabel: string;
  tokenId: string;
  book: NormalizedOrderBook;
  noBook?: NormalizedOrderBook;
  feeRate: number;
  baseFeeEnabled: boolean;
}

interface DirectionEvaluation {
  strategy: ShadowStrategy;
  fullyFilled: boolean;
  grossMidSum: number;
  grossMidEdgeBps: number;
  executableVwapSum: number;
  executableGrossEdgeBps: number;
  takerFeesUsd: number;
  docFormulaFeesUsd: number;
  onChainConservativeBuyFeesUsd: number;
  onChainFeePenaltyUsd: number;
  takerFeeBps: number;
  netEdgeBpsAfterFees: number;
  leg2DelayBps: number;
  netEdgeBpsAfterLegHaircut: number;
  expectedNetPnlUsd: number;
  nakedLegWorstCaseLossUsd: number;
  estimatedFillProb: number;
  kellyScaleFactor: number;
  minLegDepthUsd: number;
  vwapSlippageBps: number;
  legs: ShadowLegExecution[];
}

function evaluateCompleteSetDirection(
  venue: ShadowVenue,
  strategy: ShadowStrategy,
  clipUsd: number,
  specs: ReadonlyArray<LegAuditSpec>
): DirectionEvaluation {
  const side: 'BUY' | 'SELL' = strategy === 'BUY_ALL_ASK' ? 'BUY' : 'SELL';
  const topPrices = specs.map((s) => {
    const ladder = side === 'BUY' ? s.book.asks : s.book.bids;
    return ladder[0]?.price ?? 0;
  });
  const mids = specs.map((s) => s.book.midPrice ?? (side === 'BUY' ? s.book.topAsk ?? 0 : s.book.topBid ?? 0));
  const grossMidSum = roundNum(mids.reduce((sum, p) => sum + p, 0), 6);
  const grossMidEdgeBps = roundNum(
    (strategy === 'BUY_ALL_ASK' ? 1 - grossMidSum : grossMidSum - 1) * 10_000,
    2
  );

  const sumTop = topPrices.reduce((sum, p) => sum + p, 0);
  const hasAllTops = topPrices.every((p) => p > 0);
  // Target complete-set share count so total capital deployed is ~clipUsd
  const targetShares = hasAllTops && sumTop > 0.01 ? clipUsd / sumTop : clipUsd;

  const legs: ShadowLegExecution[] = specs.map((spec) => {
    const ladder = side === 'BUY' ? spec.book.asks : spec.book.bids;
    const walk = walkBookForShares(ladder, targetShares, side);

    let docFormulaFeeUsd = 0;
    let onChainConservativeBuyFeeUsd = 0;
    let onChainFeeShares = 0;
    let takerFeeUsd = 0;

    for (const fill of walk.fills) {
      if (venue === 'polymarket') {
        if (side === 'BUY') {
          const breakdown = computePolymarketOnChainBuyFee(
            fill.shares,
            fill.price,
            spec.feeRate,
            spec.baseFeeEnabled,
            false
          );
          docFormulaFeeUsd += breakdown.docFormulaFeeUsd;
          onChainConservativeBuyFeeUsd += breakdown.onChainConservativeBuyFeeUsd;
          onChainFeeShares += breakdown.onChainFeeShares;
          takerFeeUsd += breakdown.conservativeTakerFeeUsd;
        } else {
          const docFee = computePolymarketTakerFee(
            fill.shares,
            fill.price,
            spec.feeRate,
            spec.baseFeeEnabled,
            false
          );
          docFormulaFeeUsd += docFee;
          onChainConservativeBuyFeeUsd += docFee;
          takerFeeUsd += docFee;
        }
      } else {
        const kalshiFee = computeKalshiTakerFee(fill.shares, fill.price, 1, false);
        docFormulaFeeUsd += kalshiFee;
        onChainConservativeBuyFeeUsd += kalshiFee;
        takerFeeUsd += kalshiFee;
      }
    }

    docFormulaFeeUsd = roundNum(docFormulaFeeUsd, 5);
    onChainConservativeBuyFeeUsd = roundNum(onChainConservativeBuyFeeUsd, 5);
    onChainFeeShares = roundNum(onChainFeeShares, 6);
    takerFeeUsd = roundNum(Math.max(docFormulaFeeUsd, onChainConservativeBuyFeeUsd, takerFeeUsd), 5);
    const onChainFeePenaltyUsd = roundNum(Math.max(0, takerFeeUsd - docFormulaFeeUsd), 5);

    return {
      outcomeLabel: spec.outcomeLabel,
      tokenId: spec.tokenId,
      side,
      topOfBookPrice: walk.topOfBookPrice,
      midPrice: roundNum(spec.book.midPrice ?? walk.topOfBookPrice, 6),
      spreadBps: spec.book.spreadBps,
      avgFillPrice: walk.avgFillPrice,
      worstLevelPrice: walk.worstLevelPrice,
      sharesFilled: walk.sharesFilled,
      notionalUsd: walk.notionalFilledUsd,
      depthAvailableUsd: walk.depthAvailableUsd,
      vwapSlippageBps: walk.vwapSlippageBps,
      levelsConsumed: walk.levelsConsumed,
      fullyFilled: walk.fullyFilled,
      takerFeeUsd,
      docFormulaFeeUsd,
      onChainConservativeBuyFeeUsd,
      onChainFeePenaltyUsd,
      onChainFeeShares,
      feeRateApplied: venue === 'polymarket' ? spec.feeRate : 0.07,
      baseFeeEnabled: venue === 'polymarket' ? spec.baseFeeEnabled : true,
    };
  });

  const fullyFilled = legs.length > 0 && legs.every((l) => l.fullyFilled && l.sharesFilled > 0);
  const matchedShares = legs.length > 0 ? Math.min(...legs.map((l) => l.sharesFilled)) : 0;
  const executableVwapSum = roundNum(
    legs.reduce((sum, l) => sum + l.avgFillPrice, 0),
    6
  );

  const executableGrossEdgeBps =
    matchedShares > 0 && legs.every((l) => l.avgFillPrice > 0)
      ? roundNum(
          (strategy === 'BUY_ALL_ASK' ? 1 - executableVwapSum : executableVwapSum - 1) * 10_000,
          2
        )
      : -10_000;

  const docFormulaFeesUsd = roundNum(
    legs.reduce((sum, l) => sum + l.docFormulaFeeUsd, 0),
    4
  );
  const onChainConservativeBuyFeesUsd = roundNum(
    legs.reduce((sum, l) => sum + l.onChainConservativeBuyFeeUsd, 0),
    4
  );
  const takerFeesUsd = roundNum(
    legs.reduce((sum, l) => sum + l.takerFeeUsd, 0),
    4
  );
  const onChainFeePenaltyUsd = roundNum(Math.max(0, takerFeesUsd - docFormulaFeesUsd), 4);
  const takerFeeBps =
    matchedShares > 0 ? roundNum((takerFeesUsd / matchedShares) * 10_000, 2) : 0;

  const netEdgeBpsAfterFees = roundNum(executableGrossEdgeBps - takerFeeBps, 2);

  // Leg-2 non-atomic delay haircut (1-2s window) from spread width + book depth ratio
  const avgSpreadBps =
    legs.length > 0
      ? legs.reduce((sum, l) => sum + Math.max(5, l.spreadBps), 0) / legs.length
      : 50;
  const minLegDepthUsd =
    legs.length > 0 ? roundNum(Math.min(...legs.map((l) => l.depthAvailableUsd)), 2) : 0;
  const depthRatio = clipUsd / Math.max(1, minLegDepthUsd);
  const legCountFactor = Math.sqrt(Math.max(1, legs.length - 1));
  const leg2DelayBps = roundNum(
    Math.min(2500, Math.max(8, 0.5 * avgSpreadBps + 45 * Math.min(4, depthRatio) * legCountFactor)),
    2
  );

  const netEdgeBpsAfterLegHaircut = roundNum(netEdgeBpsAfterFees - leg2DelayBps, 2);

  // Worst-case dollar loss if Leg 1 fills and Leg 2 fails to execute
  const nakedLegWorstCaseLossUsd =
    legs.length > 0
      ? roundNum(
          Math.min(
            clipUsd,
            Math.max(
              ...legs.map((l) =>
                strategy === 'BUY_ALL_ASK'
                  ? l.notionalUsd
                  : Math.max(0, (1 - l.avgFillPrice) * l.sharesFilled)
              )
            )
          ),
          2
        )
      : roundNum(clipUsd, 2);

  // Estimate fill completion probability from tightest leg depth coverage
  const tightestCoverage =
    legs.length > 0
      ? Math.min(
          ...legs.map((l) => l.depthAvailableUsd / Math.max(1, l.notionalUsd > 0 ? l.notionalUsd : clipUsd / legs.length))
        )
      : 0;
  const legDecay = Math.pow(0.97, Math.max(0, legs.length - 2));
  const estimatedFillProb = fullyFilled
    ? roundNum(
        Math.min(0.98, (0.65 + 0.33 * (1 - Math.exp(-0.5 * Math.max(0, tightestCoverage - 1)))) * legDecay),
        4
      )
    : roundNum(Math.max(0.05, Math.min(0.49, 0.5 * tightestCoverage)), 4);

  const kellyScaleFactor = roundNum(0.25 * Math.sqrt(estimatedFillProb), 4);
  const expectedNetPnlUsd =
    matchedShares > 0
      ? roundNum((matchedShares * netEdgeBpsAfterLegHaircut) / 10_000, 2)
      : 0;
  const vwapSlippageBps =
    legs.length > 0
      ? roundNum(legs.reduce((sum, l) => sum + l.vwapSlippageBps, 0) / legs.length, 2)
      : 0;

  return {
    strategy,
    fullyFilled,
    grossMidSum,
    grossMidEdgeBps,
    executableVwapSum,
    executableGrossEdgeBps,
    takerFeesUsd,
    docFormulaFeesUsd,
    onChainConservativeBuyFeesUsd,
    onChainFeePenaltyUsd,
    takerFeeBps,
    netEdgeBpsAfterFees,
    leg2DelayBps,
    netEdgeBpsAfterLegHaircut,
    expectedNetPnlUsd,
    nakedLegWorstCaseLossUsd,
    estimatedFillProb,
    kellyScaleFactor,
    minLegDepthUsd,
    vwapSlippageBps,
    legs,
  };
}

export function classifyShadowOpportunityVerdict(params: {
  fullyFilled: boolean;
  grossMidEdgeBps: number;
  netEdgeBpsAfterFees: number;
  netEdgeBpsAfterLegHaircut: number;
  wordingRisk: ShadowWordingRisk;
}): ShadowVerdict {
  if (!params.fullyFilled) {
    return 'THIN_DEPTH';
  }
  if (
    params.wordingRisk === 'HIGH_BASIS_RISK' &&
    (params.netEdgeBpsAfterLegHaircut > 0 || params.netEdgeBpsAfterFees > 0)
  ) {
    return 'BASIS_RISK_TRAP';
  }
  if (params.netEdgeBpsAfterLegHaircut > 0 && params.wordingRisk !== 'HIGH_BASIS_RISK') {
    return 'NET_EDGE_EXECUTABLE';
  }
  if (params.grossMidEdgeBps > 0 && params.netEdgeBpsAfterLegHaircut <= 0) {
    return 'FEE_EATEN_ILLUSION';
  }
  return 'NO_ARB_COHERENT';
}

export function auditShadowMarket(params: {
  id: string;
  venue: ShadowVenue;
  structure: ShadowMarketStructure;
  marketId: string;
  question: string;
  rulesText: string;
  category: ShadowMarketCategory;
  volume24hUsd: number;
  clipUsd: number;
  endDate?: string | null;
  nowMs?: number;
  crossVenueSkewMs?: number;
  negRiskPlaceholderSkippedCount?: number;
  legs: ReadonlyArray<LegAuditSpec>;
}): ShadowOpportunity {
  const clipUsd = clampShadowClipUsd(params.clipUsd);

  // Filter unnamed placeholder outcomes on multi-outcome NegRisk simplices
  let activeLegs = params.legs;
  let inlineSkipped = 0;
  if (params.structure === 'MULTI_OUTCOME_SIMPLEX') {
    const named = params.legs.filter((l) => !isNegRiskPlaceholderOutcome(l.outcomeLabel));
    const skipped = params.legs.length - named.length;
    if (skipped > 0 && named.length >= 2) {
      activeLegs = named;
      inlineSkipped = skipped;
    } else if (skipped > 0) {
      inlineSkipped = skipped;
    }
  }
  const negRiskPlaceholderSkippedCount =
    Math.max(0, Math.floor(params.negRiskPlaceholderSkippedCount ?? 0)) + inlineSkipped;
  const negRiskPlaceholderSkipped = negRiskPlaceholderSkippedCount > 0;

  const buyEval = evaluateCompleteSetDirection(params.venue, 'BUY_ALL_ASK', clipUsd, activeLegs);

  let bidCompletenessEdgeBps: number | null = null;
  let chosen = buyEval;

  if (params.structure === 'BINARY_COMPLETENESS') {
    const sellEval = evaluateCompleteSetDirection(params.venue, 'SELL_ALL_BID', clipUsd, activeLegs);
    bidCompletenessEdgeBps = sellEval.fullyFilled ? sellEval.netEdgeBpsAfterFees : null;
    if (
      sellEval.fullyFilled &&
      sellEval.netEdgeBpsAfterLegHaircut > buyEval.netEdgeBpsAfterLegHaircut &&
      sellEval.netEdgeBpsAfterLegHaircut > 0
    ) {
      chosen = sellEval;
    }
  }

  const wording = detectResolutionWordingRisk(`${params.question} ${params.rulesText}`);
  const verdict = classifyShadowOpportunityVerdict({
    fullyFilled: chosen.fullyFilled,
    grossMidEdgeBps: chosen.grossMidEdgeBps,
    netEdgeBpsAfterFees: chosen.netEdgeBpsAfterFees,
    netEdgeBpsAfterLegHaircut: chosen.netEdgeBpsAfterLegHaircut,
    wordingRisk: wording.risk,
  });

  const lockup = computeLockupTurnoverRoi({
    netEdgeBps: chosen.netEdgeBpsAfterLegHaircut,
    endDate: params.endDate,
    nowMs: params.nowMs,
    utilization: LOCKUP_UTILIZATION_ASSUMED,
    fullyFilled: chosen.fullyFilled,
  });

  const binaryKelly = computeBinaryLotteryKelly({
    fillProb: chosen.estimatedFillProb,
    netGainFraction: Math.max(0, chosen.netEdgeBpsAfterLegHaircut / 10_000),
    nakedLossFraction: Math.max(0.01, chosen.nakedLegWorstCaseLossUsd / Math.max(1, clipUsd)),
    expectedHoldDays: lockup.expectedHoldDays,
    kellyScaleFactor: chosen.kellyScaleFactor,
  });

  const modifiedKellyFraction =
    verdict === 'NET_EDGE_EXECUTABLE' ? binaryKelly.cappedModifiedKellyFraction : 0;

  let negRiskNoToYesEdgeBps: number | null = null;
  let negRiskProtocolNote: string | null = null;
  if (params.structure === 'MULTI_OUTCOME_SIMPLEX') {
    const negRiskEdge = computeNegRiskNoToYesEdgeBps({
      legs: activeLegs.map((spec, idx) => {
        const legExec = buyEval.legs[idx];
        const feePerShareUsd =
          legExec && legExec.sharesFilled > 0 ? legExec.takerFeeUsd / legExec.sharesFilled : 0;
        return {
          askPrice: legExec?.avgFillPrice || spec.book.topAsk || 0,
          noBidPrice: spec.noBook?.topBid ?? null,
          feePerShareUsd,
        };
      }),
    });
    negRiskNoToYesEdgeBps = negRiskEdge ? negRiskEdge.edgeBps : null;
    negRiskProtocolNote =
      'NO -> YES + collateral is atomic via NegRiskAdapter; YES -> NO conversion is unsupported natively (arXiv:2608.00666).';
  }

  const ruleAudit = parseRuleAudit({
    question: params.question,
    rulesText: params.rulesText,
    outcomeLabels: activeLegs.map((l) => l.outcomeLabel),
    endDate: params.endDate,
  });

  const crossVenueSkewMs = roundNum(
    typeof params.crossVenueSkewMs === 'number' && Number.isFinite(params.crossVenueSkewMs)
      ? Math.max(0, params.crossVenueSkewMs)
      : 0,
    1
  );
  const staleSkewFlag = crossVenueSkewMs > CROSS_VENUE_STALE_SKEW_MS;

  const topPrices = chosen.legs.map((l) => l.topOfBookPrice);
  const midPrices = chosen.legs.map((l) => l.midPrice);
  const bregmanKlDivergence = computeBregmanSimplexDivergence(topPrices, midPrices);

  const penaltyNote =
    chosen.onChainFeePenaltyUsd > 0
      ? ` (includes +$${chosen.onChainFeePenaltyUsd.toFixed(2)} on-chain BUY fee penalty per py-clob-client#326)`
      : '';

  let rationale: string;
  if (verdict === 'THIN_DEPTH') {
    rationale = `Partial fill at $${clipUsd} clip: tightest leg depth is $${chosen.minLegDepthUsd.toFixed(2)}.`;
  } else if (verdict === 'BASIS_RISK_TRAP') {
    rationale = `Flagged as resolution-wording trap (${wording.triggers.join(', ')}): requires >= ${CROSS_VENUE_WORDING_BUFFER_BPS} bps buffer (arXiv:2508.03474).`;
  } else if (verdict === 'NET_EDGE_EXECUTABLE') {
    rationale = `Executable complete-set net edge +${chosen.netEdgeBpsAfterLegHaircut.toFixed(1)} bps after $${chosen.takerFeesUsd.toFixed(2)} conservative taker fees${penaltyNote} and ${chosen.leg2DelayBps.toFixed(1)} bps Leg-2 delay haircut (dry-run only).`;
  } else if (verdict === 'FEE_EATEN_ILLUSION') {
    rationale = `Gross mid edge +${chosen.grossMidEdgeBps.toFixed(1)} bps erased to ${chosen.netEdgeBpsAfterLegHaircut.toFixed(1)} bps by L2 VWAP (${chosen.executableVwapSum.toFixed(4)}), $${chosen.takerFeesUsd.toFixed(2)} conservative fees${penaltyNote}, and ${chosen.leg2DelayBps.toFixed(1)} bps Leg-2 haircut.`;
  } else {
    rationale = `Coherent order book: executable VWAP sum ${chosen.executableVwapSum.toFixed(4)} (${chosen.netEdgeBpsAfterLegHaircut.toFixed(1)} bps net after fees${penaltyNote} and Leg-2 delay).`;
  }

  return {
    id: params.id,
    venue: params.venue,
    structure: params.structure,
    strategy: chosen.strategy,
    marketId: params.marketId,
    question: params.question,
    category: params.category,
    outcomeCount: activeLegs.length,
    verdict,
    clipUsd,
    fullyFilled: chosen.fullyFilled,
    grossMidSum: chosen.grossMidSum,
    grossMidEdgeBps: chosen.grossMidEdgeBps,
    executableVwapSum: chosen.executableVwapSum,
    executableGrossEdgeBps: chosen.executableGrossEdgeBps,
    takerFeesUsd: chosen.takerFeesUsd,
    docFormulaFeesUsd: chosen.docFormulaFeesUsd,
    onChainConservativeBuyFeesUsd: chosen.onChainConservativeBuyFeesUsd,
    onChainFeePenaltyUsd: chosen.onChainFeePenaltyUsd,
    takerFeeBps: chosen.takerFeeBps,
    netEdgeBpsAfterFees: chosen.netEdgeBpsAfterFees,
    leg2DelayBps: chosen.leg2DelayBps,
    netEdgeBpsAfterLegHaircut: chosen.netEdgeBpsAfterLegHaircut,
    executableNetEdgeBps: chosen.netEdgeBpsAfterLegHaircut,
    expectedNetPnlUsd: chosen.expectedNetPnlUsd,
    nakedLegWorstCaseLossUsd: chosen.nakedLegWorstCaseLossUsd,
    estimatedFillProb: chosen.estimatedFillProb,
    kellyScaleFactor: chosen.kellyScaleFactor,
    exactBinaryKellyFraction: binaryKelly.exactBinaryKellyFraction,
    breakEvenLeg2FillProb: binaryKelly.breakEvenLeg2FillProb,
    operationalCapPct: binaryKelly.operationalCapPct,
    modifiedKellyFraction,
    endDateUtc: lockup.endDateUtc,
    expectedHoldDays: lockup.expectedHoldDays,
    cyclesPerMonth: lockup.cyclesPerMonth,
    modeledMonthlyReturnPct: lockup.modeledMonthlyReturnPct,
    negRiskPlaceholderSkipped,
    negRiskPlaceholderSkippedCount,
    negRiskNoToYesEdgeBps,
    negRiskProtocolNote,
    ruleAudit,
    crossVenueSkewMs,
    staleSkewFlag,
    wordingRisk: wording.risk,
    wordingTriggers: wording.triggers,
    crossVenueBufferRequiredBps: wording.crossVenueBufferRequiredBps,
    bregmanKlDivergence,
    minLegDepthUsd: chosen.minLegDepthUsd,
    vwapSlippageBps: chosen.vwapSlippageBps,
    volume24hUsd: roundNum(Math.max(0, params.volume24hUsd), 2),
    bidCompletenessEdgeBps,
    legs: chosen.legs,
    rationale,
  };
}

async function fetchPublicJson(
  url: string,
  timeoutMs: number,
  fetchImpl: typeof fetch
): Promise<{ ok: boolean; data: unknown; latencyMs: number; error?: string }> {
  const started = Date.now();
  try {
    const resp = await fetchImpl(url, {
      method: 'GET',
      headers: {
        Accept: 'application/json',
        'User-Agent': 'FrontierAlpha-PolytopeShadowL2/1.0 (read-only)',
      },
      signal: AbortSignal.timeout(timeoutMs),
    });
    const latencyMs = Date.now() - started;
    if (!resp.ok) {
      return { ok: false, data: null, latencyMs, error: `HTTP ${resp.status}` };
    }
    const data = (await resp.json()) as unknown;
    return { ok: true, data, latencyMs };
  } catch (err: unknown) {
    const latencyMs = Date.now() - started;
    return {
      ok: false,
      data: null,
      latencyMs,
      error: err instanceof Error ? err.message : 'Venue fetch failed',
    };
  }
}

function parseJsonStringArray(raw: unknown): string[] {
  if (Array.isArray(raw)) {
    return raw.map((v) => String(v)).filter((s) => s.length > 0);
  }
  if (typeof raw === 'string' && raw.trim().startsWith('[')) {
    try {
      const parsed = JSON.parse(raw) as unknown;
      if (Array.isArray(parsed)) {
        return parsed.map((v) => String(v)).filter((s) => s.length > 0);
      }
    } catch {
      return [];
    }
  }
  return [];
}

function parsePolymarketGammaMarkets(raw: unknown): RawPolymarketMarket[] {
  if (!Array.isArray(raw)) return [];
  const out: RawPolymarketMarket[] = [];

  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const rec = item as Record<string, unknown>;
    const id = typeof rec.id === 'string' || typeof rec.id === 'number' ? String(rec.id) : '';
    const question = typeof rec.question === 'string' ? rec.question.trim() : '';
    if (!id || !question) continue;
    if (rec.acceptingOrders === false) continue;

    const tokenIds = parseJsonStringArray(rec.clobTokenIds);
    if (tokenIds.length !== 2) continue;

    const outcomes = parseJsonStringArray(rec.outcomes);
    const prices = parseJsonStringArray(rec.outcomePrices).map((s) => Number(s));
    const yesProb = Number.isFinite(prices[0]) ? prices[0] : 0.5;
    if (yesProb <= 0.02 || yesProb >= 0.98) continue;

    const volume24hUsd =
      parseFinite(rec.volume24hr) ?? parseFinite(rec.volumeNum) ?? parseFinite(rec.volume) ?? 0;
    const description = typeof rec.description === 'string' ? rec.description : '';
    const category = classifyShadowCategory(
      `${question} ${typeof rec.category === 'string' ? rec.category : ''}`
    );

    const feeSchedule =
      rec.feeSchedule && typeof rec.feeSchedule === 'object'
        ? (rec.feeSchedule as Record<string, unknown>)
        : null;
    const feeScheduleRate = feeSchedule ? parseFinite(feeSchedule.rate) : null;
    const feesEnabledHint = typeof rec.feesEnabled === 'boolean' ? rec.feesEnabled : null;
    const endDate =
      typeof rec.endDate === 'string' && rec.endDate.trim()
        ? rec.endDate.trim()
        : typeof rec.endDateIso === 'string' && rec.endDateIso.trim()
          ? rec.endDateIso.trim()
          : null;

    out.push({
      id,
      question,
      description,
      category,
      yesTokenId: tokenIds[0],
      noTokenId: tokenIds[1],
      outcomeLabels: [outcomes[0] || 'YES', outcomes[1] || 'NO'],
      yesProb,
      volume24hUsd,
      endDate,
      feeScheduleRate,
      feesEnabledHint,
    });
  }

  // Prioritize non-sports macro/crypto/politics markets first, then highest 24h volume
  out.sort((a, b) => {
    const aMacro = a.category === 'sports' ? 0 : 1;
    const bMacro = b.category === 'sports' ? 0 : 1;
    if (aMacro !== bMacro) return bMacro - aMacro;
    return b.volume24hUsd - a.volume24hUsd;
  });
  return out;
}

function parsePolymarketNegRiskEvents(raw: unknown): RawPolymarketSimplexEvent[] {
  if (!Array.isArray(raw)) return [];
  const out: RawPolymarketSimplexEvent[] = [];

  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const rec = item as Record<string, unknown>;
    if (rec.negRisk !== true) continue;
    const eventId = typeof rec.id === 'string' || typeof rec.id === 'number' ? String(rec.id) : '';
    const title = typeof rec.title === 'string' ? rec.title.trim() : '';
    const rawMarkets = Array.isArray(rec.markets) ? rec.markets : [];
    if (!eventId || !title || rawMarkets.length < 3) continue;

    const activeOutcomes: RawPolymarketSimplexEvent['outcomes'] = [];
    let placeholderSkippedCount = 0;
    for (const mItem of rawMarkets) {
      if (!mItem || typeof mItem !== 'object') continue;
      const m = mItem as Record<string, unknown>;
      if (m.active === false || m.closed === true || m.acceptingOrders === false) continue;
      const tokenIds = parseJsonStringArray(m.clobTokenIds);
      if (tokenIds.length < 1) continue;
      const prices = parseJsonStringArray(m.outcomePrices).map((s) => Number(s));
      const yesProb = Number.isFinite(prices[0]) ? prices[0] : 0;
      const feeSchedule =
        m.feeSchedule && typeof m.feeSchedule === 'object'
          ? (m.feeSchedule as Record<string, unknown>)
          : null;
      const rawLabel =
        typeof m.groupItemTitle === 'string' && m.groupItemTitle.trim()
          ? m.groupItemTitle.trim()
          : typeof m.question === 'string' && m.question.trim()
            ? m.question.trim().slice(0, 48)
            : '';

      if (isNegRiskPlaceholderOutcome(rawLabel)) {
        placeholderSkippedCount += 1;
        continue;
      }

      activeOutcomes.push({
        marketId: typeof m.id === 'string' || typeof m.id === 'number' ? String(m.id) : tokenIds[0],
        label: rawLabel,
        yesTokenId: tokenIds[0],
        noTokenId: tokenIds[1] ?? null,
        yesProb,
        feeScheduleRate: feeSchedule ? parseFinite(feeSchedule.rate) : null,
        feesEnabledHint: typeof m.feesEnabled === 'boolean' ? m.feesEnabled : null,
      });
    }

    // Strict 3..12 active outcomes window for complete-simplex audit
    if (activeOutcomes.length < 3 || activeOutcomes.length > 12) continue;

    const volume24hUsd =
      parseFinite(rec.volume24hr) ?? parseFinite(rec.volume) ?? 0;
    const description = typeof rec.description === 'string' ? rec.description : '';
    const endDate =
      typeof rec.endDate === 'string' && rec.endDate.trim()
        ? rec.endDate.trim()
        : typeof rec.endDateIso === 'string' && rec.endDateIso.trim()
          ? rec.endDateIso.trim()
          : null;
    out.push({
      eventId,
      title,
      description,
      category: classifyShadowCategory(title),
      volume24hUsd,
      endDate,
      placeholderSkippedCount,
      outcomes: activeOutcomes,
    });
  }

  out.sort((a, b) => {
    const aMacro = a.category === 'sports' ? 0 : 1;
    const bMacro = b.category === 'sports' ? 0 : 1;
    if (aMacro !== bMacro) return bMacro - aMacro;
    return b.volume24hUsd - a.volume24hUsd;
  });
  return out;
}

function parseKalshiCandidateMarkets(marketsRaw: unknown, eventsRaw: unknown): RawKalshiMarket[] {
  const flat: Record<string, unknown>[] = [];
  if (marketsRaw && typeof marketsRaw === 'object') {
    const arr = (marketsRaw as Record<string, unknown>).markets;
    if (Array.isArray(arr)) {
      for (const m of arr) {
        if (m && typeof m === 'object') flat.push(m as Record<string, unknown>);
      }
    }
  } else if (Array.isArray(marketsRaw)) {
    for (const m of marketsRaw) {
      if (m && typeof m === 'object') flat.push(m as Record<string, unknown>);
    }
  }

  if (eventsRaw && typeof eventsRaw === 'object') {
    const evArr = (eventsRaw as Record<string, unknown>).events;
    if (Array.isArray(evArr)) {
      for (const ev of evArr) {
        if (!ev || typeof ev !== 'object') continue;
        const nested = (ev as Record<string, unknown>).markets;
        if (Array.isArray(nested)) {
          for (const m of nested) {
            if (m && typeof m === 'object') flat.push(m as Record<string, unknown>);
          }
        }
      }
    }
  }

  const dedup = new Map<string, RawKalshiMarket>();
  for (const rec of flat) {
    const ticker = typeof rec.ticker === 'string' ? rec.ticker.trim() : '';
    if (!ticker || ticker.startsWith('KXMVECROSSCATEGORY')) continue;
    if (dedup.has(ticker)) continue;

    const title =
      typeof rec.title === 'string' && rec.title.trim()
        ? rec.title.trim()
        : typeof rec.yes_sub_title === 'string'
          ? rec.yes_sub_title.trim()
          : ticker;
    const rulesPrimary = typeof rec.rules_primary === 'string' ? rec.rules_primary : '';
    const rulesSecondary = typeof rec.rules_secondary === 'string' ? rec.rules_secondary : '';

    const volume24hUsd =
      parseFinite(rec.volume_24h_fp) ??
      parseFinite(rec.volume_24h) ??
      parseFinite(rec.volume_fp) ??
      parseFinite(rec.volume) ??
      0;
    const openInterestUsd =
      parseFinite(rec.open_interest_fp) ?? parseFinite(rec.open_interest) ?? 0;

    const yesBid = parseFinite(rec.yes_bid_dollars) ?? parseFinite(rec.yes_bid) ?? 0;
    const noBid = parseFinite(rec.no_bid_dollars) ?? parseFinite(rec.no_bid) ?? 0;
    const yesAsk = parseFinite(rec.yes_ask_dollars) ?? parseFinite(rec.yes_ask) ?? 0;
    const hasTwoSidedQuote = yesBid > 0 && (noBid > 0 || (yesAsk > 0 && yesAsk < 1));
    const endDate =
      typeof rec.expected_expiration_time === 'string' && rec.expected_expiration_time.trim()
        ? rec.expected_expiration_time.trim()
        : typeof rec.close_time === 'string' && rec.close_time.trim()
          ? rec.close_time.trim()
          : typeof rec.expiration_time === 'string' && rec.expiration_time.trim()
            ? rec.expiration_time.trim()
            : null;

    dedup.set(ticker, {
      ticker,
      title,
      rulesText: `${rulesPrimary} ${rulesSecondary}`.trim(),
      category: classifyShadowCategory(`${title} ${ticker}`),
      volume24hUsd,
      openInterestUsd,
      endDate,
      hasTwoSidedQuote,
    });
  }

  const out = [...dedup.values()];
  // Prefer liquid non-parlay markets with volume_24h_fp > 0 and two-sided quotes,
  // falling back cleanly to highest volume/open-interest open markets.
  out.sort((a, b) => {
    const aActive = a.volume24hUsd > 0 && a.hasTwoSidedQuote ? 2 : a.volume24hUsd > 0 ? 1 : 0;
    const bActive = b.volume24hUsd > 0 && b.hasTwoSidedQuote ? 2 : b.volume24hUsd > 0 ? 1 : 0;
    if (aActive !== bActive) return bActive - aActive;
    if (b.volume24hUsd !== a.volume24hUsd) return b.volume24hUsd - a.volume24hUsd;
    return b.openInterestUsd - a.openInterestUsd;
  });

  return out;
}

function buildFallbackPolymarketOpportunities(clipUsd: number): ShadowOpportunity[] {
  // Deterministic offline fallback fixtures when Polymarket live endpoints are unreachable.
  // Explicitly flagged with venues.polymarket.live = false.
  const feeEaten = auditShadowMarket({
    id: 'fallback-pm-fed-jan',
    venue: 'polymarket',
    structure: 'BINARY_COMPLETENESS',
    marketId: 'fallback-pm-fed-jan',
    question: 'Will the FOMC cut rates by 25 bps at the upcoming meeting?',
    rulesText:
      'Resolves YES if official Federal Reserve FOMC statement cuts target range by 25 bps by 2:00 PM ET; void if meeting cancelled.',
    category: 'econ',
    volume24hUsd: 412_500,
    clipUsd,
    legs: [
      {
        outcomeLabel: 'YES',
        tokenId: 'fallback-pm-yes-1',
        book: buildNormalizedBook(
          [{ price: 0.47, size: 1200 }, { price: 0.46, size: 2500 }],
          [{ price: 0.495, size: 1500 }, { price: 0.505, size: 3000 }]
        ),
        feeRate: 0.05,
        baseFeeEnabled: true,
      },
      {
        outcomeLabel: 'NO',
        tokenId: 'fallback-pm-no-1',
        book: buildNormalizedBook(
          [{ price: 0.49, size: 1200 }, { price: 0.48, size: 2500 }],
          [{ price: 0.50, size: 1500 }, { price: 0.51, size: 3000 }]
        ),
        feeRate: 0.05,
        baseFeeEnabled: true,
      },
    ],
  });

  const simplexCoherent = auditShadowMarket({
    id: 'fallback-pm-simplex-fomc',
    venue: 'polymarket',
    structure: 'MULTI_OUTCOME_SIMPLEX',
    marketId: 'fallback-pm-simplex-fomc',
    question: 'Fed Rate Decision Multi-Outcome Simplex (4 outcomes)',
    rulesText:
      'Mutually exclusive neg-risk outcomes settled by official Federal Reserve FOMC release at 2:00 PM ET; void if postponed.',
    category: 'econ',
    volume24hUsd: 785_000,
    clipUsd,
    legs: [
      {
        outcomeLabel: 'Cut 50+ bps',
        tokenId: 'fallback-pm-sx-1',
        book: buildNormalizedBook(
          [{ price: 0.04, size: 3000 }],
          [{ price: 0.05, size: 3000 }, { price: 0.06, size: 4000 }]
        ),
        feeRate: 0.01,
        baseFeeEnabled: true,
      },
      {
        outcomeLabel: 'Cut 25 bps',
        tokenId: 'fallback-pm-sx-2',
        book: buildNormalizedBook(
          [{ price: 0.28, size: 3000 }],
          [{ price: 0.29, size: 3000 }, { price: 0.30, size: 4000 }]
        ),
        feeRate: 0.01,
        baseFeeEnabled: true,
      },
      {
        outcomeLabel: 'No Change',
        tokenId: 'fallback-pm-sx-3',
        book: buildNormalizedBook(
          [{ price: 0.61, size: 3000 }],
          [{ price: 0.62, size: 3000 }, { price: 0.63, size: 4000 }]
        ),
        feeRate: 0.01,
        baseFeeEnabled: true,
      },
      {
        outcomeLabel: 'Hike 25+ bps',
        tokenId: 'fallback-pm-sx-4',
        book: buildNormalizedBook(
          [{ price: 0.05, size: 3000 }],
          [{ price: 0.06, size: 3000 }, { price: 0.07, size: 4000 }]
        ),
        feeRate: 0.01,
        baseFeeEnabled: true,
      },
      {
        outcomeLabel: 'Other',
        tokenId: 'fallback-pm-sx-placeholder',
        book: buildNormalizedBook(
          [{ price: 0.005, size: 100 }],
          [{ price: 0.02, size: 100 }]
        ),
        feeRate: 0.01,
        baseFeeEnabled: true,
      },
    ],
  });

  return [feeEaten, simplexCoherent];
}

function buildFallbackKalshiOpportunities(clipUsd: number): ShadowOpportunity[] {
  // Deterministic offline fallback fixture using exact Kalshi binary duality.
  // Explicitly flagged with venues.kalshi.live = false.
  const parsed = parseKalshiOrderBook({
    orderbook_fp: {
      yes_dollars: [
        ['0.4100', '1800.00'],
        ['0.4200', '900.00'],
      ],
      no_dollars: [
        ['0.5500', '1800.00'],
        ['0.5600', '900.00'],
      ],
    },
  });

  return [
    auditShadowMarket({
      id: 'fallback-kalshi-cpi',
      venue: 'kalshi',
      structure: 'BINARY_COMPLETENESS',
      marketId: 'FALLBACK-KXCPI-CORE',
      question: 'Will US Core CPI YoY exceed 2.8% as officially announced before 8:30 AM ET?',
      rulesText: 'Settled on preliminary official BLS release; subject to dispute rules.',
      category: 'econ',
      volume24hUsd: 88_400,
      clipUsd,
      legs: [
        {
          outcomeLabel: 'YES',
          tokenId: 'FALLBACK-KXCPI-CORE-YES',
          book: parsed.yesBook,
          feeRate: 0.07,
          baseFeeEnabled: true,
        },
        {
          outcomeLabel: 'NO',
          tokenId: 'FALLBACK-KXCPI-CORE-NO',
          book: parsed.noBook,
          feeRate: 0.07,
          baseFeeEnabled: true,
        },
      ],
    }),
  ];
}

function summarizeOpportunities(
  opportunities: ReadonlyArray<ShadowOpportunity>
): ShadowLedgerSummary {
  const scannedMarkets = opportunities.length;
  const binaryMarketsScanned = opportunities.filter((o) => o.structure === 'BINARY_COMPLETENESS').length;
  const simplexEventsScanned = opportunities.filter((o) => o.structure === 'MULTI_OUTCOME_SIMPLEX').length;

  const bestGrossMidEdgeBps =
    scannedMarkets > 0
      ? roundNum(Math.max(...opportunities.map((o) => o.grossMidEdgeBps)), 2)
      : 0;
  const avgGrossMidEdgeBps =
    scannedMarkets > 0
      ? roundNum(
          opportunities.reduce((sum, o) => sum + o.grossMidEdgeBps, 0) / scannedMarkets,
          2
        )
      : 0;
  const bestExecutableNetEdgeBps =
    scannedMarkets > 0
      ? roundNum(Math.max(...opportunities.map((o) => o.netEdgeBpsAfterLegHaircut)), 2)
      : 0;

  const executableCount = opportunities.filter((o) => o.verdict === 'NET_EDGE_EXECUTABLE').length;
  const feeEatenCount = opportunities.filter((o) => o.verdict === 'FEE_EATEN_ILLUSION').length;
  const thinDepthCount = opportunities.filter((o) => o.verdict === 'THIN_DEPTH').length;
  const basisTrapsFlagged = opportunities.filter((o) => o.verdict === 'BASIS_RISK_TRAP').length;
  const highWordingRiskCount = opportunities.filter((o) => o.wordingRisk === 'HIGH_BASIS_RISK').length;
  const coherentCount = opportunities.filter((o) => o.verdict === 'NO_ARB_COHERENT').length;
  const totalDepthScannedUsd = roundNum(
    opportunities.reduce(
      (sum, o) => sum + o.legs.reduce((lSum, leg) => lSum + leg.depthAvailableUsd, 0),
      0
    ),
    2
  );
  const totalDocFormulaFeesUsd = roundNum(
    opportunities.reduce((sum, o) => sum + o.docFormulaFeesUsd, 0),
    4
  );
  const totalOnChainFeePenaltyUsd = roundNum(
    opportunities.reduce((sum, o) => sum + o.onChainFeePenaltyUsd, 0),
    4
  );
  const negRiskPlaceholdersSkipped = opportunities.reduce(
    (sum, o) => sum + o.negRiskPlaceholderSkippedCount,
    0
  );
  const staleSkewCount = opportunities.filter((o) => o.staleSkewFlag).length;
  const maxCrossVenueSkewMs =
    scannedMarkets > 0
      ? roundNum(Math.max(...opportunities.map((o) => o.crossVenueSkewMs)), 1)
      : 0;

  return {
    scannedMarkets,
    binaryMarketsScanned,
    simplexEventsScanned,
    bestGrossMidEdgeBps,
    avgGrossMidEdgeBps,
    bestExecutableNetEdgeBps,
    executableCount,
    feeEatenCount,
    thinDepthCount,
    basisTrapsFlagged,
    highWordingRiskCount,
    coherentCount,
    totalDepthScannedUsd,
    totalDocFormulaFeesUsd,
    totalOnChainFeePenaltyUsd,
    onChainFeePenaltyUsd: totalOnChainFeePenaltyUsd,
    negRiskPlaceholdersSkipped,
    staleSkewCount,
    maxCrossVenueSkewMs,
  };
}

export async function runPolytopeShadowScan(
  options: ShadowLedgerScanOptions = {}
): Promise<ShadowLedgerReport> {
  const clipUsd = clampShadowClipUsd(options.clipUsd);
  const timeoutMs = Math.max(500, Math.min(8000, options.timeoutMs ?? SHADOW_VENUE_TIMEOUT_MS));
  const fetchImpl = options.fetchImpl ?? fetch;
  const maxPolymarketBinary = Math.max(1, Math.min(8, options.maxPolymarketBinary ?? 4));
  const maxPolymarketSimplex = Math.max(0, Math.min(3, options.maxPolymarketSimplex ?? 2));
  const maxKalshiMarkets = Math.max(1, Math.min(8, options.maxKalshiMarkets ?? 4));

  const pmStatus: ShadowVenueStatus = {
    live: false,
    marketsFetched: 0,
    booksFetched: 0,
    simplexEventsScanned: 0,
    latencyMs: 0,
    feeModel:
      'Conservative max(doc C*r*p*(1-p), on-chain BUY C*r*min(p,1-p) [py-clob-client#326]); base_fee > 0 & Gamma feesEnabled flag, maker = $0',
  };
  const kalshiStatus: ShadowVenueStatus = {
    live: false,
    marketsFetched: 0,
    booksFetched: 0,
    simplexEventsScanned: 0,
    latencyMs: 0,
    feeModel: 'Exact taker: ceil_centicent(0.07 * C * P * (1 - P)) [peaks $0.0175 @ P=0.50, maker = $0]',
  };

  let opportunities: ShadowOpportunity[] = [];
  let source: ShadowLedgerPayload['source'] = 'deterministic_offline_fallback';
  let reportCrossVenueSkewMs = 0;

  if (Array.isArray(options.marketOverrides) && options.marketOverrides.length > 0) {
    source = 'custom_override';
    opportunities = options.marketOverrides.slice(0, 20).map((ov) =>
      auditShadowMarket({
        id: ov.id,
        venue: ov.venue,
        structure:
          ov.structure ?? (ov.legs.length > 2 ? 'MULTI_OUTCOME_SIMPLEX' : 'BINARY_COMPLETENESS'),
        marketId: ov.marketId,
        question: ov.question,
        rulesText: ov.rulesText ?? '',
        category: ov.category ?? classifyShadowCategory(ov.question),
        volume24hUsd: ov.volume24hUsd ?? 0,
        clipUsd,
        endDate: ov.endDate ?? null,
        crossVenueSkewMs: ov.crossVenueSkewMs ?? 0,
        legs: ov.legs.map((l) => ({
          outcomeLabel: l.outcomeLabel,
          tokenId: l.tokenId,
          book: buildNormalizedBook(l.bids, l.asks),
          noBook: Array.isArray(l.noBids) ? buildNormalizedBook(l.noBids, []) : undefined,
          feeRate:
            ov.venue === 'polymarket'
              ? resolvePolymarketFeeRate(
                  ov.category ?? classifyShadowCategory(ov.question),
                  l.feeRate,
                  l.baseFeeEnabled
                )
              : 0.07,
          baseFeeEnabled: l.baseFeeEnabled ?? true,
        })),
      })
    );
    reportCrossVenueSkewMs =
      opportunities.length > 0
        ? roundNum(Math.max(...opportunities.map((o) => o.crossVenueSkewMs)), 1)
        : 0;
  } else if (!options.forceFallback) {
    const pmStart = Date.now();
    const kalshiStart = Date.now();

    const [pmMarketsResp, pmEventsResp, kalshiMarketsResp, kalshiEventsResp] = await Promise.all([
      fetchPublicJson(POLYMARKET_SHADOW_MARKETS_URL, timeoutMs, fetchImpl),
      fetchPublicJson(POLYMARKET_SHADOW_EVENTS_URL, timeoutMs, fetchImpl),
      fetchPublicJson(KALSHI_SHADOW_MARKETS_URL, timeoutMs, fetchImpl),
      fetchPublicJson(KALSHI_SHADOW_EVENTS_URL, timeoutMs, fetchImpl),
    ]);

    const pmCandidates = pmMarketsResp.ok ? parsePolymarketGammaMarkets(pmMarketsResp.data) : [];
    const pmEvents = pmEventsResp.ok ? parsePolymarketNegRiskEvents(pmEventsResp.data) : [];
    pmStatus.marketsFetched = pmCandidates.length;
    if (!pmMarketsResp.ok && !pmEventsResp.ok) {
      pmStatus.error = pmMarketsResp.error ?? pmEventsResp.error ?? 'Polymarket fetch failed';
    }

    const kalshiCandidates = parseKalshiCandidateMarkets(
      kalshiMarketsResp.ok ? kalshiMarketsResp.data : null,
      kalshiEventsResp.ok ? kalshiEventsResp.data : null
    );
    kalshiStatus.marketsFetched = kalshiCandidates.length;
    if (!kalshiMarketsResp.ok && !kalshiEventsResp.ok) {
      kalshiStatus.error =
        kalshiMarketsResp.error ?? kalshiEventsResp.error ?? 'Kalshi fetch failed';
    }

    // Phase 2: parallel L2 order-book + fee-rate fetches across top liquid markets
    const selectedPmBinary = pmCandidates.slice(0, maxPolymarketBinary);
    const selectedPmSimplex = pmEvents.slice(0, maxPolymarketSimplex);
    const selectedKalshi = kalshiCandidates.slice(0, maxKalshiMarkets);

    let pmDoneMs = pmStart;
    let kalshiDoneMs = kalshiStart;

    const [pmBinaryResults, pmSimplexResults, kalshiResults] = await Promise.all([
      Promise.all(
        selectedPmBinary.map(async (m): Promise<ShadowOpportunity | null> => {
          const [yesBookResp, noBookResp, feeResp] = await Promise.all([
            fetchPublicJson(
              `${POLYMARKET_CLOB_BOOK_URL}?token_id=${encodeURIComponent(m.yesTokenId)}`,
              timeoutMs,
              fetchImpl
            ),
            fetchPublicJson(
              `${POLYMARKET_CLOB_BOOK_URL}?token_id=${encodeURIComponent(m.noTokenId)}`,
              timeoutMs,
              fetchImpl
            ),
            fetchPublicJson(
              `${POLYMARKET_CLOB_FEE_RATE_URL}?token_id=${encodeURIComponent(m.yesTokenId)}`,
              timeoutMs,
              fetchImpl
            ),
          ]);
          pmDoneMs = Math.max(pmDoneMs, Date.now());

          if (!yesBookResp.ok || !noBookResp.ok) return null;
          const yesBook = parsePolymarketOrderBook(yesBookResp.data);
          const noBook = parsePolymarketOrderBook(noBookResp.data);
          if (yesBook.asks.length === 0 && noBook.asks.length === 0) return null;

          pmStatus.booksFetched += 2;
          const feeFlag = feeResp.ok
            ? parsePolymarketBaseFeeFlag(feeResp.data)
            : { baseFeeRaw: m.feesEnabledHint === false ? 0 : 1000, feesEnabled: m.feesEnabledHint !== false };
          const effectiveFeesEnabled =
            m.feesEnabledHint === false ? false : feeFlag.feesEnabled;
          const feeRate = resolvePolymarketFeeRate(
            m.category,
            m.feeScheduleRate,
            effectiveFeesEnabled
          );
          const legSkewMs = Math.abs(yesBookResp.latencyMs - noBookResp.latencyMs);

          return auditShadowMarket({
            id: `pm-bin-${m.id}`,
            venue: 'polymarket',
            structure: 'BINARY_COMPLETENESS',
            marketId: m.id,
            question: m.question,
            rulesText: m.description,
            category: m.category,
            volume24hUsd: m.volume24hUsd,
            clipUsd,
            endDate: m.endDate,
            crossVenueSkewMs: legSkewMs,
            legs: [
              {
                outcomeLabel: m.outcomeLabels[0],
                tokenId: m.yesTokenId,
                book: yesBook,
                feeRate,
                baseFeeEnabled: effectiveFeesEnabled,
              },
              {
                outcomeLabel: m.outcomeLabels[1],
                tokenId: m.noTokenId,
                book: noBook,
                feeRate,
                baseFeeEnabled: effectiveFeesEnabled,
              },
            ],
          });
        })
      ),

      Promise.all(
        selectedPmSimplex.map(async (ev): Promise<ShadowOpportunity | null> => {
          const firstToken = ev.outcomes[0]?.yesTokenId;
          const [feeResp, ...bookResps] = await Promise.all([
            firstToken
              ? fetchPublicJson(
                  `${POLYMARKET_CLOB_FEE_RATE_URL}?token_id=${encodeURIComponent(firstToken)}`,
                  timeoutMs,
                  fetchImpl
                )
              : Promise.resolve({ ok: false, data: null, latencyMs: 0 }),
            ...ev.outcomes.map((o) =>
              fetchPublicJson(
                `${POLYMARKET_CLOB_BOOK_URL}?token_id=${encodeURIComponent(o.yesTokenId)}`,
                timeoutMs,
                fetchImpl
              )
            ),
          ]);
          pmDoneMs = Math.max(pmDoneMs, Date.now());

          if (bookResps.some((r) => !r.ok)) return null;
          const feeFlag = feeResp.ok
            ? parsePolymarketBaseFeeFlag(feeResp.data)
            : { baseFeeRaw: 1000, feesEnabled: true };

          const legs: LegAuditSpec[] = [];
          const latencies: number[] = [];
          for (let i = 0; i < ev.outcomes.length; i++) {
            const outcome = ev.outcomes[i];
            const book = parsePolymarketOrderBook(bookResps[i].data);
            latencies.push(bookResps[i].latencyMs);
            pmStatus.booksFetched += 1;
            const enabled =
              outcome.feesEnabledHint !== null ? outcome.feesEnabledHint && feeFlag.feesEnabled : feeFlag.feesEnabled;
            const feeRate = resolvePolymarketFeeRate(ev.category, outcome.feeScheduleRate, enabled);
            legs.push({
              outcomeLabel: outcome.label,
              tokenId: outcome.yesTokenId,
              book,
              feeRate,
              baseFeeEnabled: enabled,
            });
          }

          const legSkewMs =
            latencies.length > 1 ? Math.max(...latencies) - Math.min(...latencies) : 0;

          pmStatus.simplexEventsScanned += 1;
          return auditShadowMarket({
            id: `pm-simplex-${ev.eventId}`,
            venue: 'polymarket',
            structure: 'MULTI_OUTCOME_SIMPLEX',
            marketId: ev.eventId,
            question: `${ev.title} (${legs.length}-outcome neg-risk simplex)`,
            rulesText: ev.description,
            category: ev.category,
            volume24hUsd: ev.volume24hUsd,
            clipUsd,
            endDate: ev.endDate,
            crossVenueSkewMs: legSkewMs,
            negRiskPlaceholderSkippedCount: ev.placeholderSkippedCount,
            legs,
          });
        })
      ),

      Promise.all(
        selectedKalshi.map(async (m): Promise<ShadowOpportunity | null> => {
          const obResp = await fetchPublicJson(
            `${KALSHI_SHADOW_ORDERBOOK_BASE}/${encodeURIComponent(m.ticker)}/orderbook`,
            timeoutMs,
            fetchImpl
          );
          kalshiDoneMs = Math.max(kalshiDoneMs, Date.now());
          if (!obResp.ok) return null;
          const parsed = parseKalshiOrderBook(obResp.data);
          if (
            parsed.yesBook.asks.length === 0 &&
            parsed.noBook.asks.length === 0 &&
            parsed.yesBook.bids.length === 0 &&
            parsed.noBook.bids.length === 0
          ) {
            return null;
          }
          kalshiStatus.booksFetched += 1;
          return auditShadowMarket({
            id: `kalshi-${m.ticker}`,
            venue: 'kalshi',
            structure: 'BINARY_COMPLETENESS',
            marketId: m.ticker,
            question: m.title,
            rulesText: m.rulesText,
            category: m.category,
            volume24hUsd: m.volume24hUsd,
            clipUsd,
            endDate: m.endDate,
            crossVenueSkewMs: 0,
            legs: [
              {
                outcomeLabel: 'YES',
                tokenId: `${m.ticker}-YES`,
                book: parsed.yesBook,
                feeRate: 0.07,
                baseFeeEnabled: true,
              },
              {
                outcomeLabel: 'NO',
                tokenId: `${m.ticker}-NO`,
                book: parsed.noBook,
                feeRate: 0.07,
                baseFeeEnabled: true,
              },
            ],
          });
        })
      ),
    ]);

    pmStatus.latencyMs = Math.max(0, pmDoneMs - pmStart);
    kalshiStatus.latencyMs = Math.max(0, kalshiDoneMs - kalshiStart);

    const livePm = [
      ...pmBinaryResults.filter((x): x is ShadowOpportunity => x !== null),
      ...pmSimplexResults.filter((x): x is ShadowOpportunity => x !== null),
    ];
    const liveKalshi = kalshiResults.filter((x): x is ShadowOpportunity => x !== null);

    pmStatus.live = livePm.length > 0;
    kalshiStatus.live = liveKalshi.length > 0;

    if (pmStatus.live && kalshiStatus.live) {
      reportCrossVenueSkewMs = roundNum(Math.abs(pmDoneMs - kalshiDoneMs), 1);
    } else {
      reportCrossVenueSkewMs = 0;
    }

    if (!pmStatus.live) {
      pmStatus.error = pmStatus.error ?? 'No live Polymarket L2 books available; using deterministic fallback';
    }
    if (!kalshiStatus.live) {
      kalshiStatus.error =
        kalshiStatus.error ?? 'No live Kalshi L2 orderbooks available; using deterministic fallback';
    }

    const finalPm = pmStatus.live ? livePm : buildFallbackPolymarketOpportunities(clipUsd);
    const finalKalshi = kalshiStatus.live ? liveKalshi : buildFallbackKalshiOpportunities(clipUsd);
    opportunities = [...finalPm, ...finalKalshi].map((opp) => {
      const effectiveSkew = roundNum(Math.max(opp.crossVenueSkewMs, reportCrossVenueSkewMs), 1);
      return {
        ...opp,
        crossVenueSkewMs: effectiveSkew,
        staleSkewFlag: effectiveSkew > CROSS_VENUE_STALE_SKEW_MS,
      };
    });

    if (pmStatus.live && kalshiStatus.live) {
      source = 'live_clob_l2';
    } else if (pmStatus.live || kalshiStatus.live) {
      source = 'partial_live_fallback';
    } else {
      source = 'deterministic_offline_fallback';
    }
  } else {
    pmStatus.error = 'Forced deterministic offline fallback';
    kalshiStatus.error = 'Forced deterministic offline fallback';
    opportunities = [
      ...buildFallbackPolymarketOpportunities(clipUsd),
      ...buildFallbackKalshiOpportunities(clipUsd),
    ];
    source = 'deterministic_offline_fallback';
  }

  // Sort opportunities: NET_EDGE_EXECUTABLE first, then BASIS_RISK_TRAP / FEE_EATEN_ILLUSION,
  // then highest netEdgeBpsAfterLegHaircut
  const verdictRank: Record<ShadowVerdict, number> = {
    NET_EDGE_EXECUTABLE: 5,
    BASIS_RISK_TRAP: 4,
    FEE_EATEN_ILLUSION: 3,
    THIN_DEPTH: 2,
    NO_ARB_COHERENT: 1,
  };
  opportunities.sort((a, b) => {
    const rankDiff = verdictRank[b.verdict] - verdictRank[a.verdict];
    if (rankDiff !== 0) return rankDiff;
    return b.netEdgeBpsAfterLegHaircut - a.netEdgeBpsAfterLegHaircut;
  });

  const summary = summarizeOpportunities(opportunities);
  const finalCrossVenueSkewMs = roundNum(
    Math.max(reportCrossVenueSkewMs, summary.maxCrossVenueSkewMs),
    1
  );

  const payload: ShadowLedgerPayload = {
    engine: 'frontier-alpha-polytope-shadow-l2-v2',
    schemaVersion: '2.0',
    dryRun: true,
    ordersPlaced: 0,
    capitalRiskedUsd: 0,
    paperTradingOnly: true,
    provesByteCommitmentOnly: true,
    source,
    asOfUtc: new Date().toISOString(),
    clipUsd,
    crossVenueSkewMs: finalCrossVenueSkewMs,
    staleSkewFlag: finalCrossVenueSkewMs > CROSS_VENUE_STALE_SKEW_MS,
    statisticalPower: { ...SHADOW_STATISTICAL_POWER },
    compliancePerimeter: { ...SHADOW_COMPLIANCE_PERIMETER },
    venues: {
      polymarket: pmStatus,
      kalshi: kalshiStatus,
    },
    summary,
    opportunities,
    methodologyNotes: {
      polymarketSortRule: 'Polymarket /book bids explicitly sorted DESC and asks explicitly sorted ASC before walking.',
      polymarketFeeRule: 'Polymarket base_fee=1000 treated as binary enabled flag (not 10%); doc quadratic taker fee = shares * rate * p * (1 - p) rounded to 5 decimals; maker = $0.',
      polymarketOnChainBuyFeeRule: 'On-chain CalculatorHelper.sol BUY fee discrepancy (Polymarket/py-clob-client#326): (feeRateBps * min(p, 1 - p) * tokens) / (p * BPS_DIVISOR) in shares = C * r * (1 - p) USD for p >= 0.50; conservative higher fee drives takerFeesUsd and executableNetEdgeBps.',
      negRiskAsymmetryNote: 'Multi-outcome NegRiskAdapter supports atomic NO -> YES + collateral conversion (bid(N_S) - ask(Y_comp) - (|S| - 1) - fees); YES -> NO is unsupported natively (arXiv:2608.00666). Unnamed placeholder legs ("Other", "Field", "Unnamed") are skipped.',
      binaryLotteryKellyNote: 'Exact binary lottery Kelly f* = max(0, (q*g - (1-q)*L) / (g*L)), break-even q_BE = L / (g + L), capped at 5% (<=90d) or 2% (>90d) with 60%-utilization lockup turnover ROI.',
      ruleBasisParserCitation: '5-field automated rule-basis parser (sourceAgency, cutoffTimestampUtc, triggerPredicate, voidSplitClause, outcomeSetHash) per arXiv:2601.01706; cross-venue skew > 250ms sets staleSkewFlag.',
      kalshiDualityRule: 'Kalshi orderbook_fp binary duality: yes_asks derived from no_dollars bids at (1 - p_no); no_asks derived from yes_dollars bids at (1 - p_yes).',
      kalshiFeeRule: 'Kalshi taker fee = ceil_centicent(0.07 * C * P * (1 - P)), peaking at $0.0175/contract at P = 0.50; maker = $0.',
      basisRiskCitation: 'Cross-venue oracle/timing wording disparities require >= 1500 bps buffer per arXiv:2508.03474.',
      bregmanProjectionNote: 'Closed-form Bregman I-divergence + KL distance from top-of-book distribution to simplex coherence vertex (zero external solver deps).',
    },
  };

  const seal = issuePreCommitSeal('shadow_ledger_snapshot', payload);
  return {
    ...payload,
    seal,
  };
}
