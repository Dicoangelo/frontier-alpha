/**
 * FRONTIER ALPHA - APEX Paired Receipts, Open-Finance Consent Gateway & Pre-Q-Day Readiness
 *
 * Pure-TypeScript, zero-external-dependency governance & verification module implementing:
 *  1. APEX Paired Pre-Trade / Post-Window Receipts + Revision-Fenced Decision Certificates
 *     (ROADMAP.md Item 1 + arXiv:2612.31172): links an immutable pre-trade ForensicSeal
 *     to its post-window realization receipt with explicit observation-budget accounting,
 *     emitting zero-upload JSON bundles directly verifiable at hq.metaventionsai.com/audit.
 *  2. Open-Finance MCP Privacy Consent Gateway (arXiv:2612.31188, Dec 2026):
 *     Enforces user-consented privacy tiers (L1_FULL, L3_CATEGORY_ONLY, L5_TOTALS_ONLY)
 *     inside the trusted server boundary before sharing portfolio/ledger rows with AI agents.
 *  3. Pre-Q-Day Cryptographic Readiness Check (arXiv:2612.25886 + arXiv:2612.02416):
 *     Tracks days remaining until the 2027-03-15 browser P-256 CA distrust cliff while
 *     documenting ML-DSA-65 crypto-agile readiness.
 */

import { createHash } from 'node:crypto';
import { canonicalize } from './canonical.js';
import { forensicSeal, type SealedReceipt } from './ForensicSeal.js';

export type OpenFinanceConsentLevel = 'L1_FULL' | 'L3_CATEGORY_ONLY' | 'L5_TOTALS_ONLY';

export interface EvidenceBudgetFence {
  sourceSystem: string;
  revisionFenceStart: string;
  revisionFenceEnd: string;
  queriesUsed: number;
  queryBudget: number;
  abstainedEarly: boolean;
}

export interface ApexPairedReceiptInput {
  preTradeSeal: SealedReceipt;
  postWindowSubject: unknown;
  realizedWindowLabel: string;
  evidenceFences?: EvidenceBudgetFence[];
}

export interface ApexPairedReceiptPayload {
  schemaVersion: 'apex_paired_receipt.v0.1';
  engine: 'frontier-alpha-apex-receipt-v1';
  auditorCompatTarget: 'https://hq.metaventionsai.com/audit';
  dryRun: true;
  paperTradingOnly: true;
  ordersPlaced: 0;
  pqcReservedAlg: 'ML-DSA-65';
  preTradeSealId: string;
  preTradeIssuedAt: string;
  preTradeSubjectHash: string;
  preTradeSignatureValid: boolean;
  realizedWindowLabel: string;
  postWindowSubjectHash: string;
  evidenceFences: EvidenceBudgetFence[];
  pairedAt: string;
  citations: string[];
}

export interface ApexPairedReceiptBundle extends ApexPairedReceiptPayload {
  seal: SealedReceipt;
}

export interface RawFinancialRecord {
  id: string;
  date: string;
  merchantOrSymbol: string;
  category: string;
  amountUsd: number;
  accountMask?: string;
}

export interface ConsentFilteredExport {
  consentLevel: OpenFinanceConsentLevel;
  recordCount: number;
  totalAmountUsd: number;
  rows: Array<Record<string, unknown>>;
  redactedFields: string[];
  citations: string[];
}

export interface PreQDayReadinessReport {
  asOfDate: string;
  p256BrowserDistrustDate: '2027-03-15';
  daysUntilP256Cliff: number;
  activeReceiptAlgorithm: 'Ed25519';
  pqcReservedAlgorithm: 'ML-DSA-65';
  mlDsaGalacticAttackThreatStatus: 'INTACT_THERMODYNAMICALLY_UNREALIZABLE';
  recommendedAction: string;
  citations: string[];
}

/**
 * Issues an Ed25519-sealed APEX paired receipt linking a verified pre-trade commitment
 * to its post-window realized outcome and revision-fenced evidence budget (arXiv:2612.31172).
 */
export function issueApexPairedReceipt(
  input: ApexPairedReceiptInput
): ApexPairedReceiptBundle {
  const preCheck = forensicSeal.verify(input.preTradeSeal);
  const postWindowSubjectHash = createHash('sha256')
    .update(canonicalize(input.postWindowSubject))
    .digest('hex');

  const payload: ApexPairedReceiptPayload = {
    schemaVersion: 'apex_paired_receipt.v0.1',
    engine: 'frontier-alpha-apex-receipt-v1',
    auditorCompatTarget: 'https://hq.metaventionsai.com/audit',
    dryRun: true,
    paperTradingOnly: true,
    ordersPlaced: 0,
    pqcReservedAlg: 'ML-DSA-65',
    preTradeSealId: input.preTradeSeal.sealId,
    preTradeIssuedAt: input.preTradeSeal.issuedAt,
    preTradeSubjectHash: input.preTradeSeal.subjectHash,
    preTradeSignatureValid: preCheck.valid,
    realizedWindowLabel: input.realizedWindowLabel,
    postWindowSubjectHash,
    evidenceFences: input.evidenceFences ?? [],
    pairedAt: new Date().toISOString(),
    citations: ['arXiv:2612.31172', 'arXiv:2612.02416'],
  };

  const seal = forensicSeal.issue('apex_paired_receipt', payload);
  return { ...payload, seal };
}

/**
 * Open-Finance MCP Consent Gateway filter (arXiv:2612.31188).
 * Enforces privacy minimization strictly inside the trusted server boundary:
 *  - L1_FULL: strips identity/account masks, preserves record detail
 *  - L3_CATEGORY_ONLY: strips exact dates, IDs, account masks, and merchant names (month + category + amount)
 *  - L5_TOTALS_ONLY: releases zero individual rows, only aggregated category totals
 */
export function filterFinancialRecordsByConsent(
  records: RawFinancialRecord[],
  level: OpenFinanceConsentLevel
): ConsentFilteredExport {
  const safeRecords = Array.isArray(records) ? records : [];
  const totalAmountUsd = safeRecords.reduce(
    (sum, r) => sum + (Number.isFinite(r.amountUsd) ? r.amountUsd : 0),
    0
  );

  if (level === 'L5_TOTALS_ONLY') {
    const byCat = new Map<string, { category: string; count: number; totalUsd: number }>();
    for (const r of safeRecords) {
      const cat = r.category || 'uncategorized';
      const prev = byCat.get(cat) ?? { category: cat, count: 0, totalUsd: 0 };
      prev.count += 1;
      prev.totalUsd += Number.isFinite(r.amountUsd) ? r.amountUsd : 0;
      byCat.set(cat, prev);
    }
    return {
      consentLevel: level,
      recordCount: safeRecords.length,
      totalAmountUsd,
      rows: Array.from(byCat.values()),
      redactedFields: ['id', 'date', 'month', 'merchantOrSymbol', 'accountMask', 'rawRows'],
      citations: ['arXiv:2612.31188'],
    };
  }

  if (level === 'L3_CATEGORY_ONLY') {
    return {
      consentLevel: level,
      recordCount: safeRecords.length,
      totalAmountUsd,
      rows: safeRecords.map((r) => ({
        month: (r.date || '').slice(0, 7) || 'unknown',
        category: r.category || 'uncategorized',
        amountUsd: Number.isFinite(r.amountUsd) ? r.amountUsd : 0,
      })),
      redactedFields: ['id', 'exactDate', 'merchantOrSymbol', 'accountMask'],
      citations: ['arXiv:2612.31188'],
    };
  }

  // L1_FULL still strips raw account identifiers/masks inside the trusted boundary.
  return {
    consentLevel: 'L1_FULL',
    recordCount: safeRecords.length,
    totalAmountUsd,
    rows: safeRecords.map((r) => ({
      date: r.date,
      merchantOrSymbol: r.merchantOrSymbol,
      category: r.category || 'uncategorized',
      amountUsd: Number.isFinite(r.amountUsd) ? r.amountUsd : 0,
    })),
    redactedFields: ['id', 'accountMask'],
    citations: ['arXiv:2612.31188'],
  };
}

/**
 * Evaluates readiness ahead of the Chrome/Edge/Safari P-256 CA distrust cliff (2027-03-15, arXiv:2612.25886).
 */
export function evaluatePreQDayReadiness(asOf = new Date()): PreQDayReadinessReport {
  const cliff = new Date('2027-03-15T00:00:00Z');
  const diffDays = Math.ceil((cliff.getTime() - asOf.getTime()) / (1000 * 60 * 60 * 24));

  return {
    asOfDate: asOf.toISOString().slice(0, 10),
    p256BrowserDistrustDate: '2027-03-15',
    daysUntilP256Cliff: diffDays,
    activeReceiptAlgorithm: 'Ed25519',
    pqcReservedAlgorithm: 'ML-DSA-65',
    mlDsaGalacticAttackThreatStatus: 'INTACT_THERMODYNAMICALLY_UNREALIZABLE',
    recommendedAction:
      diffDays <= 120
        ? 'Audit upstream TLS certificate chains for P-256 CA anchors before 2027-03-15; keep ML-DSA-65 dual-sig slot enabled.'
        : 'Track upstream PQC key exchange and retain ML-DSA-65 crypto-agile receipt slot.',
    citations: ['arXiv:2612.25886', 'arXiv:2612.02416'],
  };
}
