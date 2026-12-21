import type { FastifyInstance } from 'fastify';
import { forensicSeal, type SealedReceipt } from '../forensics/ForensicSeal.js';
import {
  evaluatePreQDayReadiness,
  filterFinancialRecordsByConsent,
  issueApexPairedReceipt,
  type ApexPairedReceiptInput,
  type OpenFinanceConsentLevel,
  type RawFinancialRecord,
} from '../forensics/ApexPairedReceipt.js';
import type { APIResponse } from '../types/index.js';

/**
 * ForensicSeal routes (IDEA-FF-4).
 *
 * PUBLIC by design — the whole point of a seal is that a third party can
 * verify it without an account or any trust in our database.
 *
 * GET  /api/v1/seal/public-key — this server's current verification key
 * POST /api/v1/seal/verify     — verify a receipt (+ optionally its subject)
 */
export async function sealRoutes(fastify: FastifyInstance) {
  fastify.get<{ Reply: APIResponse<unknown> }>('/api/v1/seal/public-key', async () => {
    return {
      success: true,
      data: {
        algorithm: 'Ed25519',
        pqcReservedAlg: 'ML-DSA-65',
        format: 'spki-der-base64',
        publicKey: forensicSeal.publicKey,
        keyMode: forensicSeal.keyMode,
        paper_trading_only: true,
        proves_byte_commitment_only: true,
      },
    };
  });

  fastify.post<{
    Body: { receipt?: SealedReceipt; subject?: unknown };
    Reply: APIResponse<unknown>;
  }>('/api/v1/seal/verify', async (request, reply) => {
    const { receipt, subject } = request.body ?? {};

    if (
      !receipt ||
      typeof receipt.sealId !== 'string' ||
      typeof receipt.subjectHash !== 'string' ||
      typeof receipt.publicKey !== 'string' ||
      typeof receipt.signature !== 'string'
    ) {
      return reply.status(400).send({
        success: false,
        error: { code: 'VALIDATION_ERROR', message: 'A complete receipt object is required' },
      });
    }

    const result = forensicSeal.verify(receipt, subject);
    return {
      success: true,
      data: {
        ...result,
        pqcReservedAlg: 'ML-DSA-65',
        paper_trading_only: true,
        proves_byte_commitment_only: true,
        scope_and_non_leakage: {
          proves_byte_commitment_only: true,
          proves_factual_truth: false,
          proves_no_data_exfiltration: false,
          paper_trading_only: true,
        },
      },
    };
  });

  // POST /api/v1/seal/apex-pair (APEX paired pre-trade / post-window receipt + evidence budget)
  fastify.post<{
    Body: Partial<ApexPairedReceiptInput>;
    Reply: APIResponse<unknown>;
  }>('/api/v1/seal/apex-pair', async (request, reply) => {
    const body = request.body ?? {};
    if (!body.preTradeSeal || typeof body.realizedWindowLabel !== 'string') {
      return reply.status(400).send({
        success: false,
        error: {
          code: 'VALIDATION_ERROR',
          message: 'preTradeSeal and realizedWindowLabel are required',
        },
      });
    }

    const bundle = issueApexPairedReceipt({
      preTradeSeal: body.preTradeSeal,
      postWindowSubject: body.postWindowSubject ?? {},
      realizedWindowLabel: body.realizedWindowLabel,
      evidenceFences: body.evidenceFences,
    });

    return { success: true, data: bundle };
  });

  // POST /api/v1/seal/consent-export (Open-Finance MCP Consent Gateway L1/L3/L5, arXiv:2612.31188)
  fastify.post<{
    Body: { records?: RawFinancialRecord[]; consentLevel?: OpenFinanceConsentLevel };
    Reply: APIResponse<unknown>;
  }>('/api/v1/seal/consent-export', async (request, reply) => {
    const body = request.body ?? {};
    if (!Array.isArray(body.records)) {
      return reply.status(400).send({
        success: false,
        error: { code: 'VALIDATION_ERROR', message: 'records array is required' },
      });
    }
    const level: OpenFinanceConsentLevel =
      body.consentLevel === 'L1_FULL' ||
      body.consentLevel === 'L3_CATEGORY_ONLY' ||
      body.consentLevel === 'L5_TOTALS_ONLY'
        ? body.consentLevel
        : 'L3_CATEGORY_ONLY';

    return {
      success: true,
      data: filterFinancialRecordsByConsent(body.records, level),
    };
  });

  // GET /api/v1/seal/pre-q-day (Pre-Q-Day Watch P-256 2027-03-15 cliff readiness, arXiv:2612.25886)
  fastify.get<{ Reply: APIResponse<unknown> }>('/api/v1/seal/pre-q-day', async () => {
    return {
      success: true,
      data: evaluatePreQDayReadiness(),
    };
  });
}
