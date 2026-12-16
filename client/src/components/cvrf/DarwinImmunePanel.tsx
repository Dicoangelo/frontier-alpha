import { useEffect, useState } from 'react';
import { ShieldCheck, Activity, ExternalLink } from 'lucide-react';

interface DarwinRegimePayload {
  asOfDate: string;
  dataSource: string;
  capitalUsd: number;
  regime: {
    currentHarVolPct: number;
    currentBurstinessBn: number;
    shockDensity21d: number;
    status: 'RISK_ON_VOL_MANAGED' | 'DEFENSIVE_HAIRCUT';
    grossEquityScale: number;
    defensiveReserveScale: number;
  };
  crowding: {
    threshold: number;
    r0: number;
    crowdedPairs: Array<{ a: string; b: string; correlation: number }>;
  };
  falsificationSummary: {
    verdict: string;
    alpha: number;
    decoyPassed: boolean;
    passedFactors: string[];
    crowdingR0Before: number;
    crowdingR0After: number;
  };
  holdings: Array<{
    ticker: string;
    tier: string;
    theme: string;
    cadence: string;
    regimeAdjustedWeight: number;
    allocatedUsd: number;
    lastPrice: number | null;
  }>;
}

export function DarwinImmunePanel() {
  const [data, setData] = useState<DarwinRegimePayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    fetch('/api/v1/darwin/regime?capital=50000', { signal: controller.signal })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(`HTTP ${r.status}`))))
      .then((json: { success?: boolean; data?: DarwinRegimePayload }) => {
        if (json.success && json.data) {
          setData(json.data);
        } else {
          setError('Live Darwin regime unavailable');
        }
      })
      .catch((err: unknown) => {
        if (err instanceof Error && err.name === 'AbortError') return;
        setError('Live Darwin regime unavailable');
      })
      .finally(() => setLoading(false));

    return () => controller.abort();
  }, []);

  if (loading) {
    return (
      <div className="glass-slab-floating rounded-xl p-5 border border-[var(--color-border-light)]">
        <p className="mono text-xs uppercase tracking-[0.2em] text-theme-muted">
          Loading Darwin-Immune Phase 2B Regime...
        </p>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="glass-slab-floating rounded-xl p-5 border border-[var(--color-border-light)] flex items-center justify-between gap-3">
        <div>
          <p className="text-sm font-semibold text-theme">Darwin-Immune Falsification &amp; Burstiness Gate</p>
          <p className="text-xs text-theme-muted mt-1">{error ?? 'Awaiting market snapshot'}</p>
        </div>
        <a
          href="https://darwin.metaventionsai.com"
          target="_blank"
          rel="noreferrer"
          className="px-3 py-1.5 rounded-lg text-xs font-semibold border border-[var(--color-border-light)] text-theme hover:underline inline-flex items-center gap-1.5"
        >
          <span>Open Darwin Deck</span>
          <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
        </a>
      </div>
    );
  }

  const isDefensive = data.regime.status === 'DEFENSIVE_HAIRCUT';

  return (
    <div className="glass-slab-floating rounded-xl p-5 border border-[var(--color-border-light)]">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-lg bg-[image:var(--gradient-sovereign)] flex items-center justify-center shrink-0">
            <ShieldCheck className="w-4 h-4 text-white" aria-hidden="true" />
          </div>
          <div>
            <p className="mono text-[10px] tracking-[0.26em] uppercase text-theme-muted">
              Darwin-Immune Live Gate · As of {data.asOfDate}
            </p>
            <h3 className="text-base font-semibold text-theme">
              Phase 2B Burstiness &amp; Crowding Quarantine (R0)
            </h3>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span
            className={`mono text-[10px] uppercase tracking-[0.18em] px-2.5 py-1 rounded-full border ${
              isDefensive
                ? 'border-amber-400/40 bg-amber-500/15 text-amber-300'
                : 'border-emerald-400/40 bg-emerald-500/15 text-emerald-300'
            }`}
          >
            {data.regime.status}
          </span>
          <a
            href="https://darwin.metaventionsai.com"
            target="_blank"
            rel="noreferrer"
            className="px-3 py-1 rounded-lg text-xs font-semibold border border-[var(--color-border-light)] text-theme hover:underline inline-flex items-center gap-1.5"
          >
            <Activity className="w-3.5 h-3.5" aria-hidden="true" />
            <span>235-Agent Deck</span>
            <ExternalLink className="w-3 h-3" aria-hidden="true" />
          </a>
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-4">
        <div className="rounded-lg p-3 border border-[var(--color-border-light)] bg-black/20">
          <p className="mono text-[10px] uppercase text-theme-muted">Causal HAR-RV Vol</p>
          <p className="text-lg font-bold text-theme mt-0.5">{data.regime.currentHarVolPct}%</p>
        </div>
        <div className="rounded-lg p-3 border border-[var(--color-border-light)] bg-black/20">
          <p className="mono text-[10px] uppercase text-theme-muted">Kim-Jo Burstiness B_n</p>
          <p className="text-lg font-bold text-theme mt-0.5">{data.regime.currentBurstinessBn}</p>
        </div>
        <div className="rounded-lg p-3 border border-[var(--color-border-light)] bg-black/20">
          <p className="mono text-[10px] uppercase text-theme-muted">Crowding R0 (r &gt; 0.75)</p>
          <p className="text-lg font-bold text-theme mt-0.5">
            {data.crowding.r0.toFixed(2)} ({data.falsificationSummary.decoyPassed ? 'DECOY FAIL' : 'DECOY BLOCKED'})
          </p>
        </div>
        <div className="rounded-lg p-3 border border-[var(--color-border-light)] bg-black/20">
          <p className="mono text-[10px] uppercase text-theme-muted">Gross Eq / Reserve</p>
          <p className="text-lg font-bold text-theme mt-0.5">
            {(data.regime.grossEquityScale * 100).toFixed(0)}% / {(data.regime.defensiveReserveScale * 100).toFixed(0)}%
          </p>
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs border-collapse">
          <thead>
            <tr className="border-b border-[var(--color-border-light)] text-[10px] uppercase text-theme-muted">
              <th className="py-1.5 pr-2">Ticker</th>
              <th className="py-1.5 pr-2">Sleeve</th>
              <th className="py-1.5 pr-2">Weight</th>
              <th className="py-1.5 pr-2">Spot</th>
              <th className="py-1.5 pr-2">Bottleneck Theme</th>
              <th className="py-1.5">Cadence</th>
            </tr>
          </thead>
          <tbody>
            {data.holdings.map((h) => (
              <tr key={h.ticker} className="border-b border-white/5">
                <td className="py-1.5 pr-2 font-bold text-theme">{h.ticker}</td>
                <td className="py-1.5 pr-2 mono text-[10px] text-theme-muted">{h.tier}</td>
                <td className="py-1.5 pr-2 font-semibold text-theme">
                  {(h.regimeAdjustedWeight * 100).toFixed(1)}%
                </td>
                <td className="py-1.5 pr-2 mono text-theme-secondary">
                  {h.lastPrice !== null ? `$${h.lastPrice.toFixed(2)}` : '-'}
                </td>
                <td className="py-1.5 pr-2 text-theme-secondary">{h.theme}</td>
                <td className="py-1.5 text-theme-muted">{h.cadence}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
