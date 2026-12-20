# ARCHITECTURE.md - Verified Ground Truth (v2.0.0)

*Last refresh: 2026-12-19 (`v2.0.0` release overhaul) | Source: direct file inspection + `node scripts/arch-scanner.mjs` | Machine fingerprint: [`schemas/arch.json`](schemas/arch.json)*

> **Drift policy:** Numeric metrics in this document are verified by `npm run arch:check` in CI. After adding or removing a route module, page, integration, store, hook, API module, or migration, run `npm run arch:scan` to regenerate `schemas/arch.json`.

> **Historical docs:** 15 Phase 1 kickoff, checklist, and planning markdown files previously at the repository root are archived under [`docs/archive/`](docs/archive/MANIFEST.md).

---

## Tech Stack (Verified)

| Layer | Technology | Version | Source |
|---|---|---|---|
| Frontend | React | `^19.2.0` | `client/package.json` |
| Build | Vite | `^7.2.4` | `client/package.json` |
| Frontend TS | TypeScript | `~5.9.3` | `client/package.json` |
| State | Zustand | `^5.0.11` | `client/package.json` |
| Data fetching | TanStack React Query | `^5.90.20` | `client/package.json` |
| Charts | Recharts `^3.7.0`, D3 `^7.9.0` | verified | `client/package.json` |
| Router | React Router DOM | `^7.13.0` | `client/package.json` |
| Monitoring | `@sentry/react` | `^10.38.0` | `client/package.json` |
| PWA | `vite-plugin-pwa` | `^1.2.0` | `client/package.json` |
| CSS | Tailwind CSS | `^4.1.18` | `client/package.json` |
| Backend | Fastify | `^5.11.0` | `package.json` |
| Backend CORS / WS | `@fastify/cors` `^10.1.0`, `@fastify/websocket` `^11.3.0` | verified | `package.json` |
| Backend TS | TypeScript | `^5.3.3` | `package.json` |
| Database | Supabase (`@supabase/supabase-js`) | `^2.94.0` | `package.json` |
| Cache | Redis (`ioredis`, fallback) + Supabase/Memory composite | `^5.3.2` | `package.json` |
| Billing | Stripe | `^20.3.1` | `package.json` |
| Market data | Polygon.io -> Alpaca -> keyless Yahoo Finance -> Alpha Vantage | verified | `src/data/MarketDataProvider.ts` |
| Prediction markets | Polymarket CLOB + Kalshi public REST (read-only L2 shadow ledger) | verified | `src/cvrf/PolytopeShadowLogger.ts` |
| AI | DeepSeek (primary) / OpenAI (fallback) / deterministic template | verified | `src/services/ExplanationService.ts` |
| Cryptography | Node `crypto` Ed25519 (`ML-DSA-65` reserved slot) | stdlib | `src/forensics/ForensicSeal.ts` |
| Logging | Pino | `^10.3.1` | `package.json` |
| Validation | Zod | `^3.22.4` | `package.json` |
| Push | `web-push` (VAPID) | `^3.6.7` | `package.json` |
| Testing (server + client) | Vitest | `^4.1.11` | `package.json`, `client/package.json` |
| Mocking | MSW | `^2.12.9` | `package.json` |
| E2E / Visual | Playwright | `^1.59.1` | `package.json` |
| Bundling | esbuild | `^0.27.2` | `package.json` |
| Deployment | Vercel (SPA + serverless Fastify REST), Docker, optional Railway WS | verified | `vercel.json`, `railway.toml` |

Node.js runtime target: `>= 20` (production serverless and standalone containers pin Node 20).

---

## Deployment Architecture

Both serverless and standalone runtimes import the same `src/app.ts::buildApp()` factory:

### Primary Tier: Vercel (SPA + Serverless REST)

| Field | Value |
|---|---|
| Domain | `frontier-alpha.metaventionsai.com` |
| Runtime | Vercel serverless (Node 20) |
| Entry | `api/fastify.ts` catch-all delegating to `src/app.ts::buildApp()` |
| Hosts | React 19 SPA (static) + same-origin Fastify REST API |
| Client config | `VITE_API_URL=''` (same-origin) |
| Transport note | Polling is the active production quote transport on Vercel; `SSE_ENABLED = false` in `client/src/api/websocket.ts` |

### Optional Persistent Tier: Standalone Fastify / Railway / Docker

| Field | Value |
|---|---|
| Entry | `src/index.ts` (standalone Fastify with `@fastify/websocket`) |
| Config | `railway.toml`, `render.yaml`, `Dockerfile`, `docker-compose.yml` |
| Role | Optional always-on Node 20 WebSocket gateway and self-hosted API server |

---

## Market Data Failover & Provider Chain

Introduced in `v1.15.0` after Polygon Stocks Starter cancellation and retained in `v2.0.0`:

1. **Polygon.io / Massive REST** (when entitled and within quota)
2. **Alpaca Market Data** (when configured)
3. **Keyless Yahoo Finance** (`/v8/finance/chart` with dedicated circuit breaker, quota-classifier slot, and `source: 'yahoo'` tagging; disabled via `yahooFallback: false`)
4. **Alpha Vantage** (25 req/day free tier fallback)
5. **Ken French Data Library** (academic factor return series)

Cache warming runs through `src/data/CacheWarmer.ts` backed by a memory + Supabase composite cache under `src/data/cache/`.

---

## Backend Integrations (`15` Entries in `src/routes/health.ts`)

Diagnostic endpoint: `GET /api/v1/health/integrations`.

| Integration key | Provider / Role | Reference |
|---|---|---|
| `alpaca` | Internal `SimulatedBroker` (paper) + `AlpacaAdapter` (live) | `src/trading/AlpacaAdapter.ts` |
| `alphaVantage` | Alpha Vantage REST fallback | `src/data/MarketDataProvider.ts` |
| `compGuard` | Code-level sentinel protecting `comp_*` accounts from billing webhooks | `src/routes/billing.ts` |
| `connectAlpaca` | Per-user encrypted Alpaca credentials (AES-256-GCM) | `src/routes/broker-connect.ts` |
| `databaseSchema` | Live column-drift probe against Supabase schema (added PR #41) | `src/routes/health.ts` |
| `emailDelivery` | Resend transactional emails (welcome, alert, weekly digest) | `src/notifications/email-templates/` |
| `llmExplainer` | DeepSeek primary / OpenAI fallback / template mode | `src/services/ExplanationService.ts` |
| `mlSentiment` | DeepSeek LLM sentiment classification | `src/sentiment/SentimentAnalyzer.ts` |
| `polygon` | Polygon.io / Massive REST | `src/data/MarketDataProvider.ts` |
| `polygonWebSocket` | Polygon WS fan-out (standalone/Railway only; degraded by design on serverless) | `src/routes/websocket.ts` |
| `rateLimiter` | Supabase Postgres `rate_limit_check` RPC + in-memory fallback | `src/lib/rateLimiter.ts` |
| `stripe` | Stripe checkout, portal, and webhooks (`BILLING_ENABLED` kill switch) | `src/routes/billing.ts` |
| `supabase` | Supabase PostgreSQL + Auth + RLS | `src/lib/supabase.ts` |
| `vapidPush` | Self-generated VAPID Web Push | `src/notifications/PushService.ts` |
| `weeklyDigestCron` | Vercel cron (`CRON_SECRET`-gated) | `src/routes/digest.ts` |

---

## Auth Lifecycle

`<ProtectedRoute>` (`client/src/components/auth/ProtectedRoute.tsx`) gates strictly on `authStore.isReady`. States: `uninitialized -> loading -> authed | unauthed`, plus transparent `expired -> refreshing -> authed` replay via the axios 401 response interceptor (`_us003RefreshAttempt` one-shot guard).

- Public read-only endpoints under `/api/v1/boundary/*`, `/api/v1/darwin/*`, and `/api/v1/seal/*` do not require a session token and are protected by `publicRateLimit` (`src/middleware/publicRateLimit.ts`).
- The public `/boundary` route renders BoundaryCore Spectral Radar, Silent Collapse Tomography `v3.0`, POLYTOPE-ORACLE shadow ledger, and CVRF controls without firing authenticated queries that would return 401 for guest visitors.
- Signed-in accounts automatically provision a `$100K` paper portfolio row on first access via `PortfolioService.ensurePortfolio()`; authenticated error paths never substitute demo fixtures.

---

## BoundaryCore `v0.5.0`, CVRF, & ForensicSeal Subsystem

All modules below are pure TypeScript with zero native ML dependencies and emit strictly paper-trading / dry-run telemetry (`dryRun: true`, `paperTradingOnly: true`).

| Module | Path | Role |
|---|---|---|
| `spectralRadar` | `src/services/spectralRadar.ts` | Pure-TS Jacobi symmetric eigensolver, Roy-Vetterli `eRank`, Marchenko-Pastur `lambda_1 / lambda_+`, cross-family `C_spec`, RMS Spread Illusion detection, and Unified Rank-per-Dollar pruning |
| `SilentCollapseTomography` | `src/cvrf/SilentCollapseTomography.ts` | `v3.0` 5-sensor decision-plane verifier (`SVDCollapseSensor`, `ConstraintRankAuditor`, `AnchorDriftGuard`, `CompactionLivelockGuard` `MAST-4`, `MissionFileGate`) and canonical `resource_sink_span` emitter |
| `PolytopeOracle` | `src/cvrf/PolytopeOracle.ts` | Cross-market coherence scanner and `issuePreCommitSeal` wrapper emitting `PreCommitSealReceipt` |
| `PolytopeShadowLogger` | `src/cvrf/PolytopeShadowLogger.ts` | Read-only live L2 executable-depth auditor for Polymarket CLOB (bid/ask sort normalization, quadratic taker fee) and Kalshi (binary duality asks, centicent fee ceiling), plus cross-venue wording basis trap check (`>= 1500 bps`) |
| `ThymusPreMortem` | `src/cvrf/ThymusPreMortem.ts` | Closed-API immune commit log-odds score (`k_struct` epitope routing) and Metamorphic CEP verifier-fairness audit |
| `BurstinessRegime` | `src/cvrf/BurstinessRegime.ts` | Phase 2B causal multiscale HAR-RV volatility and Kim-Jo (`B_n`) shock-burstiness regime allocator over the 9-position Chokepoint Barbell universe |
| `FalsificationGate` | `src/cvrf/FalsificationGate.ts` | Dead-Salmon BH-FDR permutation gate, Score Centering, and Crowding Quarantine (`R0 = 0`) |
| `ForensicSeal` | `src/forensics/ForensicSeal.ts` | Canonical SHA-256 + Ed25519 receipt signing and stateless verification (`keyMode: 'persistent' | 'ephemeral'`, `pqcReservedAlg: 'ML-DSA-65'`, `proves_byte_commitment_only: true`) |
| `ForensicChain` / `ProvenanceDag` | `src/forensics/` | Append-only hash chain and decision lineage DAG |

---

## Server Architecture (`src/`)

| Path | Purpose | Key Files |
|---|---|---|
| `src/analytics/` | Return and factor attribution | `PerformanceAttribution.ts` |
| `src/backtest/` | Walk-forward backtest engine | `Backtester.ts`, `WalkForwardEngine.ts`, `BacktestRunner.ts`, `HistoricalDataLoader.ts` |
| `src/cache/` | Legacy Redis cache fallback | `RedisCache.ts` |
| `src/core/` | Core orchestration | `CognitiveExplainer.ts`, `EarningsOracle.ts`, `RiskAlertSystem.ts`, `FactorDriftMonitor.ts` |
| `src/cvrf/` | CVRF belief engine + BoundaryCore modules | `CVRFManager.ts`, `BeliefUpdater.ts`, `FalsificationGate.ts`, `BurstinessRegime.ts`, `PolytopeOracle.ts`, `PolytopeShadowLogger.ts`, `SilentCollapseTomography.ts`, `ThymusPreMortem.ts` |
| `src/data/` | Market data failover + cache warmer | `MarketDataProvider.ts`, `CacheWarmer.ts`, `cache/` |
| `src/earnings/` | Earnings oracle and history | `EarningsOracle.ts` |
| `src/factors/` | 76-factor engine | `FactorEngine.ts`, `SentimentAnalyzer.ts` |
| `src/forensics/` | Seals, canonical JSON, provenance DAG | `ForensicSeal.ts`, `ForensicChain.ts`, `ProvenanceDag.ts`, `canonical.ts` |
| `src/insights/` | Insight ledger persistence | insight modules |
| `src/lib/` | Supabase, Stripe, logger, rate limiter | `supabase.ts`, `stripe.ts`, `logger.ts`, `rateLimiter.ts` |
| `src/middleware/` | Auth, public rate limit, subscription gating | `auth.ts`, `publicRateLimit.ts`, `subscriptionGate.ts` |
| `src/ml/` | Regime detection, neural factors, attribution | `RegimeDetector.ts`, `NeuralFactorModel.ts`, `FactorAttribution.ts`, `TrainingPipeline.ts` |
| `src/notifications/` | Web Push + email templates | `PushService.ts`, `AlertDelivery.ts`, `email-templates/` |
| `src/observability/` | Structured logging and metrics | `logger.ts`, `metrics.ts` |
| `src/optimizer/` | Monte Carlo portfolio optimizer | `PortfolioOptimizer.ts` |
| `src/options/` | Options chain, Greeks, IV surface | `OptionsDataProvider.ts`, `GreeksCalculator.ts`, `StrategyBuilder.ts`, `ImpliedVolatility.ts` |
| `src/routes/` | `34` Fastify route modules | see table below |
| `src/sec/` | SEC EDGAR filing monitor | `EdgarMonitor.ts`, `SECFilingMonitor.ts` |
| `src/sentiment/` | News/social sentiment | `SentimentAnalyzer.ts` |
| `src/services/` | Domain services + Spectral Radar | `spectralRadar.ts`, `PortfolioService.ts`, `ExplanationService.ts`, `SharingService.ts`, `factorAnchors.ts` |
| `src/tax/` | Tax-lot tracking, harvesting, wash sales | `TaxLotTracker.ts`, `HarvestingScanner.ts`, `WashSaleDetector.ts`, `taxRowMapper.ts`, `loadTrackerFromDb.ts` |
| `src/trading/` | Paper and Alpaca broker adapters | `BrokerAdapter.ts`, `SimulatedBroker.ts`, `AlpacaAdapter.ts` |
| `src/types/` | Shared types | `index.ts` |

**Server TypeScript file count:** `156` total (`148` non-test + `8` in-source `.test.ts`).

### Fastify Route Modules (`34` modules, `134` static registrations)

Synced verbatim with `schemas/arch.json`. Note: `darwin.ts` uses a 2-path loop for `/api/v1/darwin/tomography` and `/api/v1/boundary/tomography` (GET and POST), so `arch-scanner.mjs` counts `10` static registrations in `darwin.ts` (`134` total) while live HTTP dispatch serves `12` routes in `darwin.ts` (`136` total).

| Module | Static Endpoints | Purpose |
|---|---|---|
| `alerts.ts` | `7` | Risk alert rules, factor drift, SEC filings, acknowledge |
| `api-keys.ts` | `3` | User API key CRUD |
| `auth.ts` | `5` | Login, logout, me, refresh, signup |
| `backtest.ts` | `1` | Walk-forward backtest runner |
| `billing.ts` | `3` | Stripe checkout, subscription, portal (+ webhook) |
| `broker-connect.ts` | `3` | Encrypted per-user Alpaca connect, status, disconnect |
| `broker.ts` | `3` | Broker status, trade preview, execute |
| `cache.ts` | `3` | Cache telemetry and admin |
| `cron-warm-cache.ts` | `1` | Scheduled cache warmer trigger |
| `cvrf.ts` | `16` | Beliefs, correlations, timeline, episodes, meta-prompt, constraints, decision |
| `darwin.ts` | `10` (`12` live) | `regime`, `falsify`, `polytope`, `premortem`, `tomography` (`/darwin` + `/boundary` aliases), `boundary/spectral-radar`, `shadow-ledger`, `shadow-ledger/scan` |
| `digest.ts` | `1` | Weekly digest cron |
| `earnings.ts` | `4` | Upcoming, forecast, refresh, history |
| `errors.ts` | `1` | Client error ingestion |
| `explain.ts` | `4` | AI explanations (portfolio, trade, generic, history) |
| `health-errors.ts` | `1` | Error budget health summary |
| `health-summary.ts` | `1` | Compact system health summary |
| `health.ts` | `6` | `/health`, `/api/v1/metrics`, `/api/v1/health`, `/api/v1/health/integrations`, deep probes |
| `insights.ts` | `2` | Insight ledger read/list |
| `ml.ts` | `3` | Regime, attribution, model versions |
| `notifications.ts` | `4` | Push subscribe, unsubscribe, send, preferences |
| `options.ts` | `6` | Chain, Greeks, strategies, vol surface, IV |
| `portfolio.ts` | `13` | Portfolio CRUD, optimize, factors, factor history, attribution, risk, share |
| `provenance.ts` | `2` | Provenance DAG lineage queries |
| `quotes.ts` | `3` | Quote, batch stream, historical sparklines |
| `seal.ts` | `2` | Public Ed25519 key and stateless receipt verifier |
| `sec.ts` | `2` | SEC filings list and detail |
| `sentiment.ts` | `1` | LLM sentiment classification |
| `settings.ts` | `4` | Profile, preferences, notifications, display |
| `social.ts` | `3` | Leaderboard, follow, unfollow |
| `synthetic-monitor.ts` | `1` | Synthetic uptime monitor endpoint |
| `tax.ts` | `5` | Lots, harvest (read/write), wash sales, report |
| `trading.ts` | `9` | Paper account, clock, preview, quote, orders, positions |
| `websocket.ts` | `1` | `/ws/quotes` (standalone/Railway runtime) |

### Vercel Serverless Functions (`api/`)

`4` TypeScript files (`api/fastify.ts`, `api/openapi.ts`, `api/docs.ts`, `api/edge/quotes.ts`) plus static specs `api/openapi-spec.json` and `api/openapi-spec.yaml`.

### Supabase Migrations (`18` SQL files)

| File | Purpose |
|---|---|
| `001_initial_schema.sql` | Core tables (portfolios, positions, settings, alerts, quotes, factors, earnings, prices) |
| `002_portfolio_sharing.sql` | Portfolio sharing |
| `003_cvrf_tables.sql` | CVRF episodes, decisions, and beliefs |
| `004_push_subscriptions.sql` | Web Push subscriptions |
| `005_api_keys.sql` | API key storage |
| `011_subscriptions.sql` | Stripe subscription state |
| `20260208_indexes.sql` | Performance indexes |
| `20260209_ml_models.sql` | ML model registry |
| `20260209_shared_portfolios.sql` | Shared portfolio tokens |
| `20260209_social_profiles.sql` | Social profiles |
| `20260209_tax_lots.sql` | Tax lot tracking |
| `20260508_add_welcomed_at.sql` | Welcome email gate |
| `20260508_paper_trading.sql` | `paper_accounts`, `paper_orders`, `paper_positions` |
| `20260510_enable_rls_public_read.sql` | Public-read RLS adjustments |
| `20260610_forensic_events.sql` | Append-only forensic event chain |
| `20260610_insight_ledger.sql` | Cognitive insight ledger |
| `20260611_provenance_nodes.sql` | Decision provenance DAG nodes |
| `20260730_portfolio_shares.sql` | Portfolio share records |

---

## Client Architecture (`client/src/`)

- **Pages (`25`):** `Alerts`, `Backtest`, `BillingCanceled`, `BillingSuccess`, `CVRF`, `Dashboard`, `Earnings`, `Factors`, `Help`, `InsightHistory`, `Landing`, `Login`, `ML`, `Optimize`, `Options`, `Portfolio`, `Pricing`, `Privacy`, `ResetPassword`, `Settings`, `SharedPortfolio`, `Social`, `Tax`, `Terms`, `Trading`.
- **Routes (`29` static `<Route>` declarations in `schemas/arch.json`):** Maps `/`, `/dashboard`, `/landing`, `/login`, `/reset-password`, `/terms`, `/privacy`, `/pricing`, `/billing/success`, `/billing/canceled`, `/shared/:token`, `/portfolio`, `/factors`, `/earnings`, `/optimize`, `/alerts`, `/trade`, `/settings`, `/help`, `/cvrf`, `/boundary`, `/radar`, `/ml`, `/options`, `/social`, `/tax`, `/backtest`, `/insights`, and `*`. The `v2.0.0` UI overhaul adds the public `/boundary` and `/radar` routes serving the BoundaryCore `v0.5.0` & CVRF control center.
- **Components (`123` non-test `.tsx` files)** across domains: `alerts`, `analytics`, `auth`, `backtest`, `charts`, `cvrf`, `dashboard`, `earnings`, `explainer`, `factors`, `help`, `landing`, `layout`, `ml`, `notifications`, `onboarding`, `options`, `portfolio`, `provenance`, `risk`, `settings`, `shared`, `trading`.
- **State Stores (`6`):** `alertsStore`, `authStore`, `dataSourceStore`, `portfolioStore`, `quotesStore`, `themeStore`.
- **Hooks (`17`):** `factorDeltas.helpers`, `useCVRF`, `useDataFreshness`, `useEarnings`, `useFactorDeltas`, `useFactors`, `useFeedStatus`, `useIntegrationsHealth`, `useIsMobile`, `useKeyboardShortcuts`, `useNotifications`, `usePortfolio`, `useQuotes`, `useStagger`, `useSubscription`, `useToast`, `useTrading`.
- **API Modules (`10`):** `client`, `cvrf`, `earnings`, `factors`, `insights`, `portfolio`, `provenance`, `quotes`, `tax`, `websocket`.

---

## Factor Engine (`src/factors/FactorEngine.ts`)

`76` factor definitions mapped into 6 canonical `category` values (`style`, `volatility`, `quality`, `sentiment`, `macro`, `sector`):

| Logical Group | Count | Examples |
|---|---|---|
| Style / Fama-French 5 | `5` | `market`, `size`, `value`, `profitability`, `investment` |
| Momentum | `3` | `momentum_12m`, `momentum_6m`, `momentum_1m` |
| Volatility | `5` | `volatility`, `low_vol`, `idio_vol`, `bollinger_width`, `atr_normalized` |
| Quality | `8` | `roe`, `roa`, `gross_margin`, `debt_equity`, `current_ratio`, `accruals`, `asset_turnover`, `earnings_variability` |
| Sentiment | `6` | `sentiment_news`, `sentiment_social`, `sentiment_options`, `analyst_revision`, `short_interest`, `volume_ratio` |
| Macro | `14` | `interest_rate_sens`, `inflation_beta`, `credit_spread_beta`, `dollar_beta`, `oil_beta`, `vix_beta`, `yield_curve_slope`, `gold_beta`, `real_rate_sens`, `pmi_beta`, `consumer_confidence_beta`, `equity_bond_corr`, `risk_on_off`, `cross_asset_momentum` |
| Growth | `7` | `revenue_growth`, `earnings_growth`, `fcf_yield`, `dividend_yield`, `buyback_yield`, `capex_intensity`, `rd_intensity` |
| Valuation | `6` | `pe_ratio`, `pb_ratio`, `ps_ratio`, `ev_ebitda`, `peg_ratio`, `earnings_yield` |
| Technical | `4` | `rsi_14`, `macd_signal`, `price_gap`, `mean_reversion_5d` |
| Liquidity | `3` | `bid_ask_spread`, `turnover_ratio`, `amihud_illiquidity` |
| Earnings & Events | `4` | `earnings_surprise`, `guidance_revision`, `insider_activity`, `institutional_flow` |
| Sector (GICS) | `11` | All 11 GICS sector exposures |

---

## Codebase Metrics Summary (`schemas/arch.json`)

| Metric | Value | Check |
|---|---|---|
| `package.json` version | `2.0.0` | `node -p "require('./package.json').version"` |
| Server `.ts` files | `156` (`148` non-test + `8` in-source tests) | `schemas/arch.json` |
| Fastify route modules | `34` | `schemas/arch.json` |
| Endpoint registrations | `134` static (`136` live HTTP routes) | `schemas/arch.json` + `src/routes/darwin.ts` |
| Vercel `api/` `.ts` files | `4` | `schemas/arch.json` |
| Supabase migrations | `18` | `schemas/arch.json` |
| Integration probes | `15` | `schemas/arch.json` |
| Client pages / routes | `25` / `29` static (incl. public `/boundary` and `/radar`) | `schemas/arch.json` |
| Client components | `123` | `schemas/arch.json` |
| Zustand stores / hooks / API modules | `6` / `17` / `10` | `schemas/arch.json` |
| Server Vitest suite | `79` default files (`1,152` tests) | `npm run test:unit` |
| Client Vitest suite | `34` files (`314` tests) | `npm run client:test` |
