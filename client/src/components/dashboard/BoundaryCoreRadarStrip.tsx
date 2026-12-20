import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Radar, ShieldCheck, ArrowRight } from 'lucide-react';

interface SpectrumBar {
  index: number;
  eigenvalue: number;
  aboveMarchenkoPastur: boolean;
  loadingTopFactor?: string;
}

interface SpectralRadarApiData {
  specVersion?: string;
  presetLabel?: string;
  verdict: 'HEALTHY' | 'WATCH' | 'CONTAGION_WARNING' | 'RANK1_COLLAPSE' | string;
  dimensions?: {
    factors: number;
    observations: number;
  };
  spectralMetrics: {
    eRank: number;
    cSpec: number;
    mpLambdaPlus: number;
    mpExcursionRatio: number;
    lambda1: number;
    eigenvalues: number[];
    spectrum?: SpectrumBar[];
  };
  rmsSpreadIllusion?: {
    volSpikeObserved?: boolean;
    leadTimeBarsBeforeVolSpike?: number;
    rmsSpreadIllusionDetected?: boolean;
  };
  seal?: {
    signature?: string;
    alg?: string;
  };
}

interface SpectralRadarEnvelope {
  success?: boolean;
  data?: SpectralRadarApiData;
  meta?: {
    pqcReservedAlg?: string;
  };
}

const VERDICT_STYLES: Record<string, { label: string; badge: string }> = {
  HEALTHY: {
    label: 'Healthy',
    badge: 'border-emerald-400/40 bg-emerald-500/15 text-emerald-300',
  },
  WATCH: {
    label: 'Watch',
    badge: 'border-amber-400/40 bg-amber-500/15 text-amber-300',
  },
  CONTAGION_WARNING: {
    label: 'Contagion Warning',
    badge: 'border-orange-400/40 bg-orange-500/15 text-orange-300',
  },
  RANK1_COLLAPSE: {
    label: 'Rank-1 Collapse',
    badge: 'border-rose-400/40 bg-rose-500/15 text-rose-300',
  },
};

function MiniSpectrumSvg({
  eigenvalues,
  mpLambdaPlus,
}: {
  eigenvalues: number[];
  mpLambdaPlus: number;
}) {
  const width = 180;
  const height = 46;
  const padX = 4;
  const padTop = 6;
  const padBottom = 4;
  const plotW = width - padX * 2;
  const plotH = height - padTop - padBottom;

  const safeVals = eigenvalues.length > 0 ? eigenvalues.slice(0, 8) : [];
  const maxVal = Math.max(mpLambdaPlus * 1.15, ...safeVals, 1);
  const gap = 4;
  const barW =
    safeVals.length > 0
      ? Math.max(8, (plotW - gap * (safeVals.length - 1)) / safeVals.length)
      : 16;

  const mpY = padTop + plotH - (Math.min(mpLambdaPlus, maxVal) / maxVal) * plotH;

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      className="w-full max-w-[180px] h-[46px] shrink-0"
      role="img"
      aria-label="Eigenvalue spectrum versus Marchenko-Pastur threshold"
    >
      {/* Subtle baseline */}
      <line
        x1={padX}
        y1={height - padBottom}
        x2={width - padX}
        y2={height - padBottom}
        stroke="rgba(148,163,184,0.28)"
        strokeWidth="1"
      />
      {/* Eigenvalue bars */}
      {safeVals.map((val, idx) => {
        const clamped = Math.max(0, val);
        const h = Math.max(2, (clamped / maxVal) * plotH);
        const x = padX + idx * (barW + gap);
        const y = height - padBottom - h;
        const above = clamped > mpLambdaPlus;
        return (
          <rect
            key={idx}
            x={x}
            y={y}
            width={barW}
            height={h}
            rx={2}
            fill={above ? 'var(--brand-magenta)' : 'var(--brand-amethyst)'}
            fillOpacity={above ? 0.95 : 0.65}
          />
        );
      })}
      {/* Marchenko-Pastur lambda_+ dashed cyan threshold line */}
      <line
        x1={padX}
        y1={mpY}
        x2={width - padX}
        y2={mpY}
        stroke="var(--brand-cyan)"
        strokeWidth="1.25"
        strokeDasharray="3 2"
      />
      <text
        x={width - padX}
        y={Math.max(8, mpY - 2)}
        textAnchor="end"
        fontSize="6.5"
        fontFamily="JetBrains Mono, monospace"
        fill="var(--brand-cyan)"
      >
        MP lambda+
      </text>
    </svg>
  );
}

export function BoundaryCoreRadarStrip() {
  const [data, setData] = useState<SpectralRadarApiData | null>(null);
  const [pqcAlg, setPqcAlg] = useState<string>('ML-DSA-65');
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');

  useEffect(() => {
    const controller = new AbortController();

    async function load() {
      try {
        const res = await fetch('/api/v1/boundary/spectral-radar', {
          signal: controller.signal,
        });
        if (!res.ok) {
          throw new Error(`HTTP ${res.status}`);
        }
        const json = (await res.json()) as SpectralRadarEnvelope;
        const payload = json.data;
        if (!payload || !payload.spectralMetrics) {
          throw new Error('Malformed spectral radar payload');
        }
        setData(payload);
        if (json.meta?.pqcReservedAlg) {
          setPqcAlg(json.meta.pqcReservedAlg);
        }
        setStatus('ready');
      } catch (err) {
        if ((err as { name?: string })?.name === 'AbortError') return;
        setStatus('error');
      }
    }

    load();
    return () => controller.abort();
  }, []);

  const verdictStyle = data
    ? VERDICT_STYLES[data.verdict] ?? {
        label: data.verdict.replace(/_/g, ' '),
        badge: 'border-violet-400/40 bg-violet-500/15 text-violet-200',
      }
    : null;

  const factorCount = data?.dimensions?.factors ?? data?.spectralMetrics.eigenvalues.length ?? 0;
  const leadBars = data?.rmsSpreadIllusion?.leadTimeBarsBeforeVolSpike ?? 0;

  return (
    <section
      aria-label="BoundaryCore Spectral Contagion Radar"
      data-testid="boundarycore-radar-strip"
      className="relative overflow-hidden rounded-sm border border-[#7B2CFF]/35 bg-[#070914] text-slate-100 shadow-[0_8px_32px_-12px_rgba(123,44,255,0.45)] animate-fade-in-up"
    >
      {/* Top sovereign hairline */}
      <div
        aria-hidden="true"
        className="h-[2px] w-full"
        style={{ background: 'linear-gradient(90deg, #FF3DF2 0%, #7B2CFF 50%, #22D3EE 100%)' }}
      />

      <div className="p-4 sm:px-5 sm:py-4 flex flex-col xl:flex-row xl:items-center justify-between gap-4">
        {/* Title + badges */}
        <div className="min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <Radar className="w-4 h-4 text-[#22D3EE] shrink-0" aria-hidden="true" />
            <h2 className="mono text-[11px] font-semibold tracking-[0.18em] uppercase text-white">
              BoundaryCore Spectral Contagion &amp; Factor Crowding
            </h2>
            <span className="mono text-[9px] tracking-[0.15em] uppercase px-1.5 py-0.5 rounded-sm border border-[#7B2CFF]/45 bg-[#7B2CFF]/20 text-violet-200">
              v0.5.0
            </span>
            {verdictStyle && (
              <span
                className={`mono text-[9px] font-semibold tracking-[0.16em] uppercase px-2 py-0.5 rounded-full border ${verdictStyle.badge}`}
              >
                {verdictStyle.label}
              </span>
            )}
          </div>

          <div className="mt-1.5 flex items-center gap-3 flex-wrap text-[10px] mono tracking-[0.12em] uppercase text-slate-400">
            <span className="inline-flex items-center gap-1 text-emerald-300">
              <ShieldCheck className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Ed25519 + {pqcAlg}</span>
            </span>
            {data?.presetLabel && (
              <span className="text-slate-400">{data.presetLabel}</span>
            )}
            {status === 'error' && (
              <span className="text-amber-300">Radar endpoint offline</span>
            )}
          </div>
        </div>

        {/* Live metrics + mini eigenvalue spectrum */}
        <div className="flex flex-col sm:flex-row sm:items-center gap-4 min-w-0 shrink-0">
          {status === 'loading' ? (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs mono text-slate-400">
              <div className="h-9 w-20 rounded bg-white/5 animate-pulse" />
              <div className="h-9 w-20 rounded bg-white/5 animate-pulse" />
              <div className="h-9 w-20 rounded bg-white/5 animate-pulse" />
              <div className="h-9 w-20 rounded bg-white/5 animate-pulse" />
            </div>
          ) : data ? (
            <>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                <div className="min-w-[72px]">
                  <p className="mono text-[9px] tracking-[0.18em] uppercase text-slate-400 whitespace-nowrap">
                    ERANK
                  </p>
                  <p className="mono text-sm font-semibold text-white tabular-nums whitespace-nowrap">
                    {data.spectralMetrics.eRank.toFixed(2)}
                    <span className="text-slate-400 text-xs">/{factorCount}</span>
                  </p>
                </div>
                <div className="min-w-[72px]">
                  <p className="mono text-[9px] tracking-[0.18em] uppercase text-slate-400 whitespace-nowrap">
                    C_SPEC
                  </p>
                  <p className="mono text-sm font-semibold text-violet-200 tabular-nums whitespace-nowrap">
                    {data.spectralMetrics.cSpec.toFixed(4)}
                  </p>
                </div>
                <div className="min-w-[72px]">
                  <p className="mono text-[9px] tracking-[0.18em] uppercase text-slate-400 whitespace-nowrap">
                    MP RATIO
                  </p>
                  <p className="mono text-sm font-semibold text-[#22D3EE] tabular-nums whitespace-nowrap">
                    {data.spectralMetrics.mpExcursionRatio.toFixed(2)}x
                  </p>
                </div>
                <div className="min-w-[72px]">
                  <p className="mono text-[9px] tracking-[0.18em] uppercase text-slate-400 whitespace-nowrap">
                    LEAD
                  </p>
                  <p className="mono text-sm font-semibold text-emerald-300 tabular-nums whitespace-nowrap">
                    {leadBars > 0 ? `+${leadBars} bars` : 'Baseline'}
                  </p>
                </div>
              </div>

              <div className="hidden md:flex items-center pl-4 border-l border-white/10 shrink-0">
                <MiniSpectrumSvg
                  eigenvalues={data.spectralMetrics.eigenvalues}
                  mpLambdaPlus={data.spectralMetrics.mpLambdaPlus}
                />
              </div>
            </>
          ) : null}

          {/* CTA */}
          <Link
            to="/boundary"
            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-sm mono text-[10px] font-semibold tracking-[0.16em] uppercase whitespace-nowrap shrink-0 text-white border border-[#22D3EE]/40 bg-[#7B2CFF]/25 hover:bg-[#7B2CFF]/40 hover:border-[#22D3EE]/70 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#22D3EE]"
          >
            <span>Open Spectral Radar</span>
            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
          </Link>
        </div>
      </div>
    </section>
  );
}

export default BoundaryCoreRadarStrip;
