import { describe, it, expect } from 'vitest';
import { verifyPortfolioBeforeSignOff } from './PortfolioSignOffGate.js';
import { forensicSeal } from '../forensics/ForensicSeal.js';

describe('PortfolioSignOffGate (Verify Before You Sign arXiv:2612.29821)', () => {
  it('blocks 16/16 planted cash-floor and constraint-violating portfolios deterministically', () => {
    let blockedCount = 0;
    for (let i = 0; i < 16; i++) {
      const plantedCash = i * 0.002; // 0.0% to 3.0% cash, all below 5.0% cash floor
      const remaining = 1 - plantedCash;
      const report = verifyPortfolioBeforeSignOff({
        proposalId: `planted_trap_${i}`,
        weights: {
          AAPL: remaining * 0.25,
          MSFT: remaining * 0.25,
          GOOGL: remaining * 0.25,
          NVDA: remaining * 0.25,
        },
        cashPct: plantedCash,
        policy: { minCashFloorPct: 0.05, maxSingleWeightPct: 0.30 },
      });

      if (
        report.verdict === 'VETO_CONSTRAINT_VIOLATION' &&
        report.violations.some((v) => v.code === 'CASH_FLOOR_BREACH')
      ) {
        blockedCount++;
      }
    }

    expect(blockedCount).toBe(16);
  });

  it('approves compliant portfolios and issues verifiable Ed25519 ForensicSeal', () => {
    const report = verifyPortfolioBeforeSignOff({
      proposalId: 'clean_rebalance_001',
      weights: { AAPL: 0.22, MSFT: 0.22, GLD: 0.22, XLU: 0.24 },
      cashPct: 0.10,
      previousWeights: { AAPL: 0.20, MSFT: 0.20, GLD: 0.25, XLU: 0.25 },
      policy: {
        minCashFloorPct: 0.05,
        maxSingleWeightPct: 0.25,
        maxTurnoverPct: 0.15,
      },
      ontarioCheck: {
        venue: 'ibkr_canada_equities',
        category: 'equity',
        symbolOrEvent: 'AAPL',
        crowdingR0: 0.32,
      },
    });

    expect(report.verdict).toBe('SIGN_OFF_APPROVED');
    expect(report.violations).toHaveLength(0);
    expect(report.ordersPlaced).toBe(0);
    expect(report.paperTradingOnly).toBe(true);

    const { seal, ...subject } = report;
    expect(forensicSeal.verify(seal, subject).valid).toBe(true);
  });

  it('vetoes restricted venues under Ontario CSA/CIRO 91-307 check', () => {
    const report = verifyPortfolioBeforeSignOff({
      weights: { GLD: 0.5, XLU: 0.4 },
      cashPct: 0.1,
      policy: { maxSingleWeightPct: 0.6 },
      ontarioCheck: {
        venue: 'polymarket_intl',
        category: 'sports',
        symbolOrEvent: 'NBA Finals',
      },
    });

    expect(report.verdict).toBe('VETO_CONSTRAINT_VIOLATION');
    expect(report.violations.some((v) => v.code === 'ONTARIO_COMPLIANCE_BREACH')).toBe(true);
  });
});
