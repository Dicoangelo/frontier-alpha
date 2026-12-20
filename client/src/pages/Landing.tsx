import { useState, useCallback, useEffect, useRef, lazy, Suspense } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ExternalLink } from 'lucide-react';
import { HeroEnhanced } from '@/components/landing/HeroEnhanced';
import { LandingSpectralPreview } from '@/components/landing/LandingSpectralPreview';

// Below-the-fold sections lazy-load so the hero ships in the smallest bundle.
const DemoPreview = lazy(() => import('@/components/landing/DemoPreview').then(m => ({ default: m.DemoPreview })));
const HowItWorks = lazy(() => import('@/components/landing/HowItWorks').then(m => ({ default: m.HowItWorks })));
const TrustComparison = lazy(() => import('@/components/landing/TrustComparison').then(m => ({ default: m.TrustComparison })));

const MAG7_SYMBOLS = 'AAPL, MSFT, GOOGL, AMZN, NVDA, META, TSLA';

function parseSymbols(raw: string): string[] {
  return raw
    .split(/[,\s]+/)
    .map((s) => s.trim().toUpperCase())
    .filter((s) => s.length > 0 && s.length <= 5);
}

export function Landing() {
  const navigate = useNavigate();
  const [tickers, setTickers] = useState('');
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [demoSymbols, setDemoSymbols] = useState<string[] | null>(null);
  const demoRef = useRef<HTMLDivElement | null>(null);

  const handleSignup = useCallback(() => navigate('/login?mode=signup'), [navigate]);
  const handleSignin = useCallback(() => navigate('/login'), [navigate]);

  const runDemo = useCallback((raw: string) => {
    const symbols = parseSymbols(raw);
    if (symbols.length === 0) {
      setError('Please enter at least one ticker symbol');
      return;
    }
    if (symbols.length > 20) {
      setError('Maximum 20 symbols allowed');
      return;
    }
    setError(null);
    setIsAnalyzing(true);
    localStorage.setItem('analyze_symbols', JSON.stringify(symbols));
    window.setTimeout(() => {
      setDemoSymbols(symbols);
      setIsAnalyzing(false);
    }, 380);
  }, []);

  const handleAnalyze = useCallback(() => runDemo(tickers), [runDemo, tickers]);

  const handleViewDemo = useCallback(() => {
    setTickers(MAG7_SYMBOLS);
    runDemo(MAG7_SYMBOLS);
  }, [runDemo]);

  const handleClearDemo = useCallback(() => {
    setDemoSymbols(null);
    setTickers('');
  }, []);

  useEffect(() => {
    if (demoSymbols && demoRef.current) {
      demoRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, [demoSymbols]);

  const handleKeyDown = useCallback((e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      handleAnalyze();
    }
  }, [handleAnalyze]);

  const quickPortfolios = [
    { name: 'Mag 7', symbols: MAG7_SYMBOLS },
    { name: 'Financials', symbols: 'JPM, BAC, GS, MS, V, MA' },
    { name: 'Healthcare', symbols: 'JNJ, UNH, PFE, MRK, ABBV, LLY' },
    { name: 'AI Leaders', symbols: 'NVDA, AMD, MSFT, GOOGL, META' },
  ];

  return (
    <div className="min-h-screen bg-[var(--color-bg)] flex flex-col" data-testid="visual-landing-ready">
      <div className="sovereign-bar fixed top-0 left-0 right-0 z-50" />

      {/* Black Amethyst Top Nav Bar */}
      <header
        className="fixed top-[2px] left-0 right-0 z-40 border-b backdrop-blur-md"
        style={{
          backgroundColor: 'rgba(5, 5, 8, 0.88)',
          borderColor: 'rgba(255, 255, 255, 0.09)',
        }}
        data-testid="landing-top-nav"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-4">
          <div className="flex items-center gap-6 min-w-0">
            <Link to="/landing" className="flex items-center gap-2.5 shrink-0">
              <img
                src="/metaventions-logo.png"
                alt="Frontier Alpha"
                width={28}
                height={28}
                className="w-7 h-7 rounded-sm"
              />
              <span className="text-sm font-black tracking-tight text-gray-100 whitespace-nowrap">
                Frontier <span className="text-purple-400">Alpha</span>
              </span>
              <span className="hidden sm:inline-block mono text-[9px] tracking-[0.2em] uppercase px-1.5 py-0.5 rounded border border-purple-400/35 bg-purple-500/15 text-purple-200">
                v2.0.1
              </span>
            </Link>

            <nav
              aria-label="Primary navigation"
              className="hidden lg:flex items-center gap-4 text-[11px] mono tracking-[0.12em] uppercase text-gray-300"
            >
              <Link to="/" className="hover:text-sky-300 transition-colors whitespace-nowrap">
                Live Dashboard
              </Link>
              <Link to="/boundary" className="hover:text-sky-300 transition-colors whitespace-nowrap">
                BoundaryCore Spectral Radar
              </Link>
              <a
                href="https://hq.metaventionsai.com/"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 hover:text-purple-300 transition-colors whitespace-nowrap"
              >
                <span>Metaventions HQ</span>
                <ExternalLink className="w-3 h-3 opacity-70" aria-hidden="true" />
              </a>
              <a
                href="https://horizon.metaventionsai.com/"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 hover:text-purple-300 transition-colors whitespace-nowrap"
              >
                <span>Horizon</span>
                <ExternalLink className="w-3 h-3 opacity-70" aria-hidden="true" />
              </a>
              <a
                href="https://hq.metaventionsai.com/audit"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 hover:text-sky-300 transition-colors whitespace-nowrap"
              >
                <span>Zero-Upload Auditor</span>
                <ExternalLink className="w-3 h-3 opacity-70" aria-hidden="true" />
              </a>
              <a
                href="https://index.metaventionsai.com/"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 hover:text-purple-300 transition-colors whitespace-nowrap"
              >
                <span>INDEX</span>
                <ExternalLink className="w-3 h-3 opacity-70" aria-hidden="true" />
              </a>
            </nav>
          </div>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <button
              onClick={handleSignin}
              className="mono text-[10px] tracking-[0.25em] uppercase text-gray-300 hover:text-white px-2.5 sm:px-3 py-2 transition-colors animate-press"
            >
              Sign In
            </button>
            <button
              onClick={handleSignup}
              className="px-3.5 sm:px-4 py-2 bg-[image:var(--gradient-sovereign)] text-white rounded-sm mono text-[10px] font-black tracking-[0.25em] uppercase animate-press animate-lift shadow-[0_4px_20px_rgba(168,85,247,0.35)] hover:brightness-110 whitespace-nowrap"
            >
              Sign Up Free
            </button>
          </div>
        </div>

        {/* Compact mobile link strip */}
        <nav
          aria-label="Mobile quick links"
          className="flex lg:hidden items-center gap-4 px-4 pb-2 overflow-x-auto mono text-[10px] tracking-[0.12em] uppercase text-gray-400"
        >
          <Link to="/" className="hover:text-sky-300 whitespace-nowrap">
            Live Dashboard
          </Link>
          <Link to="/boundary" className="hover:text-sky-300 whitespace-nowrap">
            Spectral Radar
          </Link>
          <a href="https://hq.metaventionsai.com/" target="_blank" rel="noopener noreferrer" className="hover:text-purple-300 whitespace-nowrap">
            Metaventions HQ
          </a>
          <a href="https://horizon.metaventionsai.com/" target="_blank" rel="noopener noreferrer" className="hover:text-purple-300 whitespace-nowrap">
            Horizon
          </a>
          <a href="https://hq.metaventionsai.com/audit" target="_blank" rel="noopener noreferrer" className="hover:text-sky-300 whitespace-nowrap">
            Zero-Upload Auditor
          </a>
          <a href="https://index.metaventionsai.com/" target="_blank" rel="noopener noreferrer" className="hover:text-purple-300 whitespace-nowrap">
            INDEX
          </a>
        </nav>
      </header>

      <HeroEnhanced
        onAnalyze={handleAnalyze}
        onLoadDemo={handleViewDemo}
        isAnalyzing={isAnalyzing}
      />

      {demoSymbols && (
        <div ref={demoRef}>
          <Suspense fallback={<div className="min-h-[400px]" aria-hidden="true" />}>
            <DemoPreview
              symbols={demoSymbols}
              onSignup={handleSignup}
              onSignin={handleSignin}
              onClear={handleClearDemo}
            />
          </Suspense>
        </div>
      )}

      <LandingSpectralPreview />

      {/* Analyze your portfolio */}
      <section className="relative px-4 sm:px-6 py-6 sm:py-8 border-t border-[var(--color-border-light)]">
        <div className="w-full max-w-6xl mx-auto">
         <div className="max-w-2xl mx-auto">
          <div className="text-center mb-8">
            <h2 className="text-2xl sm:text-3xl font-bold text-[var(--color-text)]">
              Paste a portfolio. Get the model's read.
            </h2>
            <p className="mt-2 text-sm text-[var(--color-text-secondary)]">
              Up to 20 symbols. Scored across 76+ quantitative factors with CVRF reasoning and Ed25519 receipt metadata.
            </p>
          </div>

          <div className="glass-slab rounded-sm p-4 sm:p-6 md:p-8">
            <label htmlFor="ticker-input" className="block text-[10px] mono tracking-[0.4em] uppercase text-[var(--color-text-muted)] mb-3">
              Enter your portfolio tickers
            </label>
            <div className="flex flex-col sm:flex-row gap-3">
              <input
                id="ticker-input"
                type="text"
                value={tickers}
                onChange={(e) => setTickers(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="NVDA, AAPL, MSFT, GOOGL..."
                className="flex-1 px-4 py-3 bg-[var(--color-bg-tertiary)] border border-[var(--color-border-light)] rounded-sm text-[var(--color-text)] placeholder-[var(--color-text-muted)] focus:outline-none focus:border-[var(--color-accent)] focus:ring-1 focus:ring-[var(--color-accent)] transition-[border-color,box-shadow] duration-200 mono text-sm"
                disabled={isAnalyzing}
              />
              <button
                onClick={handleAnalyze}
                disabled={isAnalyzing}
                className="px-8 py-3 bg-[image:var(--gradient-sovereign)] text-white rounded-sm mono text-[10px] font-black tracking-[0.3em] uppercase animate-press animate-lift disabled:opacity-50 disabled:hover:translate-y-0 disabled:hover:shadow-none shadow-[0_4px_30px_rgba(123,44,255,0.35)] hover:shadow-[0_6px_40px_rgba(123,44,255,0.5)] hover:brightness-110 min-w-[140px]"
              >
                {isAnalyzing ? 'Analyzing' : 'Analyze'}
              </button>
            </div>

            {error && (
              <p className="mt-3 text-[var(--color-danger)] text-sm mono" role="alert">{error}</p>
            )}

            <div className="mt-4 flex flex-wrap items-center gap-2">
              <span className="text-[9px] text-[var(--color-text-muted)] mono tracking-[0.3em] uppercase">Quick start:</span>
              {quickPortfolios.map((portfolio) => (
                <button
                  key={portfolio.name}
                  onClick={() => {
                    setTickers(portfolio.symbols);
                    runDemo(portfolio.symbols);
                  }}
                  className="px-3 py-1 text-[10px] mono tracking-[0.2em] uppercase bg-[var(--color-bg-tertiary)] hover:bg-[var(--color-border)] text-[var(--color-text-muted)] hover:text-[var(--color-accent-secondary-text)] rounded-sm transition-colors border border-[var(--color-border-light)] animate-press"
                >
                  {portfolio.name}
                </button>
              ))}
            </div>
          </div>
         </div>
        </div>
      </section>

      <Suspense fallback={<div className="min-h-[200px]" aria-hidden="true" />}>
        <HowItWorks onCTAClick={handleAnalyze} />
      </Suspense>

      <Suspense fallback={<div className="min-h-[200px]" aria-hidden="true" />}>
        <TrustComparison />
      </Suspense>

      <footer className="mt-auto border-t border-[var(--color-border-light)] py-6 px-4 sm:px-6">
        <div className="max-w-6xl mx-auto flex flex-col md:flex-row items-center justify-between gap-4">
          <div className="text-[10px] text-[var(--color-text-muted)] mono tracking-[0.2em] uppercase">
            Powered by <span className="text-[var(--color-accent-text)]">Metaventions AI</span>: institutional-grade factor models (paperTradingOnly: true)
          </div>
          <nav className="flex flex-wrap justify-center gap-5" aria-label="Footer navigation">
            <Link
              to="/boundary"
              className="text-[10px] text-[var(--color-text-muted)] hover:text-[var(--color-accent-secondary-text)] mono tracking-[0.2em] uppercase transition-colors"
            >
              BoundaryCore
            </Link>
            <a
              href="https://hq.metaventionsai.com/audit"
              target="_blank"
              rel="noopener noreferrer"
              className="text-[10px] text-[var(--color-text-muted)] hover:text-[var(--color-accent-secondary-text)] mono tracking-[0.2em] uppercase transition-colors"
            >
              Zero-Upload Auditor
            </a>
            <a
              href="https://horizon.metaventionsai.com/"
              target="_blank"
              rel="noopener noreferrer"
              className="text-[10px] text-[var(--color-text-muted)] hover:text-[var(--color-accent-secondary-text)] mono tracking-[0.2em] uppercase transition-colors"
            >
              Horizon
            </a>
            <a
              href="https://index.metaventionsai.com/"
              target="_blank"
              rel="noopener noreferrer"
              className="text-[10px] text-[var(--color-text-muted)] hover:text-[var(--color-accent-secondary-text)] mono tracking-[0.2em] uppercase transition-colors"
            >
              INDEX
            </a>
            <button
              onClick={() => navigate('/login')}
              className="text-[10px] text-[var(--color-text-muted)] hover:text-[var(--color-accent-secondary-text)] mono tracking-[0.2em] uppercase transition-colors"
            >
              Sign In
            </button>
            <button
              onClick={() => navigate('/help')}
              className="text-[10px] text-[var(--color-text-muted)] hover:text-[var(--color-accent-secondary-text)] mono tracking-[0.2em] uppercase transition-colors"
            >
              Documentation
            </button>
            <a
              href="/api/v1/openapi"
              target="_blank"
              rel="noopener noreferrer"
              className="text-[10px] text-[var(--color-text-muted)] hover:text-[var(--color-accent-secondary-text)] mono tracking-[0.2em] uppercase transition-colors"
            >
              API
            </a>
            <a
              href="/terms"
              target="_blank"
              rel="noopener noreferrer"
              className="text-[10px] text-[var(--color-text-muted)] hover:text-[var(--color-accent-secondary-text)] mono tracking-[0.2em] uppercase transition-colors"
            >
              Terms
            </a>
            <a
              href="/privacy"
              target="_blank"
              rel="noopener noreferrer"
              className="text-[10px] text-[var(--color-text-muted)] hover:text-[var(--color-accent-secondary-text)] mono tracking-[0.2em] uppercase transition-colors"
            >
              Privacy
            </a>
          </nav>
        </div>
      </footer>
    </div>
  );
}

export default Landing;
