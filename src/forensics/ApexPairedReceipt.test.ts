import { describe, it, expect } from 'vitest';
import {
  evaluatePreQDayReadiness,
  filterFinancialRecordsByConsent,
  issueApexPairedReceipt,
} from './ApexPairedReceipt.js';
import { forensicSeal } from './ForensicSeal.js';

describe('ApexPairedReceipt, Open-Finance Consent & Pre-Q-Day Readiness (Wave 3A)', () => {
  it('links pre-trade and post-window ForensicSeal receipts with valid Ed25519 verification', () => {
    const preTradeSeal = forensicSeal.issue('spectral_radar_snapshot', {
      preset: 'ai_stack_contagion',
      eRank: 2.41,
    });
    const paired = issueApexPairedReceipt({
      preTradeSeal,
      postWindowSubject: { realizedReturn5d: 0.014, realizedVol: 0.16 },
      realizedWindowLabel: '5d_paper_window',
      evidenceFences: [
        {
          sourceSystem: 'yahoo_finance',
          revisionFenceStart: '2026-12-16T00:00:00Z',
          revisionFenceEnd: '2026-12-21T00:00:00Z',
          queriesUsed: 2,
          queryBudget: 4,
          abstainedEarly: true,
        },
      ],
    });

    expect(paired.preTradeSignatureValid).toBe(true);
    expect(paired.auditorCompatTarget).toBe('https://hq.metaventionsai.com/audit');
    expect(paired.pqcReservedAlg).toBe('ML-DSA-65');
    expect(paired.ordersPlaced).toBe(0);

    const { seal, ...subject } = paired;
    expect(forensicSeal.verify(seal, subject).valid).toBe(true);
  });

  it('enforces L1/L3/L5 Open-Finance consent redaction with zero leaked merchant/account fields', () => {
    const records = [
      { id: 'tx_1', date: '2026-12-18', merchantOrSymbol: 'AAPL', category: 'equities', amountUsd: 1200, accountMask: '****4321' },
      { id: 'tx_2', date: '2026-12-19', merchantOrSymbol: 'GLD', category: 'equities', amountUsd: 800, accountMask: '****4321' },
      { id: 'tx_3', date: '2026-12-19', merchantOrSymbol: 'SHY', category: 'tbills', amountUsd: 500, accountMask: '****9999' },
    ];

    const l1 = filterFinancialRecordsByConsent(records, 'L1_FULL');
    const l3 = filterFinancialRecordsByConsent(records, 'L3_CATEGORY_ONLY');
    const l5 = filterFinancialRecordsByConsent(records, 'L5_TOTALS_ONLY');

    expect(JSON.stringify(l1.rows)).not.toContain('4321');
    expect(JSON.stringify(l3.rows)).not.toContain('AAPL');
    expect(JSON.stringify(l3.rows)).not.toContain('2026-12-18');
    expect(l3.rows[0]).toEqual({ month: '2026-12', category: 'equities', amountUsd: 1200 });
    expect(l5.rows.length).toBe(2);
    expect(l5.totalAmountUsd).toBe(2500);
    expect(JSON.stringify(l5.rows)).not.toContain('AAPL');
  });

  it('tracks days remaining until the 2027-03-15 browser P-256 CA distrust cliff', () => {
    const report = evaluatePreQDayReadiness(new Date('2026-12-21T00:00:00Z'));
    expect(report.p256BrowserDistrustDate).toBe('2027-03-15');
    expect(report.daysUntilP256Cliff).toBe(84);
    expect(report.mlDsaGalacticAttackThreatStatus).toBe('INTACT_THERMODYNAMICALLY_UNREALIZABLE');
  });
});
