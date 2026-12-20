import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { LandingSpectralPreview } from '../LandingSpectralPreview';
import landingPageSource from '../../../pages/Landing.tsx?raw';
import heroSource from '../HeroEnhanced.tsx?raw';
import howItWorksSource from '../HowItWorks.tsx?raw';
import trustSource from '../TrustComparison.tsx?raw';
import demoPreviewSource from '../DemoPreview.tsx?raw';
import factorBackdropSource from '../FactorBackdrop.tsx?raw';
import spectralPreviewSource from '../LandingSpectralPreview.tsx?raw';

function makeSnapshot(preset: string) {
  const isRank1 = preset === 'rank1_collapse';
  const isOrtho = preset === 'orthogonal_balanced';
  return {
    engine: 'frontier-alpha-spectral-radar-v0.5',
    specVersion: 'BoundaryCore Spectral Radar v0.5.0',
    presetId: preset,
    presetLabel: isRank1
      ? 'Rank-1 Collapse'
      : isOrtho
        ? 'Orthogonal Balanced'
        : 'AI Stack Contagion',
    dryRun: true as const,
    paperTradingOnly: true as const,
    provesByteCommitmentOnly: true as const,
    verdict: isRank1 ? 'RANK1_COLLAPSE' : isOrtho ? 'HEALTHY' : 'CONTAGION_WARNING',
    summary: isRank1
      ? 'Hidden rank-1 crowding across factor families.'
      : isOrtho
        ? 'Balanced orthogonal spectrum inside bulk.'
        : 'Synchronizing AI stack factors detected.',
    dimensions: {
      observations: 80,
      factors: 5,
      aspectRatioQ: 0.0625,
      matrixMode: 'correlation',
    },
    spectralMetrics: {
      eRank: isRank1 ? 1.25 : isOrtho ? 4.82 : 2.75,
      normalizedEffectiveDim: isRank1 ? 0.25 : isOrtho ? 0.96 : 0.55,
      principalShare: isRank1 ? 0.93 : isOrtho ? 0.26 : 0.59,
      cSpec: isRank1 ? 0.942 : isOrtho ? 0.041 : 0.624,
      cSpecMax: isRank1 ? 0.97 : isOrtho ? 0.09 : 0.78,
      meanAbsCorrelation: isRank1 ? 0.92 : isOrtho ? 0.05 : 0.46,
      mpLambdaPlus: 1.5625,
      lambda1: isRank1 ? 4.65 : isOrtho ? 1.32 : 2.94,
      mpExcursionRatio: isRank1 ? 2.98 : isOrtho ? 0.84 : 1.88,
      spikesAboveBulk: isOrtho ? 0 : 1,
      eigenvalues: isRank1
        ? [4.65, 0.12, 0.09, 0.08, 0.06]
        : isOrtho
          ? [1.32, 1.12, 0.98, 0.85, 0.73]
          : [2.94, 1.04, 0.64, 0.22, 0.16],
    },
    rmsSpreadIllusion: {
      currentRmsVolPct: 17.4,
      baselineRmsVolPct: 16.9,
      scalarVolRatio: 1.03,
      rmsSpreadIllusionDetected: !isOrtho,
      leadTimeBarsBeforeVolSpike: isOrtho ? 0 : 24,
    },
    sha256Digest: 'aabbccddeeff00112233445566778899aabbccddeeff00112233445566778899',
    evaluatedAt: '2026-12-20T03:00:00.000Z',
    seal: {
      sealId: 'seal-12345678',
      receiptId: 'rcpt-1234567890ab',
      subjectType: 'spectral_radar_snapshot',
      issuedAt: '2026-12-20T03:00:00.000Z',
      sealedAt: '2026-12-20T03:00:00.000Z',
      subjectHash: '00112233445566778899aabbccddeeff',
      payloadHash: '00112233445566778899aabbccddeeff',
      algorithm: 'Ed25519',
      publicKey: 'pubKey==',
      signature: 'sig==',
      keyMode: 'ephemeral',
    },
  };
}

describe('LandingSpectralPreview', () => {
  const fetchMock = vi.fn();

  beforeEach(() => {
    fetchMock.mockReset();
    vi.stubGlobal('fetch', fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('fetches spectral radar presets, renders inline SVG, and verifies Ed25519 seal', async () => {
    fetchMock.mockImplementation((input: RequestInfo | URL, init?: RequestInit) => {
      const url = typeof input === 'string' ? input : input.toString();
      if (url.startsWith('/api/v1/boundary/spectral-radar')) {
        const preset = new URL(url, 'http://localhost').searchParams.get('preset') ?? 'ai_stack_contagion';
        return Promise.resolve({
          ok: true,
          status: 200,
          json: async () => ({ success: true, data: makeSnapshot(preset) }),
        });
      }
      if (url === '/api/v1/seal/verify' && init?.method === 'POST') {
        return Promise.resolve({
          ok: true,
          status: 200,
          json: async () => ({
            success: true,
            data: { valid: true, signedByThisServer: true, pqcReservedAlg: 'ML-DSA-65', reasons: [] },
          }),
        });
      }
      return Promise.reject(new Error(`Unexpected URL: ${url}`));
    });

    const { container } = render(
      <MemoryRouter>
        <LandingSpectralPreview />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByTestId('landing-spectral-verdict')).toHaveTextContent('CONTAGION_WARNING');
      expect(screen.getByTestId('landing-spectral-svg')).toBeInTheDocument();
    });

    expect(screen.getByTestId('landing-spectral-erank')).toHaveTextContent('2.75 / 5');
    expect(screen.getByTestId('landing-spectral-cspec')).toHaveTextContent('0.624');
    expect(screen.getByTestId('landing-spectral-mp-ratio')).toHaveTextContent('1.88x');
    expect(screen.getByTestId('landing-spectral-rms-illusion')).toHaveTextContent('DETECTED');
    expect(screen.getByTestId('landing-spectral-lead-time')).toHaveTextContent('24 bars');

    fireEvent.click(screen.getByTestId('landing-verify-seal-btn'));
    await waitFor(() => {
      expect(screen.getByTestId('landing-seal-status')).toHaveTextContent(
        'VERIFIED BY THIS SERVER (ML-DSA-65 READY)'
      );
    });

    fireEvent.click(screen.getByTestId('landing-spectral-preset-rank1_collapse'));
    await waitFor(() => {
      expect(screen.getByTestId('landing-spectral-verdict')).toHaveTextContent('RANK1_COLLAPSE');
      expect(screen.getByTestId('landing-spectral-cspec')).toHaveTextContent('0.942');
    });

    fireEvent.click(screen.getByTestId('landing-spectral-preset-orthogonal_balanced'));
    await waitFor(() => {
      expect(screen.getByTestId('landing-spectral-verdict')).toHaveTextContent('HEALTHY');
      expect(screen.getByTestId('landing-spectral-rms-illusion')).toHaveTextContent('CLEAR');
    });

    expect(container.textContent ?? '').not.toContain('\u2014');
  });

  it('handles offline API errors gracefully without crashing', async () => {
    fetchMock.mockRejectedValue(new Error('Network down'));

    render(
      <MemoryRouter>
        <LandingSpectralPreview />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByTestId('landing-spectral-offline')).toBeInTheDocument();
    });
    expect(screen.getByTestId('landing-spectral-offline')).toHaveTextContent('Offline / Preview Standby');
  });

  it('contains zero em dashes across Landing page and landing components', () => {
    const sources = [
      landingPageSource,
      heroSource,
      howItWorksSource,
      trustSource,
      demoPreviewSource,
      factorBackdropSource,
      spectralPreviewSource,
    ];
    for (const src of sources) {
      expect(src).not.toContain('\u2014');
    }
  });
});
