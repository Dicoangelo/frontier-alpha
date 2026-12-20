# Frontier Alpha Developer Guide (`v2.0.0`)

Setup, architecture, testing, and deployment workflow for Frontier Alpha (`Fastify 5.11`, `React 19`, `TypeScript 5`, `Vite 7`, `Supabase PostgreSQL`, `BoundaryCore v0.5.0`).

---

## Prerequisites

| Requirement | Version | Purpose |
|---|---|---|
| Node.js | `20+` | Server runtime, serverless target, and build tooling |
| npm | `10+` | Package management |
| Git | `2.x` | Version control |
| Supabase CLI | Latest | Optional local DB and migrations |
| Python | `3.10+` | Optional ML microservice (`ml/`) |

---

## Environment Setup

```bash
# 1. Clone and install root + client dependencies
git clone https://github.com/Dicoangelo/frontier-alpha.git
cd frontier-alpha
npm install && npm run client:install

# 2. Copy env template
cp .env.example .env
```

Key environment variables (all optional for basic local exploration because keyless Yahoo Finance failover and BoundaryCore presets work with zero market-data keys):

```env
# Market data failover chain: Polygon -> Alpaca -> keyless Yahoo Finance -> Alpha Vantage
POLYGON_API_KEY=
ALPHA_VANTAGE_API_KEY=

# Server
PORT=3000
NODE_ENV=development

# Database and Auth (Supabase PostgreSQL + RLS)
SUPABASE_URL=https://your-project.supabase.co
SUPABASE_SERVICE_KEY=
VITE_SUPABASE_URL=https://your-project.supabase.co
VITE_SUPABASE_ANON_KEY=

# ForensicSeal persistent Ed25519 key (base64 PKCS8 DER); ephemeral key generated if unset
SEAL_PRIVATE_KEY=

# Optional services
DEEPSEEK_API_KEY=
OPENAI_API_KEY=
REDIS_URL=
RESEND_API_KEY=
STRIPE_SECRET_KEY=
BILLING_ENABLED=false
VAPID_PUBLIC_KEY=
VAPID_PRIVATE_KEY=
```

> **Note:** On `vercel env add`, always pipe with `printf '%s' "$VALUE"` rather than `echo` to avoid trailing newline corruption.

---

## Local Development

```bash
# Start Fastify API (:3000) and Vite client (:5173) concurrently
npm run dev:all

# Or run separately
npm run dev          # Fastify API with tsx watch
npm run client:dev   # Vite 7 React 19 dev server
```

Verify locally:
- Health check: `http://localhost:3000/api/v1/health`
- Integrations probe: `http://localhost:3000/api/v1/health/integrations`
- BoundaryCore Spectral Radar: `http://localhost:3000/api/v1/boundary/spectral-radar?preset=ai_stack_contagion`
- ForensicSeal key: `http://localhost:3000/api/v1/seal/public-key`
- Client UI: `http://localhost:5173` (public radar at `http://localhost:5173/boundary`)

---

## Project Layout

Synced with [`schemas/arch.json`](../schemas/arch.json) (`v2.0.0`):

```
frontier-alpha/
|-- api/                      # 4 Vercel serverless TS files (api/fastify.ts catch-all)
|-- client/                   # React 19 + Vite 7 + Tailwind CSS 4 SPA
|   `-- src/
|       |-- App.tsx           # Route declarations (29 static, incl. public /boundary and /radar)
|       |-- index.css         # Black Amethyst Obsidian & Quartz Light tokens
|       |-- api/              # 10 typed API modules
|       |-- components/       # 123 non-test .tsx components
|       |-- hooks/            # 17 hooks (incl. factorDeltas.helpers)
|       |-- pages/            # 25 page components
|       `-- stores/           # 6 Zustand stores
|-- docs/                     # API, developer, user, protocol docs
|   `-- archive/              # 15 archived Phase 1 & session kickoff docs + MANIFEST.md
|-- ml/                       # Optional Python FastAPI ML engine
|-- schemas/
|   `-- arch.json             # Machine-checked architecture fingerprint
|-- scripts/
|   `-- arch-scanner.mjs      # Generates and verifies schemas/arch.json
|-- src/                      # Fastify 5.11 backend (156 TS files: 148 src + 8 tests)
|   |-- app.ts                # buildApp() single source of truth
|   |-- index.ts              # Standalone server entrypoint
|   |-- cvrf/                 # CVRF loop, BurstinessRegime, FalsificationGate,
|   |                         # PolytopeOracle, PolytopeShadowLogger,
|   |                         # SilentCollapseTomography, ThymusPreMortem
|   |-- data/                 # MarketDataProvider (keyless Yahoo failover), CacheWarmer
|   |-- factors/              # 76-factor engine
|   |-- forensics/            # ForensicSeal (Ed25519), ForensicChain, ProvenanceDag
|   |-- middleware/           # auth, publicRateLimit, subscriptionGate
|   |-- routes/               # 34 Fastify route modules (134 static / 136 live)
|   `-- services/             # spectralRadar.ts (BoundaryCore v0.5.0), PortfolioService, etc.
|-- supabase/migrations/      # 18 tracked SQL migrations
`-- tests/                    # 72 server test files (plus 8 in-source under src/)
```

---

## Testing, Typecheck, Lint, & Architecture Drift

```bash
# Server + client tests (Vitest 4 + MSW 2 + Testing Library)
npm run test:unit          # Server suite (79 default files, 1,152 tests)
npm run client:test        # Client suite (34 files, 314 tests)
npm run test:all           # Both suites
npm run test:coverage      # Coverage report

# End-to-end & visual regression (Playwright)
npm run test:e2e:full

# Static checks
npm run typecheck          # tsc --noEmit (server)
npm run lint               # ESLint on src/
cd client && npm run lint && npm run typecheck

# Architecture fingerprint check (CI gate: fails on > 5% numeric drift)
npm run arch:check         # Verify schemas/arch.json against HEAD
npm run arch:scan          # Regenerate schemas/arch.json after structural edits
```

MSW intercepts Yahoo Finance and external market-data hosts during tests so CI never hits live upstream providers.

---

## Database Migrations (`18` SQL Files)

Tracked under `supabase/migrations/` from `001_initial_schema.sql` through `20260730_portfolio_shares.sql` (including paper trading, RLS public read, forensic events, insight ledger, and provenance DAG nodes).

```bash
npm run db:migrate   # Push migrations via Supabase CLI
npm run db:reset     # Destructive local reset
```

Always enable Row Level Security on user-scoped tables with policies for `auth.uid()` and service-role access. Run `GET /api/v1/health/integrations` and inspect the `databaseSchema` probe to verify live column drift.

---

## Deployment

### Primary: Vercel (SPA + Serverless Fastify)
- `api/fastify.ts` delegates every API route to `src/app.ts::buildApp()`.
- Static SPA outputs to `client/dist` via Vite 7.
- Client uses `VITE_API_URL=''` for same-origin API calls; quote polling is active on serverless (`SSE_ENABLED = false`).
- `vercel.json` excludes `index.html` from immutable CDN caching so deploys propagate cleanly.

### Optional: Standalone Fastify / Docker / Railway
- `src/index.ts` boots standalone Fastify 5.11 with `@fastify/websocket` for persistent quote streaming.
- Run with `docker compose up --build` or deploy via `railway.toml` / `render.yaml`.

---

## Key Architectural Decisions

1. **Single `buildApp()` Factory**: Both Vercel serverless and standalone Node runtimes execute the same 34 route modules with zero duplicated handlers.
2. **Keyless Yahoo Finance Failover**: Positioned after Polygon/Alpaca and before Alpha Vantage with a dedicated circuit breaker so quotes and daily bars keep working without paid API subscriptions.
3. **Pure-TS Spectral & Tomography Engines**: `spectralRadar.ts`, `SilentCollapseTomography.ts`, `PolytopeOracle.ts`, `PolytopeShadowLogger.ts`, and `ThymusPreMortem.ts` carry zero native dependencies, so they run identically inside Vercel Node serverless and local Vitest.
4. **Honest Cryptographic Receipts**: `ForensicSeal` signs canonicalized JSON SHA-256 digests with Ed25519 (reserving `ML-DSA-65`) and explicitly declares `paperTradingOnly: true`, `provesByteCommitmentOnly: true`, `proves_factual_truth: false`, and `proves_no_data_exfiltration: false`.
5. **Machine-Checked Docs**: `npm run arch:check` prevents route, page, component, store, hook, and migration counts from silently drifting out of sync with `schemas/arch.json`.
