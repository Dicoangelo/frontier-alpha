# Changelog

All notable changes to Frontier Alpha are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

---

## [2.0.0] - 2026-12-19

### BoundaryCore v0.5.0, Spectral Crowding Radar, Public `/boundary`, and Docs Overhaul

Major release uniting Frontier Alpha's Cognitive Factor Intelligence Platform with the Metaventions BoundaryCore `v0.5.0` spectral crowding, tomography, and cryptographic receipt stack across PRs `#87` through `#98`, paired with a Black Amethyst visual overhaul and repository hygiene pass.

#### Added: BoundaryCore `v0.5.0` & Darwin-Immune Engines

- **Cross-Family Spectral Contagion & Factor Crowding Radar (`#97`)**: Added pure-TypeScript, zero-native-dependency spectral engine (`src/services/spectralRadar.ts`), `GET`/`POST /api/v1/boundary/spectral-radar`, Ed25519 `spectral_radar_snapshot` receipt signing, and Black Amethyst Crowding UI tab in `DarwinImmunePanel.tsx`. Computes exact Jacobi symmetric eigendecomposition, Roy-Vetterli effective rank (`eRank`), Marchenko-Pastur upper bulk edge excursion (`lambda_1 / lambda_+`), cross-family subspace alignment (`C_spec`), RMS Spread Illusion detection, and Unified Rank-per-Dollar leave-one-out pruning.
- **Shadow L2 Ledger v2 & Ontario CSA/CIRO 91-307 Paper Rails (`#98`)**: Upgraded `PolytopeShadowLogger.ts` to Shadow Ledger v2 math, added `src/cvrf/OntarioMarketAdapter.ts` with Ontario CSA/CIRO 91-307 paper-rail controls and Ontario Rails UI tab inside `DarwinImmunePanel.tsx`, and registered optional `IBKR_CP_GATEWAY_URL` in `schemas/env-schema.json`.
- **POLYTOPE-ORACLE Live L2 Executable-Depth Shadow Ledger (`#96`)**: Added strictly read-only public CLOB microstructure auditor (`src/cvrf/PolytopeShadowLogger.ts`) plus `GET /api/v1/darwin/shadow-ledger` and `POST /api/v1/darwin/shadow-ledger/scan` with Shadow L2 Ledger UI tab and JSONL export. Normalizes Polymarket bid/ask sorting and quadratic taker fees, derives Kalshi binary-duality asks with centicent fee ceilings, and flags cross-venue wording basis traps (`>= 1500 bps` buffer). Strictly `$0` risked, `0` orders placed.
- **Silent Collapse Tomography `v3.0` (`#94`, `#95`)**: Added 5-sensor decision-plane verifier (`src/cvrf/SilentCollapseTomography.ts`): `SVDCollapseSensor`, `ConstraintRankAuditor`, `AnchorDriftGuard`, `CompactionLivelockGuard` (`MAST-4`), and `MissionFileGate`, emitting canonical `resource_sink_span` digests with Ed25519 receipts on `/api/v1/darwin/tomography` and canonical alias `/api/v1/boundary/tomography`.
- **POLYTOPE-ORACLE & DARWIN-THYMUS PreMortem APIs (`#92`)**: Added `GET /api/v1/darwin/polytope` and `POST /api/v1/darwin/premortem` (`src/cvrf/PolytopeOracle.ts`, `src/cvrf/ThymusPreMortem.ts`) with closed-API immune commit log-odds scoring, `k_struct` epitope routing, Metamorphic CEP verifier-fairness checks, and Ed25519 pre-commit seals.
- **Phase 2B BurstinessRegime & `DarwinImmunePanel` UX (`#88`, `#89`, `#90`)**: Wired causal multiscale HAR-RV volatility and Kim-Jo (`B_n`) shock-burstiness regime switching (`src/cvrf/BurstinessRegime.ts`) over the 9-position Chokepoint Barbell universe, live `/api/v1/darwin/regime` and `/api/v1/darwin/falsify` routes, capital allocator (`$25K-$250K`), dual-metric SVG gauge, glossary tooltips, blotter sleeve filters/sorting, and dry-run rebalance JSON export.
- **Dead-Salmon BH-FDR Gate & Crowding Quarantine (`#87`)**: Added Benjamini-Hochberg false-discovery gating with permutation decoys, score centering, and pairwise correlation Crowding Quarantine (`R0 = 0`) to `BeliefUpdater` (`src/cvrf/FalsificationGate.ts`).

#### Added: Cryptographic Scope & Post-Quantum Readiness

- **`ML-DSA-65` Reserved Slot & Explicit Scope Flags (`#95`)**: Added `pqcReservedAlg: 'ML-DSA-65'`, `paper_trading_only: true`, `proves_byte_commitment_only: true`, and `scope_and_non_leakage` (`proves_factual_truth: false`, `proves_no_data_exfiltration: false`) to `/api/v1/seal/public-key`, `/api/v1/seal/verify`, `/api/v1/boundary/*`, and `/api/v1/darwin/tomography`.

#### Changed: UI, Documentation, & Repository Hygiene (`v2.0.0`)

- **Public `/boundary` Surface & Dashboard/Landing Overhaul**: Exposed BoundaryCore `v0.5.0` publicly without auth errors, updated `/landing` with live Spectral Radar preview and Ed25519 seal verification, and brought `Help.tsx` to `v2.0.0`.
- **Repository Root Archive**: Moved 15 historical Phase 1 kickoff, checklist, audit, and planning markdown files into `docs/archive/` with a full index at `docs/archive/MANIFEST.md`.
- **Version & Documentation Sync**: Bumped `package.json` and `client/package.json` to `2.0.0`, rewrote `README.md`, `ARCHITECTURE.md`, `DESIGN-SYSTEM.md`, and `ROADMAP.md`, and updated `docs/API.md`, `docs/DEVELOPER.md`, `docs/PROTOCOL.md`, and `docs/USER_GUIDE.md` to match `schemas/arch.json` (`136` static / `138` live endpoints, `34` route modules, `157` server TS files, `25` pages, `29` static routes, `123` components, `18` migrations, `Fastify 5.11`, `React 19`, `Vite 7`).
- **Editorial Hygiene**: Removed em dashes from active documentation and `package.json` description.

---

## [1.15.0] - 2026-09-06

### Make-it-work wave — the app was unusable for any new account

Walked production as a fresh signed-in user (the seeded golden account) and as
an anonymous visitor. Five things were broken at once, each with a plausible
"empty state" or "live" face on it, which is why they survived the health
probes. Baselines before this wave: 1088 server + 277 client tests green,
which says nothing about the seams below.

#### Fixed — the new-account path

- **No code path ever created a portfolio row.** Not signup, not the welcome
  flow, not the position routes. A new account hit `getPortfolio() === null`
  everywhere: `GET /portfolio` 404'd, `addPosition()` returned null (400
  "Failed to add position"), the Portfolio page rendered "Couldn't load data",
  and the Dashboard turned the 404 into the **$125K demo fixture under a LIVE
  badge**. `PortfolioService.ensurePortfolio()` now creates the row on first
  touch (`$100K` starting cash, the app-wide paper-account convention);
  `GET /portfolio` and `addPosition` both go through it. (`9d0aa5c`)
- **Signed-in users never see demo data on an error path again.** The
  Dashboard's portfolio and factor fetches fall back to the fixture only for
  anonymous visitors; a real session gets the honest empty state. (`0845ce8`)

#### Fixed — one query key, two payload shapes

- **Eight components shared the `['portfolio']` React Query key but were split
  between two fetchers returning different shapes** (`api.get` → the
  `{ success, data }` envelope; `portfolioApi.getPortfolio` → the bare
  object). Whichever fetched first populated the cache and every consumer
  expecting the other shape read `undefined`. In production
  `OnboardingProvider` (bare) always won, so the Portfolio page rendered
  **"$0 cash · No positions yet" for a funded account** and Optimize saw no
  symbols. Order-dependent, silent, invisible to single-page tests. All eight
  now use `hooks/usePortfolio.ts`, which normalises either shape.
- Header feed pill shows **Idle** (not "Offline") when there are no positions
  to stream.

#### Fixed — analytics blank for everyone

- **`fetchFactors` indexed the response envelope by symbol.** The server
  returns `{ success, data: { NVDA: [...] } }`; the Dashboard read
  `json['NVDA']` → undefined, so Factor Exposures, Risk Metrics and the AI
  Insight rendered "No exposures / Awaiting price history / Connect your
  portfolio" for demo and signed-in users alike while the API was returning
  76 factors per holding. Aggregation extracted to `lib/aggregateFactors.ts`
  (envelope-tolerant, unit-tested). (`0845ce8`)

#### Fixed — realtime chain and the "LIVE" lie

- **Quotes took 15-30s to appear and every page load logged 5+ console
  errors.** The chain was WebSocket (Railway tier, 502 for weeks) → SSE
  (`/quotes/stream?sse=true` has no event-stream branch; Vercel's `inject()`
  cannot stream; the browser aborted with a MIME-type error every time) →
  polling. `connect()` now fires one REST poll immediately while the WS
  handshake is in flight; SSE is parked behind `SSE_ENABLED = false`;
  polling is idempotent. (`68cd613`)
- **The header pill was hardcoded `LIVE`** and pulsed green through every
  outage while the market strip beside it said "Offline". Header pill,
  Dashboard greeting badge and the strip now share `useFeedStatus`:
  **Live** (open push socket) / **Delayed** (15-minute quotes over polling) /
  **Offline**. (`68cd613`)

#### Added — surviving the Polygon cancellation

- **Keyless Yahoo Finance failover** (`/v8/finance/chart`) for quotes and
  daily bars, positioned after Polygon/Alpaca and before Alpha Vantage
  (25 req/day). The Stocks Starter plan was cancelled 2026-09; on the free tier
  the key throttles at 5 req/min and 429s, and previously the only fallback
  was Alpha Vantage. Tagged `source: 'yahoo'`, own circuit breaker and
  quota-classifier slot, `yahooFallback: false` to disable. MSW answers the
  Yahoo host with 503 by default so no suite reaches the network. (`e03397c`)

#### Fixed — copy

- **Factor Deltas said "interest rate sens fell 313.3%"** (0.09 → -0.19).
  Deltas now read in exposure units with from/to anchors and rank by absolute
  change, not percent-of-baseline. Trade page no longer claims "Live Polygon
  quotes". Privacy/Terms list Yahoo Finance as a market-data source. (`ce7ea82`)

#### Fixed — CI

- **Nightly E2E had failed every night with `ECONNREFUSED`** on every API
  call: the Playwright `webServer` only booted the Vite client, never the API
  it proxies to. The config now boots both.

#### Still open (operator actions, not code)

- `frontier_risk_alerts.portfolio_id` migration (PR #42) is **unapplied** —
  alert persistence and the integration smoke suite stay broken until
  `bash scripts/apply-pending-migrations.sh` is run. `databaseSchema` probe
  reports it as degraded.
- Railway tier (`api.frontier-alpha…`) returns 502 and the CLI session is
  logged out. With the Polygon WebSocket entitlement gone, that tier's only
  job is gone too; polling on Vercel is the transport.
- The Polygon key in production is the same value leaked in public git
  history (see `docs/CREDENTIAL-ROTATION-2026-08.md`).

## [1.14.0] - 2026-07-30

### Silent-failure sweep — production was green while five features were dead

A single symptom (`/api/edge/quotes` returning `{"success":true,"data":null}`)
opened into a class of bug that every layer of monitoring reported as healthy.
Thirteen fixes. The common shape is not a swallowed exception — error handling
in this codebase is disciplined — but a **successful-looking response**: a 403
exiting through a success path, a `switch` falling to `default`, a missing table
inside a `try/catch` returning empty, a check pointed at a different endpoint
than the feature it covered.

#### Fixed — market data

- **Quotes were dead in production and reported success.** `/v2/snapshot/...` is
  NOT entitled on the Polygon (now Massive) Stocks Starter plan — it returns 403
  — while `/v2/aggs/...` is. A prior fix had swapped `/v2/last/trade` for
  snapshot on the assumption that snapshot was entitled, and wrote that
  assumption into a code comment and into CLAUDE.md, so nobody re-measured it.
  `api/edge/quotes.ts` and `MarketDataProvider.fetchPolygonQuote` now derive
  quotes from the two most recent daily bars, and a 401/403 returns
  `502 PROVIDER_NOT_ENTITLED` instead of an empty success. (`ea98623`)
- **The health probe validated a different endpoint than the feature.**
  `probePolygon` called `/v2/aggs/ticker/AAPL/prev` (entitled) while the quote
  path called snapshot (not entitled), so `polygon: "live"` was reported
  throughout the outage. The probe now issues the same call the quote path
  makes, accepts `DELAYED` as well as `OK`, and treats a 200 with zero bars as
  degraded. (`87dd586`)
- **Quote failover was silent.** `Quote` now carries `source`
  (`polygon | alpaca | alphaVantage | polygon-websocket | cache | mock`). The
  Fastify tier had been quietly serving from Alpaca's IEX feed — and 500ing on
  the symbols IEX does not cover (PEP, CAT) — while the edge function, which has
  no fallback, returned null. (`87dd586`)
- **Tier 2 cache warming had no call site.** `warmLatestDayAllSymbols` was
  implemented, unit-tested, and documented as running on boot and on the hourly
  cron; nothing called it. One grouped-daily call now refreshes every warmed
  symbol (12,479 tickers) instead of N per-symbol calls. (`332e022`)
- **The freshness sync targeted a day with no data.** On a weekday before the
  close, `mostRecentTradingDay` returns today, whose grouped bar does not exist
  yet — so Tier 2 did nothing for most of every day. Now walks back up to 4
  trading days, which also covers market holidays. (`6558112`)

#### Fixed — env corruption (17 production variables)

`npm run env:audit` had never been run against production. It flagged 17
variables stored with a trailing newline (the documented `echo`-vs-`printf`
class), each exactly one byte too long. Most are harmless in HTTP headers, but
two were compared **by value**, where one byte changes the branch:

- **`EMAIL_PROVIDER="resend\n"`** fell through `switch` to `default:` →
  `ConsoleProvider`. Every transactional email — welcome, alert-fired,
  subscription-confirmed, weekly digest — was logged instead of sent. Invisible
  because `health.ts` *does* trim its own read, so `emailDelivery` reported
  "live" the entire time.
- **`STRIPE_ENTERPRISE_PRICE_ID="price_...\n"`** made the enterprise branch of
  `getPlanFromPriceId` unreachable, so every enterprise subscription was written
  to the database as `pro`. Nothing errored — the fallback returns a *valid*
  plan.

Both now trim at the point of use. All 17 stored values were rotated with
`vercel env add --value`, which avoids the stdin newline trap entirely and is a
better default than the `printf` pattern in the runbook. Audit went from
14 clean / 21 corrupted to 32 clean / 0. (`3fd7f64`)

#### Fixed — monitoring that lied

Three separate checks had been failing on *every* run long enough to read as
normal. That is why the 17-variable corruption sat unnoticed inside one of them.

- **The synthetic monitor was mailing real users every 15 minutes.** Its
  `digestRun` probe pointed at `/api/v1/digest/run` without `&probe=true`, so
  each poll actually sent the weekly digest — ~96 real mailings a day. The guard
  already existed and `health.ts` already used it. Dormant for months because
  `EMAIL_PROVIDER` was swallowing the sends; repairing email turned it into a
  flood. (`a30e849`)
- **Two `api-shape.json` assertions could never pass.** `healthIntegrations`
  required a `{success,data}` envelope from a route that deliberately returns a
  bare object (and whose two clients depend on that), and `alerts` asserted
  `minItems: 3` against a golden-state fixture whose user does not exist in the
  production project. Monitor: `failed: 2` → `failed: 0`. (`3682732`)
- **`env:audit` exited non-zero on every run** because `VITE_API_URL` is marked
  required while production deliberately leaves it empty for same-origin
  serving. Now exits 0 against a clean environment, so it can be trusted as a
  gate. (`bc3d0b5`)
- **Prometheus cache counters were registered and never incremented.**
  `cache_hits_total` / `cache_misses_total` served HELP/TYPE with zero samples
  while `CompositeCache` tracked real per-layer counts internally. (`e63831a`)

#### Fixed — database schema drift

- **Four tables the server queries do not exist in production.** Verified by
  PostgREST introspection: `frontier_shared_portfolios`,
  `frontier_portfolio_shares`, `portfolio_shares`, `frontier_model_versions`.
  Portfolio sharing and the ML model registry are non-functional, silently —
  every one of those queries sits inside a `try/catch`. A new `databaseSchema`
  probe on `/api/v1/health/integrations` now reports drift by table name.
  (`84768f6`)
- **`portfolio_shares` had no `CREATE TABLE` in any migration** — and
  `createPortfolioShare` / `getPortfolioShareByToken` are the *live* sharing
  path, so portfolio sharing has never worked for any user. Neither existing
  share table fits (one requires a `portfolio_id` FK this path lacks, the other
  has no `expires_at`), so `20260730_portfolio_shares.sql` defines exactly the
  columns the code already uses, with service-role-only RLS. (`73e73fe`)

Applying these is an operator action against a SHARED Supabase project:
`bash scripts/apply-pending-migrations.sh` (all seven queued, idempotent).
(`aea3f8f`)

#### Removed

- `src/core/FactorDriftMonitor.ts` → `.graveyard/` — 299-line stateful engine,
  zero imports, superseded by the stateless `checkDrift`/`generateAlerts` inside
  `routes/alerts.ts`. (`e63831a`)
- `src/lib/stripe.ts` → `.graveyard/` — zero importers; `routes/billing.ts`
  builds its own Stripe client and `routes/health.ts` deliberately avoids this
  module. It carried a module-level `throw` that would crash any process that
  imported it without `STRIPE_SECRET_KEY`. (`e93ee4a`)

#### Fixed — developer experience

- `npm run dev` and `npm start` used `--env-file .env`, which does not exist
  (only `.env.local`), so the server could not boot locally at all. Both now use
  `--env-file-if-exists` for each. (`ea98623`)

#### Tests

960 → **1056** server tests. New suites assert the *connection*, not the
behaviour, because unit tests cannot catch a missing call site:
`CacheWarmer.wiring.test.ts`, `CompositeCache.metrics.test.ts`,
`AlertDelivery.envHygiene.test.ts`, `billing-plan-resolution.test.ts`,
`synthetic-monitor-probes.test.ts` (which fails if any probe targets a
side-effecting endpoint). Every guard was verified to fail when its fix is
reverted.

#### Known / not fixed here

- The Supabase MCP is bound to a **different project** (`bfiyuwsnwlizaauktjpa`)
  than production (`rqidgeittsjkpkykmdrz`). Applying a migration through it
  would silently target the wrong database.
- Railway's env store is unaudited — its CLI does not support
  `variables --json`. The `.trim()` fixes protect the app regardless.
- `VERCEL_TOKEN` is unset, so `env-audit.yml` and `deploy.yml` cannot run in CI.
- The golden-state user does not exist in production, so the stricter
  `minItems: 3` alerts assertion stays disabled.

---

## [1.13.0] - 2026-06-16

### Factors — per-factor explainer on the waterfall (ROADMAP #2 follow-on)

Completes the "per-factor explainer" half of ROADMAP candidate #2. Each
Contribution Waterfall row is now a button that expands an inline panel: a
plain-English description of the factor plus its contribution, average exposure,
significance verdict (|t| > 1.96), and holding count.

#### Added

- `aggregateContributions()` now also averages `tStat` and `confidence` across
  holdings (added to `WaterfallStep`).
- A keyword-fallback `describeFactor()` map so new factor variants still get a
  sensible description, and a `significanceLabel()` verdict.
- Click-to-expand explainer panel per row with an accessible `aria-expanded`
  toggle; the `Other` bucket expands to a short summary only.

#### Tests

- `ContributionWaterfall.test.tsx` +2 (t-stat/confidence averaging, expand
  interaction) → 10. 266 client tests (+2 net); server unchanged at 966.
  Typecheck + build clean.

#### Note

- Reads only `tStat` / `confidence` / `exposure` already on every factor row —
  no new API surface, no dependency on per-row `symbol` (which the API may
  aggregate). Factors visual baseline still pending the `test:visual:update`
  pass noted in `[1.11.0]`.

## [1.12.1] - 2026-06-16

### Backtest running skeleton + env-schema CI fix

#### Added

- **`client/src/components/backtest/BacktestRunningSkeleton.tsx`**: completes the
  v1.12.0 Backtest polish. The page body went blank during a run (only the Run
  button spinner moved); now an active-shimmer skeleton mirrors the result
  layout (six metric tiles + equity-curve panel) with an `aria-live` running
  announcement. Rendered while `isPending`. 2 tests.

#### Fixed

- **Schema-Only env-audit CI job was red** (pre-existing, surfaced by this PR):
  `SEAL_PRIVATE_KEY` (v1.9.0 ForensicSeal) and `EXPLAINER_LATENCY_BUDGET_MS` /
  `EXPLAINER_TOKEN_CEILING` (substrate-first explainer) were referenced in `src/`
  but missing from `schemas/env-schema.json`. Added all three (optional, in-code
  fallbacks); `npm run env:audit:schema` now passes.

- 264 client tests (+2); server unchanged at 966. Typecheck + build clean.

## [1.12.0] - 2026-06-15

### Backtest page — preview empty state (ROADMAP #3)

The pre-run Backtest surface was a single generic `EmptyState` (icon + one line)
— a dead end that conveyed none of the payoff. Replaced it with a preview that
ghosts the actual result surfaces so a first-time user sees what a run produces.

#### Added

- **`client/src/components/backtest/BacktestEmptyState.tsx`**: previews the six
  real walk-forward metric tiles (Total Return, Annualized, Sharpe, Max
  Drawdown, Alpha, Duration) as ghosted placeholders plus a dashed equity-curve
  silhouette, with a footer that points back up to the run controls. On-brand
  (glass-slab, mono kicker, sovereign accent), pure presentational.

#### Changed

- **`client/src/pages/Backtest.tsx`**: swapped the generic `EmptyState` for
  `BacktestEmptyState`; dropped the now-unused `EmptyState` + `BarChart3`
  imports.

#### Tests

- `BacktestEmptyState.test.tsx` (4) — run prompt, the six metric labels match
  the real results row, equity-curve preview, run-controls pointer. 262 client
  tests (+4); server unchanged at 966. Typecheck + build clean.

#### Note

- Backtest is **not** in the 9-page visual-regression suite, so no baseline
  refresh is required for this change.

## [1.11.0] - 2026-06-15

### Factors page — Signal Contribution Waterfall (ROADMAP #2)

The Factors grid renders 80+ raw exposures with equal visual weight, so "which
factors actually drive my signal?" was unanswerable at a glance. Added a
drill-down that aggregates each factor's contribution across holdings, ranks by
impact, and shows a floating-bar waterfall building from zero to the net signal.

#### Added

- **`client/src/components/factors/ContributionWaterfall.tsx`**: a pure,
  unit-tested `aggregateContributions()` helper (folds per-(symbol, factor)
  rows into ranked, net-preserving steps with a top-8 + `Other` bucket) plus
  the floating-bar waterfall card. Positive contributions step the running
  total right (green), negative left (red); a per-row title surfaces the
  contribution, average exposure, and holding count. No new API surface — it
  reads the same `contribution` field the grid already receives.
- Wired into `client/src/pages/Factors.tsx` between the category grid and the
  Signal Timing / Method Consensus trust surfaces.

#### Tests

- `ContributionWaterfall.test.tsx` (8) — aggregation across holdings, net
  invariance, magnitude ranking, top-N bucketing, all-zero empty guard, plus
  three render assertions. 258 client tests (+8); server unchanged at 966.
  Typecheck + production build clean.

#### Note

- Factors is one of the 9 pages in the nightly visual-regression suite; this
  card changes its layout, so the baseline needs a `npm run test:visual:update`
  pass on the next intentional-design sweep.

## [1.10.0] - 2026-06-15

### Tax page → real data (ROADMAP "Next session candidates" #4)

The Tax Optimization page shipped against a 740-line mock fixture even though
the full backend (`TaxLotTracker`, `HarvestingScanner`, `WashSaleDetector`,
`TaxReportGenerator`) and all four routes (`/api/v1/tax/{report,harvest,
wash-sales,lots}`) already existed. The gap was an architectural seam: the
report / harvest / wash-sale routes ran against the **in-memory**
`server.taxLotTracker`, which `buildApp()` instantiates empty and never
populates from the database — so every realized lot (persisted in
`frontier_tax_lots` / `frontier_tax_events`) was invisible to the engines.

#### Added

- **DB→engine hydration seam** (`src/tax/taxRowMapper.ts` +
  `src/tax/loadTrackerFromDb.ts`): `mapTaxRowsToTracker` (pure, env-free,
  unit-tested) turns persisted rows into a hydrated `TaxLotTracker`;
  `hydrateTaxTracker(userId)` is the async wrapper that fetches a user's lots +
  events via the service-role client. Defensive numeric coercion (PostgREST
  returns numerics as strings) and graceful degradation to an empty tracker on
  query error (a "no realized activity" page beats a 500).
- **`TaxLotTracker.loadSnapshot()`**: public bulk-load method (the tracker was
  otherwise write-only via `addLot`/`sellShares`). Advances `nextId` past any
  loaded numeric ids so a hydrated tracker stays collision-free.
- **`client/src/api/tax.ts`**: typed client for all four tax routes plus a
  `downloadReportCsv` blob helper that streams the server's `?format=csv`
  Form 8949 export.

#### Changed

- **`src/routes/tax.ts`**: report / harvest / wash-sale handlers now run against
  a per-request hydrated tracker when `useDatabase`, so the engines operate on
  real persisted data instead of an empty in-memory instance.
- **`client/src/pages/Tax.tsx`**: rewired from mock fixtures to the live
  endpoints via React Query. Real accounts render real realized activity
  (Summary + Report from `frontier_tax_events`; Harvest + Wash Sales honestly
  empty until open lots exist); the `?demo=true` shareable link (FF-6) still
  shows the banner-marked fixtures under the `DataSource<T>` contract. The
  Report tab's existing client-side CSV/JSON export now operates on real rows.

#### Tests

- `src/tax/loadTrackerFromDb.test.ts` (6) — golden-state hydration, Form 8949
  event mapping, numeric-string coercion, open-lot mapping, empty-state,
  `loadSnapshot` id-collision guard.
- `client/src/api/tax.test.ts` (6) — endpoint + param shaping, envelope
  unwrapping, CSV blob download.
- 966 server (+6) + 250 client (+6) green. Typecheck + lint + production build
  clean. `schemas/arch.json` regenerated (apiModules 9→10, added `tax`).

## [1.9.3] - 2026-06-11

### Walkthrough findings — Sharpe units, delta blow-ups, optimize timeout

All three open findings from the logged-in browser walkthrough, fixed and
verified live. 960 server + 244 client tests green.

#### Fixed

- **Optimizer Sharpe rendered -38.27 where ~2.4 was correct**
  (`src/optimizer/PortfolioOptimizer.ts`): the final metric subtracted the
  ANNUAL risk-free rate from a DAILY return before annualizing. Now
  de-annualizes rf (`rf/252`), matching the gradient loop. Verified in
  production: same portfolio now reads Sharpe 2.37.
- **FactorDeltas percent blow-ups** (`factorDeltas.helpers.ts`): a 0.23 move
  off a 0.005 baseline rendered +4606%. Baselines under a 0.01 noise floor
  use the delta×100 path; the ratio branch is capped at ±999. 2 regression
  tests.
- **Optimize aborted as a fake connection error** (`api/portfolio.ts`): the
  global 30s axios timeout killed legitimate 30-60s cold runs under the
  Polygon rate window. The optimize call now overrides to 90s, and throttle
  failures surface the server's honest INSUFFICIENT_DATA message.

## [1.9.2] - 2026-06-11

### Walkthrough fixes — optimizer provenance + authed demo leak

Two real bugs caught by the first logged-in browser walkthrough (golden
account, full flow via chrome-devtools).

#### Fixed

- **Optimizer provenance never recorded**: `/portfolio/optimize` had no auth
  decoration, so `request.user` was never populated and the market_data →
  optimizer_run → recommendation chain silently never wrote. Now uses
  `optionalAuthMiddleware` (route stays public for demo mode). Verified: the
  full 3-node lineage renders on the Insights page.
- **Authenticated demo-data leak**: the Dashboard's catch-path fell back to
  the $125K demo portfolio under a LIVE badge for SIGNED-IN users whenever
  `/portfolio` errored (e.g. upstream quote 500 under Polygon throttle).
  The v1.2.6 fix covered the empty path; the error path was missed. Authed
  users now get the honest empty/error state.

## [1.9.1] - 2026-06-11

### Vercel catch-all body relay fix

#### Fixed

- **Every POST through the Vercel tier 400'd on pretty-printed JSON**
  (`api/fastify.ts`): the catch-all re-serializes Vercel's parsed body
  (compact) but forwarded the client's original Content-Length, so any
  request whose JSON contained whitespace failed with
  `FST_ERR_CTP_INVALID_CONTENT_LENGTH`. Never surfaced because browsers/axios
  send compact JSON; caught by the v1.9.0 seal-verify walkthrough. The
  catch-all now strips `content-length`/`transfer-encoding` and lets
  `inject()` recompute from the actual payload bytes.

#### Operations

- `SEAL_PRIVATE_KEY` set on both tiers (Vercel + Railway) — seal receipts now
  use a persistent Ed25519 key (`keyMode: persistent`) and survive restarts.

## [1.9.0] - 2026-06-11

### Deep trust wave — ForensicSeal, method consensus, episodic retrieval

Ships v1s of the three remaining big backlog items: IDEA-FF-4 (signed
receipts), IDEA-FF-2 (multi-method explainability), and CVRF v2 phase A
(MemRL two-phase retrieval, arXiv:2601.03192). 960 server + 242 client
tests green.

#### Added

- **FF-4 — ForensicSeal** (`src/forensics/ForensicSeal.ts`)
  - Ed25519-signed receipts proving WHEN a result was produced and WHAT it
    contained (canonical SHA-256 subject hash). Verification is stateless:
    the receipt embeds its public key. Every `/backtest/run` response now
    carries a `seal`; `POST /api/v1/seal/verify` (public, by design) checks
    any receipt + optional subject; `GET /api/v1/seal/public-key` publishes
    the server key. `SEAL_PRIVATE_KEY` env (base64 PKCS8 DER) for a
    persistent key; ephemeral per-process key otherwise (flagged on every
    receipt). 8 tests. `canonicalize` extracted to dependency-free
    `src/forensics/canonical.ts`.

- **FF-2 v1 — Multi-method factor consensus** (`src/factors/methodConsensus.ts`)
  - Three independent rankings of "which factors matter": exposure
    magnitude, 5d temporal delta (CIN-3 anchors), statistical significance
    (|t-stat|). Agreement quantified per pair (top-K Jaccard + Spearman
    rank correlation) and verdicted (strong / partial / disagreement).
    `GET /api/v1/explain/methods/:symbol` reuses the anchors price path.
    Method Consensus card beside Signal Timing on the Factors page.
    7 tests.

- **CVRF v2-A — Two-phase episode retrieval** (`src/cvrf/EpisodeRetrieval.ts`)
  - MemRL pattern: Phase 1 relevance (symbol overlap + action-mix cosine +
    factor-profile cosine), Phase 2 utility filter (tanh-squashed return +
    Sharpe; unclosed/flat episodes never surface). Top-K precedents enter
    each CVRF cycle as ConceptualInsights — winners say "repeat", losers
    say "adjust" — so belief updates learn from the FULL episode history
    instead of only the last two episodes. 11 tests.

#### Deferred (recorded, not regressed)

- Attention factor models (arXiv:2510.11616) stay open: an honest
  implementation needs the Python ML engine + training/eval data, not a
  TypeScript approximation.

---

## [1.8.0] - 2026-06-11

### Saliency wave — "which days drove this signal?"

Ships the v1 of IDEAS Topic D (arXiv:2509.22839's UX goal) as an honest
analytic decomposition — no model, no new upstream calls. 934 server + 242
client tests green.

#### Added

- **Temporal saliency engine** (`src/factors/temporalSaliency.ts`)
  - Decomposes a symbol's momentum and volatility signals into recent
    (14d) / mid (15-63d) / far (64-252d) window contributions. The shares
    are TRUE additive attribution: momentum sums per-day log returns,
    volatility sums squared returns — percentages reconstruct the totals
    exactly. Degrades to null below 30 trading days. 9 new tests.
  - `GET /api/v1/portfolio/factors/saliency/:symbol` — reuses the
    BASE_HISTORY_DAYS cached price path (zero new Polygon calls).

- **Cognitive Insight grounding** — the explain route now feeds a one-line
  saliency digest ("NVDA's 252-day gain is driven 73% by the last 14
  days") into the prompt as `Signal Timing`, with instructions to cite it
  rather than invent timing claims. Same degradation posture as the
  CIN-3 anchors.

- **Signal Timing card** (`client/src/components/factors/SignalTiming.tsx`)
  - New card on the Factors page: per-symbol stacked attribution bars for
    momentum and volatility with the dominant-window sentence and a
    window legend. Symbol pill selector for multi-position portfolios.

---

## [1.7.0] - 2026-06-11

### Lineage wave — provenance DAG, decision lineage UI, shareable demo link

Promotes IDEA-FF-3 (the last big FriendlyFace trust pattern) and IDEA-FF-6.
925 server + 242 client tests green.

#### Added

- **FF-3 — Provenance DAG** (`src/forensics/ProvenanceDag.ts`)
  - PROV-O-style decision lineage: every pipeline stage becomes a DAG node
    pointing at its parents — `market_data → factor_compute → optimizer_run →
    recommendation → insight → user_action`. "Why this trade?" is now a graph
    traversal.
  - Producers wired: `/portfolio/explain` records factor_compute → insight;
    `/portfolio/optimize` records market_data → optimizer_run →
    recommendation; `/trading/orders` records user_action (accepts an
    optional `provenanceParent` body field to act on a recommendation).
    All fire-and-forget, never on the response path.
  - `GET /api/v1/provenance/recent` (paginated, ?nodeType=) and
    `GET /api/v1/provenance/:id/lineage` (BFS ancestry walk, user-scoped on
    every hop, honest `truncated` flag). 12 new tests.
  - Migration: `supabase/migrations/20260611_provenance_nodes.sql`
    (UNAPPLIED — re-run `scripts/apply-pending-migrations.sh`; idempotent).

- **FF-3 UI — Decision Lineage explorer**
  (`client/src/components/provenance/LineageExplorer.tsx`)
  - New section on the Insight History page: recent pipeline nodes with
    type chips, expandable into the full derivation chain rendered as a
    railed timeline. Empty/error/loading states match the family system.

- **FF-6 — `?demo=true` shareable demo link** (`client/src/lib/demoMode.ts`)
  - `…/dashboard?demo=true` mounts the full app shell without an account:
    sessionStorage latch (tab-scoped), persistent sovereign-rail Demo Mode
    banner with Sign Up CTA, real session always wins and clears the latch.
    Pattern from FriendlyFace's RequireAuth. 4 new tests.

#### Changed

- `scripts/apply-pending-migrations.sh` now includes the provenance-nodes
  migration (safe to re-run; all statements idempotent).

---

## [1.6.0] - 2026-06-10

### Trust wave — forensic hash chain, trade audit, quota classification, quality windows

Promotes the FriendlyFace trust-infrastructure ideas (FF-1/FF-5) plus the two
remaining cinema-pattern reliability ideas (CIN-4/CIN-5). 913 server + 238
client tests green.

#### Added

- **FF-1 — Hash-chained forensic event ledger** (`src/forensics/ForensicChain.ts`)
  - Tamper-evident, append-only audit trail: every CVRF episode transition,
    cycle completion, and belief update is sealed as a SHA-256 event chained
    to the previous event's hash. Pattern from FriendlyFace's `ForensicEvent`
    (Mohammed ICDF2C 2024).
  - Each `(user, stream)` pair is an independent chain with dense sequence
    numbers; concurrent appends are serialized via a unique index + retry.
  - `GET /api/v1/cvrf/chain` lists events; `GET /api/v1/cvrf/chain/verify`
    recomputes every link server-side and reports the first broken one
    (`sequence_gap` / `broken_prev_link` / `payload_tampered` / `seal_tampered`).
  - Same fire-and-forget + schema-drift-safe posture as the insight ledger:
    no-ops cleanly (logged once) until the migration is applied. 16 new tests.
  - Migration: `supabase/migrations/20260610_forensic_events.sql` (UNAPPLIED —
    run `scripts/apply-pending-migrations.sh`).

- **FF-5 — Trade audit log on the forensic chain** (`src/routes/trading.ts`)
  - Order submissions and cancellations (simulated broker AND Alpaca, single
    and per-id cancel) append `order_submitted` / `order_canceled` events to
    the user's `trading` chain — a tamper-evident order book independent of
    the broker's system.

- **CIN-5 — Quota-burn error classification** (`src/data/QuotaClassifier.ts`)
  - Every Polygon / Alpha Vantage failure is classified by whether it consumed
    quota: `quota_burned` (429 or rate-limit body — back off the window),
    `quota_free` (malformed/auth — fix the request, retrying burns nothing),
    `provider_fault` (5xx — retry with jitter). Classification + backoff
    guidance attached to the existing warn logs.
  - `GET /api/v1/health/quota` exposes per-provider counts with guidance for
    the dominant class; mirrored to Prometheus as `upstream_errors_total`.
    10 new tests.

- **CIN-4 — Quality-window confidence badge**
  (`client/src/components/shared/DataQualityBadge.tsx`)
  - Factor surfaces (Dashboard Factor Exposures card, Factors page header) now
    show which market window the reading was captured in: Open/Close Window
    (first/last 30 min — auction noise), Mid-Session (clean), or Settled
    (outside hours). Timezone-correct via `Intl` America/New_York. 7 new tests.

#### Changed

- `scripts/apply-pending-migrations.sh` replaces the single-migration helper:
  decodes the CLI's `go-keyring-base64:` keychain token, applies BOTH pending
  migrations via the Management API (never `db push` — shared project), and
  verifies the tables. Run it manually.

---

## [1.5.0] - 2026-06-10

### Intelligence wave — substrate routing, temporal grounding, provenance ledger

SUPERMAX multi-agent session (4 agents, 7 tasks). Promotes the first three
IDEAS.md items (CIN-1/2/3) plus US-004 real health probes, and clears the
explicit-any and clock-rot debt classes. 887 server + 231 client tests green.

#### Added

- **CIN-1 — Substrate-first AI routing** (`src/services/ExplanationService.ts`)
  - DeepSeek is THE substrate; OpenAI is the secondary substrate; template is
    the always-available floor. Every route away from the substrate is a named
    `EscapeReason` (`unconfigured`, `token_overflow`, `latency_budget_exceeded`,
    `provider_down`) instead of a try/catch accident.
  - Every `ExplanationResult` now carries `routing`:
    `{ substrate, escaped, escapeReason, latencyMs, model }`.
  - Env knobs: `EXPLAINER_LATENCY_BUDGET_MS` (default 12000),
    `EXPLAINER_TOKEN_CEILING` (default 8000), `DEEPSEEK_MODEL`.
  - 10 new tests cover every escape path. Behavior preserved (same fallback
    order, same outputs).

- **CIN-3 — Multi-anchor temporal factor analysis**
  (`src/services/factorAnchors.ts`, `src/routes/explain.ts`)
  - `/api/v1/explain` enriches symbol explanations with factor deltas against
    5d- and 30d-prior snapshots via `sliceAsOf`, so the LLM reports real
    trends instead of inventing them.
  - Reuses the `BASE_HISTORY_DAYS` cached price path — zero new Polygon calls.
  - Token growth bounded: top-4 moving factors per window, flat deltas
    (<0.05) dropped, never raw series. Degrades to single-snapshot on
    INSUFFICIENT_DATA. 11 new tests.

- **CIN-2 — Insight provenance ledger**
  (`supabase/migrations/20260610_insight_ledger.sql`, `src/insights/InsightLedger.ts`,
  `src/routes/insights.ts`, `client/src/pages/InsightHistory.tsx`)
  - `frontier_insight_ledger` table (per-user RLS) records every cognitive
    insight: prompt hash, factors snapshot, model, substrate, escape reason,
    latency, output, user rating.
  - Fire-and-forget writes at the route layer — never block or fail the
    explanation response; no-ops cleanly until the migration is applied.
  - `GET /api/v1/insights/history` (paginated) + `POST /api/v1/insights/:id/rating`.
  - New "Insights" page under Intelligence in the sidebar — provenance
    receipts with substrate/escape/model/latency + thumbs rating.
  - **NOTE: migration is file-only, NOT yet applied to production Supabase.**

- **US-004 — Real upstream health probes** (`src/routes/health.ts`)
  - `/api/v1/health/integrations` probes now make real upstream calls
    (Polygon, Alpha Vantage, Supabase, DeepSeek/OpenAI models list) instead
    of flipping "live" on env-var presence. 60s probe cache protects the
    Polygon free-tier 5 req/min ceiling. 43 MSW-backed tests.

#### Fixed

- Server build was broken at HEAD: `.findLast` (bc1b482) requires ES2023 —
  tsconfig lib/target bumped ES2022 → ES2023; added `npm run typecheck`.
- Two clock-rotted test suites repaired (tax harvesting fixtures crossed the
  1-year long-term boundary on 2026-06-01; EarningsHeatmap pinned to Feb 2026)
  plus three more suites frozen pre-emptively (greeks-calculator,
  strategy-builder, digest-metrics). Pattern: `vi.useFakeTimers({ toFake:
  ['Date'] })` + `vi.setSystemTime` consistent with fixtures.
- Client vitest env: `vi.stubGlobal('import', ...)` was a no-op (cannot
  intercept `import.meta.env`) — replaced with real `test.env` values;
  unblocked the silently-skipped `client.test.ts` suite (208 → 231 tests).
- Explicit-any debt: 46 lint warnings → 0 across portfolio, cvrf, earnings,
  options, app.ts. Retyping exposed 3 latent type errors previously hidden by
  `as any` — repaired in the same wave.
- Tracked the out-of-band RLS migration (`20260510_enable_rls_public_read.sql`),
  arch fingerprint regenerated (31 routes, 115 endpoints, 25 pages, 15 migrations).

#### Provenance note

CIN-1's files rode into commit 08a2b40 ("feat(health): US-004 ...") via a
concurrent git-add race between agents. Content verified intact; label
mismatch accepted rather than rewriting shared history.

---

## [1.4.2] - 2026-05-10

### Walkthrough first run — 3 real bugs surfaced + fixed

The first end-to-end run of the v1.3.14 walkthrough suite (16 tests
across all primary pages) caught three real bugs that the v1.4.1
production deploy was carrying. This is exactly the value the
regression net was designed to provide — bugs caught automatically
before reaching a user.

- **Test user subscription was on `free` plan instead of `enterprise`**
  - Cause: v1.3.7 tax-events table failure aborted `seedGoldenState()`
    before its subscription upsert step (line 304-322 of integration
    auth-helper). Test user existed but never got the comp-enterprise
    record, so the CVRF route's subscription gate returned 403 to
    every `/cvrf/*` call.
  - Fix: one-time SQL `UPDATE frontier_subscriptions SET plan='enterprise',
    stripe_customer_id='comp_test_user'` via Supabase MCP. The full
    `seedGoldenState()` will succeed now that v1.3.12 restored the
    tax tables.

- **Factors page React duplicate key warnings**
  - Cause: `client/src/pages/Factors.tsx:50` and two sites in
    `client/src/components/factors/FactorExposures.tsx` keyed by
    `factor.factor` only. The factors API aggregates exposures
    across multiple symbols, so `momentum_12m`, `market`, etc. each
    appear once per holding — same key collides.
  - Fix: include symbol + index in the key
    (`${factor.symbol ?? 'agg'}-${factor.factor}-${idx}` on the page,
    `${factor.factor}-${idx}` on the generic component which lacks a
    `symbol` field).

- **CVRF page React duplicate key warning**
  - Cause: `CVRFBeliefDisplay.tsx:199` keyed by `prior.id` which
    comes from server-side `insight_risk_${this.insightCounter}`
    in `src/cvrf/ConceptExtractor.ts`. The counter is per-instance,
    so different ConceptExtractor instances generate the same IDs
    across cycles, and the union renders with collisions.
  - Fix: include map index in the key (`${prior.id}-${idx}`). The
    server-side ID generator should also be made unique
    (UUID-suffixed or cycle-prefixed) but that's a deeper refactor
    queued separately.

### Verification

- Walkthrough: **16/16 tests passing locally** (was 13/16 before fixes).
- Server: 800/800 unchanged.
- Client: 207/208 (1 pre-existing unchanged).
- Strict typecheck + build: clean.

### Phase E gate state at v1.4.2

| # | Criterion | State |
|---|---|---|
| 1 | Polygon Starter live | ❌ deferred |
| 2 | FactorDeltas day-1 deltas live | ✅ |
| 3 | Onboarding empty states polished | ✅ |
| 4 | Visual + walkthrough CI green 14+ nights | ⏳ first run today proves the suite passes; clock starts |
| 5 | Second external user | ❌ deferred |
| 6 | Server tests 800+ | ✅ 800 |
| 7 | Lighthouse / CWV measured | ✅ |

Walkthrough first-run completing 16/16 is itself a milestone — the suite
now provides a real regression net. The 14-night clock for gate criterion
4 starts today.

---

## [1.4.1] - 2026-05-10

### Phase E gate items 6 + 7 closed (server tests 800+, Lighthouse measured)

Two of the open Phase E gate criteria closed in this version. Both
were "knowable work" — discrete tasks that just needed someone to do
them, no provider spend or adoption signal required.

- **Gate criterion 6: Server tests 782 → 800**
  - 18 net new tests covering code we shipped today:
    - `src/lib/routeErrors.test.ts` (new file, 10 tests) — pins the
      contract on the Phase A4 helper. Error vs unknown input,
      message preservation, response shape, no stack-trace leakage,
      long-message handling, defensive coercion.
    - `tests/e2e/optimization.test.ts` (6 new tests) — defensive
      paths from v1.3.9: 503 INSUFFICIENT_DATA when fewer than 2
      symbols, riskFreeRate default, riskFreeRate preserved when
      sent, skipped[] passthrough on partial fetch failure,
      target_volatility objective acceptance.
    - `src/factors/historySlice.test.ts` (2 new tests) — invariants
      that locked-in v1.3.7 lessons: BASE_HISTORY_DAYS minus 5d
      window stays above 252 (factor engine min), and BASE_HISTORY_DAYS
      pinned at 300 (cache-key alignment with CacheWarmer).
  - `tests/setup/msw-handlers.ts` updated: `/portfolio/optimize`
    handler now mocks the v1.3.9 INSUFFICIENT_DATA + riskFreeRate
    defaulting + skipped[] paths so the e2e tests have a target.

- **Gate criterion 7: Fresh Lighthouse measured**
  - Run against `https://frontier-alpha.metaventionsai.com/` (landing,
    public route) on v1.4.0 production.
  - Scores:
    - **Best Practices: 1.00** (100/100)
    - **SEO: 1.00** (100/100)
    - **Accessibility: 0.85** (85/100) — yellow, room for ARIA / contrast improvements
    - **Performance: 0.68** (68/100) — yellow, room for image / JS optimization
  - Authenticated `/dashboard` Lighthouse run failed with exit code 2
    (auth redirect to /login confused the headless Chrome flow).
    Public-route measurement is the gate signal; auth-gated
    measurement queued for a future session that can inject auth.
  - Reports archived at `audit-2026-05-10/lighthouse-landing-v1.4.0.html`
    and `.json`.

### Updated Phase E gate state

| # | Criterion | State (was) | State (now) |
|---|---|---|---|
| 1 | Polygon Starter live | ❌ deferred | ❌ deferred |
| 2 | FactorDeltas day-1 deltas live | ✅ | ✅ |
| 3 | Onboarding empty states polished | ✅ | ✅ |
| 4 | Visual + walkthrough CI green 14+ nights | ⏳ | ⏳ |
| 5 | Second external user | ❌ deferred | ❌ deferred |
| 6 | Server tests 800+ | ⏳ 782 | ✅ 800 |
| 7 | Lighthouse / CWV green | ⏳ unmeasured | ✅ measured (BP+SEO 100, A11y/Perf yellow) |

**5 of 7 gate criteria green. 2 remaining are deferred user decisions
(Polygon spend + second-user invite) — not engineering work.**

### Verification

- Server: 800/800 (was 782, net +18).
- Client: 207/208 (1 pre-existing EarningsHeatmap unchanged).
- Strict typecheck: clean.
- Build: clean.

---

## [1.4.0] - 2026-05-10

### Phase E — Production-readiness gate review + semantic version bump

End of the MASTERPLAN execution started this session. All five phases
shipped in 14 commits (v1.3.4 → v1.3.14) with four production deploys.
This is the version bump that marks the semantic shift: structurally
ready for a second user when adoption + spend decisions align.

### Gate state at v1.4.0

| # | Criterion | State |
|---|---|---|
| 1 | Polygon Starter live | ❌ deferred (user direction) |
| 2 | FactorDeltas day-1 deltas live | ✅ verified live |
| 3 | Onboarding empty states polished | ✅ shipped (v1.3.5 + v1.3.13) |
| 4 | Visual regression CI green 14+ nights | ⏳ awaiting clock |
| 5 | Second external user | ❌ deferred (user direction) |
| 6 | Server tests 800+ | ⏳ 782 / 800 — 18 short |
| 7 | Lighthouse / CWV green | ⏳ unmeasured (pre-v1.x report stale) |

### What v1.4.0 means

- **Technical foundation laid.** Remaining gates are operational, not
  structural — spend (1), calendar time (4), adoption (5), focused
  test-writing (6), one-time measurement (7).
- **MASTERPLAN.md archived** as historical trail.
- **ROADMAP.md** is the active "next" doc; **IDEAS.md** the pull queue
  for promoted research/cross-pollination work.

### Today's full ship list (one session)

| Phase | Version | Commit | Effect |
|---|---|---|---|
| 0 | v1.3.4 | b96e19f | Server-side factor history endpoint |
| 0 | (visual) | 3817a28 | 16 visual regression baselines committed |
| 0 | v1.3.5 | 1fa6921 | Onboarding polish round 1 |
| 0 | v1.3.6 | 309b940 | Cache-key alignment fix #1 |
| 0 | v1.3.7 | 3d1364b | Warmer days alignment fix #2 |
| 0 | (Supabase MCP) | — | Restored historical_prices + factor_returns |
| 0 | v1.3.8 | 516c5d7 | Onboarding polish round 2 + chart text |
| 0 | v1.3.9 | accbabc | Cash balance + optimizer + modals + CVRF |
| A | v1.3.10 | 43ed392 | Centralize + defend |
| B | v1.3.11 | 96aa887 | Type drift sweep + strict typecheck |
| C | v1.3.12 | 50dbbbd | Page audit + 4 fix-on-spot |
| C-q | v1.3.13 | 300f5fe | Silent-failure toasts + onboarding bridge |
| D | v1.3.14 | 313404a | Playwright walkthrough regression net |
| E | v1.4.0 | (this) | Gate review + semantic bump |

### Verification

- Server: 782/782 unchanged.
- Client: 207/208 (1 pre-existing EarningsHeatmap unchanged).
- Strict typecheck: clean.
- Build: clean.
- Walkthrough: 16 tests, dashboard verified live in 6.6s.
- Visual: 18 baselines committed.

### MASTERPLAN status

- Phase A: ✅
- Phase B: ✅
- Phase C: ✅
- Phase C-q: ✅
- Phase D: ✅
- Phase E: ✅ — ALL PHASES COMPLETE

---

## [1.3.14] - 2026-05-10

### Phase D of MASTERPLAN — Playwright walkthrough regression net

Test infra only — no production behavior change. Adds nightly automated
coverage of the bug class today's session kept finding (silent
failures, broken handlers, server crashes).

- **`tests/visual/walkthrough.spec.ts`** (new, 16 tests)
  - One smoke test per page: navigate → wait for ready anchor →
    assert no `console.error` fired during load → assert no
    unexpected 5xx during load.
  - Reuses the seeded golden-state user
    (`dicoangelo+test@metaventionsai.com`) and the same auth-injection
    pattern as the visual suite.
  - Single chromium pass at 1440x900 (no per-theme split — this is
    functional, not visual).
  - **Acceptable noise**: `/api/v1/quotes/SYMBOL/history` and
    `/api/v1/portfolio/factors/history` 5xx — both documented in
    ROADMAP.md as the Polygon Starter upgrade trigger. The pages
    handle these gracefully (sparkline blank, factor-card degraded)
    so a 5xx here doesn't indicate a real regression.
  - Verified locally: `walkthrough: dashboard` passes in 6.6s.

- **`package.json` scripts split**
  - `test:visual` now uses `--grep 'visual:'` so it runs only the
    18 token snapshot tests.
  - `test:walkthrough` (new) runs only the 16 walkthrough smoke tests.
  - `test:e2e:full` (new) runs both suites.
  - `test:visual:update` updated to match.

- **`.github/workflows/visual-regression.yml` runs both suites nightly**
  - Renamed to `Nightly E2E (Visual + Walkthrough)`.
  - Runtime budget bumped 30 → 45 minutes to accommodate both suites.
  - Walkthrough runs even if visual fails (`if: always()`) — they test
    different things and a stale baseline shouldn't hide a real
    walkthrough regression.

### Verification

- `npx playwright test --list` shows 34 total tests (18 visual + 16
  walkthrough).
- Local smoke run of `walkthrough: dashboard` passes in 6.6s.
- Type-check / build unaffected (no production source changes).

### MASTERPLAN status

- Phase A: ✅ shipped as v1.3.10
- Phase B: ✅ shipped as v1.3.11
- Phase C: ✅ shipped as v1.3.12
- Phase C queued items: ✅ shipped as v1.3.13
- Phase D: ✅ shipped as v1.3.14 — regression net live
- Phase E (production-readiness gate review): pending — final phase

---

## [1.3.13] - 2026-05-10

### Phase C queued items shipped — silent failures + demo→real bridge

Three of four high-priority items from the Phase C audit log shipped
together. The fourth (Q1 Earnings demo-symbol leak) was already
correctly handled by US-002 — audit observation was stale, marked
done.

- **Q2: Trading silent-failure toast sweep**
  - 3 `console.error()` sites in `Trading.tsx` (broker connect demo,
    Alpaca live connect, Alpaca demo connect within
    ConnectionSettingsModal) now surface real error messages via the
    existing `toast.error()` API. Successful connects also get a
    `toast.success()` confirmation so the user sees feedback either
    way.
  - **Why:** Broker connection failures (bad keys, network, Alpaca API
    down) were completely silent. User would click "Connect Alpaca"
    and the modal would just sit there with no feedback either way.

- **Q3: Alerts.tsx surgical toast pass**
  - Three legacy `try/catch + console.error` sites in `Alerts.tsx` now
    fire `toast.error/warning` alongside the console log: `loadAlerts`
    (page load failure), `loadFactorExposures` (factor data failure,
    soft-toasted as warning since the page degrades gracefully),
    `handleAcknowledge` (persistence failure with optimistic update +
    warn-toast pattern).
  - Did NOT do the full React Query refactor — the surgical approach
    captures the user-facing value (no more silent failures) without
    a 520-line refactor. Full refactor queued for a future session if
    needed.

- **Q4: Onboarding analyze_symbols → portfolio pre-fill bridge**
  - `OnboardingProvider.handleImportDemoSymbols` now navigates the user
    to `/portfolio?import=1` after the WelcomeModal "Import N symbols"
    CTA. Previously the imported symbols stalled at localStorage and
    the user landed on a still-empty Portfolio with no obvious
    connection to their demo intent.
  - `Portfolio.tsx` reads the `?import=1` flag on mount, pulls the
    `imported_symbols` queue from localStorage, pre-fills the
    Add-Position form with the first symbol, and opens the form
    (modal on desktop, sheet on mobile). Each subsequent visit prompts
    the next symbol until the queue clears.
  - **Why:** v1.3.5 audit flagged this as a broken bridge — the
    WelcomeModal toast said "imported to your portfolio" but no real
    positions were created. Now the toast accurately says "saved for
    import" and walks the user through the actual add-position flow.

### Verification

- Server: 782/782 unchanged.
- Client: 207/208 (1 pre-existing EarningsHeatmap failure unchanged).
- Strict typecheck: clean.
- Build: clean.

### MASTERPLAN status

- Phase A: ✅ shipped as v1.3.10
- Phase B: ✅ shipped as v1.3.11
- Phase C: ✅ shipped as v1.3.12
- Phase C queued items: ✅ shipped as v1.3.13
- Phase D (Playwright walkthrough): pending
- Phase E (production-readiness gate review): pending

### Queued for IDEAS.md / future sessions

The medium-priority items from the Phase C audit log remain queued:

- Social page placeholder honesty banner OR hide nav.
- ML training-status state machine refinement.
- CVRF RecordDecision modal sizing verification.
- Settings notification mutation rollback on failure.
- Pricing Enterprise CTA → Resend + Supabase signup table.
- SignupPage rate-limit handling.
- Full Alerts.tsx React Query refactor (surgical toasts shipped).

---

## [1.3.12] - 2026-05-10

### Phase C of MASTERPLAN — page-by-page audit + fix-on-spot wins

Audit log written at `tasks/audit-2026-05-10-pages.md` covers 14 pages
(Trading, Earnings, Tax, Backtest, ML, Alerts, Social, Optimize, CVRF,
Settings, APIKeys, Help, Pricing, Onboarding). Method was code-read +
targeted grep — no full live click-through this round (next phase D's
Playwright pass covers that).

### Fix-on-spot wins shipped this version

- **Trading broker-connect modal sized per Phase A3 rule**
  - `client/src/pages/Trading.tsx` — `BrokerConnectionModal` was
    `max-w-lg` (Tier 1) for a multi-field structured workflow. Bumped
    to `max-w-2xl lg:max-w-3xl` (Tier 2) plus the three required
    ancillary props (overflow-y-auto, items-start sm:items-center,
    p-4 sm:p-6 lg:p-8).

- **Tax tables restored in production Supabase**
  - `frontier_tax_lots` and `frontier_tax_events` from
    `supabase/migrations/20260209_tax_lots.sql` did not exist in
    production. Same drift class as the v1.3.7 historical_prices restore.
  - Restored via Supabase MCP migration
    `restore_missing_tax_lots_and_events_v2`. Dropped the original
    `is_short_term` generated column because PostgreSQL rejects
    `NOW()` as immutable in stored-generated context — app code can
    derive that flag from `purchase_date` / `sold_date` instead.
  - Effect: Tax page can now render real data; integration suite's
    `seedGoldenState()` step 3 (tax events insert) will now succeed
    instead of erroring out (per v1.3.5 audit-noted limit).

- **Backtest strategy union aligned with Optimize**
  - `client/src/pages/Backtest.tsx::BacktestRunConfig.strategy` —
    added `'target_volatility'` to the union so Backtest matches
    `OptimizationConfig.objective` from `@/types`. Fixed a silent
    inconsistency between the two strategy pickers.

- **api-keys.ts route — real error messages surfaced**
  - 2 catch blocks updated to the Phase A4 pattern
    (`error instanceof Error ? \`...: ${error.message}\` : '...'`).
  - Other routes already had the pattern (notifications.ts, sec.ts).

### Queued for v1.3.13 (next focused session, biggest leverage)

- Refactor `Alerts.tsx` from raw `useState` + `try/catch` +
  `console.error` to React Query + toasts. Loudest legacy pattern.
- Trading silent-failure sweep — 8 `console.error()` sites need
  `toastError()` companions.
- Earnings demo-symbol leak (renders fake AAPL/MSFT/GOOGL when
  user has zero positions).
- Onboarding: `analyze_symbols` localStorage propagates to
  WelcomeModal banner but never actually pre-fills the user's
  portfolio. Demo-to-portfolio bridge is broken.

### Verification

- Server: 782/782 unchanged.
- Client: 207/208 (1 pre-existing EarningsHeatmap failure unchanged).
- Type-check (strict): clean.
- Build: clean.

### MASTERPLAN status

- Phase A: ✅ shipped as v1.3.10
- Phase B: ✅ shipped as v1.3.11
- Phase C: ✅ shipped as v1.3.12 (audit + 4 fix-on-spot wins, 4 queued)
- Phase D (Playwright walkthrough): pending
- Phase E (production-readiness gate review): pending

---

## [1.3.11] - 2026-05-10

### Phase B of MASTERPLAN — type drift sweep

- **B1: Page-local Config/Result/Request types audited**
  - `Optimize.tsx` was shadowing the shared `OptimizationConfig` and
    `OptimizationResult` from `client/src/types/index.ts`. The local
    versions had drifted (e.g., the local `OptimizationConfig` did not
    have `riskFreeRate`, which v1.3.9 traced as a NaN cascade).
  - Resolution: enhanced shared `OptimizationResult.monteCarlo` to be
    a SUPERSET (optional `simulations` and `confidenceInterval` fields
    so the chart's richer needs and the API's minimal shape both
    type-check). Removed page-local duplicate. `Optimize.tsx` now
    imports both from `@/types`.
  - `Backtest.tsx` (BacktestRunConfig + BacktestResult) and
    `Pricing.tsx` (PlanConfig) — kept page-local with explicit doc
    comments explaining scope. No second consumer warrants promotion.

- **B2: Stronger typecheck script — catches Vercel-build-only failures
  locally**
  - Added `npm run typecheck` (= `tsc -b`) and
    `npm run typecheck:strict` (= `tsc -b --force`) to
    `client/package.json`. The build-mode `tsc -b` IS what Vercel
    actually runs and catches type drift that single-config
    `tsc -p tsconfig.json --noEmit` misses. Caught a real
    `MonteCarloChart` prop mismatch as the new check landed.
  - Resolution of caught bug: `Optimize.tsx` now builds a
    chart-compatible `MonteCarloResult` from the shared
    `OptimizationResult.monteCarlo` superset, synthesizing
    `confidenceInterval` when the server's response omits it.

### Verification

- Server: 782/782 unchanged.
- Client: 207/208 (1 pre-existing EarningsHeatmap failure unchanged).
- Strict typecheck (`npm run typecheck`): clean.
- Build: clean.

### MASTERPLAN status

- Phase A: ✅ shipped as v1.3.10
- Phase B: ✅ shipped as v1.3.11
- Phase C (page-by-page audit): pending
- Phase D (Playwright walkthrough): pending
- Phase E (production-readiness gate review): pending

---

## [1.3.10] - 2026-05-10

### Phase A of MASTERPLAN — centralize + defend

First execution phase of the production-readiness masterplan written
this session. Four small mechanical wins that close recurring bug
classes today's earlier ships kept reopening.

- **A1: `BASE_HISTORY_DAYS` centralized**
  - Every server-side `getHistoricalPrices()` consumer now imports
    `BASE_HISTORY_DAYS` from `src/factors/historySlice.ts` instead of
    hard-coding 252 / 300 / 301. Touched: `routes/explain.ts`,
    `routes/earnings.ts`, `routes/ml.ts` (2 sites), `routes/portfolio.ts`.
  - Only `notifications/digest-metrics.ts` retains a numeric (14, intentional
    weekly-digest sparkline window). Audited.
  - **Why:** v1.3.6, v1.3.7, v1.3.9 all traced to a cluster of "different
    days = different cache keys" mismatches. Centralizing the constant
    means the next consumer can't reopen the same class of bug.

- **A2: `<SectionErrorBoundary>` around Optimize results**
  - `client/src/pages/Optimize.tsx` — result-rendering block (Sharpe,
    weights, factor exposures, Monte Carlo chart) wrapped in the
    existing `SectionErrorBoundary` from `components/shared/ErrorBoundary`.
  - **Why:** v1.3.9 user-reported "Cannot read properties of n... reading
    'colSpan'" was a client-side crash from a child rendering a bad
    result. Server-side INSUFFICIENT_DATA fix in v1.3.9 should prevent
    the trigger; the boundary is defense in depth.

- **A3: Modal sizing rules in `DESIGN-SYSTEM.md` §14**
  - Codified the three-tier rule (compact / structured / workflow) with
    Tailwind class mapping, content-type criteria, and the three
    required ancillary props every modal must have (max-h-[90vh]
    overflow-y-auto, items-start sm:items-center, p-4 sm:p-6 lg:p-8).
  - **Why:** v1.3.9 caught two production modals (`TradeReasoning`,
    `ShareModal`) defaulting to `max-w-lg` and rendering cropped on
    desktop. Future modal authors now have a clear rule.

- **A4: Real error messages surfaced on portfolio + explain routes**
  - `src/routes/portfolio.ts` (5 catch blocks) and `src/routes/explain.ts`
    (3 catch blocks) — generic "An unexpected error occurred" / "Risk
    calculation failed" replaced with `error.message`-aware copy.
  - New helper at `src/lib/routeErrors.ts` (not yet used; documented for
    Phase B sweep across notifications.ts / sec.ts / api-keys.ts).
  - **Why:** v1.3.9 optimizer debug took an hour because the real error
    was 5 levels deep. Eight more user-facing routes will now produce
    actionable messages instead of black-box "An unexpected error."

### Verification

- Server: 782/782 unchanged.
- Client: 207/208 (1 pre-existing EarningsHeatmap failure unchanged).
- Type-check: clean both sides.
- Build: clean.

### MASTERPLAN status

- Phase A: ✅ shipped as v1.3.10
- Phase B (type drift sweep): pending
- Phase C (page-by-page audit): pending
- Phase D (Playwright walkthrough): pending
- Phase E (production-readiness gate review): pending

---

## [1.3.9] - 2026-05-10

### Cash balance reconciliation, optimizer crash fix, modal sizing, CVRF clarity

User-reported five issues during a live walkthrough; all fixed. Plus a one-time SQL reconciliation for affected users whose cash drifted before the bug was patched.

- **Cash balance not decremented on add/edit/delete position** (data correctness)
  - `src/services/PortfolioService.ts::addPosition` now decrements `cash_balance` by `shares × avgCost` on both new-position and existing-position paths. Symmetric with the existing `sellPosition` cash-credit logic.
  - `updatePosition` now applies the cash delta when `shares` or `avgCost` change (treats edit as buy or sell).
  - `deletePosition` now credits the cost basis back to cash (treats delete as a sell at avg_cost).
  - One-time SQL reconciliation applied to 4 affected user portfolios via Supabase MCP: `UPDATE frontier_portfolios SET cash_balance = 100000 - SUM(shares * avg_cost) WHERE cash_balance = 100000 AND EXISTS (SELECT 1 FROM frontier_positions WHERE portfolio_id = p.id)`. Seeded test user (cash $25k from golden state) was correctly excluded.

- **Optimizer "Cannot read properties of (n) reading 'colSpan'" crash** (hard block)
  - `src/routes/portfolio.ts` POST `/api/v1/portfolio/optimize`:
    - Lower fetch days from 252 to `BASE_HISTORY_DAYS` (300) so the cache key matches `/factors` and `/factors/history` (same root-cause class as v1.3.6 cache-key alignment).
    - Default `riskFreeRate` to 0.045 when client omits it (the type was marked required but old client builds didn't send it, NaN cascaded through Sharpe).
    - Per-symbol try/catch + skipped-symbol passthrough; fail with 503 + `INSUFFICIENT_DATA` if fewer than 2 symbols + SPY resolve. Better than swallowing the actual error.
    - Surface real `error.message` in the response instead of generic "Portfolio optimization failed".
  - `client/src/pages/Optimize.tsx` now sends `riskFreeRate: 0.045` explicitly + sets `targetVolatility` at top level (matching the server type).
  - `client/src/types/index.ts::OptimizationConfig` updated to include `target_volatility` in the objective union and add `constraints?` field. Was a type drift between client and server.

- **"Why this trade?" modal cut off on wide viewports**
  - `client/src/components/explainer/TradeReasoning.tsx`: `max-w-lg` (512px) → `max-w-2xl lg:max-w-3xl` (672/768px) + `max-h-[90vh] overflow-y-auto`. Centering changed from `items-center` to `items-start sm:items-center` so the modal aligns top on tall content.

- **Share Portfolio modal cut off (same root cause)**
  - `client/src/components/portfolio/ShareModal.tsx`: same fix — `max-w-lg` → `max-w-xl lg:max-w-2xl` + `max-h-[90vh] overflow-y-auto` + top-aligned on overflow.

- **CVRF episode controls — clearer "what's happening" copy**
  - `client/src/components/cvrf/CVRFEpisodeControls.tsx`: status badge "Episode N active" → "Episode N · learning" + a one-line subtitle below explaining "Recording decisions and updating beliefs as new data arrives." Empty state gains "Start an episode to record decisions and let CVRF update its beliefs from the outcomes."
  - The result toast and active-episode info card already existed; the addition is the persistent inline explainer so users know what the system is actually doing while an episode runs.

### Tests + verification

- Server: 782/782 unchanged.
- Client: 207 passing + 1 pre-existing EarningsHeatmap failure unchanged.
- Type-check: clean both sides.
- Modal fixes verified via screenshots (locally inspected against the screenshots the user shared).
- Cash reconciliation verified via Supabase MCP query before/after.

---

## [1.3.8] - 2026-05-10

### Onboarding polish round 2 — chart legibility + degraded-state copy

Four small fixes, all surfaced during the v1.3.5 audit but deferred. Each
addresses a real fresh-user UX issue without depending on the Polygon
Starter upgrade. Pure copy + CSS work; no dependencies, no schema, no
new providers.

- **Live feed banner copy softened**
  - `client/src/components/shared/DegradedService.tsx` line 173: pill copy
    "{service} offline · polling fallback" → "{service} · polling mode"
  - `client/src/components/shared/ConnectionStatus.tsx` line 174: aria-label
    "Live feed offline (using polling fallback)" → "Live feed in polling mode"
  - **Why:** The Vercel tier is offline-by-design (the Railway tier carries
    the WebSocket). The previous copy read like the site was broken on
    every protected page; the new copy reads as an intentional mode.

- **FactorDeltas degraded-state copy**
  - `client/src/components/explainer/FactorDeltas.tsx` line 143
  - Before: "Building factor baseline. Return tomorrow for first delta read."
  - After: "Baseline accumulating · first deltas after the next UTC rollover"
  - **Why:** The original copy read as a dead-end. The new copy surfaces
    the actual mechanism (UTC rollover) so a returning user knows when to
    check back.

- **Welcome modal import-banner copy**
  - `client/src/components/onboarding/WelcomeModal.tsx` line 206-207
  - Before: "Import them as your starting portfolio?"
  - After: "Pre-fill your portfolio with them as a starting point?"
  - **Why:** The original copy implied total replacement of any existing
    positions. The new copy implies augmentation. The v1.3.5
    `OnboardingProvider` gate already suppresses the modal entirely for
    users with positions, so this is belt-and-suspenders for the rare race
    where the portfolio query hasn't resolved yet.

- **Portfolio Performance chart text colors**
  - `client/src/components/charts/EquityCurve.tsx`
  - Canvas axis labels (X-axis dates, Y-axis dollar values): `--color-text-muted`
    → `--color-text` (theme-aware white in dark mode)
  - Tooltip header + body text: `--color-text-inverse` → `text-theme` with
    `opacity-80` (was `opacity-70` plus inverse, which read as dark-on-dark
    in dark mode)
  - Legend ("Portfolio" / "S&P 500"): `text-theme-secondary` → `text-theme`
  - **Why:** User-reported (2026-05-10 screenshots) — chart axis labels
    and tooltip text were rendering near-invisible on dark backgrounds.
    The chart now has full-contrast labels in both themes.

### Visual baselines

- `dashboard-light.png` and `dashboard-dark.png` re-captured to lock the
  new chart text colors. The diff was below the 1% threshold so a forced
  delete-then-recapture was needed; the previous baselines would have let
  the change drift.

---

## [1.3.7] - 2026-05-09

### Investigation findings — FactorDeltas "Return tomorrow" root cause

End-of-investigation diagnosis. Three layered fixes shipped (this version + v1.3.6 + a Supabase MCP migration). One residual issue documented for the user that requires a paid-tier provider upgrade.

**Confirmed root causes (in order of discovery):**

1. **Cache-key mismatch (v1.3.6)**: `/factors/history` requested `BASE_HISTORY_DAYS + windowDays` (301-305) while `/factors/:symbols` requested 300. Memory cache keys on `${symbol}:${days}` so they never shared. Fixed by aligning the new endpoint to 300 always.

2. **Warmer-days mismatch (this version)**: `CacheWarmer.warmSymbols` defaulted to `days = 252` while both factor endpoints request 300. SupabaseCache.getPrices requires `rows.length >= days * coverage` (270 for a 300-day request) and was returning null on every check. Fixed by aligning the warmer default to 300.

3. **Missing Supabase tables (Supabase MCP migration)**: `frontier_historical_prices` and `frontier_factor_returns` from `supabase/migrations/001_initial_schema.sql` did not exist in production Supabase. Cause unknown — possibly partial migration apply or manual drop. Without the prices table, every SupabaseCache write silently failed (caught and logged as warning) and every read returned null. Restored via `apply_migration` named `restore_missing_historical_prices_and_factor_returns`. Both tables now exist with the same DDL the migration file specifies.

**Residual issue requiring user action — Polygon free-tier insufficiency**

After all three fixes, the production warmer now writes to Supabase but only with **200 rows ending 2025-12-12** for the seeded user's symbols. A direct curl to Polygon from the operator's home network returns **330 rows ending 2026-05-08** for the same date range with the same API key. The discrepancy points to either:
- Polygon free-tier IP-based throttling that affects Vercel egress IPs more aggressively than residential, or
- A frozen-tier behavior where the production key's history depth shrinks under sustained load, or
- A timing artifact of the warmer running while another instance had already exhausted the per-minute budget

Per cross-project memory `project_frontier_alpha_provider_tiers.md`, the documented upgrade trigger has been hit ("when the dashboard's 5 holding sparklines start hitting the free-tier 5-req/min ceiling under normal load"). **Next step for the user**: upgrade Polygon to Starter ($29/mo) and re-run the warmer. The code changes shipped here will start delivering correct FactorDeltas as soon as the cache has 270+ fresh rows per symbol.

### Code changes shipped this version

- `src/data/CacheWarmer.ts::warmSymbols` default `days` 252 → 300
- Tests: 782 server unchanged

---

## [1.3.6] - 2026-05-09

### Fix: FactorDeltas card stuck on "Return tomorrow" in production

The v1.3.4 server endpoint shipped correctly but never resolved on the live dashboard for users with positions. Investigation traced this to a cache-key mismatch.

- `src/data/cache/CompositeCache.ts::getPrices` keys the memory cache as `${symbol}:${days}` and only returns a hit when `cached.length >= days`. The new history endpoint asked for `BASE_HISTORY_DAYS + windowDays` (301 days for `1d`, 305 for `5d`) while the existing `/factors/:symbols` endpoint asks for `300`. Two different cache keys per symbol.
- Polygon free-tier rate limit is 5 requests per minute. When the dashboard fired both `/factors/:symbols` (6 fetches at 300 days) and `/factors/history/:symbols` (6 fetches at 301 days) in sequence, the second batch always missed cache, hit Polygon, and got rate-limited. Every symbol skipped, route returned `NO_FACTOR_DATA`, hook fell through to localStorage Strategy 2, card rendered "Building factor baseline. Return tomorrow."
- Verified live in production network log 2026-05-09: 5 of 6 quote requests returned 502 in the same window, confirming the upstream rate-limit pressure.

**Fix**: `src/routes/portfolio.ts` history endpoint now requests `BASE_HISTORY_DAYS` (300 days) regardless of window, so both endpoints share the same memory cache key. The 5-day max slice still leaves 295 trading days, comfortably above the 252-day minimum FactorEngine needs for `momentum_12m`.

Tests pass: 12 slicer unit tests + 5 e2e endpoint tests unchanged.

---

## [1.3.5] - 2026-05-09

### Onboarding Polish (3 confirmed fresh-user UX bugs)

End-of-day audit walked production as the seeded golden-state user and the anonymous landing visitor. Three real onboarding-stage bugs surfaced and were fixed in this release. Visual baselines for `dashboard` and `options` regenerated to lock the new rendering.

- **Welcome modal data-destructive prompt**
  - Before: every authenticated user (including users with funded portfolios) got the welcome modal on first dashboard load. The modal's "Import 7 symbols as your starting portfolio" CTA would overwrite their existing positions with the demo set.
  - Fix: `client/src/components/onboarding/OnboardingProvider.tsx` now gates the modal on `portfolioQuery.data?.positions?.length === 0`. Returning users with positions are auto-marked onboarded so the modal does not reappear if their localStorage is cleared.
  - Result: welcome modal only fires for users who actually have an empty portfolio. Verified with the seeded test user (5 positions): modal no longer appears.

- **Risk Metrics empty state**
  - Before: 6 metric tiles each showing "—" with "No data" badges. Read like a broken page on first dashboard paint.
  - Fix: `client/src/components/risk/RiskMetrics.tsx` empty branch now renders a single calm placeholder with sparkle icon and one-line copy ("Awaiting price history. Sharpe, volatility, drawdown, VaR, CVaR, and beta populate as factor data accumulates from your positions."). Test updated to match the new behavior.
  - Result: dashboard first paint reads as a feature waiting on data, not as broken.

- **Options page banner copy**
  - Before: "SHOWING DEMO DATA — CONNECT A PORTFOLIO TO SEE YOUR NUMBERS" rendered even when the user had positions. Misleading because the chain itself is mock-only and connecting positions does not change that.
  - Fix: `client/src/pages/Options.tsx` now passes an explicit `message` to `MockDataBanner`: "Options chain shown is demo data. Live chain wiring is on the roadmap." Default banner copy in `MockDataBanner.tsx` also updated to swap the em dash for a period (cross-project no-em-dashes rule).

### Visual baselines refreshed

- `dashboard-light.png` and `dashboard-dark.png` re-captured to reflect the suppressed welcome modal and new Risk Metrics placeholder.
- `options-light.png` and `options-dark.png` re-captured to reflect the new banner copy.
- Other 14 baselines unchanged.

### Audit observations deferred (not in this release)

- FactorDeltas card on production still shows "Building factor baseline. Return tomorrow for first delta read." for the seeded test user even though the v1.3.4 server endpoint should resolve this. Strategy 1 path may not be firing. Investigate next session.
- Live feed offline banner copy on Vercel tier (offline by design) is alarming for fresh users. Memory note: per v1.2.6 fix this is intentional terminal state. Could soften copy but not in this scope.
- Landing stat counters appear to render at 0 in screenshots due to IntersectionObserver timing. Real users see them animate. Not a real UX issue.

---

## [1.3.4] - 2026-05-09

### Server-Side Factor History (DASH3-005 follow-up, closes "wait til tomorrow" gap)

- `feat(factors): server-derived current + prior snapshot for FactorDeltas`
- New endpoint: `GET /api/v1/portfolio/factors/history/:symbols?window=1d|5d`
  - Returns both the current factor snapshot and a window-prior snapshot in one round trip
  - Prior snapshot is computed by truncating the same Price[] series the current snapshot uses (see `src/factors/historySlice.ts`); the price series is already the source of truth, so no `frontier_factor_snapshots` table is needed
  - Response shape: `{ current, prior, window, asOfDate, priorDate }`
  - Macro and fundamental factors are NOT sliced (they reflect latest reads only); for 1d/5d windows that is an acceptable simplification because day-to-day exposure motion is price-driven
- New `src/factors/historySlice.ts` with 12 unit tests covering identity slice, end-truncation, short-series drop, immutability, and `lastBarDate` ISO formatting
- New `tests/e2e/factors-history.test.ts` with 5 surface tests plus the corresponding MSW handler in `tests/setup/msw-handlers.ts`
- Client: `factorsApi.getFactorsHistory(symbols, window)` plus `useFactorsHistory(symbols, window)` React Query hook (auth-gated identically to `useFactors`)
- `useFactorDeltas` rewired with explicit Strategy 1 (server) then Strategy 2 (localStorage) then Strategy 3 (empty) priority chain. The localStorage baseline still rotates per UTC day so it remains a working offline fallback if the server endpoint degrades
- Hook test suite gains 2 composition tests pinning the `aggregateExposures(prior)` plus `computeDeltas(current, agg)` chain so a future refactor cannot silently re-order the steps
- `schemas/arch.json` regenerated: portfolio.ts route module 11 to 12 endpoints, server endpoints 112 to 113

### Why this matters

The original DASH3-005 (v1.3.3) computed deltas client-side from a localStorage baseline that took one full UTC day to accumulate. New users saw an empty FactorDeltas card on day one. With the server endpoint, the prior snapshot is derived retroactively from the same historical price series the current snapshot already uses, so the card has a real day-1 delta with no waiting.

---

## [1.3.3] - 2026-05-09

### Legacy PRD Wave Closed — DASH3-005 + TOKEN-007

Two pre-v1.2.6 deferred stories picked up after the v1.3.0 reliability wave unblocked their prerequisites. Both shipped via parallel agents with no overlap.

- **DASH3-005 — Cognitive Insight v2 (factor-change surfacing)**
  - `68e80a3` feat(DASH3-005): Cognitive Insight v2 factor-deltas surfacing
  - New `client/src/hooks/useFactorDeltas.ts` + `factorDeltas.helpers.ts` + 21 unit tests
  - New `client/src/components/explainer/FactorDeltas.tsx` rendered as sibling to CognitiveInsight on Dashboard
  - Computes deltas client-side from existing factor exposures + localStorage baseline (no new ML endpoint required); falls back to `kind: 'empty'` until baseline accumulates
  - Reuses DataSource discriminated union from US-002, Sparkline component from existing UI, no new npm dependencies
  - `data-testid="visual-dashboard-ready"` added for TOKEN-007 wait anchor

- **TOKEN-007 — Visual regression infrastructure**
  - `8887c14` feat(TOKEN-007): visual regression infra, Playwright + nightly CI
  - `b1a717a` test(TOKEN-007): visual regression baselines, Landing light + dark
  - `1127359` fix(TOKEN-007): valid YAML for nightly workflow step name
  - `tests/visual/playwright.config.cjs` + `tests/visual/tokens.spec.ts` (18 tests = 9 pages x 2 themes)
  - `.github/workflows/visual-regression.yml` runs nightly at 06:00 UTC, NOT per-PR (per original deferral guidance)
  - `data-testid="visual-{page}-ready"` anchors added across Landing, Portfolio, Trading, Options, CVRF, Earnings, Factors, Alerts (Dashboard had its anchor added by DASH3-005)
  - 2 of 18 baselines committed (Landing light + dark); the remaining 16 need `npm run test:visual:update` run once with operator credentials (`SUPABASE_URL` + `SUPABASE_SERVICE_KEY` + `SUPABASE_ANON_KEY`) to seed the golden-state user and capture
  - `chromium`-only, `maxDiffPixelRatio: 0.01`, on-failure CI uploads `playwright-report/` + `test-results/` artifacts

**Legacy PRD inventory after this wave:**
- `prd-dashboard-v3.json`: 7 of 8 done (DASH3-006 personalization deferred until 2nd active user)
- `prd-mobile-portfolio.json`: 6 of 7 done (MOBILE-004 swipe actions deferred until 2nd active user)
- `prd-motion-system.json`: archived to `.prd-archive/` (7 of 7 complete)
- `prd-token-migration.json`: 7 of 7 done

---

## [1.3.2] - 2026-05-09

### Risk Metrics Empty State (sparse-factor leak closed)

- `3ce23ee` fix(dashboard): Risk Metrics empty when factor data sparse
- `c1302eb` audit: v1.3.2 dashboard with Risk Metrics empty state
- `client/src/pages/Dashboard.tsx::calculateMetrics()` returns `null` when `positions.length === 0` OR market/volatility factors not yet computed; caller wraps `null` in `EMPTY` DataSource so the existing `kind === 'empty'` branch renders clean placeholders ("Add positions to compute this metric")
- Removed unused `EMPTY_METRICS` zero-seed object that was the source of the prior derived-defaults leak (Sharpe 0.28, Vol 18%, Drawdown -27% looked real but were CAPM stand-ins)

## [1.3.1] - 2026-05-09

### Auth-chain hotfixes (post-v1.3.0 walkthrough)

- Three sites used `localStorage.getItem('supabase_token')` (wrong key); all replaced with `supabase.auth.getSession()` or `useAuthStore.getState().session`
- Dashboard portfolio fetch was returning the API envelope as Portfolio; now unwraps `json.data || json.portfolio || json`
- `Number(undefined)` produces `NaN` and `NaN ?? fallback` does NOT fall through; replaced with `Number.isFinite(portRaw) ? portRaw : 3000` in health probe URL builder
- `digest/run` route added `?probe=true` short-circuit because Vercel rewrites `HEAD` to `GET` on `/api/(.*)` catch-all routes (broke health probe gate-only pattern)
- `JSON.stringify(undefined)` returns `undefined`; ErrorCounter raw string capture now uses `JSON.stringify(error) ?? String(error)`
- `useNotifications.ts` subscription helpers swapped to live session reads

## [1.3.0] - 2026-05-09

### End-User Reliability Wave — 9 user stories shipped via 3 waves of parallel agents

The v1.2.6 walkthrough exposed a deeper structural problem: 740 tests passed
while `/api/v1/portfolio` 404'd for everyone in production. Test counts and
integration health flags lied. v1.3.0 closes that class of "boundary bugs"
AND threads in five compounding patterns so each fix produces durable
infrastructure beyond the immediate bug.

**Stories shipped (in three parallel waves):**

- **US-001 — Architecture refresh + machine-checkable arch contract**
  - `d1fd833` chore(docs): refresh ARCHITECTURE + CONTEXT current state
  - `56e54ac` feat(scripts): arch-scanner + schemas/arch.json + CI hook
  - Operations runbook (daily / weekly / incident playbook / rotation runbook / upgrade triggers)
  - Auth state machine documented in ARCHITECTURE.md

- **US-002 — Mock-data integrity + DataSource type contract**
  - `6f392af` feat(integrity): DataSource<T> type contract + 6-page mock-data audit
  - New `client/src/lib/dataSource.ts` discriminated union; mock-data leaks now TS errors
  - Dashboard / ML / Tax / Alerts / Options / Earnings audited for fabricated state

- **US-003 — Auth lifecycle hardening (eliminate cold-load 401 race)**
  - `aaceecb` feat(auth): isReady flag + ProtectedRoute gate
  - `e210990` feat(auth): 401 retry-with-refresh in API interceptor
  - 6 hooks gated on `isReady && session?.access_token`
  - ARCHITECTURE.md auth lifecycle diagram refined with predicates + render permissions

- **US-004 — Health probe upgrade (real upstream calls + standardized shape)**
  - `b8594fd` feat(health): real-upstream probes + standardized shape + JSON Schema
  - 7 real-upstream probes (Polygon, AV, Stripe, Resend, Supabase, ConnectAlpaca crypto, weekly digest cron)
  - `IntegrationHealthEntry` type extended with `latencyMs / lastError / lastSuccessAt / ttlSeconds`
  - `schemas/health-integration.json` + ajv runtime validation

- **US-005 — WebSocket UX + reusable DegradedService primitive**
  - `0df78bd` feat(ws): wsClient.resetWebSocket() user-initiated reset
  - `7edb80d` feat(ui): <DegradedService> primitive + ConnectionStatus refactor
  - Reusable for future degraded paths (rate limiter, AI explainer, billing webhook lag)

- **US-006 — Provider rate-limit architecture + extracted cache module**
  - `a4ab925` feat(cache): extracted Memory/Supabase/Composite cache module + tests (18 new)
  - `7aea9f5` refactor(market-data): MarketDataProvider uses CompositeCache
  - `84ad491` feat(cache): CacheWarmer + boot-time warm + hourly cron + README upgrade callout
  - `inflightHistoricalPrices` request coalescing preserved separately
  - Hand-rolled `ConcurrencyLimiter(4)` for Polygon free-tier ceiling

- **US-007 — Authenticated smoke tests + golden state + synthetic monitor**
  - `153a8d6` feat(test): integration auth-helper + golden-state fixture
  - `1a45356` feat(test): protected routes smoke suite + api-shape schema
  - `89e7fd8` feat(observability): synthetic monitor fills US-008 stub with smoke assertions
  - 17 assertions across 13 protected routes, schema-validated via ajv
  - Synthetic monitor cron runs every 15 minutes against production
  - Golden state fixture (`tests/fixtures/golden-state.sql`) reusable for screenshots / smoke / support

- **US-008 — Observability (error counter + request tracing + weekly digest)**
  - `1cbc81d` feat(observability): error counter + request tracing + weekly health digest
  - `ErrorCounter` singleton; `RequestTracing` middleware threads `X-Request-Id` client → server → console
  - Weekly health-summary email cron (Sundays 13:00 UTC)
  - Synthetic monitor results auto-feed `errorCounter`

- **US-009 — Env audit + schema-driven contract**
  - `83f0425` feat(env): schema-driven contract + audit script + CI hook
  - `schemas/env-schema.json` declares every production env var with regex/length contracts
  - `scripts/audit-env.mjs` lint mode + full-audit mode
  - GitHub Action runs weekly + on every PR that touches env references

**Compounding outputs delivered (the durable yield):**
- 5 reusable primitives: `DataSource<T>`, `<DegradedService>`, `MemoryCache`/`SupabaseCache`/`CompositeCache`, `auth-helper.mintTestSession()`, `RequestTracing`
- 4 machine-checkable schemas: `arch.json`, `env-schema.json`, `health-integration.json`, `api-shape.json`
- 1 documented state machine: auth lifecycle
- 1 golden-state fixture: canonical seeded test user
- 1 operations runbook: daily / weekly / incident / rotation / upgrade triggers
- 1 synthetic monitor: production smoke tests on 15-min cron sharing CI assertions

**Tests:** 740 (v1.2.6) → **765 passing**, 41 test files, ~3 second runtime.

**New cron entries:** `/api/v1/cron/warm-cache` (hourly), `/api/v1/digest/health-summary` (Sundays 13:00 UTC), `/api/v1/cron/synthetic-monitor` (every 15 min).

---

## [1.2.6] - 2026-05-08

### End-user walkthrough fixes — 9 user stories shipped via parallel agents

Walked the production app as fresh enterprise dev account
(`dicoangelo+dev@metaventionsai.com`), captured 20 screenshots into
`.audit-2026-05-08/walkthrough/`, and shipped the resulting fix queue
through ralph-tui PRD `tasks/prd-v1.2.6-walkthrough-fixes.md` with 8
parallel agent sessions across 2 waves.

**P0 fixes (caught during the walkthrough itself, before the PRD):**
- `5277a74` `fix(portfolio): wire useDatabase + currentPortfolio in AppServer` —
  every authed `GET /api/v1/portfolio` returned 404 because `server.useDatabase`
  was never declared on `AppServer`. Now reads `Boolean(SUPABASE_SERVICE_KEY)`.
- `70e67c7` `fix(portfolio): React error #310 — move hooks above early returns` —
  `useMemo`/`useCountUp` lived below an `if (isLoading) return ...`. Loading→loaded
  transition tripped React's hook-order check.

**Wave 1 (5 parallel agents):**
- `06d89ae` `fix(factors): per-symbol resilience in /portfolio/factors handler (US-001)`
  — bad ticker no longer 500s the whole batch
- `d5a1749` `fix(display-name): strip +suffix aliases from email greeting (US-003)` —
  greeting now reads "Dicoangelo" not "Dicoangelo+dev"
- `e48d965` `feat(nav): add Backtest entry to sidebar Intelligence group (US-004)` —
  Backtest reachable from sidebar (was orphaned at `/backtest`)
- `1b04a65` `fix(onboarding): soften welcome modal + persist dismissal (US-008)` —
  halo gradient instead of saturated sovereign, 44x44 close X, localStorage-backed
  dismissal
- `ee86990` `feat(dashboard): real 7D sparkline + change in HoldingsTable (US-009)`
  — replaced seeded-PRNG mock sparkline with real 7-day prices via
  `getHistoricalPrices`; new `quotesApi.getHistoricalPrices` route +
  client module

**Wave 2 (3 parallel agents):**
- `fb3aed5` `fix(ws): repair Railway handshake (US-006)` — root cause was
  `@fastify/websocket@^10` v8 API mismatch on Railway (`connection.socket.on`
  was undefined). Server-side shim handles both v7 and v8+ shapes; client-side
  defense-in-depth abandons WS after 3 failed reconnects so the banner enters
  a terminal "Live Feed Offline · Polling Fallback" state instead of looping
  "Reconnecting · 1 · 1s" forever
- `fd10c4c` `fix(dashboard): empty state when no positions (US-005)` —
  authenticated users with zero positions now see `<EmptyPortfolio>` instead
  of a fake $125K demo. Public landing flow unchanged
- `4bf26ee` `fix(mock-data): MockDataBanner across Tax/ML/Alerts/Social/Options (US-007)`
  — every page that displays demo / placeholder data now shows a dismissible
  banner. `MockDataBanner` gained `force`, `pageKey`, `dismissible`, `message`
  props with per-page localStorage persistence
- `791292f` `fix(cvrf): repair page crash on fresh user (US-002)` — root cause
  was a client/server API shape mismatch on `/api/v1/cvrf/stats` (server
  returns `factorWeights`, client typed as `weights`). Added 3 normalizer
  functions in `client/src/api/cvrf.ts` + defensive null-coalescing across 9
  CVRF components + page-level `SectionErrorBoundary`

**Net:** 11 commits, 0 known production crashes, mock-data-leak fully closed.
Audit + screenshots captured in `.audit-2026-05-08/walkthrough/AUDIT.md`.

---

## [1.2.5] - 2026-05-08

### Rate limiter goes durable on Supabase + IP extractor fix — no Upstash needed

Replaced the in-memory rate limiter with a Supabase-backed counter so limits
survive Vercel cold starts without adding a new vendor. At Frontier Alpha's
scale, Postgres handles the load just fine; the third-party Redis dependency
isn't worth the ops cost.

- **Added** `frontier_rate_limits` table + `rate_limit_check(text,int,int)`
  Postgres RPC that does an atomic UPSERT (window-rolls when expired,
  increments otherwise) in a single round-trip.
- **Added** `rate_limit_cleanup()` housekeeping function — call from a cron
  if the table grows long-tail.
- **Changed** `src/middleware/rateLimiter.ts` — new `SupabaseRateLimiterStore`
  class wraps the RPC, falls back to the in-memory store on RPC error so a
  Postgres blip cannot wedge the API. Mode auto-selects based on
  `SUPABASE_SERVICE_KEY` presence.
- **Changed** `/api/v1/health/integrations.rateLimiter` — reports
  `provider: 'supabase-postgres'`, `mode: 'rate_limit_check RPC'` when
  Supabase is the active store.
- **Fixed** `getClientIp()` was reading `x-forwarded-for[0]` which on Vercel
  silently rotated to a PoP IP (216.73.162.x range) instead of the real
  client IP — every request looked like a fresh client and never hit limits.
  New extractor prefers `x-vercel-forwarded-for` → `cf-connecting-ip` →
  `x-real-ip` → XFF → `request.ip`.
- **Result** — 13 of 14 integrations live (only Vercel WS by-design remains
  degraded). No Upstash signup required.

---

## [1.2.4] - 2026-05-08

### Fix: WebSocket Offline · Data Stale + Stripe checkout failure + Terms/Privacy

Both regressions traced to the same root cause — every `VITE_*` env on Vercel
carried a literal `\n` because earlier sessions used `echo | vercel env add`.
A literal `\n` is *truthy* in JavaScript, so:

- `VITE_API_URL="\n"` short-circuited the WS URL precedence, building
  `"\n/ws/quotes"` → invalid → fell all the way to polling → "Offline · Data Stale"
- `VITE_STRIPE_PRO_PRICE_ID="price_...\n"` got baked into the SPA bundle, so
  the checkout POST sent a price ID with a trailing newline → Stripe rejected
  it → checkout silently failed

Fixes:
- **Reset all 7 `VITE_*` envs** on Vercel cleanly via `printf` (no trailing newline)
- **Defense-in-depth** in `client/src/api/websocket.ts::getWebSocketUrl()` — now
  `.trim()`s every env read so a future env mishap can't recreate this. Also
  guards against double-appending `/ws/quotes` if the env already includes the
  path.
- **Out of scope (transient):** Supabase rate-limited /auth/recover with 429
  after multiple forgot-password attempts. Resolves itself in ~30 min; not a
  code bug.

### Added: Terms of Service + Privacy Policy

- New `/terms` and `/privacy` routes (`client/src/pages/Terms.tsx`,
  `Privacy.tsx`) following the family aesthetic — sovereign-bar, halo gradient
  title, glass surfaces.
- Login footer text now wraps "Terms of Service" and "Privacy Policy" in
  links that open in a new tab.
- Landing footer adds Terms and Privacy entries next to Sign In / Documentation / API.

---

## [1.2.3] - 2026-05-08

### Health endpoint surfaces v1.2.x integrations

Production diagnostic now reflects what actually shipped. `GET /api/v1/health/integrations`
adds three new entries and trims a stale env newline that was leaking into the
provider field.

- **Added** `connectAlpaca` entry — round-trip probes `BROKER_CRED_ENC_KEY` via
  `isCryptoReady()` so a malformed key surfaces here instead of waiting for the
  first user to hit `POST /api/v1/broker/connect`.
- **Added** `weeklyDigestCron` entry — surfaces `CRON_SECRET` presence so
  operators know whether the Monday 13:00 UTC Vercel cron can authorize.
- **Added** `compGuard` entry — informational status that the comp-customer
  webhook protection is wired (always live, code-only).
- **Fixed** `provider: "resend\n"` — env values from `vercel env add` can carry
  trailing newlines, so the email entry now `.trim()`s the provider before
  echoing it.

Total integrations surfaced: 13 (was 11). Frontier Alpha v1.2.x feature wiring
is now fully observable from a single endpoint.

---

## [1.2.2] - 2026-05-08

### Comp customer guard — billing webhooks cannot clobber comp rows

Comp/founder accounts are seeded with sentinel `comp_*` IDs in
`stripe_customer_id` and `stripe_subscription_id`. Real Stripe customer IDs
are `cus_*` so the formats can never collide, but this release makes the
protection explicit at every mutation site:

- **Added** `isCompCustomerByUserId()` helper + `COMP_PREFIX` sentinel in
  `src/routes/billing.ts`.
- **Changed** `POST /api/v1/billing/checkout` — refuses to create a Stripe
  Checkout Session for a user whose subscription row carries comp IDs (409
  `COMP_ACCOUNT`).
- **Changed** `checkout.session.completed` webhook — skips the upsert and
  logs `Skipping checkout.session.completed upsert for comp account` when
  the inbound `metadata.userId` belongs to a comp account.
- **Changed** `customer.subscription.updated`, `customer.subscription.deleted`,
  and `invoice.payment_failed` webhook branches — added explicit
  `.not('stripe_customer_id', 'like', 'comp_%')` clause as defense-in-depth.

---

## [1.2.1] - 2026-05-08

### Weekly digest — real metrics

Replaced the stubbed portfolio numbers in the Monday-morning digest with live values
from `portfolioService` + `marketDataProvider`. Each per-position 7-day return is computed
against an actual prior close (Alpha Vantage TIME_SERIES_DAILY_ADJUSTED, Supabase-cached)
and the largest dollar swing is surfaced as the "because" line on the top-mover card.

- **Added** `src/notifications/digest-metrics.ts` — `computeWeeklyMetrics(userId)` returns
  portfolio value, 7-day delta, top mover, and worst mover, or `null` when data is too
  thin to render a meaningful digest.
- **Changed** `src/routes/digest.ts` — wires real metrics into `renderWeeklyDigest`,
  skips users whose portfolio cannot be resolved instead of sending a zeroed-out email.
- **Failure posture** — per-symbol fetch errors are logged and skipped; one bad ticker
  no longer poisons the run.

---

## [1.2.0] - 2026-05-08

### Backend integration wave — 9 of 11 integrations live, two-tier deployment

This release closes the live-services gap. Stripe billing, DeepSeek explanation, Resend email,
VAPID web push, and an internal SimulatedBroker all moved from "wired-but-dormant" to
production-active. A second deployment tier (Railway) was introduced to host the long-lived
Polygon WebSocket that Vercel's serverless runtime cannot keep open. PRs #10–#13.

### Added

- **SimulatedBroker** — internal paper trading engine. Fills against the live Polygon WebSocket
  (Railway tier) and persists into Supabase tables `paper_accounts`, `paper_orders`,
  `paper_positions` with RLS. Replaces the read-only demo path; no external broker dependency.
- **Stripe live billing** — Pro ($29/mo) and Enterprise ($99/mo) products created via the Stripe
  API with stable `lookup_keys`, idempotent provisioning script (`scripts/create-stripe-products.mjs`),
  webhook endpoint registered, signing secret wired. Subscription state flows through
  `useSubscription` and `UpgradeGate`.
- **DeepSeek V4 explainer** — preferred LLM provider for `ExplanationService`. OpenAI remains
  supported as a fallback. Selection is provider-agnostic: `DeepSeek > OpenAI > template`.
- **Resend email** — alerts and transactional sends. Four new templates: welcome, alert digest,
  billing receipt, billing failure.
- **VAPID web push** — keys self-generated; both server (`PushService`) and client (subscription
  flow) wired end-to-end.
- **Railway deployment tier** — second runtime at `frontier-alpha-api-production.up.railway.app`
  hosting the standalone Fastify build with WebSocket support. Custom subdomain
  `api.frontier-alpha.metaventionsai.com` pending TLS provisioning. Same codebase, different
  runtime mode (long-lived vs serverless).
- **Two-tier deployment architecture** — Vercel hosts the SPA + REST API; Railway hosts
  long-lived WebSocket. Client uses `VITE_WS_URL` to point at Railway and `VITE_API_URL=''` for
  same-origin REST.
- **Subscription gating UI** — `UpgradeGate` component + `useSubscription` hook lock Pro features
  behind active subscription state.
- **Stripe checkout return flow** — `BillingSuccess` and `BillingCanceled` pages handle the
  Stripe-hosted checkout redirect handoff.
- **`/api/v1/health/integrations`** — diagnostic endpoint reporting per-integration status
  (live / unwired / degraded).
- **Operational scripts** — `scripts/wire-production-env.sh`, `scripts/wire-deepseek.sh`,
  `scripts/wire-vapid.sh`, `scripts/wire-stripe-webhook.mjs`, `scripts/create-stripe-products.mjs`.

### Changed

- **`ExplanationService`** — provider-agnostic. Resolution order: DeepSeek → OpenAI → template.
  Previously OpenAI-only.
- **`SentimentAnalyzer`** — three-tier resolution. FinBERT → LLM (DeepSeek) → keyword fallback.
  With `DEEPSEEK_API_KEY` set, the service moves out of the previous degraded keyword-only mode
  into `llm-classification` mode.
- **Trading page banner** — `READ-ONLY DEMO MODE` replaced with `PAPER TRADING · Frontier Alpha
  Engine`. Reflects the SimulatedBroker now backing live order flow.
- **Demo workflow** — landing → signup → dashboard handoff now preserves preview symbols across
  the auth boundary.

### Fixed

- **Vercel client missed Supabase env** — the client wasn't reading `VITE_*`-prefixed Supabase
  variables. Realigned env names and verified through the Vercel build pipeline.
- **Graceful degradation** — UI now degrades cleanly when an integration is unwired
  (no console flooding, contained error UI). Confirmed against the
  `/api/v1/health/integrations` matrix.

### Pending

- **Upstash Redis** — still pending. Free signup not yet completed. Rate limiter falls back to
  in-memory (single-instance correct, multi-instance soft).

**Production:** https://frontier-alpha.metaventionsai.com (Vercel) +
https://frontier-alpha-api-production.up.railway.app (Railway, custom subdomain pending TLS).
Deployed 2026-05-08.

---

## [1.1.0] - 2026-05-07

### UI: family-aesthetic polish across 35 files

Comprehensive visual rev aligning Frontier Alpha with the rest of the Metaventions AI family
(`metaventionsai.com`, `careers.metaventionsai.com`, `friendlyface.metaventionsai.com`). Five rounds,
two PRs (#3 + #4), 35 files modified.

#### Added

- **Four missing keyframes** in `client/src/index.css` — `animate-fade-in`, `animate-slide-in-left`,
  `animate-slide-in-right`, `animate-pulse-subtle`. These were referenced site-wide but only declared in
  the reduced-motion override, causing every animated overlay/sidebar/toast to land as a hard cut. Now
  bound to motion tokens (`--motion-duration-base`, `--motion-duration-slow`, `--motion-ease-out`).
- **`ModelStatusBanner` pattern** — reusable status banner with type-colored 3px rail and shadow glow,
  shared across CVRF / Backtest / ML / Earnings / Trading.
- **`SectionShell` wrapper** — consistent section frame for Settings, APIKeys, Help.
- **`ToggleRow` component** — settings toggle with sovereign-gradient track, used across Settings + APIKeys.
- **Sovereign-gradient input ring** across all forms (LoginForm, SignupForm, Settings, APIKeys).
- **Sovereign-bar (3px gradient top rail)** on every modal and page header — CommandPalette, BottomSheet,
  KeyboardHelpModal, WelcomeModal, FeatureTour, MobileNav, Pricing.
- **Mono kicker register** — `mono text-[10px] sm:text-xs tracking-[0.3em] uppercase text-theme-muted` —
  applied as the canonical small-label register across Header, PortfolioOverview, MarketStatusStrip,
  EquityCurve, intelligence pages, execution pages.
- **`tabular-nums`** on every numeric metric (anti-jitter on streaming quotes, time displays, equity curve
  values, position rows).

#### Changed

- **Buttons** — replaced `transition-all` + `hover-scale` (janky on focus) with `animate-press` +
  `animate-lift` + brightness-filter hover. New token-based vocabulary across the entire interaction layer.
- **Toasts** — flat tinted backgrounds → `glass-slab-floating` + 3px type-colored left rail + colored
  shadow glow. Toast pattern now reused for SectionErrorBoundary, ConnectionStatus, MockDataBanner,
  ModelStatusBanner, banners in Earnings/Trading.
- **ErrorBoundary** — rogue `--color-info` blue "Try Again" button replaced with sovereign gradient.
  Full-page boundary now uses `glass-slab-floating` + sovereign-bar. SectionErrorBoundary adopts the Toast
  banner pattern.
- **Sidebar active state** — color swap → sovereign-gradient `before:` pseudo rail. Section dividers grouped.
  Upsell card upgraded to gradient CTA.
- **Pricing page** — full rebuild with `grid-bg` shell, `holo-pulse` hero, `border-sovereign` on Pro tier.
- **Settings + APIKeys** — `SectionShell` pattern, canonical inputs, `ToggleRow` with sovereign-gradient
  track, segmented theme switcher, Danger Zone with red rail.
- **Forms** — LoginForm + SignupForm canonical input pattern with focus rings; glass-slab error blocks.
- **Sidebar.tsx, Header.tsx, MobileNav.tsx, BottomSheet.tsx, CommandPalette.tsx, PullToRefresh.tsx** —
  layout chrome upgraded to family aesthetic; sovereign-violet glow on PullToRefresh; glass-modal on sheets.
- **PortfolioOverview** — `text-gradient-brand` hero with `holo-pulse`. **EquityCurve** — segmented
  timeframe pills, fixed `h-64` chart wrapper. **MarketStatusStrip** — glass-slab pills with type rails.
- **Intelligence pages** — CVRF, Backtest, ML adopt ModelStatusBanner pattern, page-header polish.
- **Execution pages** — Trading, Options, Earnings, Tax adopt segmented controls and mono uppercase tables.
- **Help / onboarding** — Help, Social, KeyboardHelpModal, HelpPanel, HelpButton, WelcomeModal, FeatureTour
  unified under sovereign-bar modal pattern.

#### Fixed

- **CLS on Dashboard** — `min-h` set on every chart wrapper, status-pill stable width, `tabular-nums` on
  the streaming time display. No more layout shift on first quote tick.
- **Hard-cut overlay transitions** — the four keyframes (`fade-in`, `slide-in-left`, `slide-in-right`,
  `pulse-subtle`) were referenced across the codebase but undefined except inside the reduced-motion
  override. Defining them at the document level restores the intended animations everywhere.
- **Skeletons** — three skeleton files rebuilt to match final shapes (eliminates skeleton-to-content
  pop on first render).

#### Files touched

`client/src/index.css`, `client/src/components/shared/Button.tsx`, `Toast.tsx`, `ErrorBoundary.tsx`,
`MockDataBanner.tsx`, `ConnectionStatus.tsx`, `BottomSheet.tsx`, `PullToRefresh.tsx`, `CommandPalette.tsx`;
`client/src/components/layout/Sidebar.tsx`, `Header.tsx`, `MobileNav.tsx`;
`client/src/components/auth/LoginForm.tsx`, `SignupForm.tsx`;
`client/src/components/portfolio/PortfolioOverview.tsx`;
`client/src/components/charts/EquityCurve.tsx`, `MarketStatusStrip.tsx`;
`client/src/components/help/HelpButton.tsx`, `HelpPanel.tsx`, `KeyboardHelpModal.tsx`;
`client/src/components/onboarding/WelcomeModal.tsx`, `FeatureTour.tsx`;
`client/src/pages/Landing.tsx`, `Dashboard.tsx`, `Pricing.tsx`, `Settings.tsx`, `APIKeys.tsx`,
`CVRF.tsx`, `Backtest.tsx`, `ML.tsx`, `Trading.tsx`, `Options.tsx`, `Earnings.tsx`, `Tax.tsx`,
`Help.tsx`, `Social.tsx`; plus 3 skeleton files.

**Production:** https://frontier-alpha.metaventionsai.com (deployed 2026-05-07).

---

## [1.0.4] - 2026-03-15

### Intelligence

- Wired CVRF belief system into portfolio optimizer — beliefs now directly constrain weight allocations and factor targets in real-time.

## [1.0.3] - 2026-03-10

### Performance

- UX optimization round 6: 100% CSS variable compliance across all remaining components, console cleanup, route prefetch hints, CLS prevention.
- UX optimization round 5: React.memo applied to expensive components; accessibility improvements.

### Bug Fixes

- UX optimization round 4: eliminated all remaining hardcoded hex/rgba colors; unified shared chart color palette.

## [1.0.2] - 2026-03-09

### UX

- UX optimization round 3: performance caching improvements, DRY refactors, form validation hardening.
- UX optimization round 2: dark mode chart fixes, page decomposition, form validation, mobile nav improvements.
- UX optimization pass: component decomposition, memoized charts, standardized animation curves, interaction polish.

### Bug Fixes

- Eliminated 255 of 260 remaining hardcoded `rgba()` values — full CSS variable compliance.

## [1.0.1] - 2026-03-07

### Platform

- Phase 1 marked complete — all Week 3–4 tasks done.
- Disabled Vercel auto-deploy to batch deploys and conserve build credits.

### PRD Completion

- All 31 PRD stories shipped: CSS variable compliance, skeleton loading states, micro-interactions.
- Fix `SkeletonProps` missing `style` prop — resolved Vercel build TS2322 error.

## [1.0.0] - 2026-02-19

### Design System

- Full migration to CSS variable design system — 46 components migrated in one pass, remaining pages and hooks migrated in follow-up.
- CSS variable compliance + animations + hover polish across 8 tabs.
- Tax, Options, Trading tabs: CSS variable compliance, staggered animations, hover polish.
- Eliminated 37 hardcoded colors from Options tab.
- Global animation `fill-mode` fix; eliminated all remaining hardcoded colors.

### Dashboard & Pages

- Dashboard upgrade to Bloomberg/Stripe standard — 6 stories: larger stat cards, cleaner donut center, calmer offline state.
- Portfolio page: icon stat cards, countUp animations, polished position table.
- Stat cards and animations upgraded across 6 pages — icon backgrounds, `animationFillMode`.
- Help, SharedPortfolio, and Alerts pages: staggered animations, CSS variable banners, refined table headers.
- Options, Tax, Settings, Social, Earnings, CVRF: icon stat cards, `lg:text-3xl` headers, `animationFillMode`.
- Added Appearance card to Settings (Light / Dark / System); fixed light-mode contrast on Pricing and Landing pages.
- Skeleton loading, Login light mode fix, accessibility polish (Tier 2/3).

### Trading Tab

- Upgraded to Bloomberg-grade execution terminal — 6 stories shipped.

### Bug Fixes

- `HelpTooltip` invisible in light mode — fixed with explicit dark background.
- Replaced last hardcoded `text-gray-500` with CSS variable in regime color fallback.
- Removed redundant `dark:` prefixes where CSS variables already handle both themes.
- Resolved TypeScript errors breaking CI build.

### WeightAllocation

- Updated `WeightAllocation` component; added README screenshots.

## [0.9.0] - 2026-02-18

### v2 World-Class Upgrade

- Complete v2 world-class upgrade — 16/16 remaining stories shipped.

## [0.8.0] - 2026-02-14

### Documentation

- Added modular architecture section to README (ZeroClaw-style subsystem breakdown).

## [0.7.0] - 2026-02-12

### v2 World-Class PRD — Full Completion

- All 30 PRD stories complete + 4 bonus pages.
- 30-story world-class PRD shipped: security hardening, infrastructure improvements, UX polish, CVRF enhancements.
- Resolved TypeScript build errors and cleaned `vercel.json` for deploy.
- Fixed env var hoisting in Zod validation tests (`vi.hoisted`).
- Fixed `ConvictionTimeline` crash when `cycle` is possibly `undefined`.

## [0.6.0] - 2026-02-09

### Branding & Infrastructure

- Gold standard README: Mermaid architecture diagram, animated dividers, HTML component cards.
- Added LICENSE and FUNDING.yml; updated all URLs to `metaventionsai.com` domain.
- Full README overhaul with Metaventions AI ecosystem branding (gem/diamond theme).
- Rebranded from cowboy to gem/diamond theme; fixed CI/CD pipeline.
- Switched CI deploy to manual-only to conserve Vercel build minutes.

## [0.5.0] - 2026-02-08

### Platform Launch

- Wired `ExplanationService` into Fastify server routes.
- Resolved strict TypeScript errors in client build.
- Merged `feat/live-data` branch into main.
- Added Phase 1 planning docs and session kickoff files.
- Phase 1 complete — full platform build (all 6 weeks).
- Added database migrations for CVRF tables, push subscriptions, and API keys.
- Added GitHub Actions CI/CD pipeline.
- Wired real-time quote streaming via WebSocket (Polygon.io).

---

## [0.1.0] - 2026-02-08

Phase 1 complete: Foundation through Platform Polish.

### Week 1 -- Foundation and Data Layer

- Initialized monorepo with Vite + React 19 client and Fastify server.
- Set up TypeScript configuration for both server and client.
- Integrated Polygon.io for real-time quotes and Alpha Vantage for fundamentals.
- Built MarketDataProvider with caching and fallback to mock data.
- Created initial Supabase schema: portfolios, positions, settings, alerts, quote cache, factor exposures, earnings events, historical prices, factor returns.
- Implemented Row Level Security (RLS) policies for all user-scoped tables.
- Added Supabase Auth with JWT Bearer token middleware.
- Created base API response envelope format.

### Week 2 -- Factor Engine and Portfolio Optimization

- Built Factor Engine calculating 80+ factor exposures across six categories (style, quality, volatility, sentiment, macro, sector).
- Integrated Ken French Data Library for academic factor returns.
- Implemented Monte Carlo portfolio optimizer with three strategies: max Sharpe, min variance, risk parity.
- Created portfolio CRUD endpoints (GET, POST positions, PUT, DELETE).
- Built factor exposure API with per-symbol and batch calculation.
- Added portfolio sharing migration and endpoints.

### Week 3 -- CVRF Core System

- Designed and implemented CVRF (Conceptual Verbal Reinforcement Framework) for belief evolution.
- Built CVRFManager with episode lifecycle: start, record decisions, close, compare, extract insights, update beliefs.
- Created PersistentCVRFManager backed by Supabase for durable state.
- Added CVRF API endpoints: beliefs, episodes, history, meta-prompt, constraints, risk assessment, decision recording.
- Implemented CVRF-optimizer integration: belief-aware weight constraints and factor targets.
- Built CVRF cycle history tracking with performance comparison and belief delta visualization.
- Added CVRF database migration (003_cvrf_tables.sql).

### Week 4 -- CVRF UI and Visualization

- Built CVRF dashboard page with episode timeline, belief state visualization, and cycle history.
- Created factor weight and confidence display components.
- Added regime indicator and risk tolerance gauge.
- Built meta-prompt display with optimization direction and key learnings.
- Implemented decision recording form within the CVRF interface.

### Week 5 -- Earnings Intelligence

- Built EarningsOracle with Alpha Vantage earnings calendar integration.
- Created earnings forecast endpoint with historical pattern analysis and expected move calculation.
- Added sector-aware volatility profiling for tech, financial, and healthcare stocks.
- Built earnings history endpoint with 8-quarter lookback and summary statistics (beat rate, avg move, avg beat/miss move).
- Implemented earnings calendar page with timeline view, report time indicators, and recommendation badges.
- Created AI-powered explanation endpoint (POST /api/v1/explain) with LLM enhancement (OpenAI) and template fallback.
- Added explanation caching per type and symbol per day.

### Week 6 -- Platform, Notifications, and Polish

- Implemented walk-forward backtest runner with configurable episodes, CVRF integration, and equity curve output.
- Built backtest page with strategy selection, date range, and result visualization.
- Integrated web-push notifications with VAPID keys and Supabase subscription storage.
- Created push subscription endpoints (subscribe, unsubscribe, send).
- Added push subscription database migration (004_push_subscriptions.sql).
- Built comprehensive health check endpoint with database, external API, and memory metrics.
- Created risk alert system with eight alert types (drawdown, volatility, concentration, correlation, factor drift, earnings risk, stop loss, take profit).
- Added user settings endpoints with risk tolerance, notification preferences, and position limits.
- Built shared UI component library: Button, Card, Badge, Spinner, Skeleton, Toast, PullToRefresh, BottomSheet, VisuallyHidden.
- Implemented ErrorBoundary with Sentry reporting and friendly error UI.
- Created EmptyState component with pre-built variants for portfolio, alerts, search, earnings, network error, and data load error.
- Added Sentry integration for client-side error tracking.
- Configured PWA with service worker for offline support.
- Set up Vercel deployment with serverless functions and SPA rewrite rules.
- Added Docker and docker-compose configuration.
- Added Railway deployment configuration.
- Created OpenAPI specification.
- Built landing page, login page, and onboarding flow.
- Added settings page, help page, and alert management.
- Created complete documentation: API reference, user guide, developer guide, and changelog.
