import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { KeyRound, Radar, RefreshCw, ShieldCheck, AlertTriangle, ArrowRight } from 'lucide-react';

export type LandingSpectralPresetId =
  | 'ai_stack_contagion'
  | 'orthogonal_balanced'
  | 'rank1_collapse';

interface SpectralRadarSnapshot {
  engine: string;
  specVersion: string;
  presetId: string;
  presetLabel: string;
  dryRun: true;
  paperTradingOnly: true;
  provesByteCommitmentOnly: true;
  verdict: string;
  summary: string;
  dimensions: {
    observations: number;
    factors: number;
    aspectRatioQ: number;
    matrixMode: string;
  };
  spectralMetrics: {
    eRank: number;
    normalizedEffectiveDim: number;
    principalShare: number;
    cSpec: number;
    cSpecMax: number;
    meanAbsCorrelation: number;
    mpLambdaPlus: number;
    lambda1: number;
    mpExcursionRatio: number;
    spikesAboveBulk: number;
    eigenvalues: number[];
  };
  rmsSpreadIllusion: {
    currentRmsVolPct: number;
    baselineRmsVolPct: number;
    scalarVolRatio: number;
    rmsSpreadIllusionDetected: boolean;
    leadTimeBarsBeforeVolSpike: number;
  };
  sha256Digest: string;
  evaluatedAt: string;
  seal: {
    sealId: string;
    receiptId: string;
    subjectType: string;
    issuedAt: string;
    sealedAt: string;
    subjectHash: string;
    payloadHash: string;
    algorithm: string;
    publicKey: string;
    signature: string;
    keyMode?: string;
  };
}

type SealVerifyState = 'idle' | 'pending' | 'verified' | 'failed' | 'unverified';

const PRESETS: ReadonlyArray<{ id: LandingSpectralPresetId; label: string; hint: string }> = [
  {
    id: 'ai_stack_contagion',
    label: 'AI Stack Contagion',
    hint: 'Synchronizing AI stack factors compressing effective rank while RMS volatility stays calm.',
  },
  {
    id: 'orthogonal_balanced',
    label: 'Orthogonal Balanced',
    hint: 'Five independent sleeves remaining inside the Marchenko-Pastur bulk edge.',
  },
  {
    id: 'rank1_collapse',
    label: 'Rank-1 Collapse',
    hint: 'Hidden rank-1 crowding across factor families masked by flat scalar vol.',
  },
];

function verdictToneClass(verdict: string): string {
  switch (verdict) {
    case 'HEALTHY':
      return 'border-emerald-400/45 bg-emerald-500/15 text-emerald-200';
    case 'WATCH':
      return 'border-sky-400/45 bg-sky-500/15 text-sky-200';
    case 'CONTAGION_WARNING':
      return 'border-amber-400/45 bg-amber-500/15 text-amber-200';
    case 'RANK1_COLLAPSE':
      return 'border-rose-400/45 bg-rose-500/15 text-rose-200';
    default:
      return 'border-white/15 bg-white/10 text-gray-200';
  }
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function EigenvalueSpectrumSvg({
  eigenvalues,
  mpLambdaPlus,
  factorCount,
}: {
  eigenvalues: number[];
  mpLambdaPlus: number;
  factorCount: number;
}) {
  const safeEigs = eigenvalues.length > 0 ? eigenvalues : [0];
  const maxVal = Math.max(mpLambdaPlus * 1.25, ...safeEigs, 1.5);
  const svgW = 640;
  const svgH = 190;
  const padL = 46;
  const padR = 24;
  const padT = 24;
  const padB = 34;
  const plotW = svgW - padL - padR;
  const plotH = svgH - padT - padB;
  const baseY = padT + plotH;
  const mpY = clamp(baseY - (mpLambdaPlus / maxVal) * plotH, padT, baseY);
  const slotW = plotW / safeEigs.length;
  const barW = Math.min(72, Math.max(20, slotW * 0.56));

  return (
    <div
      className="rounded-lg p-3.5 border"
      style={{
        background: 'rgba(5, 5, 8, 0.85)',
        borderColor: 'rgba(255, 255, 255, 0.09)',
      }}
    >
      <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
        <span className="mono text-[10px] uppercase tracking-[0.2em] text-gray-400">
          Eigenvalue Spectrum vs Marchenko-Pastur Edge
        </span>
        <span className="mono text-[10px] text-gray-300 tabular-nums">
          MP lambda_+ = <strong className="text-sky-300">{mpLambdaPlus.toFixed(2)}</strong> · p = {factorCount}
        </span>
      </div>
      <svg
        viewBox={`0 0 ${svgW} ${svgH}`}
        className="w-full h-auto block"
        role="img"
        aria-label={`Eigenvalue spectrum compared to cyan Marchenko-Pastur edge at ${mpLambdaPlus.toFixed(2)}`}
        data-testid="landing-spectral-svg"
      >
        <defs>
          <linearGradient id="landing-bulk-bar" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="var(--brand-cyan)" stopOpacity="0.92" />
            <stop offset="100%" stopColor="var(--brand-amethyst)" stopOpacity="0.62" />
          </linearGradient>
          <linearGradient id="landing-spike-bar" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="var(--brand-magenta)" stopOpacity="0.95" />
            <stop offset="100%" stopColor="var(--brand-amethyst)" stopOpacity="0.78" />
          </linearGradient>
        </defs>

        {[0, 0.5, 1].map((frac) => {
          const y = baseY - frac * plotH;
          return (
            <g key={frac}>
              <line
                x1={padL}
                y1={y}
                x2={svgW - padR}
                y2={y}
                stroke="rgba(255,255,255,0.08)"
                strokeWidth="1"
              />
              <text
                x={padL - 8}
                y={y + 3}
                textAnchor="end"
                fill="rgba(156,163,175,0.85)"
                fontSize="10"
                fontFamily="monospace"
              >
                {(frac * maxVal).toFixed(1)}
              </text>
            </g>
          );
        })}

        {safeEigs.map((val, idx) => {
          const clampedVal = Number.isFinite(val) ? Math.max(0, val) : 0;
          const h = Math.max(3, (clampedVal / maxVal) * plotH);
          const x = padL + idx * slotW + (slotW - barW) / 2;
          const y = baseY - h;
          const isSpike = clampedVal > mpLambdaPlus + 1e-9;
          return (
            <g key={idx}>
              <rect
                x={x}
                y={y}
                width={barW}
                height={h}
                rx="4"
                fill={isSpike ? 'url(#landing-spike-bar)' : 'url(#landing-bulk-bar)'}
              />
              <text
                x={x + barW / 2}
                y={Math.max(12, y - 6)}
                textAnchor="middle"
                fill={isSpike ? 'rgba(245, 208, 254, 0.95)' : 'rgba(186, 230, 253, 0.95)'}
                fontSize="10"
                fontFamily="monospace"
              >
                {clampedVal.toFixed(2)}
              </text>
              <text
                x={x + barW / 2}
                y={baseY + 18}
                textAnchor="middle"
                fill="rgba(156,163,175,0.9)"
                fontSize="10"
                fontFamily="monospace"
              >
                L{idx + 1}
              </text>
            </g>
          );
        })}

        {/* Cyan dashed Marchenko-Pastur upper bulk edge */}
        <line
          x1={padL}
          y1={mpY}
          x2={svgW - padR}
          y2={mpY}
          stroke="var(--brand-cyan)"
          strokeWidth="2"
          strokeDasharray="6 4"
        />
        <text
          x={svgW - padR}
          y={Math.max(12, mpY - 6)}
          textAnchor="end"
          fill="var(--brand-cyan)"
          fontSize="10"
          fontFamily="monospace"
        >
          MP lambda_+ {mpLambdaPlus.toFixed(2)}
        </text>
      </svg>
    </div>
  );
}

export function LandingSpectralPreview() {
  const [preset, setPreset] = useState<LandingSpectralPresetId>('ai_stack_contagion');
  const [snapshot, setSnapshot] = useState<SpectralRadarSnapshot | null>(null);
  const [loading, setLoading] = useState<boolean>(() => typeof fetch === 'function');
  const [error, setError] = useState<string | null>(() =>
    typeof fetch === 'function' ? null : 'Live telemetry requires a browser fetch runtime.'
  );
  const [sealState, setSealState] = useState<SealVerifyState>('idle');
  const [sealMessage, setSealMessage] = useState<string | null>(null);
  const fetchAbortRef = useRef<AbortController | null>(null);
  const verifyAbortRef = useRef<AbortController | null>(null);

  const loadPreset = useCallback((nextPreset: LandingSpectralPresetId) => {
    setPreset(nextPreset);
    setSealState('idle');
    setSealMessage(null);
    setError(null);

    if (typeof fetch !== 'function') {
      setLoading(false);
      setError('Live telemetry requires a browser fetch runtime.');
      return;
    }

    fetchAbortRef.current?.abort();
    verifyAbortRef.current?.abort();
    const controller = new AbortController();
    fetchAbortRef.current = controller;
    setLoading(true);

    fetch(`/api/v1/boundary/spectral-radar?preset=${encodeURIComponent(nextPreset)}`, {
      signal: controller.signal,
    })
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json();
      })
      .then((json: { success?: boolean; data?: SpectralRadarSnapshot }) => {
        if (controller.signal.aborted) return;
        if (json.success && json.data) {
          setSnapshot(json.data);
          setError(null);
        } else {
          setSnapshot(null);
          setError('Spectral Radar returned an incomplete payload.');
        }
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted) return;
        if (err instanceof Error && err.name === 'AbortError') return;
        setSnapshot(null);
        setError('Live BoundaryCore telemetry is currently unreachable. Open the full control center to retry.');
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      });
  }, []);

  useEffect(() => {
    if (typeof fetch !== 'function') return;
    const controller = new AbortController();
    fetchAbortRef.current = controller;

    fetch(`/api/v1/boundary/spectral-radar?preset=${encodeURIComponent('ai_stack_contagion')}`, {
      signal: controller.signal,
    })
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json();
      })
      .then((json: { success?: boolean; data?: SpectralRadarSnapshot }) => {
        if (controller.signal.aborted) return;
        if (json.success && json.data) {
          setSnapshot(json.data);
          setError(null);
        } else {
          setSnapshot(null);
          setError('Spectral Radar returned an incomplete payload.');
        }
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted) return;
        if (err instanceof Error && err.name === 'AbortError') return;
        setSnapshot(null);
        setError('Live BoundaryCore telemetry is currently unreachable. Open the full control center to retry.');
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      });

    return () => {
      controller.abort();
      verifyAbortRef.current?.abort();
    };
  }, []);

  const handleVerifySeal = useCallback(() => {
    if (!snapshot || !snapshot.seal || typeof fetch !== 'function') return;

    verifyAbortRef.current?.abort();
    const controller = new AbortController();
    verifyAbortRef.current = controller;
    setSealState('pending');
    setSealMessage(null);

    const { seal, ...subject } = snapshot;

    fetch('/api/v1/seal/verify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ receipt: seal, subject }),
      signal: controller.signal,
    })
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json();
      })
      .then(
        (json: {
          success?: boolean;
          data?: {
            valid?: boolean;
            signedByThisServer?: boolean;
            pqcReservedAlg?: string;
            reasons?: string[];
          };
        }) => {
          if (controller.signal.aborted) return;
          const pqcLabel = json.data?.pqcReservedAlg ?? 'ML-DSA-65';
          if (json.success && json.data?.valid === true && json.data?.signedByThisServer === true) {
            setSealState('verified');
            setSealMessage(`VERIFIED BY THIS SERVER (${pqcLabel} READY)`);
          } else if (json.success && json.data?.valid === true) {
            setSealState('unverified');
            setSealMessage(`VALID SIGNATURE (EXTERNAL KEY, ${pqcLabel} READY)`);
          } else {
            setSealState('failed');
            const detail = json.data?.reasons?.join(', ') || 'signature mismatch';
            setSealMessage(`VERIFICATION FAILED: ${detail}`);
          }
        }
      )
      .catch((err: unknown) => {
        if (controller.signal.aborted) return;
        if (err instanceof Error && err.name === 'AbortError') return;
        setSealState('unverified');
        setSealMessage('Verification endpoint unreachable offline.');
      });
  }, [snapshot]);

  const activePresetMeta = PRESETS.find((p) => p.id === preset) ?? PRESETS[0];

  return (
    <section
      id="spectral-radar-preview"
      aria-labelledby="landing-spectral-heading"
      className="relative px-4 sm:px-6 py-10 sm:py-14 border-t border-white/10"
      style={{ backgroundColor: 'rgba(5, 5, 8, 1)' }}
      data-testid="landing-spectral-preview"
    >
      <div
        className="max-w-6xl mx-auto rounded-2xl border p-5 sm:p-8 relative overflow-hidden"
        style={{
          background:
            'radial-gradient(ellipse 65% 45% at 12% 0%, rgba(168, 85, 247, 0.16) 0%, transparent 65%), radial-gradient(ellipse 60% 45% at 88% 12%, rgba(56, 189, 248, 0.12) 0%, transparent 60%), rgba(16, 17, 27, 0.86)',
          borderColor: 'rgba(255, 255, 255, 0.09)',
          boxShadow: '0 24px 64px -28px rgba(168, 85, 247, 0.45)',
        }}
      >
        <div
          aria-hidden="true"
          className="absolute inset-x-0 top-0 h-[2px]"
          style={{
            background: 'linear-gradient(90deg, var(--brand-amethyst) 0%, var(--brand-cyan) 100%)',
          }}
        />

        {/* Header */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 mb-6">
          <div>
            <p className="mono text-[10px] tracking-[0.28em] uppercase text-sky-300 flex items-center gap-2">
              <Radar className="w-3.5 h-3.5" aria-hidden="true" />
              <span>BoundaryCore v0.5.0 · Live Public Telemetry</span>
            </p>
            <h2
              id="landing-spectral-heading"
              className="mt-2 text-2xl sm:text-3xl font-black tracking-tight text-gray-100"
            >
              Cross-Family Spectral Contagion Radar
            </h2>
            <p className="mt-1.5 text-sm text-gray-400 max-w-2xl">
              Inspect live eigenvalues against the Marchenko-Pastur edge, detect hidden rank collapse before volatility spikes, and verify the server Ed25519 receipt directly from this page.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {snapshot && (
              <span
                data-testid="landing-spectral-verdict"
                className={`mono text-[10px] font-bold uppercase tracking-[0.16em] px-3 py-1 rounded-full border ${verdictToneClass(
                  snapshot.verdict
                )}`}
              >
                {snapshot.verdict}
              </span>
            )}
            <Link
              to="/boundary"
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg border border-purple-400/45 bg-purple-500/15 hover:bg-purple-500/25 text-purple-100 mono text-[10px] font-bold uppercase tracking-[0.18em] transition-colors"
            >
              <span>Full Control Center</span>
              <ArrowRight className="w-3 h-3" aria-hidden="true" />
            </Link>
          </div>
        </div>

        {/* Preset switcher */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
          <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Spectral contagion presets">
            {PRESETS.map((item) => {
              const active = preset === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  data-testid={`landing-spectral-preset-${item.id}`}
                  aria-pressed={active}
                  disabled={loading}
                  onClick={() => loadPreset(item.id)}
                  className={`mono text-[11px] px-3 py-1.5 rounded-lg border transition-colors disabled:opacity-60 ${
                    active
                      ? 'border-sky-400/75 bg-sky-500/20 text-white shadow-[0_0_18px_-8px_rgba(56,189,248,0.85)]'
                      : 'border-white/10 bg-black/40 text-gray-300 hover:border-purple-400/45 hover:text-white'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => loadPreset(preset)}
            disabled={loading}
            className="self-start sm:self-auto inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-white/12 bg-black/35 hover:border-sky-400/45 text-gray-200 mono text-[10px] uppercase tracking-[0.18em] transition-colors disabled:opacity-60"
          >
            <RefreshCw className={`w-3 h-3 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
            <span>{loading ? 'Loading...' : 'Refresh'}</span>
          </button>
        </div>

        <p className="text-xs text-gray-400 mb-5">{activePresetMeta.hint}</p>

        {/* Body */}
        {error ? (
          <div
            role="status"
            data-testid="landing-spectral-offline"
            className="rounded-xl border border-amber-400/35 bg-amber-500/10 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
          >
            <div className="flex items-start gap-3">
              <AlertTriangle className="w-5 h-5 text-amber-300 shrink-0 mt-0.5" aria-hidden="true" />
              <div>
                <p className="mono text-[11px] font-bold uppercase tracking-[0.16em] text-amber-200">
                  Offline / Preview Standby
                </p>
                <p className="text-sm text-gray-200 mt-1">{error}</p>
              </div>
            </div>
            <Link
              to="/boundary"
              className="shrink-0 inline-flex items-center justify-center px-4 py-2 rounded-lg border border-sky-400/45 bg-sky-500/15 text-sky-100 mono text-[10px] font-bold uppercase tracking-[0.2em] hover:bg-sky-500/25 transition-colors"
            >
              Open /boundary
            </Link>
          </div>
        ) : snapshot ? (
          <div className="space-y-4">
            {/* KPI Row */}
            <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
              <div
                data-testid="landing-spectral-erank"
                className="rounded-lg border p-3"
                style={{ background: 'rgba(5, 5, 8, 0.8)', borderColor: 'rgba(255, 255, 255, 0.09)' }}
              >
                <p className="mono text-[10px] uppercase text-gray-400">eRank</p>
                <p className="mono text-lg font-black mt-1 text-gray-100 tabular-nums">
                  {snapshot.spectralMetrics.eRank.toFixed(2)} / {snapshot.dimensions.factors}
                </p>
              </div>

              <div
                data-testid="landing-spectral-cspec"
                className="rounded-lg border p-3"
                style={{ background: 'rgba(5, 5, 8, 0.8)', borderColor: 'rgba(255, 255, 255, 0.09)' }}
              >
                <p className="mono text-[10px] uppercase text-gray-400">C_spec</p>
                <p className="mono text-lg font-black mt-1 text-purple-200 tabular-nums">
                  {snapshot.spectralMetrics.cSpec.toFixed(3)}
                </p>
              </div>

              <div
                data-testid="landing-spectral-mp-ratio"
                className="rounded-lg border p-3"
                style={{ background: 'rgba(5, 5, 8, 0.8)', borderColor: 'rgba(255, 255, 255, 0.09)' }}
              >
                <p className="mono text-[10px] uppercase text-gray-400">lambda_1 / lambda_+</p>
                <p className="mono text-lg font-black mt-1 text-sky-300 tabular-nums">
                  {snapshot.spectralMetrics.mpExcursionRatio.toFixed(2)}x
                </p>
              </div>

              <div
                data-testid="landing-spectral-rms-illusion"
                className="rounded-lg border p-3"
                style={{ background: 'rgba(5, 5, 8, 0.8)', borderColor: 'rgba(255, 255, 255, 0.09)' }}
              >
                <p className="mono text-[10px] uppercase text-gray-400">RMS Spread Illusion</p>
                <p
                  className={`mono text-lg font-black mt-1 ${
                    snapshot.rmsSpreadIllusion.rmsSpreadIllusionDetected
                      ? 'text-amber-300'
                      : 'text-emerald-300'
                  }`}
                >
                  {snapshot.rmsSpreadIllusion.rmsSpreadIllusionDetected ? 'DETECTED' : 'CLEAR'}
                </p>
              </div>

              <div
                data-testid="landing-spectral-lead-time"
                className="rounded-lg border p-3 col-span-2 lg:col-span-1"
                style={{ background: 'rgba(5, 5, 8, 0.8)', borderColor: 'rgba(255, 255, 255, 0.09)' }}
              >
                <p className="mono text-[10px] uppercase text-gray-400">Lead Time</p>
                <p className="mono text-lg font-black mt-1 text-gray-100 tabular-nums">
                  {snapshot.rmsSpreadIllusion.leadTimeBarsBeforeVolSpike} bars
                </p>
              </div>
            </div>

            {/* Inline SVG Spectrum */}
            <EigenvalueSpectrumSvg
              eigenvalues={snapshot.spectralMetrics.eigenvalues}
              mpLambdaPlus={snapshot.spectralMetrics.mpLambdaPlus}
              factorCount={snapshot.dimensions.factors}
            />

            {/* Receipt & Live Verification Footer */}
            <div
              className="rounded-lg border p-3.5 flex flex-col md:flex-row md:items-center justify-between gap-3"
              style={{ background: 'rgba(5, 5, 8, 0.72)', borderColor: 'rgba(255, 255, 255, 0.09)' }}
            >
              <div className="space-y-1 min-w-0">
                <p className="text-xs text-gray-300 leading-relaxed">{snapshot.summary}</p>
                <div className="flex flex-wrap items-center gap-2 mono text-[10px] text-gray-400">
                  <span>Receipt {snapshot.seal.receiptId.slice(0, 12)}</span>
                  <span>·</span>
                  <span>paperTradingOnly: true</span>
                  <span>·</span>
                  <span>SHA-256 {snapshot.sha256Digest.slice(0, 12)}</span>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                {sealState === 'verified' && sealMessage && (
                  <span
                    data-testid="landing-seal-status"
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-emerald-400/50 bg-emerald-500/15 text-emerald-200 mono text-[10px] font-bold uppercase tracking-[0.12em]"
                  >
                    <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{sealMessage}</span>
                  </span>
                )}
                {sealState !== 'verified' && sealMessage && (
                  <span
                    data-testid="landing-seal-status"
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border mono text-[10px] font-bold uppercase tracking-[0.12em] ${
                      sealState === 'failed'
                        ? 'border-rose-400/50 bg-rose-500/15 text-rose-200'
                        : 'border-amber-400/45 bg-amber-500/15 text-amber-200'
                    }`}
                  >
                    <span>{sealMessage}</span>
                  </span>
                )}
                <button
                  type="button"
                  data-testid="landing-verify-seal-btn"
                  onClick={handleVerifySeal}
                  disabled={sealState === 'pending'}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-sky-400/55 bg-sky-500/20 hover:bg-sky-500/30 text-sky-100 mono text-[10px] font-bold uppercase tracking-[0.16em] transition-colors disabled:opacity-60"
                >
                  <KeyRound className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{sealState === 'pending' ? 'Verifying...' : 'Verify Ed25519 Seal'}</span>
                </button>
              </div>
            </div>
          </div>
        ) : (
          <div
            className="rounded-xl border border-white/10 bg-black/40 p-8 text-center mono text-xs text-gray-400"
            data-testid="landing-spectral-loading"
          >
            Loading live BoundaryCore Spectral Radar telemetry...
          </div>
        )}
      </div>
    </section>
  );
}

export default LandingSpectralPreview;
