/**
 * FRONTIER ALPHA - POLYTOPE-ORACLE Kyle Price-Impact & PVSLOB Microstructure Gate
 *
 * Pure-TypeScript microstructure risk module implementing:
 *  1. The Missing Response Rule (arXiv:2612.19340, Dec 2026):
 *     Reasoning LMs placed in Kyle (1985) insider trading ignore Bayesian market-maker
 *     order-flow inference and over-trade >5x their informational edge in 20-33% of orders.
 *     This module estimates live L2 Kyle slope lambda (bps per $1k notional), computes the
 *     optimal impact-adjusted clip size, flags >5x over-trade clips, and emits the explicit
 *     one-sentence response rule prompt that restores optimal sizing in downstream LLM agents.
 *  2. Beyond DeepLOB PVSLOB/VGLOB Features (arXiv:2612.31148, Dec 2026):
 *     Separated price/volume normalization and top-of-book order-book imbalance (OBI) +
 *     spread-gated liquidity stress telemetry.
 *
 * Strictly read-only analytical telemetry: dryRun=true, paperTradingOnly=true, ordersPlaced=0.
 */

import type { NormalizedOrderBook } from './PolytopeShadowLogger.js';

export type KyleImpactVerdict =
  | 'CLEAN_IMPACT_BUDGET'
  | 'ELEVATED_IMPACT'
  | 'IMPACT_EATEN_OVERTRADE';

export interface KyleMicrostructureReport {
  side: 'BUY' | 'SELL';
  clipUsd: number;
  grossEdgeBps: number;
  /** Estimated Kyle linear impact slope in bps per $1,000 notional traded. */
  kyleLambdaBpsPer1kUsd: number;
  /** Modeled permanent + temporary price impact for the requested clip (bps). */
  estimatedImpactBps: number;
  /** Remaining net edge after subtracting Kyle price impact (bps). */
  impactAdjustedNetEdgeBps: number;
  /** Optimal Kyle (1985) clip size Q* = edge / (2 * lambda) in USD. */
  optimalKyleClipUsd: number;
  /** Ratio clipUsd / optimalKyleClipUsd; >5.0 flags severe insider-blindness over-trading. */
  overtradeMultiple: number;
  /** Separated price-volume top-5 order book imbalance in [-1, 1] (arXiv:2612.31148). */
  orderBookImbalance: number;
  /** Bid-ask spread in bps from top of book. */
  spreadBps: number;
  /** Spread-gated microstructure fragility score in [0, 1] (VGLOB-inspired). */
  volatilityGateScore: number;
  verdict: KyleImpactVerdict;
  /** Explicit one-sentence Kyle response rule injected into LLM agent prompts (arXiv:2612.19340). */
  responseRulePrompt: string;
  citations: string[];
}

/**
 * Formats the explicit market-maker inference sentence proven in arXiv:2612.19340
 * to restore optimal order sizing and suppress >5x over-trading in reasoning LMs.
 */
export function formatKyleResponseRulePrompt(
  kyleLambdaBpsPer1kUsd: number,
  optimalKyleClipUsd: number
): string {
  return (
    `Response rule (Kyle 1985): The market maker infers informed order flow from your trade size ` +
    `and shifts execution price by approximately ${kyleLambdaBpsPer1kUsd.toFixed(2)} bps per $1,000 traded; ` +
    `size your clip at or below $${optimalKyleClipUsd.toFixed(0)} so your own price impact does not erase your edge.`
  );
}

/**
 * Estimates Kyle's lambda and separated PVSLOB/VGLOB microstructure metrics from a normalized L2 book.
 */
export function evaluateKyleMicrostructure(
  book: NormalizedOrderBook,
  side: 'BUY' | 'SELL',
  clipUsd: number,
  grossEdgeBps: number
): KyleMicrostructureReport {
  const safeClip = Math.max(1, Number.isFinite(clipUsd) ? clipUsd : 500);
  const safeEdge = Number.isFinite(grossEdgeBps) ? grossEdgeBps : 0;

  const levels = side === 'BUY' ? book.asks : book.bids;
  const mid =
    book.midPrice && book.midPrice > 0
      ? book.midPrice
      : levels[0]?.price && levels[0].price > 0
        ? levels[0].price
        : 0.5;

  // Compute separated volume imbalance across top 5 levels (PVSLOB stream separation).
  const topBids = book.bids.slice(0, 5);
  const topAsks = book.asks.slice(0, 5);
  const bidVolUsd = topBids.reduce((s, l) => s + Math.max(0, l.price * l.size), 0);
  const askVolUsd = topAsks.reduce((s, l) => s + Math.max(0, l.price * l.size), 0);
  const totalTopVol = bidVolUsd + askVolUsd;
  const orderBookImbalance = totalTopVol > 1e-9 ? (bidVolUsd - askVolUsd) / totalTopVol : 0;

  // Estimate linear Kyle slope lambda (bps per $1k) via cumulative depth-weighted price sweep.
  let cumUsd = 0;
  let weightedPriceDistBps = 0;
  let totalDepthUsd = 0;

  for (const lvl of levels.slice(0, 10)) {
    const px = Number.isFinite(lvl.price) && lvl.price > 0 ? lvl.price : mid;
    const notional = Math.max(0, px * (Number.isFinite(lvl.size) ? lvl.size : 0));
    if (notional <= 0) continue;
    totalDepthUsd += notional;
    const distBps = (Math.abs(px - mid) / mid) * 10_000;
    const take = Math.min(notional, Math.max(0, safeClip - cumUsd));
    if (take > 0) {
      weightedPriceDistBps += take * distBps;
      cumUsd += take;
    }
  }

  const spreadBps = Number.isFinite(book.spreadBps) ? Math.max(0, book.spreadBps) : 0;
  // Minimum structural Kyle impact floor derived from half-spread + inverse top-10 depth.
  const depthScalePer1k = totalDepthUsd > 1e-6 ? (1000 / totalDepthUsd) * Math.max(10, spreadBps) : 500;
  const sweepImpactBps = cumUsd > 0 ? weightedPriceDistBps / cumUsd : depthScalePer1k;
  const kyleLambdaBpsPer1kUsd = Math.max(
    0.5,
    (sweepImpactBps / Math.max(0.05, safeClip / 1000)) * 0.5 + depthScalePer1k * 0.5
  );

  // Permanent + temporary impact for requested clip: delta_p = lambda * (Q / 1000).
  const estimatedImpactBps = kyleLambdaBpsPer1kUsd * (safeClip / 1000);
  const impactAdjustedNetEdgeBps = safeEdge - estimatedImpactBps;

  // Kyle (1985) optimal informed order size maximizes Q * (edge - lambda * Q) => Q* = edge / (2 * lambda).
  const optimalKyleClipUsd =
    safeEdge > 0 ? Math.max(0, (safeEdge / (2 * kyleLambdaBpsPer1kUsd)) * 1000) : 0;

  const overtradeMultiple =
    optimalKyleClipUsd > 1e-6 ? safeClip / optimalKyleClipUsd : safeClip > 0 ? 999 : 0;

  // VGLOB-inspired volatility/spread gate score in [0, 1].
  const spreadComponent = Math.min(1, spreadBps / 250);
  const imbalanceComponent = Math.abs(orderBookImbalance);
  const volatilityGateScore = Math.min(1, 0.65 * spreadComponent + 0.35 * imbalanceComponent);

  let verdict: KyleImpactVerdict;
  if (impactAdjustedNetEdgeBps <= 0 || overtradeMultiple > 5.0) {
    verdict = 'IMPACT_EATEN_OVERTRADE';
  } else if (overtradeMultiple > 1.5 || estimatedImpactBps > safeEdge * 0.4) {
    verdict = 'ELEVATED_IMPACT';
  } else {
    verdict = 'CLEAN_IMPACT_BUDGET';
  }

  return {
    side,
    clipUsd: safeClip,
    grossEdgeBps: safeEdge,
    kyleLambdaBpsPer1kUsd,
    estimatedImpactBps,
    impactAdjustedNetEdgeBps,
    optimalKyleClipUsd,
    overtradeMultiple,
    orderBookImbalance,
    spreadBps,
    volatilityGateScore,
    verdict,
    responseRulePrompt: formatKyleResponseRulePrompt(kyleLambdaBpsPer1kUsd, optimalKyleClipUsd),
    citations: ['arXiv:2612.19340', 'arXiv:2612.31148'],
  };
}
