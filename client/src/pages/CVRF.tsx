/**
 * CVRF / BoundaryCore Page
 *
 * Public Control Center for BoundaryCore v0.5.0, Silent Collapse Tomography v3.0,
 * POLYTOPE-ORACLE L2 Shadow Ledger, and Ed25519 ForensicSeal verification, paired
 * with the authenticated CVRF Episodic Belief Ledger.
 *
 * Works cleanly in standalone mode (public /boundary) and inside Layout (/cvrf).
 */

import { Link } from 'react-router-dom';
import { ExternalLink, Lock, Radar, ShieldCheck, Activity, Layers, Brain } from 'lucide-react';
import { CVRFDashboard } from '@/components/cvrf';
import { DarwinImmunePanel } from '@/components/cvrf/DarwinImmunePanel';
import { SectionErrorBoundary } from '@/components/shared/ErrorBoundary';
import { Spinner } from '@/components/shared/Spinner';
import { useAuthStore } from '@/stores/authStore';
import { useSubscription } from '@/hooks/useSubscription';

const JUMP_PILLS: ReadonlyArray<{ href: string; label: string; icon: typeof Radar }> = [
  { href: '#spectral-radar', label: 'Spectral Radar', icon: Radar },
  { href: '#silent-collapse-tomography', label: 'Silent Collapse Tomography', icon: Activity },
  { href: '#polytope-oracle', label: 'POLYTOPE-ORACLE', icon: Layers },
  { href: '#belief-ledger', label: 'Belief Ledger', icon: Brain },
];

export function CVRF() {
  const isReady = useAuthStore((state) => state.isReady);
  const session = useAuthStore((state) => state.session);
  const { meetsPlan, isLoading: subscriptionLoading } = useSubscription();

  const isGuest = !isReady || !session?.access_token;
  const isPro = !isGuest && !subscriptionLoading && meetsPlan('pro');
  const isFreeAuthenticated = !isGuest && !subscriptionLoading && !meetsPlan('pro');

  return (
    <div
      className="min-h-screen bg-theme grid-bg"
      data-testid="visual-cvrf-ready"
      style={{ backgroundColor: 'rgba(5, 5, 8, 1)' }}
    >
      {/* Sovereign rail: fixed page-top accent for standalone routes */}
      <div className="sovereign-bar fixed top-0 left-0 right-0 z-50" aria-hidden="true" />

      {/* Top Metaventions BoundaryCore Header */}
      <header
        className="sticky top-[2px] z-40 border-b backdrop-blur-md"
        style={{
          backgroundColor: 'rgba(5, 5, 8, 0.9)',
          borderColor: 'rgba(255, 255, 255, 0.09)',
        }}
        data-testid="boundary-control-header"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3 min-w-0 max-w-full">
            <Link to="/landing" className="flex items-center gap-2.5 min-w-0 max-w-full">
              <img
                src="/metaventions-logo.png"
                alt="Metaventions AI"
                width={26}
                height={26}
                className="w-6 h-6 rounded-sm shrink-0"
              />
              <span className="text-sm font-black tracking-tight text-gray-100 min-w-0 leading-snug break-words">
                Metaventions <span className="text-purple-400">BoundaryCore v0.5.0</span> &amp; CVRF Control Center
              </span>
            </Link>
            <span
              data-testid="boundary-seal-mode-badge"
              className="mono text-[9px] font-bold uppercase tracking-[0.16em] px-2.5 py-1 rounded-full border border-sky-400/40 bg-sky-500/15 text-sky-200 inline-flex items-center gap-1.5 max-w-full"
            >
              <ShieldCheck className="w-3 h-3 shrink-0" aria-hidden="true" />
              <span className="break-words">Paper Trading | Ed25519 + ML-DSA-65</span>
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-3 mono text-[10px] uppercase tracking-[0.14em] text-gray-300">
            <Link to="/landing" className="hover:text-sky-300 transition-colors">
              Landing
            </Link>
            <Link to="/" className="hover:text-sky-300 transition-colors">
              Live Dashboard
            </Link>
            <a
              href="https://hq.metaventionsai.com/audit"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 hover:text-sky-300 transition-colors"
            >
              <span>Auditor</span>
              <ExternalLink className="w-3 h-3 opacity-70" aria-hidden="true" />
            </a>
            <a
              href="https://horizon.metaventionsai.com/"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 hover:text-purple-300 transition-colors"
            >
              <span>Horizon</span>
              <ExternalLink className="w-3 h-3 opacity-70" aria-hidden="true" />
            </a>
          </div>
        </div>
      </header>

      {/* Hero */}
      <section className="relative isolate overflow-hidden">
        <div
          className="absolute inset-0 gradient-brand-subtle pointer-events-none"
          aria-hidden="true"
        />

        <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 pb-6 sm:pt-12 sm:pb-8">
          <div
            className="max-w-3xl animate-enter"
            style={{ animationFillMode: 'both' }}
          >
            <p className="mono text-[10px] sm:text-xs tracking-[0.3em] uppercase text-gray-400 mb-2">
              BoundaryCore v0.5.0 · <span className="text-sky-300">Public Telemetry &amp; CVRF</span>
            </p>

            <h1 className="text-3xl sm:text-4xl lg:text-5xl font-black leading-[1.05] tracking-tight">
              <span className="text-gradient-brand holo-pulse">Episodic Belief</span>{' '}
              <span className="text-gray-100">Learning &amp; Spectral Radar</span>
            </h1>

            <p className="mt-4 text-base sm:text-lg text-gray-300 leading-relaxed max-w-2xl">
              Live public endpoints power the Spectral Contagion Radar, Silent Collapse Tomography v3.0, POLYTOPE-ORACLE L2 shadow ledger, and Ed25519 receipt verification. Each episode updates beliefs with corroboration and decay.
            </p>

            {/* Quick jump pills */}
            <nav
              aria-label="Control Center jump links"
              className="mt-6 flex flex-wrap items-center gap-2"
              data-testid="boundary-jump-pills"
            >
              {JUMP_PILLS.map((pill) => {
                const Icon = pill.icon;
                return (
                  <a
                    key={pill.href}
                    href={pill.href}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-white/12 bg-black/50 hover:border-sky-400/60 hover:bg-sky-500/15 text-gray-200 hover:text-white mono text-[10px] uppercase tracking-[0.14em] transition-colors"
                  >
                    <Icon className="w-3 h-3 text-sky-300" aria-hidden="true" />
                    <span>{pill.label}</span>
                  </a>
                );
              })}
            </nav>
          </div>
        </div>
      </section>

      {/* Main Content */}
      <section className="px-4 sm:px-6 lg:px-8 pb-16 sm:pb-20">
        <div className="max-w-7xl mx-auto space-y-8">
          {/* Pro authenticated users render CVRFDashboard, which mounts DarwinImmunePanel at Row 0 */}
          {isPro ? (
            <div id="belief-ledger" className="scroll-mt-24">
              <SectionErrorBoundary sectionName="CVRF Dashboard">
                <CVRFDashboard />
              </SectionErrorBoundary>
            </div>
          ) : (
            <>
              {/* Public BoundaryCore + DarwinImmunePanel (no login required, no 401s) */}
              {!subscriptionLoading && (
                <SectionErrorBoundary sectionName="BoundaryCore Control Center">
                  <DarwinImmunePanel />
                </SectionErrorBoundary>
              )}

              {/* Belief Ledger section for guests, free accounts, or pending subscription check */}
              <div id="belief-ledger" className="scroll-mt-24">
                {subscriptionLoading && !isGuest ? (
                  <div
                    className="glass-slab rounded-2xl p-10 flex items-center justify-center border border-white/10"
                    role="status"
                    aria-live="polite"
                    aria-label="Checking subscription"
                  >
                    <Spinner className="w-5 h-5" />
                  </div>
                ) : isGuest ? (
                  <div
                    data-testid="belief-ledger-guest-card"
                    className="rounded-2xl border p-6 sm:p-8 relative overflow-hidden"
                    style={{
                      background:
                        'radial-gradient(ellipse 65% 50% at 15% 0%, rgba(168, 85, 247, 0.14) 0%, transparent 65%), rgba(16, 17, 27, 0.88)',
                      borderColor: 'rgba(255, 255, 255, 0.09)',
                    }}
                  >
                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
                      <div className="space-y-2 max-w-2xl">
                        <p className="mono text-[10px] tracking-[0.26em] uppercase text-purple-300 flex items-center gap-2">
                          <Lock className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Authenticated Workspace · Guest Mode</span>
                        </p>
                        <h2 className="text-xl sm:text-2xl font-bold text-gray-100">
                          CVRF Episodic Belief Ledger
                        </h2>
                        <p className="text-sm text-gray-300 leading-relaxed">
                          All BoundaryCore v0.5.0, Darwin-Immune, POLYTOPE-ORACLE, and ForensicSeal endpoints above are live for public guests with zero login. Sign in to persist personal CVRF episodes, factor belief weights, meta-prompts, and conviction timelines.
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-3 shrink-0">
                        <Link
                          to="/login"
                          className="px-5 py-2.5 rounded-sm border border-white/15 bg-black/40 text-gray-200 hover:text-white hover:border-sky-400/50 mono text-[10px] font-bold uppercase tracking-[0.22em] transition-colors"
                        >
                          Sign In
                        </Link>
                        <Link
                          to="/login?mode=signup"
                          className="px-5 py-2.5 rounded-sm bg-[image:var(--gradient-sovereign)] text-white mono text-[10px] font-black uppercase tracking-[0.22em] shadow-[0_4px_24px_rgba(168,85,247,0.35)] hover:brightness-110 transition-all"
                        >
                          Sign Up Free
                        </Link>
                      </div>
                    </div>
                  </div>
                ) : isFreeAuthenticated ? (
                  <div
                    data-testid="belief-ledger-upgrade-card"
                    className="rounded-2xl border p-6 sm:p-8 relative overflow-hidden"
                    style={{
                      background:
                        'radial-gradient(ellipse 65% 50% at 15% 0%, rgba(168, 85, 247, 0.14) 0%, transparent 65%), rgba(16, 17, 27, 0.88)',
                      borderColor: 'rgba(168, 85, 247, 0.28)',
                    }}
                  >
                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
                      <div className="space-y-2 max-w-2xl">
                        <p className="mono text-[10px] tracking-[0.26em] uppercase text-sky-300 flex items-center gap-2">
                          <Lock className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Pro Plan · Belief Persistence</span>
                        </p>
                        <h2 className="text-xl sm:text-2xl font-bold text-gray-100">
                          Unlock the Full CVRF Belief Ledger
                        </h2>
                        <p className="text-sm text-gray-300 leading-relaxed">
                          BoundaryCore v0.5.0 telemetry remains unlocked above on your Free plan. Upgrade to Pro for persistent episode history, belief constellations, meta-prompt inspection, and conviction decay timelines.
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-3 shrink-0">
                        <Link
                          to="/pricing?plan=pro"
                          className="px-5 py-2.5 rounded-sm bg-[image:var(--gradient-sovereign)] text-white mono text-[10px] font-black uppercase tracking-[0.22em] shadow-[0_4px_24px_rgba(168,85,247,0.35)] hover:brightness-110 transition-all"
                        >
                          Upgrade to Pro
                        </Link>
                      </div>
                    </div>
                  </div>
                ) : null}
              </div>
            </>
          )}
        </div>
      </section>
    </div>
  );
}

export default CVRF;
