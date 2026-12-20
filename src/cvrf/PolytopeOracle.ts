/**
 * FRONTIER ALPHA - POLYTOPE-ORACLE Cross-Event Logical Coherence & Dry-Run Arbitrage Engine
 *
 * Fetches read-only live public prediction market quotes from Polymarket Gamma
 * and Kalshi public trade APIs (3.5s AbortSignal timeout per venue, zero auth),
 * maps liquid macro/AI/rates/energy/tech markets into a 6-node directed
 * Frechet-Boole constraint polytope (IMPLIES, MUTEX, CONJUNCTION), repairs all
 * coherence violations onto the coherent polytope (violationsAfter = 0),
 * emits strictly dryRun=true fractional-Kelly (0.25x, max 0.20/node) R0=0
 * crowding-quarantined hedge legs, and signs the pre-commit forecast payload
 * with an Ed25519 ForensicSeal receipt.
 */

import { forensicSeal, type SealedReceipt } from '../forensics/ForensicSeal.js';

export const POLYMARKET_GAMMA_URL =
  'https://gamma-api.polymarket.com/markets?active=true&closed=false&limit=40&order=volume24hr&ascending=false';
export const KALSHI_MARKETS_URL =
  'https://api.elections.kalshi.com/trade-api/v2/markets?status=open&limit=40';

export const VENUE_TIMEOUT_MS = 3500;
export const DEFAULT_KELLY_FRACTION = 0.25;
export const DEFAULT_MAX_SINGLE_WEIGHT = 0.2;
export const DEFAULT_MAX_GROSS_EXPOSURE = 0.8;
export const DEFAULT_MIN_EDGE_PROB = 0.02;
export const DEFAULT_CROWDING_JACCARD_CAP = 0.4;

export type PolytopeVenueName = 'polymarket' | 'kalshi';
export type PolytopeRelation = 'IMPLIES' | 'MUTEX' | 'CONJUNCTION';
export type PolytopeViolationType =
  | 'IMPLICATION_VIOLATION'
  | 'MUTEX_VIOLATION'
  | 'FRECHET_UPPER_VIOLATION'
  | 'FRECHET_LOWER_VIOLATION';

export interface PreCommitSealReceipt extends SealedReceipt {
  receiptId: string;
  payloadHash: string;
  sealedAt: string;
  pqcReservedAlg: 'ML-DSA-65';
}

export interface VenueFetchStatus {
  live: boolean;
  count: number;
  pricedCount: number;
  macroCount: number;
  latencyMs: number;
  error?: string;
}

export interface LivePredictionMarketQuote {
  venue: PolytopeVenueName;
  marketId: string;
  question: string;
  yesProb: number;
  volume24hUsd: number;
  liquidityUsd: number;
  category: 'rates' | 'macro' | 'energy' | 'ai_tech' | 'other';
  endDate: string | null;
}

export interface PolytopeNodeSpec {
  id: string;
  ticker: 'VRT' | 'FIX' | 'BE' | 'GLD' | 'SHY' | 'XLU';
  label: string;
  cluster: string;
  defaultMarketProb: number;
  defaultCalibratedProb: number;
  direction: 1 | -1;
  factorTags: string[];
}

export interface PolytopeNode {
  id: string;
  ticker: 'VRT' | 'FIX' | 'BE' | 'GLD' | 'SHY' | 'XLU';
  label: string;
  cluster: string;
  marketProb: number;
  calibratedProb: number;
  coherentProb: number;
  edgeProb: number;
  direction: 1 | -1;
  factorTags: string[];
  quoteSource: PolytopeVenueName | 'benchmark_anchor';
  matchedMarket: {
    venue: PolytopeVenueName;
    marketId: string;
    question: string;
    yesProb: number;
    volume24hUsd: number;
  } | null;
}

export interface PolytopeConstraint {
  id: string;
  relation: PolytopeRelation;
  sourceId: string;
  targetId: string;
  auxSourceId: string | null;
  coupling: number;
  label: string;
  rationale: string;
}

export interface PolytopeViolation {
  constraintId: string;
  violationType: PolytopeViolationType;
  relation: PolytopeRelation;
  sourceId: string;
  targetId: string;
  marketLhs: number;
  marketRhs: number;
  magnitude: number;
  edgeBps: number;
  description: string;
}

export interface PolytopeHedgeLeg {
  eventId: string;
  ticker: string;
  cluster: string;
  action: 'INCREASE_LONG' | 'INCREASE_HEDGE' | 'QUARANTINED_CROWDING' | 'HOLD';
  marketProb: number;
  calibratedProb: number;
  coherentProb: number;
  edgeProb: number;
  kellyRaw: number;
  deltaWeight: number;
  deltaUsd: number;
  quarantined: boolean;
  dryRun: true;
  reason: string;
}

export interface PolytopeOraclePayload {
  engine: 'frontier-alpha-polytope-oracle-v2';
  dryRun: true;
  source: 'live_prediction_markets' | 'verified_fallback_snapshot';
  asOfUtc: string;
  capitalUsd: number;
  venues: {
    polymarket: VenueFetchStatus;
    kalshi: VenueFetchStatus;
  };
  matchedLiveNodeCount: number;
  liveMarkets: LivePredictionMarketQuote[];
  nodeCount: number;
  constraintCount: number;
  violationsBefore: number;
  violationsAfter: number;
  coherenceEdgeBps: number;
  expectedPortfolioEdgeBps: number;
  kellyFraction: number;
  maxSingleWeight: number;
  maxGrossExposure: number;
  crowdingR0Before: number;
  crowdingR0After: number;
  grossAllocatedWeight: number;
  totalHedgeNotionalUsd: number;
  verdict: 'ARBITRAGE_OPPORTUNITY_DRY_RUN' | 'COHERENT_DRY_RUN';
  probabilities: Record<string, number>;
  coherentProbabilities: Record<string, number>;
  nodes: PolytopeNode[];
  constraints: PolytopeConstraint[];
  violations: PolytopeViolation[];
  hedgeLegs: PolytopeHedgeLeg[];
}

export interface PolytopeOracleReport extends PolytopeOraclePayload {
  seal: PreCommitSealReceipt;
}

export interface PolytopeOracleOptions {
  capitalUsd?: number;
  timeoutMs?: number;
  fetchImpl?: typeof fetch;
  forceFallback?: boolean;
  kellyFraction?: number;
  maxSingleWeight?: number;
  maxGrossExposure?: number;
  minEdgeProb?: number;
  crowdingJaccardCap?: number;
}

export const DEFAULT_POLYTOPE_NODES: ReadonlyArray<PolytopeNodeSpec> = [
  {
    id: 'grid_power_shortage',
    ticker: 'VRT',
    label: 'Grid Power Shortage >=15GW',
    cluster: 'POWER_THERMAL',
    defaultMarketProb: 0.68,
    defaultCalibratedProb: 0.54,
    direction: 1,
    factorTags: ['power_grid', 'datacenter_load', 'thermal_bottleneck'],
  },
  {
    id: 'hyperscaler_capex_delay',
    ticker: 'FIX',
    label: 'Hyperscaler Capex Delay',
    cluster: 'CONSTRUCTION_MEP',
    defaultMarketProb: 0.52,
    defaultCalibratedProb: 0.64,
    direction: 1,
    factorTags: ['mep_construction', 'capex_cycle'],
  },
  {
    id: 'dc_thermal_backlog',
    ticker: 'BE',
    label: 'Thermal Backlog Surge',
    cluster: 'POWER_THERMAL',
    defaultMarketProb: 0.45,
    defaultCalibratedProb: 0.68,
    direction: 1,
    factorTags: ['power_grid', 'fuel_cell', 'thermal_bottleneck'],
  },
  {
    id: 'fed_emergency_cut',
    ticker: 'GLD',
    label: 'Emergency Rate Cut',
    cluster: 'MACRO_DEFENSIVE',
    defaultMarketProb: 0.58,
    defaultCalibratedProb: 0.44,
    direction: 1,
    factorTags: ['rates_cut', 'gold_hedge', 'monetary_easing'],
  },
  {
    id: 'fed_rate_hike',
    ticker: 'SHY',
    label: 'Surprise Rate Hike Cycle',
    cluster: 'CASH_RATES',
    defaultMarketProb: 0.49,
    defaultCalibratedProb: 0.22,
    direction: 1,
    factorTags: ['rates_hike', 'short_duration_treasury'],
  },
  {
    id: 'grid_and_cut_stagflation',
    ticker: 'XLU',
    label: 'Joint Grid + Cut Stagflation',
    cluster: 'UTILITIES',
    defaultMarketProb: 0.64,
    defaultCalibratedProb: 0.42,
    direction: 1,
    factorTags: ['regulated_utilities', 'stagflation_tail'],
  },
];

export const DEFAULT_POLYTOPE_CONSTRAINTS: ReadonlyArray<PolytopeConstraint> = [
  {
    id: 'vrt-implies-fix',
    relation: 'IMPLIES',
    sourceId: 'grid_power_shortage',
    targetId: 'hyperscaler_capex_delay',
    auxSourceId: null,
    coupling: 1.0,
    label: 'VRT => FIX',
    rationale: 'Grid power shortage implies hyperscaler capex delay (P(VRT) <= P(FIX)).',
  },
  {
    id: 'fix-implies-be',
    relation: 'IMPLIES',
    sourceId: 'hyperscaler_capex_delay',
    targetId: 'dc_thermal_backlog',
    auxSourceId: null,
    coupling: 0.95,
    label: 'FIX => BE (0.95)',
    rationale: 'Capex delay drives behind-the-meter thermal backlog (0.95*P(FIX) <= P(BE)).',
  },
  {
    id: 'gld-mutex-shy',
    relation: 'MUTEX',
    sourceId: 'fed_emergency_cut',
    targetId: 'fed_rate_hike',
    auxSourceId: null,
    coupling: 1.0,
    label: 'GLD perp SHY',
    rationale: 'Rate cut and rate hike are mutually exclusive (P(GLD) + P(SHY) <= 1.0).',
  },
  {
    id: 'xlu-frechet',
    relation: 'CONJUNCTION',
    sourceId: 'grid_power_shortage',
    targetId: 'grid_and_cut_stagflation',
    auxSourceId: 'fed_emergency_cut',
    coupling: 1.0,
    label: 'XLU <= min(VRT, GLD)',
    rationale: 'Frechet conjunction bounds: max(0, P(VRT)+P(GLD)-1) <= P(XLU) <= min(P(VRT), P(GLD)).',
  },
];

const EXCLUDED_NOISE_PATTERN =
  /\b(vs\.?|spread:|o\/u\s+\d|nba|nfl|nhl|mlb|ufc|ncaa|premier league|uel|champions league|goals scored|wins by over|movie|grossing|aliens|affair|affairs|oscar|grammy|bachelor|super bowl)\b/i;

const RATES_HIKE_PATTERN =
  /\b(fed|fomc|federal reserve|interest rate|ecb|boe)\b.*\b(hike|increase|raise|higher)\b|\b(hike|increase|raise)\b.*\b(fed|fomc|interest rate)\b/i;
const RATES_CUT_PATTERN =
  /\b(fed|fomc|federal reserve|interest rate|ecb|boe)\b.*\b(cut|decrease|lower|ease|emergency)\b|\b(cut|decrease|lower)\b.*\b(fed|fomc|interest rate)\b/i;
const POWER_GRID_PATTERN =
  /\b(power grid|electricity|blackout|nuclear|gigawatt|gw\b|data ?center|energy shortage|power shortage|utility|utilities|crude|oil|brent|wti)\b/i;
const AI_CAPEX_PATTERN =
  /\b(openai|anthropic|nvidia|semiconductor|gpu|hyperscaler|capex|ai model|artificial intelligence|tsmc|chip|datacenter|cloud spend|microsoft|google|meta|amazon)\b/i;
const THERMAL_FUEL_PATTERN =
  /\b(fuel cell|hydrogen|natural gas|lng|uranium|copper|battery|solar|thermal|cooling|clean energy|electricity price)\b/i;
const STAGFLATION_MACRO_PATTERN =
  /\b(stagflation|recession|cpi|inflation|gdp|unemployment|tariff|treasury|yield|fed interest rates|debt ceiling|gold|dollar)\b/i;

function clampProb(p: number): number {
  if (!Number.isFinite(p)) return 0.5;
  return Math.max(0.001, Math.min(0.999, p));
}

function roundNum(val: number, digits = 6): number {
  const factor = 10 ** digits;
  return Math.round(val * factor) / factor;
}

function parseFiniteNumber(value: unknown): number | null {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'string' && value.trim() !== '') {
    const parsed = Number(value);
    if (Number.isFinite(parsed)) return parsed;
  }
  return null;
}

function classifyMarketCategory(question: string): LivePredictionMarketQuote['category'] {
  if (RATES_HIKE_PATTERN.test(question) || RATES_CUT_PATTERN.test(question)) return 'rates';
  if (POWER_GRID_PATTERN.test(question) || THERMAL_FUEL_PATTERN.test(question)) return 'energy';
  if (AI_CAPEX_PATTERN.test(question)) return 'ai_tech';
  if (STAGFLATION_MACRO_PATTERN.test(question)) return 'macro';
  return 'other';
}

function isNonSportsInstitutionalMarket(question: string, ticker = ''): boolean {
  if (!question || question.trim().length < 8) return false;
  if (ticker.startsWith('KXMVECROSSCATEGORY')) return false;
  if (EXCLUDED_NOISE_PATTERN.test(question)) return false;
  // Filter multi-leg comma parlays like "yes Player A: 10+,yes Player B: 20+"
  if ((question.match(/\b(yes|no)\s+[A-Z]/g)?.length ?? 0) >= 3) return false;
  return true;
}

export function parsePolymarketMarkets(raw: unknown): {
  totalCount: number;
  pricedCount: number;
  quotes: LivePredictionMarketQuote[];
} {
  if (!Array.isArray(raw)) {
    return { totalCount: 0, pricedCount: 0, quotes: [] };
  }

  let pricedCount = 0;
  const quotes: LivePredictionMarketQuote[] = [];

  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const rec = item as Record<string, unknown>;
    const question = typeof rec.question === 'string' ? rec.question.trim() : '';
    const id =
      typeof rec.id === 'string' || typeof rec.id === 'number'
        ? String(rec.id)
        : typeof rec.slug === 'string'
          ? rec.slug
          : '';
    if (!question || !id) continue;

    let parsedPrices: unknown[] = [];
    if (typeof rec.outcomePrices === 'string') {
      try {
        const arr = JSON.parse(rec.outcomePrices) as unknown;
        if (Array.isArray(arr)) parsedPrices = arr;
      } catch {
        parsedPrices = [];
      }
    } else if (Array.isArray(rec.outcomePrices)) {
      parsedPrices = rec.outcomePrices;
    }

    const firstPrice = parseFiniteNumber(parsedPrices[0]);
    const lastTrade = parseFiniteNumber(rec.lastTradePrice);
    const rawProb = firstPrice ?? lastTrade;
    if (rawProb === null || rawProb <= 0 || rawProb >= 1) continue;

    pricedCount += 1;
    if (!isNonSportsInstitutionalMarket(question)) continue;

    const category = classifyMarketCategory(question);
    const volume24hUsd =
      parseFiniteNumber(rec.volume24hr) ??
      parseFiniteNumber(rec.volumeNum) ??
      parseFiniteNumber(rec.volume) ??
      0;
    const liquidityUsd =
      parseFiniteNumber(rec.liquidityNum) ?? parseFiniteNumber(rec.liquidity) ?? 0;
    const endDate =
      typeof rec.endDate === 'string'
        ? rec.endDate
        : typeof rec.endDateIso === 'string'
          ? rec.endDateIso
          : null;

    quotes.push({
      venue: 'polymarket',
      marketId: id,
      question,
      yesProb: roundNum(clampProb(rawProb), 4),
      volume24hUsd: roundNum(Math.max(0, volume24hUsd), 2),
      liquidityUsd: roundNum(Math.max(0, liquidityUsd), 2),
      category,
      endDate,
    });
  }

  quotes.sort((a, b) => b.volume24hUsd - a.volume24hUsd);
  return { totalCount: raw.length, pricedCount, quotes };
}

function extractKalshiProbability(rec: Record<string, unknown>): number | null {
  const bidDollars = parseFiniteNumber(rec.yes_bid_dollars);
  const askDollars = parseFiniteNumber(rec.yes_ask_dollars);
  const lastDollars = parseFiniteNumber(rec.last_price_dollars);

  if (bidDollars !== null && askDollars !== null && bidDollars > 0 && askDollars > 0 && askDollars <= 1) {
    return (bidDollars + askDollars) / 2;
  }
  if (lastDollars !== null && lastDollars > 0 && lastDollars < 1) {
    return lastDollars;
  }

  const bidCents = parseFiniteNumber(rec.yes_bid);
  const askCents = parseFiniteNumber(rec.yes_ask);
  const lastCents = parseFiniteNumber(rec.last_price);

  const normalizeUnit = (v: number): number => (v > 1 ? v / 100 : v);
  if (bidCents !== null && askCents !== null && bidCents > 0 && askCents > 0) {
    const mid = (normalizeUnit(bidCents) + normalizeUnit(askCents)) / 2;
    if (mid > 0 && mid < 1) return mid;
  }
  if (lastCents !== null && lastCents > 0) {
    const p = normalizeUnit(lastCents);
    if (p > 0 && p < 1) return p;
  }
  return null;
}

export function parseKalshiMarkets(raw: unknown): {
  totalCount: number;
  pricedCount: number;
  quotes: LivePredictionMarketQuote[];
} {
  const markets =
    raw && typeof raw === 'object' && Array.isArray((raw as Record<string, unknown>).markets)
      ? ((raw as Record<string, unknown>).markets as unknown[])
      : Array.isArray(raw)
        ? raw
        : [];

  let pricedCount = 0;
  const quotes: LivePredictionMarketQuote[] = [];

  for (const item of markets) {
    if (!item || typeof item !== 'object') continue;
    const rec = item as Record<string, unknown>;
    const ticker = typeof rec.ticker === 'string' ? rec.ticker.trim() : '';
    const title =
      typeof rec.title === 'string' && rec.title.trim()
        ? rec.title.trim()
        : typeof rec.yes_sub_title === 'string'
          ? rec.yes_sub_title.trim()
          : '';
    if (!ticker || !title) continue;

    const rawProb = extractKalshiProbability(rec);
    if (rawProb === null || rawProb <= 0 || rawProb >= 1) continue;

    pricedCount += 1;
    if (!isNonSportsInstitutionalMarket(title, ticker)) continue;

    const category = classifyMarketCategory(title);
    const volume24hUsd =
      parseFiniteNumber(rec.volume_24h) ??
      parseFiniteNumber(rec.volume_24h_fp) ??
      parseFiniteNumber(rec.volume) ??
      parseFiniteNumber(rec.volume_fp) ??
      0;
    const liquidityUsd =
      parseFiniteNumber(rec.liquidity) ?? parseFiniteNumber(rec.open_interest_fp) ?? 0;
    const endDate =
      typeof rec.close_time === 'string'
        ? rec.close_time
        : typeof rec.expected_expiration_time === 'string'
          ? rec.expected_expiration_time
          : null;

    quotes.push({
      venue: 'kalshi',
      marketId: ticker,
      question: title,
      yesProb: roundNum(clampProb(rawProb), 4),
      volume24hUsd: roundNum(Math.max(0, volume24hUsd), 2),
      liquidityUsd: roundNum(Math.max(0, liquidityUsd), 2),
      category,
      endDate,
    });
  }

  quotes.sort((a, b) => b.volume24hUsd - a.volume24hUsd);
  return { totalCount: markets.length, pricedCount, quotes };
}

async function fetchVenueJson(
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
        'User-Agent': 'FrontierAlpha-PolytopeOracle/2.0 (read-only)',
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
    const msg = err instanceof Error ? err.message : 'Venue request failed';
    return { ok: false, data: null, latencyMs, error: msg };
  }
}

export function jaccardOverlap(a: ReadonlyArray<string>, b: ReadonlyArray<string>): number {
  const setA = new Set(a.map((t) => t.toLowerCase()));
  const setB = new Set(b.map((t) => t.toLowerCase()));
  if (setA.size === 0 && setB.size === 0) return 0;
  let inter = 0;
  for (const item of setA) {
    if (setB.has(item)) inter += 1;
  }
  const union = setA.size + setB.size - inter;
  return union > 0 ? inter / union : 0;
}

function matchQuoteForNode(
  spec: PolytopeNodeSpec,
  candidates: ReadonlyArray<LivePredictionMarketQuote>,
  usedKeys: Set<string>
): LivePredictionMarketQuote | null {
  const matchers: Record<PolytopeNodeSpec['ticker'], (q: LivePredictionMarketQuote) => boolean> = {
    VRT: (q) => POWER_GRID_PATTERN.test(q.question),
    FIX: (q) => AI_CAPEX_PATTERN.test(q.question),
    BE: (q) => THERMAL_FUEL_PATTERN.test(q.question),
    GLD: (q) => RATES_CUT_PATTERN.test(q.question) && !RATES_HIKE_PATTERN.test(q.question),
    SHY: (q) => RATES_HIKE_PATTERN.test(q.question) && !RATES_CUT_PATTERN.test(q.question),
    XLU: (q) =>
      /\b(stagflation|recession|cpi|inflation|utility|utilities)\b/i.test(q.question) &&
      !RATES_HIKE_PATTERN.test(q.question) &&
      !RATES_CUT_PATTERN.test(q.question),
  };

  const pred = matchers[spec.ticker];
  for (const quote of candidates) {
    const key = `${quote.venue}:${quote.marketId}`;
    if (usedKeys.has(key)) continue;
    if (pred(quote)) {
      usedKeys.add(key);
      return quote;
    }
  }
  return null;
}

export function detectPolytopeViolations(
  probMap: Record<string, number>,
  constraints: ReadonlyArray<PolytopeConstraint>,
  epsilon = 1e-5
): PolytopeViolation[] {
  const violations: PolytopeViolation[] = [];

  for (const c of constraints) {
    const pSrcRaw = probMap[c.sourceId];
    const pTgtRaw = probMap[c.targetId];
    if (typeof pSrcRaw !== 'number' || typeof pTgtRaw !== 'number') continue;

    const pSrc = clampProb(pSrcRaw);
    const pTgt = clampProb(pTgtRaw);

    if (c.relation === 'IMPLIES') {
      const coupling = Math.max(0, Math.min(1, c.coupling));
      const lhs = coupling * pSrc;
      const rhs = pTgt;
      if (lhs > rhs + epsilon) {
        const mag = lhs - rhs;
        violations.push({
          constraintId: c.id,
          violationType: 'IMPLICATION_VIOLATION',
          relation: c.relation,
          sourceId: c.sourceId,
          targetId: c.targetId,
          marketLhs: roundNum(lhs, 6),
          marketRhs: roundNum(rhs, 6),
          magnitude: roundNum(mag, 6),
          edgeBps: roundNum(mag * 10000, 2),
          description: `Implication ${c.sourceId} => ${c.targetId} violated: ${coupling.toFixed(2)}*P(${c.sourceId})=${lhs.toFixed(3)} > P(${c.targetId})=${rhs.toFixed(3)}`,
        });
      }
    } else if (c.relation === 'MUTEX') {
      const lhs = pSrc + pTgt;
      if (lhs > 1.0 + epsilon) {
        const mag = lhs - 1.0;
        violations.push({
          constraintId: c.id,
          violationType: 'MUTEX_VIOLATION',
          relation: c.relation,
          sourceId: c.sourceId,
          targetId: c.targetId,
          marketLhs: roundNum(lhs, 6),
          marketRhs: 1.0,
          magnitude: roundNum(mag, 6),
          edgeBps: roundNum(mag * 10000, 2),
          description: `Mutual exclusion ${c.sourceId} perp ${c.targetId} violated: P(${c.sourceId}) + P(${c.targetId}) = ${lhs.toFixed(3)} > 1.000`,
        });
      }
    } else if (c.relation === 'CONJUNCTION' && c.auxSourceId && typeof probMap[c.auxSourceId] === 'number') {
      const pAux = clampProb(probMap[c.auxSourceId]);
      const lower = Math.max(0, pSrc + pAux - 1.0);
      const upper = Math.min(pSrc, pAux);
      if (pTgt > upper + epsilon) {
        const mag = pTgt - upper;
        violations.push({
          constraintId: c.id,
          violationType: 'FRECHET_UPPER_VIOLATION',
          relation: c.relation,
          sourceId: `${c.sourceId}&${c.auxSourceId}`,
          targetId: c.targetId,
          marketLhs: roundNum(pTgt, 6),
          marketRhs: roundNum(upper, 6),
          magnitude: roundNum(mag, 6),
          edgeBps: roundNum(mag * 10000, 2),
          description: `Frechet upper bound violated for ${c.targetId}: P=${pTgt.toFixed(3)} > min(${pSrc.toFixed(3)}, ${pAux.toFixed(3)})=${upper.toFixed(3)}`,
        });
      }
      if (pTgt < lower - epsilon) {
        const mag = lower - pTgt;
        violations.push({
          constraintId: c.id,
          violationType: 'FRECHET_LOWER_VIOLATION',
          relation: c.relation,
          sourceId: `${c.sourceId}&${c.auxSourceId}`,
          targetId: c.targetId,
          marketLhs: roundNum(pTgt, 6),
          marketRhs: roundNum(lower, 6),
          magnitude: roundNum(mag, 6),
          edgeBps: roundNum(mag * 10000, 2),
          description: `Frechet lower bound violated for ${c.targetId}: P=${pTgt.toFixed(3)} < max(0, ${pSrc.toFixed(3)}+${pAux.toFixed(3)}-1)=${lower.toFixed(3)}`,
        });
      }
    }
  }

  return violations;
}

export function projectCoherentProbabilities(
  initialProbs: Record<string, number>,
  constraints: ReadonlyArray<PolytopeConstraint>,
  iterations = 100
): Record<string, number> {
  const proj: Record<string, number> = {};
  for (const [k, v] of Object.entries(initialProbs)) {
    proj[k] = clampProb(v);
  }

  for (let iter = 0; iter < Math.max(20, iterations); iter++) {
    let maxChange = 0;
    for (const c of constraints) {
      if (!(c.sourceId in proj) || !(c.targetId in proj)) continue;

      if (c.relation === 'IMPLIES') {
        const coupling = Math.max(0, Math.min(1, c.coupling));
        const pa = proj[c.sourceId];
        const pb = proj[c.targetId];
        if (coupling * pa > pb) {
          const gap = (coupling * pa - pb) / (coupling * coupling + 1.0);
          const newPa = clampProb(pa - coupling * gap);
          const newPb = clampProb(pb + gap);
          maxChange = Math.max(maxChange, Math.abs(newPa - pa), Math.abs(newPb - pb));
          proj[c.sourceId] = newPa;
          proj[c.targetId] = newPb;
        }
      } else if (c.relation === 'MUTEX') {
        const pa = proj[c.sourceId];
        const pb = proj[c.targetId];
        if (pa + pb > 1.0) {
          const excess = (pa + pb - 1.0) / 2.0;
          const newPa = clampProb(pa - excess);
          const newPb = clampProb(pb - excess);
          maxChange = Math.max(maxChange, Math.abs(newPa - pa), Math.abs(newPb - pb));
          proj[c.sourceId] = newPa;
          proj[c.targetId] = newPb;
        }
      } else if (c.relation === 'CONJUNCTION' && c.auxSourceId && c.auxSourceId in proj) {
        const pa = proj[c.sourceId];
        const pc = proj[c.auxSourceId];
        const pt = proj[c.targetId];
        const lower = Math.max(0, pa + pc - 1.0);
        const upper = Math.min(pa, pc);
        const clamped = clampProb(Math.max(lower, Math.min(upper, pt)));
        if (Math.abs(clamped - pt) > 1e-12) {
          maxChange = Math.max(maxChange, Math.abs(clamped - pt));
          proj[c.targetId] = clamped;
        }
      }
    }
    if (maxChange < 1e-10) break;
  }

  const rounded: Record<string, number> = {};
  for (const [k, v] of Object.entries(proj)) {
    rounded[k] = roundNum(v, 6);
  }
  return rounded;
}

function computeClusterCrowdingR0(
  nodes: ReadonlyArray<Pick<PolytopeNode, 'ticker' | 'cluster' | 'factorTags'>>,
  jaccardCap: number
): number {
  const n = nodes.length;
  if (n <= 1) return 0;
  let crowdedLinks = 0;
  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) {
      const a = nodes[i];
      const b = nodes[j];
      const sameAsset = a.ticker.toUpperCase() === b.ticker.toUpperCase();
      const sameCluster = a.cluster.toUpperCase() === b.cluster.toUpperCase();
      const tagOverlap = jaccardOverlap(a.factorTags, b.factorTags);
      if (sameAsset || sameCluster || tagOverlap > jaccardCap) {
        crowdedLinks += 1;
      }
    }
  }
  return roundNum((2 * crowdedLinks) / n, 4);
}

export function issuePreCommitSeal(
  subjectType:
    | 'polytope_forecast'
    | 'premortem_verdict'
    | 'tomography_verdict'
    | 'shadow_ledger_snapshot'
    | 'spectral_radar_snapshot'
    | 'ontario_rails_snapshot'
    | 'ontario_ticket_validation'
    | 'rn_kernel_report',
  subject: unknown
): PreCommitSealReceipt {
  const receipt = forensicSeal.sealRecord(subjectType, subject);
  return {
    ...receipt,
    receiptId: receipt.sealId,
    payloadHash: receipt.subjectHash,
    sealedAt: receipt.issuedAt,
    pqcReservedAlg: 'ML-DSA-65',
  };
}

export async function runPolytopeOracleScan(
  options: PolytopeOracleOptions = {}
): Promise<PolytopeOracleReport> {
  const capitalUsd = Number.isFinite(options.capitalUsd)
    ? Math.max(1000, Math.min(100_000_000, Number(options.capitalUsd)))
    : 100_000;
  const timeoutMs = Math.max(500, Math.min(8000, options.timeoutMs ?? VENUE_TIMEOUT_MS));
  const fetchImpl = options.fetchImpl ?? fetch;
  const kellyFraction = Math.max(0.01, Math.min(1.0, options.kellyFraction ?? DEFAULT_KELLY_FRACTION));
  const maxSingleWeight = Math.max(0.01, Math.min(1.0, options.maxSingleWeight ?? DEFAULT_MAX_SINGLE_WEIGHT));
  const maxGrossExposure = Math.max(0.05, Math.min(1.0, options.maxGrossExposure ?? DEFAULT_MAX_GROSS_EXPOSURE));
  const minEdgeProb = Math.max(0, options.minEdgeProb ?? DEFAULT_MIN_EDGE_PROB);
  const crowdingJaccardCap = Math.max(0, Math.min(1, options.crowdingJaccardCap ?? DEFAULT_CROWDING_JACCARD_CAP));

  let pmStatus: VenueFetchStatus = {
    live: false,
    count: 0,
    pricedCount: 0,
    macroCount: 0,
    latencyMs: 0,
  };
  let kalshiStatus: VenueFetchStatus = {
    live: false,
    count: 0,
    pricedCount: 0,
    macroCount: 0,
    latencyMs: 0,
  };

  let allLiveQuotes: LivePredictionMarketQuote[] = [];

  if (!options.forceFallback) {
    const [pmResp, kalshiResp] = await Promise.all([
      fetchVenueJson(POLYMARKET_GAMMA_URL, timeoutMs, fetchImpl),
      fetchVenueJson(KALSHI_MARKETS_URL, timeoutMs, fetchImpl),
    ]);

    if (pmResp.ok) {
      const parsedPm = parsePolymarketMarkets(pmResp.data);
      pmStatus = {
        live: parsedPm.totalCount > 0,
        count: parsedPm.totalCount,
        pricedCount: parsedPm.pricedCount,
        macroCount: parsedPm.quotes.filter((q) => q.category !== 'other').length,
        latencyMs: pmResp.latencyMs,
      };
      allLiveQuotes = allLiveQuotes.concat(parsedPm.quotes);
    } else {
      pmStatus = {
        live: false,
        count: 0,
        pricedCount: 0,
        macroCount: 0,
        latencyMs: pmResp.latencyMs,
        error: pmResp.error,
      };
    }

    if (kalshiResp.ok) {
      const parsedKa = parseKalshiMarkets(kalshiResp.data);
      kalshiStatus = {
        live: parsedKa.totalCount > 0,
        count: parsedKa.totalCount,
        pricedCount: parsedKa.pricedCount,
        macroCount: parsedKa.quotes.filter((q) => q.category !== 'other').length,
        latencyMs: kalshiResp.latencyMs,
      };
      allLiveQuotes = allLiveQuotes.concat(parsedKa.quotes);
    } else {
      kalshiStatus = {
        live: false,
        count: 0,
        pricedCount: 0,
        macroCount: 0,
        latencyMs: kalshiResp.latencyMs,
        error: kalshiResp.error,
      };
    }
  }

  allLiveQuotes.sort((a, b) => {
    const catScore = (cat: LivePredictionMarketQuote['category']) => (cat === 'other' ? 0 : 1);
    return catScore(b.category) - catScore(a.category) || b.volume24hUsd - a.volume24hUsd;
  });

  const anyVenueLive = (pmStatus.live || kalshiStatus.live) && !options.forceFallback;
  const source: PolytopeOraclePayload['source'] = anyVenueLive
    ? 'live_prediction_markets'
    : 'verified_fallback_snapshot';

  const usedMarketKeys = new Set<string>();
  let matchedLiveNodeCount = 0;

  const rawNodes = DEFAULT_POLYTOPE_NODES.map((spec) => {
    const matched = anyVenueLive ? matchQuoteForNode(spec, allLiveQuotes, usedMarketKeys) : null;
    if (matched) {
      matchedLiveNodeCount += 1;
      const marketProb = roundNum(clampProb(matched.yesProb), 6);
      return {
        spec,
        marketProb,
        calibratedProb: marketProb,
        quoteSource: matched.venue as PolytopeVenueName,
        matchedMarket: {
          venue: matched.venue,
          marketId: matched.marketId,
          question: matched.question,
          yesProb: matched.yesProb,
          volume24hUsd: matched.volume24hUsd,
        },
      };
    }
    return {
      spec,
      marketProb: spec.defaultMarketProb,
      calibratedProb: spec.defaultCalibratedProb,
      quoteSource: 'benchmark_anchor' as const,
      matchedMarket: null,
    };
  });

  const marketProbMap: Record<string, number> = {};
  const calibratedProbMap: Record<string, number> = {};
  for (const item of rawNodes) {
    marketProbMap[item.spec.id] = item.marketProb;
    calibratedProbMap[item.spec.id] = item.calibratedProb;
  }

  const constraints = [...DEFAULT_POLYTOPE_CONSTRAINTS];
  const violations = detectPolytopeViolations(marketProbMap, constraints);
  const coherentProbabilities = projectCoherentProbabilities(calibratedProbMap, constraints);
  const postProjectionViolations = detectPolytopeViolations(coherentProbabilities, constraints, 1e-4);

  const nodes: PolytopeNode[] = rawNodes.map((item) => {
    const coherentProb = coherentProbabilities[item.spec.id] ?? item.calibratedProb;
    const edgeProb = roundNum(coherentProb - item.marketProb, 6);
    return {
      id: item.spec.id,
      ticker: item.spec.ticker,
      label: item.spec.label,
      cluster: item.spec.cluster,
      marketProb: roundNum(item.marketProb, 6),
      calibratedProb: roundNum(item.calibratedProb, 6),
      coherentProb: roundNum(coherentProb, 6),
      edgeProb,
      direction: item.spec.direction,
      factorTags: [...item.spec.factorTags],
      quoteSource: item.quoteSource,
      matchedMarket: item.matchedMarket,
    };
  });

  interface RawCandidate {
    node: PolytopeNode;
    kellyRaw: number;
    weight: number;
    action: 'INCREASE_LONG' | 'INCREASE_HEDGE' | 'HOLD';
    reason: string;
  }

  const rawCandidates: RawCandidate[] = nodes.map((node) => {
    const absEdge = Math.abs(node.edgeProb);
    if (absEdge < minEdgeProb) {
      return {
        node,
        kellyRaw: 0,
        weight: 0,
        action: 'HOLD',
        reason: `Edge ${node.edgeProb >= 0 ? '+' : ''}${node.edgeProb.toFixed(3)} within deadband +/-${minEdgeProb.toFixed(3)}.`,
      };
    }
    let kellyRaw: number;
    let effectiveSign: number;
    if (node.edgeProb > 0) {
      kellyRaw = node.edgeProb / Math.max(0.05, 1.0 - node.marketProb);
      effectiveSign = node.direction >= 0 ? 1 : -1;
    } else {
      kellyRaw = -node.edgeProb / Math.max(0.05, node.marketProb);
      effectiveSign = node.direction >= 0 ? -1 : 1;
    }
    const cappedWeight = Math.min(maxSingleWeight, kellyRaw * kellyFraction);
    const action = effectiveSign > 0 ? 'INCREASE_LONG' : 'INCREASE_HEDGE';
    return {
      node,
      kellyRaw,
      weight: cappedWeight,
      action,
      reason: `Coherent belief ${node.coherentProb.toFixed(3)} vs market ${node.marketProb.toFixed(3)} (edge ${node.edgeProb >= 0 ? '+' : ''}${node.edgeProb.toFixed(3)}, qKelly=${cappedWeight.toFixed(3)}).`,
    };
  });

  const activeBeforeNodes = rawCandidates.filter((c) => c.weight > 0).map((c) => c.node);
  const crowdingR0Before = computeClusterCrowdingR0(activeBeforeNodes, crowdingJaccardCap);

  const rankedActiveIndices = rawCandidates
    .map((c, idx) => ({ idx, absEdge: Math.abs(c.node.edgeProb), id: c.node.id, weight: c.weight }))
    .filter((item) => item.weight > 0)
    .sort((a, b) => b.absEdge - a.absEdge || a.id.localeCompare(b.id))
    .map((item) => item.idx);

  const acceptedNodes: PolytopeNode[] = [];
  const quarantinedIndices = new Set<number>();
  const quarantineReasons = new Map<number, string>();

  for (const idx of rankedActiveIndices) {
    const cand = rawCandidates[idx].node;
    let collisionLabel: string | null = null;
    for (const acc of acceptedNodes) {
      const sameAsset = cand.ticker.toUpperCase() === acc.ticker.toUpperCase();
      const sameCluster = cand.cluster.toUpperCase() === acc.cluster.toUpperCase();
      const tagOv = jaccardOverlap(cand.factorTags, acc.factorTags);
      if (sameAsset || sameCluster || tagOv > crowdingJaccardCap) {
        collisionLabel = `${acc.id} (${acc.ticker}/${acc.cluster})`;
        break;
      }
    }
    if (collisionLabel) {
      quarantinedIndices.add(idx);
      quarantineReasons.set(
        idx,
        `Quarantined for R0=0 crowding isolation against higher-edge ${collisionLabel}.`
      );
    } else {
      acceptedNodes.push(cand);
    }
  }

  const grossRaw = rankedActiveIndices
    .filter((idx) => !quarantinedIndices.has(idx))
    .reduce((sum, idx) => sum + rawCandidates[idx].weight, 0);
  const grossScale = grossRaw > maxGrossExposure ? maxGrossExposure / grossRaw : 1.0;

  let grossFinal = 0;
  let expectedEdgeSum = 0;
  const hedgeLegs: PolytopeHedgeLeg[] = rawCandidates.map((cand, idx) => {
    const node = cand.node;
    if (quarantinedIndices.has(idx)) {
      return {
        eventId: node.id,
        ticker: node.ticker,
        cluster: node.cluster,
        action: 'QUARANTINED_CROWDING',
        marketProb: node.marketProb,
        calibratedProb: node.calibratedProb,
        coherentProb: node.coherentProb,
        edgeProb: node.edgeProb,
        kellyRaw: roundNum(cand.kellyRaw, 6),
        deltaWeight: 0,
        deltaUsd: 0,
        quarantined: true,
        dryRun: true,
        reason: quarantineReasons.get(idx) ?? 'Quarantined for R0=0 crowding isolation.',
      };
    }

    const finalWeight = roundNum(cand.weight * grossScale, 6);
    grossFinal += finalWeight;
    expectedEdgeSum += finalWeight * Math.abs(node.edgeProb);
    return {
      eventId: node.id,
      ticker: node.ticker,
      cluster: node.cluster,
      action: cand.action,
      marketProb: node.marketProb,
      calibratedProb: node.calibratedProb,
      coherentProb: node.coherentProb,
      edgeProb: node.edgeProb,
      kellyRaw: roundNum(cand.kellyRaw, 6),
      deltaWeight: finalWeight,
      deltaUsd: roundNum(finalWeight * capitalUsd, 2),
      quarantined: false,
      dryRun: true,
      reason: cand.reason,
    };
  });

  const crowdingR0After = computeClusterCrowdingR0(acceptedNodes, crowdingJaccardCap);
  const coherenceEdgeBps = roundNum(
    violations.reduce((sum, v) => sum + v.magnitude, 0) * 10000,
    2
  );
  const expectedPortfolioEdgeBps = roundNum(expectedEdgeSum * 10000, 2);
  const totalHedgeNotionalUsd = roundNum(
    hedgeLegs.reduce((sum, leg) => sum + leg.deltaUsd, 0),
    2
  );
  const verdict: PolytopeOraclePayload['verdict'] =
    violations.length > 0 || expectedPortfolioEdgeBps > 0
      ? 'ARBITRAGE_OPPORTUNITY_DRY_RUN'
      : 'COHERENT_DRY_RUN';

  const payload: PolytopeOraclePayload = {
    engine: 'frontier-alpha-polytope-oracle-v2',
    dryRun: true,
    source,
    asOfUtc: new Date().toISOString(),
    capitalUsd: roundNum(capitalUsd, 2),
    venues: {
      polymarket: pmStatus,
      kalshi: kalshiStatus,
    },
    matchedLiveNodeCount,
    liveMarkets: allLiveQuotes.slice(0, 10),
    nodeCount: nodes.length,
    constraintCount: constraints.length,
    violationsBefore: violations.length,
    violationsAfter: postProjectionViolations.length,
    coherenceEdgeBps,
    expectedPortfolioEdgeBps,
    kellyFraction,
    maxSingleWeight,
    maxGrossExposure,
    crowdingR0Before,
    crowdingR0After,
    grossAllocatedWeight: roundNum(grossFinal, 6),
    totalHedgeNotionalUsd,
    verdict,
    probabilities: marketProbMap,
    coherentProbabilities,
    nodes,
    constraints,
    violations,
    hedgeLegs,
  };

  const seal = issuePreCommitSeal('polytope_forecast', payload);
  return {
    ...payload,
    seal,
  };
}
