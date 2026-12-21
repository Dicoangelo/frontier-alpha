/**
 * FRONTIER ALPHA - Darwin-Immune Live Regime & Statistical Falsification Routes
 *
 * Exposes read-only endpoints connecting Frontier Alpha's live MarketDataProvider
 * directly to the Darwin-Immune Chokepoint Barbell, Anomaly Matrix Phase 2B
 * Volatility-Burstiness engine, and Dead-Salmon BH-FDR + Crowding Quarantine gate.
 */

import type { FastifyInstance } from 'fastify';
import { publicRateLimit } from '../middleware/publicRateLimit.js';
import {
  computeCrowdingR0,
  runDeadSalmonFalsificationGate,
} from '../cvrf/FalsificationGate.js';
import {
  computeNonstationaryTauGate,
  evaluateMartingaleAdmission,
  type MartingaleAdmissionConfig,
  type MartingaleRuleCandidate,
  type NonstationaryTauInput,
} from '../cvrf/MartingaleAdmission.js';
import { evaluateKyleMicrostructure } from '../cvrf/KyleImpactGate.js';
import type { NormalizedOrderBook } from '../cvrf/PolytopeShadowLogger.js';
import { forensicSeal } from '../forensics/ForensicSeal.js';
import {
  DEFAULT_CHOKEPOINT_BARBELL,
  closesToReturns,
  computePhase2BRegime,
  type Phase2BRegimeReport,
} from '../cvrf/BurstinessRegime.js';
import { runPolytopeOracleScan } from '../cvrf/PolytopeOracle.js';
import {
  clampShadowClipUsd,
  runPolytopeShadowScan,
  type ShadowLedgerReport,
  type ShadowMarketOverride,
} from '../cvrf/PolytopeShadowLogger.js';
import {
  buildOntarioRailsSnapshot,
  validateOntarioPaperTicket,
  type OntarioTicketValidationRequest,
} from '../cvrf/OntarioMarketAdapter.js';
import {
  evaluateThymusPreMortem,
  type PreMortemRequest,
} from '../cvrf/ThymusPreMortem.js';
import {
  getTomographyDemoSnapshot,
  runSilentCollapseTomography,
  type TomographyRequest,
} from '../cvrf/SilentCollapseTomography.js';
import {
  RN_KERNEL_SCHEMA_VERSION,
  RnKernelValidationError,
  getRnKernelDemoSnapshot,
  runRnKernelAudit,
  type RnKernelAuditRequest,
} from '../cvrf/RangeNullspaceKernel.js';
import {
  SPECTRAL_RADAR_SPEC_VERSION,
  SpectralValidationError,
  getSpectralRadarSnapshot,
  runSpectralRadar,
  type SpectralRadarRequest,
} from '../services/spectralRadar.js';
import { logger } from '../observability/logger.js';
import type { APIResponse, Price } from '../types/index.js';

const ALLOWED_DARWIN_ORIGINS = new Set([
  'https://darwin.metaventionsai.com',
  'https://grokbot-command-mcp.vercel.app',
  'https://hq.metaventionsai.com',
  'https://frontier-alpha.metaventionsai.com',
]);

interface RouteContext {
  server: {
    dataProvider: {
      getHistoricalPrices(symbol: string, days: number): Promise<Price[]>;
    };
  };
}

interface CachedRegimeSnapshot {
  fetchedAtMs: number;
  asOfDate: string;
  source: 'live_market_data' | 'yahoo_direct_fallback';
  regime: Phase2BRegimeReport;
  crowdingR0: number;
  crowdedPairs: Array<{ a: string; b: string; correlation: number }>;
  falsification: ReturnType<typeof runDeadSalmonFalsificationGate>;
  prices: Record<string, number>;
  annVolPct: Record<string, number>;
}

const REGIME_CACHE_TTL_MS = 5 * 60 * 1000; // 5-minute edge/memory cache
let regimeCache: CachedRegimeSnapshot | null = null;

async function fetchYahooDailyCloses(symbol: string, range = '1y'): Promise<{ closes: number[]; lastDate: string | null }> {
  const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(symbol)}?range=${range}&interval=1d`;
  const resp = await fetch(url, {
    headers: { 'User-Agent': 'Mozilla/5.0' },
    signal: AbortSignal.timeout(8000),
  });
  if (!resp.ok) return { closes: [], lastDate: null };
  const data = (await resp.json()) as {
    chart?: {
      result?: Array<{
        timestamp?: number[];
        indicators?: {
          adjclose?: Array<{ adjclose?: Array<number | null> }>;
          quote?: Array<{ close?: Array<number | null> }>;
        };
      }>;
    };
  };
  const result = data.chart?.result?.[0];
  if (!result) return { closes: [], lastDate: null };
  const ts = result.timestamp ?? [];
  const rawCloses = result.indicators?.adjclose?.[0]?.adjclose ?? result.indicators?.quote?.[0]?.close ?? [];
  const closes: number[] = [];
  let lastTs = 0;
  for (let i = 0; i < rawCloses.length; i++) {
    const c = rawCloses[i];
    if (typeof c === 'number' && Number.isFinite(c) && c > 0) {
      closes.push(c);
      if (ts[i]) lastTs = ts[i];
    }
  }
  const lastDate = lastTs > 0 ? new Date(lastTs * 1000).toISOString().slice(0, 10) : null;
  return { closes, lastDate };
}

async function getSeriesForSymbol(
  dataProvider: RouteContext['server']['dataProvider'],
  symbol: string
): Promise<{ closes: number[]; lastDate: string | null; usedFallback: boolean }> {
  if (!symbol.startsWith('^')) {
    try {
      const bars = await dataProvider.getHistoricalPrices(symbol, 365);
      if (bars && bars.length >= 30) {
        const ordered = [...bars].sort(
          (a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime()
        );
        const closes = ordered
          .map((p) => p.close)
          .filter((c): c is number => typeof c === 'number' && Number.isFinite(c) && c > 0);
        if (closes.length >= 30) {
          const lastBar = ordered[ordered.length - 1];
          const lastDate = new Date(lastBar.timestamp).toISOString().slice(0, 10);
          return { closes, lastDate, usedFallback: false };
        }
      }
    } catch {
      // Fall through to direct Yahoo chart fetch
    }
  }
  try {
    const y = await fetchYahooDailyCloses(symbol, '1y');
    return { ...y, usedFallback: true };
  } catch {
    return { closes: [], lastDate: null, usedFallback: true };
  }
}

function annualizedVolPct(returns: number[]): number {
  if (returns.length < 2) return 0;
  const mean = returns.reduce((s, v) => s + v, 0) / returns.length;
  const variance = returns.reduce((s, v) => s + (v - mean) * (v - mean), 0) / (returns.length - 1);
  return Number((Math.sqrt(variance) * Math.sqrt(252) * 100).toFixed(1));
}

async function buildLiveRegimeSnapshot(
  dataProvider: RouteContext['server']['dataProvider'],
  forceRefresh = false
): Promise<CachedRegimeSnapshot> {
  const now = Date.now();
  if (!forceRefresh && regimeCache && now - regimeCache.fetchedAtMs < REGIME_CACHE_TTL_MS) {
    return regimeCache;
  }

  const equityTickers = DEFAULT_CHOKEPOINT_BARBELL.map((h) => h.ticker);
  const allSymbols = ['SPY', '^VIX', 'SHY', ...equityTickers];
  const results = await Promise.all(
    allSymbols.map(async (sym) => ({ sym, data: await getSeriesForSymbol(dataProvider, sym) }))
  );

  const seriesMap = new Map<string, number[]>();
  const prices: Record<string, number> = {};
  const annVolPct: Record<string, number> = {};
  let asOfDate = new Date().toISOString().slice(0, 10);
  let fallbackCount = 0;

  for (const { sym, data } of results) {
    if (data.usedFallback) fallbackCount++;
    if (data.closes.length >= 2) {
      prices[sym] = Number(data.closes[data.closes.length - 1].toFixed(2));
      const rets = closesToReturns(data.closes);
      seriesMap.set(sym, rets);
      annVolPct[sym] = annualizedVolPct(rets);
      if (sym === 'SPY' && data.lastDate) {
        asOfDate = data.lastDate;
      }
    }
  }

  const spyReturns = seriesMap.get('SPY') ?? [];
  const vixReturns = seriesMap.get('^VIX') ?? [];
  const regime = computePhase2BRegime(spyReturns, vixReturns, {
    volTarget: 0.22,
    bnThreshold: 0.16,
    defensiveGoldShare: 0.716,
  });

  // Align equity returns to trailing common length for pairwise Crowding R0 + Dead-Salmon FDR
  const availableEquities = equityTickers.filter((t) => (seriesMap.get(t)?.length ?? 0) >= 20);
  const minLen = availableEquities.length
    ? Math.min(...availableEquities.map((t) => seriesMap.get(t)!.length))
    : 0;
  const alignedSeries = new Map<string, number[]>();
  const meanAdj = new Map<string, number>();

  for (const t of availableEquities) {
    const raw = seriesMap.get(t)!;
    const tail = raw.slice(raw.length - minLen);
    alignedSeries.set(t, tail);
    const mean = tail.reduce((s, v) => s + v, 0) / tail.length;
    meanAdj.set(t, mean * 252);
  }

  const crowding = computeCrowdingR0(availableEquities, alignedSeries, 0.75);
  const falsification = runDeadSalmonFalsificationGate(meanAdj, {
    alpha: 0.05,
    permutations: 200,
    seed: 42,
    factorSeries: alignedSeries,
    centerScores: true,
    enableCrowdingQuarantine: true,
    crowdingCorrCap: 0.75,
  });

  const snapshot: CachedRegimeSnapshot = {
    fetchedAtMs: now,
    asOfDate,
    source: fallbackCount === allSymbols.length ? 'yahoo_direct_fallback' : 'live_market_data',
    regime,
    crowdingR0: crowding.r0,
    crowdedPairs: crowding.crowdedPairs,
    falsification,
    prices,
    annVolPct,
  };
  regimeCache = snapshot;
  return snapshot;
}

export async function darwinRoutes(fastify: FastifyInstance, opts: RouteContext) {
  const { server } = opts;
  const SHADOW_CACHE_TTL_MS = 60 * 1000; // 60-second memory cache keyed by clipUsd
  const shadowLedgerCache = new Map<number, { fetchedAtMs: number; report: ShadowLedgerReport }>();

  async function getCachedShadowLedger(
    clipUsd: number,
    forceRefresh: boolean,
    marketOverrides?: ShadowMarketOverride[]
  ): Promise<{ report: ShadowLedgerReport; cached: boolean }> {
    const normalizedClip = clampShadowClipUsd(clipUsd);
    const hasOverrides = Array.isArray(marketOverrides) && marketOverrides.length > 0;
    const now = Date.now();

    if (!forceRefresh && !hasOverrides) {
      const hit = shadowLedgerCache.get(normalizedClip);
      if (hit && now - hit.fetchedAtMs < SHADOW_CACHE_TTL_MS) {
        return { report: hit.report, cached: true };
      }
    }

    const report = await runPolytopeShadowScan({
      clipUsd: normalizedClip,
      marketOverrides: hasOverrides ? marketOverrides : undefined,
    });

    if (!hasOverrides) {
      if (shadowLedgerCache.size >= 24) {
        const oldestKey = shadowLedgerCache.keys().next().value;
        if (typeof oldestKey === 'number') {
          shadowLedgerCache.delete(oldestKey);
        }
      }
      shadowLedgerCache.set(normalizedClip, { fetchedAtMs: now, report });
    }

    return { report, cached: false };
  }

  fastify.addHook('onSend', async (request, reply, payload) => {
    const origin = request.headers.origin;
    if (origin && ALLOWED_DARWIN_ORIGINS.has(origin) && !reply.getHeader('access-control-allow-origin')) {
      reply.header('Access-Control-Allow-Origin', origin);
      reply.header('Vary', 'Origin');
    }
    return payload;
  });

  // GET /api/v1/darwin/regime?capital=50000&refresh=false
  fastify.get<{
    Querystring: { capital?: string; refresh?: string };
    Reply: APIResponse<unknown>;
  }>(
    '/api/v1/darwin/regime',
    { preHandler: publicRateLimit },
    async (request, reply) => {
      const start = Date.now();
      const rawCapital = Number(request.query.capital ?? 50000);
      const capitalUsd = Number.isFinite(rawCapital)
        ? Math.max(1000, Math.min(100_000_000, rawCapital))
        : 50000;
      const forceRefresh = request.query.refresh === 'true';

      try {
        const snap = await buildLiveRegimeSnapshot(server.dataProvider, forceRefresh);
        const grossEq = snap.regime.grossEquityScale;
        const reserve = snap.regime.defensiveReserveScale;
        const extraGold = Number((reserve * snap.regime.defensiveGoldShare).toFixed(4));
        const shyShare = Number((reserve * snap.regime.defensiveTbillShare).toFixed(4));

        const holdings = DEFAULT_CHOKEPOINT_BARBELL.map((spec) => {
          const effWeight = Number(
            (spec.baseWeight * grossEq + (spec.ticker === 'GLD' ? extraGold : 0)).toFixed(4)
          );
          const allocatedUsd = Math.round(capitalUsd * effWeight);
          const price = snap.prices[spec.ticker] ?? null;
          return {
            ticker: spec.ticker,
            tier: spec.tier,
            theme: spec.theme,
            cadence: spec.cadence,
            resolvable: spec.resolvable,
            baseWeight: spec.baseWeight,
            regimeAdjustedWeight: effWeight,
            allocatedUsd,
            lastPrice: price,
            estShares: price ? Number((allocatedUsd / price).toFixed(2)) : null,
            annVolPct: snap.annVolPct[spec.ticker] ?? null,
          };
        });

        if (shyShare > 0.005) {
          const shyPrice = snap.prices.SHY ?? 82.5;
          const shyUsd = Math.round(capitalUsd * shyShare);
          holdings.push({
            ticker: 'SHY',
            tier: 'MACRO_HEDGE',
            theme: '1-3Y US Treasury Volatility Buffer (Phase 2B Reserve)',
            cadence: 'weekly',
            resolvable: 0.95,
            baseWeight: 0,
            regimeAdjustedWeight: shyShare,
            allocatedUsd: shyUsd,
            lastPrice: shyPrice,
            estShares: Number((shyUsd / shyPrice).toFixed(2)),
            annVolPct: snap.annVolPct.SHY ?? 2.1,
          });
        }

        // Dry-run paper rebalance preview (read-only: never executes live brokerage orders)
        const paperOrderPreview = holdings.map((h) => ({
          symbol: h.ticker,
          side: 'buy' as const,
          notionalUsd: h.allocatedUsd,
          estShares: h.estShares,
          targetWeight: h.regimeAdjustedWeight,
          dryRun: true,
        }));

        return {
          success: true,
          data: {
            engine: 'frontier-alpha-darwin-v1',
            asOfDate: snap.asOfDate,
            dataSource: snap.source,
            capitalUsd,
            regime: snap.regime,
            crowding: {
              threshold: 0.75,
              r0: snap.crowdingR0,
              crowdedPairs: snap.crowdedPairs,
            },
            falsificationSummary: {
              verdict: snap.falsification.verdict,
              alpha: snap.falsification.alpha,
              decoyPassed: snap.falsification.decoyPassed,
              passedFactors: snap.falsification.passedFactors,
              quarantinedCrowdedFactors: snap.falsification.quarantinedCrowdedFactors,
              crowdingR0Before: snap.falsification.crowdingR0Before,
              crowdingR0After: snap.falsification.crowdingR0After,
            },
            holdings,
            paperOrderPreview,
          },
          meta: {
            timestamp: new Date(),
            requestId: request.id,
            latencyMs: Date.now() - start,
          },
        };
      } catch (err) {
        logger.error({ err }, 'Darwin live regime endpoint failed');
        return reply.status(502).send({
          success: false,
          error: { code: 'UPSTREAM_ERROR', message: 'Failed to compute live Darwin regime' },
        });
      }
    }
  );

  // POST /api/v1/darwin/falsify
  fastify.post<{
    Body: {
      adjustments?: Record<string, number>;
      factorSeries?: Record<string, number[]>;
      alpha?: number;
      permutations?: number;
      seed?: number;
      centerScores?: boolean;
      enableCrowdingQuarantine?: boolean;
      crowdingCorrCap?: number;
    };
    Reply: APIResponse<unknown>;
  }>(
    '/api/v1/darwin/falsify',
    { preHandler: publicRateLimit },
    async (request, reply) => {
      const start = Date.now();
      const body = request.body ?? {};
      const rawAdj = body.adjustments;
      if (!rawAdj || typeof rawAdj !== 'object' || Object.keys(rawAdj).length === 0) {
        return reply.status(400).send({
          success: false,
          error: {
            code: 'VALIDATION_ERROR',
            message: 'adjustments object with at least one factor is required',
          },
        });
      }

      const adjEntries = Object.entries(rawAdj).slice(0, 100);
      const adjustmentsMap = new Map<string, number>();
      for (const [k, v] of adjEntries) {
        if (typeof v === 'number' && Number.isFinite(v)) {
          adjustmentsMap.set(k, v);
        }
      }
      if (adjustmentsMap.size === 0) {
        return reply.status(400).send({
          success: false,
          error: { code: 'VALIDATION_ERROR', message: 'adjustments must contain finite numbers' },
        });
      }

      let seriesMap: Map<string, number[]> | undefined;
      if (body.factorSeries && typeof body.factorSeries === 'object') {
        seriesMap = new Map<string, number[]>();
        for (const [k, arr] of Object.entries(body.factorSeries).slice(0, 100)) {
          if (Array.isArray(arr)) {
            const clean = arr.filter((v): v is number => typeof v === 'number' && Number.isFinite(v)).slice(0, 1500);
            if (clean.length >= 2) {
              seriesMap.set(k, clean);
            }
          }
        }
      }

      const report = runDeadSalmonFalsificationGate(adjustmentsMap, {
        alpha: typeof body.alpha === 'number' ? Math.max(0.001, Math.min(0.25, body.alpha)) : 0.05,
        permutations:
          typeof body.permutations === 'number'
            ? Math.max(50, Math.min(500, Math.floor(body.permutations)))
            : 200,
        seed: typeof body.seed === 'number' ? Math.floor(body.seed) : 42,
        centerScores: body.centerScores ?? true,
        enableCrowdingQuarantine: body.enableCrowdingQuarantine ?? true,
        crowdingCorrCap:
          typeof body.crowdingCorrCap === 'number'
            ? Math.max(0.3, Math.min(0.99, body.crowdingCorrCap))
            : 0.85,
        factorSeries: seriesMap,
      });

      return {
        success: true,
        data: report,
        meta: {
          timestamp: new Date(),
          requestId: request.id,
          latencyMs: Date.now() - start,
        },
      };
    }
  );

  // GET /api/v1/darwin/polytope?capital=100000
  fastify.get<{
    Querystring: { capital?: string };
    Reply: APIResponse<unknown>;
  }>(
    '/api/v1/darwin/polytope',
    { preHandler: publicRateLimit },
    async (request, reply) => {
      const start = Date.now();
      const rawCapital = Number(request.query.capital ?? 100000);
      const capitalUsd = Number.isFinite(rawCapital)
        ? Math.max(1000, Math.min(100_000_000, rawCapital))
        : 100000;

      try {
        const report = await runPolytopeOracleScan({ capitalUsd });
        return {
          success: true,
          data: report,
          meta: {
            timestamp: new Date(),
            requestId: request.id,
            latencyMs: Date.now() - start,
          },
        };
      } catch (err) {
        logger.error({ err }, 'Darwin POLYTOPE-ORACLE scan failed');
        return reply.status(502).send({
          success: false,
          error: {
            code: 'UPSTREAM_ERROR',
            message: 'Failed to run POLYTOPE-ORACLE coherence scan',
          },
        });
      }
    }
  );

  // POST /api/v1/darwin/premortem
  fastify.post<{
    Body: PreMortemRequest | undefined;
    Reply: APIResponse<unknown>;
  }>(
    '/api/v1/darwin/premortem',
    { preHandler: publicRateLimit },
    async (request) => {
      const start = Date.now();
      const body =
        request.body && typeof request.body === 'object' ? request.body : {};
      const report = evaluateThymusPreMortem(body);
      return {
        success: true,
        data: report,
        meta: {
          timestamp: new Date(),
          requestId: request.id,
          latencyMs: Date.now() - start,
        },
      };
    }
  );

  // GET /api/v1/darwin/tomography and alias /api/v1/boundary/tomography
  for (const routePath of ['/api/v1/darwin/tomography', '/api/v1/boundary/tomography']) {
    fastify.get<{
      Querystring: { preset?: string };
      Reply: APIResponse<unknown>;
    }>(
      routePath,
      { preHandler: publicRateLimit },
      async (request) => {
        const start = Date.now();
        const snapshot = getTomographyDemoSnapshot(request.query.preset);
        return {
          success: true,
          data: snapshot,
          meta: {
            timestamp: new Date(),
            requestId: request.id,
            latencyMs: Date.now() - start,
            paperTradingOnly: true,
            provesByteCommitmentOnly: true,
            pqcReservedAlg: 'ML-DSA-65',
          } as APIResponse<unknown>['meta'],
        };
      }
    );

    // POST /api/v1/darwin/tomography and alias /api/v1/boundary/tomography
    fastify.post<{
      Body: TomographyRequest | undefined;
      Reply: APIResponse<unknown>;
    }>(
      routePath,
      { preHandler: publicRateLimit },
      async (request) => {
        const start = Date.now();
        const body =
          request.body && typeof request.body === 'object' ? request.body : {};
        const report = runSilentCollapseTomography(body);
        return {
          success: true,
          data: report,
          meta: {
            timestamp: new Date(),
            requestId: request.id,
            latencyMs: Date.now() - start,
            paperTradingOnly: true,
            provesByteCommitmentOnly: true,
            pqcReservedAlg: 'ML-DSA-65',
          } as APIResponse<unknown>['meta'],
        };
      }
    );
  }

  // GET /api/v1/boundary/spectral-radar?preset=ai_stack_contagion
  fastify.get<{
    Querystring: { preset?: string };
    Reply: APIResponse<unknown>;
  }>(
    '/api/v1/boundary/spectral-radar',
    { preHandler: publicRateLimit },
    async (request) => {
      const start = Date.now();
      const snapshot = getSpectralRadarSnapshot(request.query.preset);
      return {
        success: true,
        data: snapshot,
        meta: {
          timestamp: new Date(),
          requestId: request.id,
          latencyMs: Date.now() - start,
          paperTradingOnly: true,
          provesByteCommitmentOnly: true,
          pqcReservedAlg: 'ML-DSA-65',
          specVersion: SPECTRAL_RADAR_SPEC_VERSION,
        } as APIResponse<unknown>['meta'],
      };
    }
  );

  // POST /api/v1/boundary/spectral-radar
  fastify.post<{
    Body: SpectralRadarRequest | undefined;
    Reply: APIResponse<unknown>;
  }>(
    '/api/v1/boundary/spectral-radar',
    { preHandler: publicRateLimit },
    async (request, reply) => {
      const start = Date.now();
      const body =
        request.body && typeof request.body === 'object' ? request.body : {};
      try {
        const report = runSpectralRadar(body);
        return {
          success: true,
          data: report,
          meta: {
            timestamp: new Date(),
            requestId: request.id,
            latencyMs: Date.now() - start,
            paperTradingOnly: true,
            provesByteCommitmentOnly: true,
            pqcReservedAlg: 'ML-DSA-65',
            specVersion: SPECTRAL_RADAR_SPEC_VERSION,
          } as APIResponse<unknown>['meta'],
        };
      } catch (err) {
        if (err instanceof SpectralValidationError) {
          return reply.status(400).send({
            success: false,
            error: {
              code: 'VALIDATION_ERROR',
              message: err.message,
            },
          });
        }
        logger.error({ err }, 'BoundaryCore spectral-radar POST failed');
        return reply.status(500).send({
          success: false,
          error: {
            code: 'INTERNAL_ERROR',
            message: 'Failed to compute spectral contagion radar',
          },
        });
      }
    }
  );

  // GET /api/v1/darwin/shadow-ledger?clipUsd=500&refresh=1
  fastify.get<{
    Querystring: { clipUsd?: string; refresh?: string };
    Reply: APIResponse<unknown>;
  }>(
    '/api/v1/darwin/shadow-ledger',
    { preHandler: publicRateLimit },
    async (request, reply) => {
      const start = Date.now();
      const rawClip = request.query.clipUsd !== undefined ? Number(request.query.clipUsd) : undefined;
      const clipUsd = clampShadowClipUsd(rawClip);
      const forceRefresh = request.query.refresh === '1' || request.query.refresh === 'true';

      try {
        const { report, cached } = await getCachedShadowLedger(clipUsd, forceRefresh);
        return {
          success: true,
          data: report,
          meta: {
            timestamp: new Date(),
            requestId: request.id,
            latencyMs: Date.now() - start,
            cached,
            paperTradingOnly: true,
            provesByteCommitmentOnly: true,
            pqcReservedAlg: 'ML-DSA-65',
          } as APIResponse<unknown>['meta'],
        };
      } catch (err) {
        logger.error({ err }, 'Darwin shadow-ledger GET scan failed');
        return reply.status(502).send({
          success: false,
          error: {
            code: 'UPSTREAM_ERROR',
            message: 'Failed to compute POLYTOPE-ORACLE L2 shadow ledger',
          },
        });
      }
    }
  );

  // POST /api/v1/darwin/shadow-ledger/scan
  fastify.post<{
    Body: {
      clipUsd?: number;
      forceRefresh?: boolean;
      marketOverrides?: ShadowMarketOverride[];
    } | undefined;
    Reply: APIResponse<unknown>;
  }>(
    '/api/v1/darwin/shadow-ledger/scan',
    { preHandler: publicRateLimit },
    async (request, reply) => {
      const start = Date.now();
      const body = request.body && typeof request.body === 'object' ? request.body : {};
      const clipUsd = clampShadowClipUsd(typeof body.clipUsd === 'number' ? body.clipUsd : undefined);
      const forceRefresh = body.forceRefresh === true;

      let marketOverrides: ShadowMarketOverride[] | undefined;
      if (body.marketOverrides !== undefined) {
        if (!Array.isArray(body.marketOverrides)) {
          return reply.status(400).send({
            success: false,
            error: {
              code: 'VALIDATION_ERROR',
              message: 'marketOverrides must be an array when provided',
            },
          });
        }
        marketOverrides = body.marketOverrides
          .filter(
            (ov): ov is ShadowMarketOverride =>
              Boolean(ov) &&
              typeof ov === 'object' &&
              typeof ov.id === 'string' &&
              (ov.venue === 'polymarket' || ov.venue === 'kalshi') &&
              typeof ov.marketId === 'string' &&
              typeof ov.question === 'string' &&
              Array.isArray(ov.legs) &&
              ov.legs.length >= 2
          )
          .slice(0, 20);
      }

      try {
        const { report, cached } = await getCachedShadowLedger(
          clipUsd,
          forceRefresh,
          marketOverrides
        );
        return {
          success: true,
          data: report,
          meta: {
            timestamp: new Date(),
            requestId: request.id,
            latencyMs: Date.now() - start,
            cached,
            paperTradingOnly: true,
            provesByteCommitmentOnly: true,
            pqcReservedAlg: 'ML-DSA-65',
          } as APIResponse<unknown>['meta'],
        };
      } catch (err) {
        logger.error({ err }, 'Darwin shadow-ledger POST scan failed');
        return reply.status(502).send({
          success: false,
          error: {
            code: 'UPSTREAM_ERROR',
            message: 'Failed to execute POLYTOPE-ORACLE L2 shadow ledger scan',
          },
        });
      }
    }
  );

  // GET /api/v1/darwin/ontario-rails?capital=50000
  fastify.get<{
    Querystring: { capital?: string };
    Reply: APIResponse<unknown>;
  }>(
    '/api/v1/darwin/ontario-rails',
    { preHandler: publicRateLimit },
    async (request, reply) => {
      const start = Date.now();
      const rawCapital =
        request.query.capital !== undefined ? Number(request.query.capital) : 50_000;
      const capitalUsd = Number.isFinite(rawCapital)
        ? Math.max(1000, Math.min(10_000_000, rawCapital))
        : 50_000;

      try {
        // Pull live Chokepoint Barbell prices gracefully (cache first, short read-only probe fallback)
        const barbellSymbols = ['VRT', 'FIX', 'BE', 'GLD', 'SHY', 'XLU'];
        const livePrices: Record<string, number> = {};
        const now = Date.now();
        const cacheWarm =
          regimeCache !== null && now - regimeCache.fetchedAtMs < REGIME_CACHE_TTL_MS;

        if (cacheWarm && regimeCache) {
          for (const sym of barbellSymbols) {
            const px = regimeCache.prices[sym];
            if (typeof px === 'number' && Number.isFinite(px) && px > 0) {
              livePrices[sym] = px;
            }
          }
        } else {
          await Promise.allSettled(
            barbellSymbols.map(async (sym) => {
              const bars = await Promise.race([
                server.dataProvider.getHistoricalPrices(sym, 5),
                new Promise<Price[]>((resolve) => setTimeout(() => resolve([]), 1200)),
              ]);
              if (Array.isArray(bars) && bars.length > 0) {
                const ordered = [...bars].sort(
                  (a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime()
                );
                const lastClose = ordered[ordered.length - 1]?.close;
                if (typeof lastClose === 'number' && Number.isFinite(lastClose) && lastClose > 0) {
                  livePrices[sym] = Number(lastClose.toFixed(2));
                }
              }
            })
          );
        }

        const report = await buildOntarioRailsSnapshot({
          capitalUsd,
          livePrices,
        });

        return {
          success: true,
          data: report,
          meta: {
            timestamp: new Date(),
            requestId: request.id,
            latencyMs: Date.now() - start,
            paperTradingOnly: true,
            provesByteCommitmentOnly: true,
            pqcReservedAlg: 'ML-DSA-65',
          } as APIResponse<unknown>['meta'],
        };
      } catch (err) {
        logger.error({ err }, 'Darwin ontario-rails GET snapshot failed');
        return reply.status(502).send({
          success: false,
          error: {
            code: 'UPSTREAM_ERROR',
            message: 'Failed to build Ontario-compliant paper rails snapshot',
          },
        });
      }
    }
  );

  // POST /api/v1/darwin/ontario-rails/validate
  fastify.post<{
    Body: Partial<OntarioTicketValidationRequest> | undefined;
    Reply: APIResponse<unknown>;
  }>(
    '/api/v1/darwin/ontario-rails/validate',
    { preHandler: publicRateLimit },
    async (request, reply) => {
      const start = Date.now();
      const body = request.body && typeof request.body === 'object' ? request.body : null;

      if (
        !body ||
        typeof body.venue !== 'string' ||
        body.venue.trim() === '' ||
        typeof body.category !== 'string' ||
        body.category.trim() === '' ||
        typeof body.symbolOrEvent !== 'string' ||
        body.symbolOrEvent.trim() === ''
      ) {
        return reply.status(400).send({
          success: false,
          error: {
            code: 'VALIDATION_ERROR',
            message: 'venue, category, and symbolOrEvent strings are required',
          },
        });
      }

      const report = validateOntarioPaperTicket({
        venue: body.venue,
        category: body.category,
        symbolOrEvent: body.symbolOrEvent,
        side: typeof body.side === 'string' ? body.side : undefined,
        notionalUsd: typeof body.notionalUsd === 'number' ? body.notionalUsd : undefined,
        maxNotionalUsd:
          typeof body.maxNotionalUsd === 'number' ? body.maxNotionalUsd : undefined,
        limitPrice: typeof body.limitPrice === 'number' ? body.limitPrice : undefined,
        ruleText: typeof body.ruleText === 'string' ? body.ruleText : undefined,
        endDate: typeof body.endDate === 'string' ? body.endDate : undefined,
        crowdingR0: typeof body.crowdingR0 === 'number' ? body.crowdingR0 : undefined,
        dryRun: typeof body.dryRun === 'boolean' ? body.dryRun : true,
      });

      return {
        success: true,
        data: report,
        meta: {
          timestamp: new Date(),
          requestId: request.id,
          latencyMs: Date.now() - start,
          paperTradingOnly: true,
          provesByteCommitmentOnly: true,
          pqcReservedAlg: 'ML-DSA-65',
        } as APIResponse<unknown>['meta'],
      };
    }
  );

  // GET /api/v1/darwin/rn-kernel?scenario=single_sensor_nullspace
  fastify.get<{
    Querystring: { scenario?: string };
    Reply: APIResponse<unknown>;
  }>(
    '/api/v1/darwin/rn-kernel',
    { preHandler: publicRateLimit },
    async (request) => {
      const start = Date.now();
      const snapshot = getRnKernelDemoSnapshot(request.query.scenario);
      return {
        success: true,
        data: snapshot,
        meta: {
          timestamp: new Date(),
          requestId: request.id,
          latencyMs: Date.now() - start,
          paperTradingOnly: true,
          ordersPlaced: 0,
          provesByteCommitmentOnly: true,
          pqcReservedAlg: 'ML-DSA-65',
          schemaVersion: RN_KERNEL_SCHEMA_VERSION,
        } as APIResponse<unknown>['meta'],
      };
    }
  );

  // POST /api/v1/darwin/rn-kernel/audit
  fastify.post<{
    Body: RnKernelAuditRequest | undefined;
    Reply: APIResponse<unknown>;
  }>(
    '/api/v1/darwin/rn-kernel/audit',
    { preHandler: publicRateLimit },
    async (request, reply) => {
      const start = Date.now();
      const body =
        request.body && typeof request.body === 'object' && !Array.isArray(request.body)
          ? request.body
          : null;
      if (!body) {
        return reply.status(400).send({
          success: false,
          error: {
            code: 'VALIDATION_ERROR',
            message: 'Request body must be a JSON object',
          },
        });
      }

      try {
        const report = runRnKernelAudit(body);
        return {
          success: true,
          data: report,
          meta: {
            timestamp: new Date(),
            requestId: request.id,
            latencyMs: Date.now() - start,
            paperTradingOnly: true,
            ordersPlaced: 0,
            provesByteCommitmentOnly: true,
            pqcReservedAlg: 'ML-DSA-65',
            schemaVersion: RN_KERNEL_SCHEMA_VERSION,
          } as APIResponse<unknown>['meta'],
        };
      } catch (err) {
        if (err instanceof RnKernelValidationError) {
          return reply.status(400).send({
            success: false,
            error: {
              code: 'VALIDATION_ERROR',
              message: err.message,
            },
          });
        }
        logger.error({ err }, 'Darwin RN-Kernel audit POST failed');
        return reply.status(500).send({
          success: false,
          error: {
            code: 'INTERNAL_ERROR',
            message: 'Failed to execute RN-Kernel audit',
          },
        });
      }
    }
  );

  // POST /api/v1/darwin/admission-audit (Martingale-CEGAR SupFDR + Aldridge Nonstationary Tau Gate)
  fastify.post<{
    Body: {
      candidates?: MartingaleRuleCandidate[];
      config?: MartingaleAdmissionConfig;
      tauGate?: NonstationaryTauInput;
    };
    Reply: APIResponse<unknown>;
  }>(
    '/api/v1/darwin/admission-audit',
    { preHandler: publicRateLimit },
    async (request, reply) => {
      const start = Date.now();
      const body = request.body;
      if (!body || !Array.isArray(body.candidates) || body.candidates.length === 0) {
        return reply.status(400).send({
          success: false,
          error: {
            code: 'VALIDATION_ERROR',
            message: 'candidates array is required for Martingale-CEGAR admission audit',
          },
        });
      }

      const admission = evaluateMartingaleAdmission(body.candidates, body.config);
      const tauGate = body.tauGate ? computeNonstationaryTauGate(body.tauGate) : null;
      const payload = {
        engine: 'frontier-alpha-martingale-cegar-v1' as const,
        dryRun: true as const,
        paperTradingOnly: true as const,
        ordersPlaced: 0 as const,
        admission,
        tauGate,
        evaluatedAt: new Date().toISOString(),
      };
      const seal = forensicSeal.issue('martingale_admission', payload);

      return {
        success: true,
        data: { ...payload, seal },
        meta: {
          timestamp: new Date(),
          requestId: request.id,
          latencyMs: Date.now() - start,
          paperTradingOnly: true,
          ordersPlaced: 0,
          provesByteCommitmentOnly: true,
          pqcReservedAlg: 'ML-DSA-65',
        } as APIResponse<unknown>['meta'],
      };
    }
  );

  // POST /api/v1/darwin/kyle-impact (The Missing Response Rule arXiv:2612.19340 + PVSLOB arXiv:2612.31148)
  fastify.post<{
    Body: {
      book?: NormalizedOrderBook;
      side?: 'BUY' | 'SELL';
      clipUsd?: number;
      grossEdgeBps?: number;
    };
    Reply: APIResponse<unknown>;
  }>(
    '/api/v1/darwin/kyle-impact',
    { preHandler: publicRateLimit },
    async (request, reply) => {
      const start = Date.now();
      const body = request.body;
      if (!body || !body.book || !Array.isArray(body.book.bids) || !Array.isArray(body.book.asks)) {
        return reply.status(400).send({
          success: false,
          error: {
            code: 'VALIDATION_ERROR',
            message: 'book with bids and asks arrays is required for Kyle impact audit',
          },
        });
      }

      const report = evaluateKyleMicrostructure(
        body.book,
        body.side === 'SELL' ? 'SELL' : 'BUY',
        body.clipUsd ?? 500,
        body.grossEdgeBps ?? 50
      );

      return {
        success: true,
        data: {
          ...report,
          dryRun: true,
          paperTradingOnly: true,
          ordersPlaced: 0,
        },
        meta: {
          timestamp: new Date(),
          requestId: request.id,
          latencyMs: Date.now() - start,
          paperTradingOnly: true,
          ordersPlaced: 0,
        } as APIResponse<unknown>['meta'],
      };
    }
  );
}
