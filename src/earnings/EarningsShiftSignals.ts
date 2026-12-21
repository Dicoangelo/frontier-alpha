/**
 * FRONTIER ALPHA - Earnings Distribution-Shift & Semantic Dispersion Signals
 *
 * Pure-TypeScript, zero-external-dependency earnings risk telemetry implementing:
 *  1. Earnings-Driven IV Surface Discontinuity Detector (arXiv:2612.21344, Event-LoRA):
 *     Ordinary-day IV models degrade 6.0x-7.9x on scheduled earnings transitions. Flags
 *     when near-term earnings IV diverges sharply from ordinary-day realized/implied baselines
 *     so downstream pricing switches out of ordinary-day transfer mode.
 *  2. Earnings Call Semantic Dispersion Score (arXiv:2612.14020, Luchetti & Cerqueti):
 *     Measures intra-call sentence cosine dispersion (1 - mean pairwise sentence similarity)
 *     using deterministic TF-IDF token vectors. Higher dispersion (ambiguous / scattered
 *     management messaging) predicts negative 30-day cumulative abnormal returns (CAR).
 *  3. Regularized Economic Attribute Balance (arXiv:2612.17923, Chen, Kelly & Xiu):
 *     Extracts cash-flow vs guidance-revision directional surprise beyond headline EPS.
 */

export type EarningsShiftRegime =
  | 'ORDINARY_DAY_CONTINUOUS'
  | 'ELEVATED_EVENT_SHIFT'
  | 'EXTREME_DISCONTINUITY';

export interface EarningsIvShiftReport {
  symbol: string;
  ordinaryDayIv: number;
  earningsEventIv: number;
  ivDiscontinuityRatio: number;
  daysToEarnings: number;
  regime: EarningsShiftRegime;
  ordinaryModelDegradationWarning: boolean;
  recommendedAdapter: 'ORDINARY_BACKBONE' | 'EVENT_LORA_TRANSFER';
  citations: string[];
}

export interface SemanticDispersionReport {
  sentenceCount: number;
  meanPairwiseCosine: number;
  /** Semantic dispersion in [0, 1] = 1 - meanPairwiseCosine (higher = more opaque/scattered). */
  semanticDispersionScore: number;
  car30dSignal: 'CONSTRUCTIVE_COHERENT' | 'NEUTRAL' | 'NEGATIVE_CAR_DRAG_WARNING';
  cashFlowToneScore: number;
  revisionToneScore: number;
  citations: string[];
}

const STOP_WORDS = new Set([
  'the', 'and', 'for', 'that', 'this', 'with', 'from', 'are', 'was', 'were', 'been',
  'have', 'has', 'had', 'our', 'we', 'you', 'they', 'their', 'will', 'would', 'could',
  'about', 'into', 'over', 'also', 'more', 'than', 'very', 'some', 'such', 'which',
]);

const POSITIVE_CASHFLOW_TERMS = [
  'cash', 'margin', 'margins', 'operating', 'free', 'fcf', 'ebitda', 'profit',
  'backlog', 'expansion', 'raised', 'raise', 'accelerating', 'record', 'strong',
];

const NEGATIVE_REVISION_TERMS = [
  'headwind', 'headwinds', 'softness', 'delay', 'delayed', 'uncertain', 'uncertainty',
  'lowered', 'cut', 'pressure', 'compression', 'churn', 'slowdown', 'macro', 'cautious',
];

/**
 * Classifies earnings-day IV surface discontinuity vs ordinary trading days (arXiv:2612.21344).
 */
export function evaluateEarningsIvShift(
  symbol: string,
  ordinaryDayIv: number,
  earningsEventIv: number,
  daysToEarnings: number
): EarningsIvShiftReport {
  const safeBase = Math.max(1e-4, Number.isFinite(ordinaryDayIv) ? ordinaryDayIv : 0.25);
  const safeEvent = Math.max(1e-4, Number.isFinite(earningsEventIv) ? earningsEventIv : safeBase);
  const ratio = safeEvent / safeBase;
  const days = Math.max(0, Math.floor(Number.isFinite(daysToEarnings) ? daysToEarnings : 30));

  let regime: EarningsShiftRegime;
  if (days <= 7 && ratio >= 1.75) {
    regime = 'EXTREME_DISCONTINUITY';
  } else if (days <= 14 && ratio >= 1.3) {
    regime = 'ELEVATED_EVENT_SHIFT';
  } else {
    regime = 'ORDINARY_DAY_CONTINUOUS';
  }

  return {
    symbol: (symbol || 'UNKNOWN').toUpperCase(),
    ordinaryDayIv: safeBase,
    earningsEventIv: safeEvent,
    ivDiscontinuityRatio: ratio,
    daysToEarnings: days,
    regime,
    ordinaryModelDegradationWarning: regime !== 'ORDINARY_DAY_CONTINUOUS',
    recommendedAdapter:
      regime === 'ORDINARY_DAY_CONTINUOUS' ? 'ORDINARY_BACKBONE' : 'EVENT_LORA_TRANSFER',
    citations: ['arXiv:2612.21344'],
  };
}

function tokenize(sentence: string): string[] {
  return sentence
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 3 && !STOP_WORDS.has(w));
}

/**
 * Computes intra-call sentence semantic dispersion (arXiv:2612.14020) plus
 * cash-flow / revision tone indicators (arXiv:2612.17923).
 */
export function computeEarningsSemanticDispersion(
  transcriptOrFilingText: string
): SemanticDispersionReport {
  const rawSentences = (transcriptOrFilingText || '')
    .split(/(?<=[.!?])\s+|\n+/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 12);

  const tokenized = rawSentences.map(tokenize).filter((toks) => toks.length >= 2);
  const m = tokenized.length;

  if (m < 2) {
    return {
      sentenceCount: m,
      meanPairwiseCosine: 1,
      semanticDispersionScore: 0,
      car30dSignal: 'NEUTRAL',
      cashFlowToneScore: 0,
      revisionToneScore: 0,
      citations: ['arXiv:2612.14020', 'arXiv:2612.17923'],
    };
  }

  // Document frequency for TF-IDF weighting
  const df = new Map<string, number>();
  for (const toks of tokenized) {
    const uniq = new Set(toks);
    for (const w of uniq) {
      df.set(w, (df.get(w) ?? 0) + 1);
    }
  }

  // Build normalized TF-IDF vectors per sentence
  const vectors: Array<Map<string, number>> = tokenized.map((toks) => {
    const tf = new Map<string, number>();
    for (const w of toks) tf.set(w, (tf.get(w) ?? 0) + 1);

    const vec = new Map<string, number>();
    let normSq = 0;
    for (const [w, count] of tf) {
      const idf = Math.log((m + 1) / ((df.get(w) ?? 1) + 1)) + 1;
      const val = (count / toks.length) * idf;
      vec.set(w, val);
      normSq += val * val;
    }
    const norm = Math.sqrt(Math.max(1e-12, normSq));
    for (const [w, val] of vec) vec.set(w, val / norm);
    return vec;
  });

  // Cap pairwise checks to first 80 sentences for O(1) bounded server latency
  const cap = Math.min(m, 80);
  let cosSum = 0;
  let pairs = 0;
  for (let i = 0; i < cap; i++) {
    const vi = vectors[i];
    for (let j = i + 1; j < cap; j++) {
      const vj = vectors[j];
      let dot = 0;
      for (const [w, val] of vi) {
        const other = vj.get(w);
        if (other !== undefined) dot += val * other;
      }
      cosSum += Math.max(0, Math.min(1, dot));
      pairs++;
    }
  }

  const meanPairwiseCosine = pairs > 0 ? cosSum / pairs : 1;
  const semanticDispersionScore = Math.max(0, Math.min(1, 1 - meanPairwiseCosine));

  // Cash-flow vs downward-revision lexical balance (arXiv:2612.17923 RIE proxy)
  const allToks = tokenized.flat();
  const posSet = new Set(POSITIVE_CASHFLOW_TERMS);
  const negSet = new Set(NEGATIVE_REVISION_TERMS);
  let posHits = 0;
  let negHits = 0;
  for (const w of allToks) {
    if (posSet.has(w)) posHits++;
    if (negSet.has(w)) negHits++;
  }
  const denom = Math.max(1, posHits + negHits);
  const cashFlowToneScore = (posHits - negHits) / denom;
  const revisionToneScore = -negHits / Math.max(1, allToks.length / 10);

  let car30dSignal: SemanticDispersionReport['car30dSignal'];
  if (semanticDispersionScore >= 0.85) {
    car30dSignal = 'NEGATIVE_CAR_DRAG_WARNING';
  } else if (semanticDispersionScore <= 0.65 && cashFlowToneScore >= 0) {
    car30dSignal = 'CONSTRUCTIVE_COHERENT';
  } else {
    car30dSignal = 'NEUTRAL';
  }

  return {
    sentenceCount: m,
    meanPairwiseCosine,
    semanticDispersionScore,
    car30dSignal,
    cashFlowToneScore,
    revisionToneScore,
    citations: ['arXiv:2612.14020', 'arXiv:2612.17923'],
  };
}
