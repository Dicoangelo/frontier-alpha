<img src="https://capsule-render.vercel.app/api?type=waving&height=280&color=0:05070D,50:7B2CFF,100:22D3EE&text=FRONTIER%20ALPHA&fontSize=60&fontColor=ffffff&animation=fadeIn&fontAlignY=38&desc=Cognitive%20Factor%20Intelligence%20%26%20BoundaryCore%20v0.8.1&descSize=18&descAlignY=58&descAlign=50" width="100%" alt="Frontier Alpha v2.1.0 Black Amethyst Banner"/>

<div align="center">

<img src="https://readme-typing-svg.demolab.com?font=JetBrains+Mono&weight=600&size=18&duration=3200&pause=1000&color=22D3EE&center=true&vCenter=true&multiline=false&repeat=true&width=760&height=36&lines=76+Quantitative+Factors+%7C+CVRF+Episodic+Beliefs+%7C+BoundaryCore+v0.8.1;IRMV+Allocator+%7C+Martingale-CEGAR+SupFDR+%7C+Ed25519+ForensicSeal" alt="Frontier Alpha capabilities"/>

<br/>

[![Version 2.1.0](https://img.shields.io/badge/Version-2.1.0-7B2CFF?style=for-the-badge&labelColor=05070D)](CHANGELOG.md)
[![Fastify 5.11](https://img.shields.io/badge/Fastify-5.11-22D3EE?style=for-the-badge&logo=fastify&logoColor=white&labelColor=05070D)](package.json)
[![React 19](https://img.shields.io/badge/React-19-22D3EE?style=for-the-badge&logo=react&logoColor=white&labelColor=05070D)](client/package.json)
[![TypeScript 5](https://img.shields.io/badge/TypeScript-5-7B2CFF?style=for-the-badge&logo=typescript&logoColor=white&labelColor=05070D)](tsconfig.json)
[![Vite 7](https://img.shields.io/badge/Vite-7-7B2CFF?style=for-the-badge&logo=vite&logoColor=white&labelColor=05070D)](client/vite.config.ts)
[![Supabase PostgreSQL](https://img.shields.io/badge/Supabase-PostgreSQL-22D3EE?style=for-the-badge&logo=supabase&logoColor=white&labelColor=05070D)](supabase/migrations)

<br/>

[![Endpoints 148](https://img.shields.io/badge/Endpoints-148-7B2CFF?style=for-the-badge&labelColor=05070D)](docs/API.md)
[![Vitest Tests 1505](https://img.shields.io/badge/Vitest_Tests-1%2C505-22D3EE?style=for-the-badge&labelColor=05070D)](tests)
[![BoundaryCore v0.8.1](https://img.shields.io/badge/BoundaryCore-v0.8.1-7B2CFF?style=for-the-badge&labelColor=05070D)](https://frontier-alpha.metaventionsai.com/boundary)
[![Ed25519 + ML-DSA-65](https://img.shields.io/badge/ForensicSeal-Ed25519_%2B_ML--DSA--65-22D3EE?style=for-the-badge&labelColor=05070D)](src/forensics/ForensicSeal.ts)
[![Paper Trading](https://img.shields.io/badge/Mode-Paper_Trading_Only-7B2CFF?style=for-the-badge&labelColor=05070D)](https://frontier-alpha.metaventionsai.com/)
[![License MIT](https://img.shields.io/badge/License-MIT-22D3EE?style=for-the-badge&labelColor=05070D)](LICENSE)

<br/>

**Explainable quantitative portfolio intelligence paired with the Metaventions BoundaryCore spectral crowding, tomography, and Ed25519 receipt engine.**

[Live Dashboard](https://frontier-alpha.metaventionsai.com/) | [BoundaryCore Radar](https://frontier-alpha.metaventionsai.com/boundary) | [API Reference](docs/API.md) | [Architecture](ARCHITECTURE.md) | [Changelog](CHANGELOG.md)

</div>

---

> **Analytical & Paper-Trading Scope:** Frontier Alpha runs paper trading and read-only analytical telemetry (`paperTradingOnly: true`, `dryRun: true`). Cryptographic `ForensicSeal` receipts use Ed25519 today (with `ML-DSA-65` reserved as the crypto-agile post-quantum slot) and prove canonical byte commitment only (`provesByteCommitmentOnly: true`, `proves_factual_truth: false`, `proves_no_data_exfiltration: false`). They do not certify factual truth, trading alpha, or absence of data exfiltration.

## Platform Overview

Frontier Alpha combines three independently verifiable layers in a single TypeScript codebase (`176` server TS files, `34` route modules, `148` endpoints, `25` client pages, `123` components, `18` Supabase migrations, `1,200` server Vitest tests, and `305` client Vitest tests = `1,505` total):

1. **Cognitive Factor Intelligence (76+ Factors)**
   - **Factor Engine (`src/factors/FactorEngine.ts`)**: `76` quantitative factor definitions across 6 canonical categories (`style`, `volatility`, `quality`, `sentiment`, `macro`, `sector`), extending Fama-French 5 with technical, valuation, growth, liquidity, earnings, and GICS sector exposures.
   - **Walk-Forward Backtesting & Monte Carlo Optimizer**: Max Sharpe, min variance, and risk parity optimization with episode-level walk-forward replay (`src/backtest/`, `src/optimizer/`).
   - **Multi-Provider Market Data Failover**: Polygon.io -> Alpaca -> **keyless Yahoo Finance** (`/v8/finance/chart` with dedicated circuit breaker) -> Alpha Vantage (`src/data/MarketDataProvider.ts`).
   - **Full Retail Quant Surface**: Earnings Oracle, Options Greeks & IV surface, Tax-Loss Harvesting & wash-sale detection, SEC EDGAR filing monitor, Risk Alerts, AI Explanations (DeepSeek primary, OpenAI fallback, zero-key template mode), and Stripe billing (`Pro` / `Enterprise`).

2. **CVRF (Conceptual Verbal Reinforcement for Finance)**
   - **Episodic Belief Loop (`src/cvrf/`)**: Extracts investment beliefs from portfolio episodes, tracks conviction, persists state in Supabase (`PersistentCVRFManager`), and feeds belief weights directly into optimization and backtests.
   - **Dead-Salmon BH-FDR Gate + Crowding Quarantine (`R0 = 0`)**: Benjamini-Hochberg false-discovery gating with permutation decoys, score centering, and pairwise correlation quarantine (`src/cvrf/FalsificationGate.ts`).
   - **Phase 2B BurstinessRegime (`src/cvrf/BurstinessRegime.ts`)**: Causal multiscale HAR-RV volatility and Kim-Jo (`B_n`) shock-burstiness regime switching calibrated on train-only `q90` thresholds over the 9-position Chokepoint Barbell universe.

3. **Metaventions BoundaryCore `v0.8.1` & `v2.1.0` Allocation Engine**
   - **Cross-Family Spectral Contagion & Factor Crowding Radar** (`GET`/`POST /api/v1/boundary/spectral-radar`): Pure-TypeScript Jacobi symmetric eigensolver with zero native dependencies, Roy-Vetterli effective rank (`eRank`), Marchenko-Pastur upper bulk edge excursion (`lambda_1 / lambda_+`), cross-family subspace alignment (`C_spec`), RMS Spread Illusion detection, and Unified Rank-per-Dollar leave-one-out pruning (`src/services/spectralRadar.ts`).
   - **Silent Collapse Tomography `v3.0`** (`GET`/`POST /api/v1/boundary/tomography`, legacy alias `/api/v1/darwin/tomography`): Five-sensor decision-plane verification covering `SVDCollapseSensor`, `ConstraintRankAuditor`, `AnchorDriftGuard`, `CompactionLivelockGuard` (`MAST-4`), and `MissionFileGate`, emitting canonical `resource_sink_span` digests (`src/cvrf/SilentCollapseTomography.ts`).
   - **POLYTOPE-ORACLE Live L2 Executable-Depth Shadow Ledger v2 & Ontario CSA/CIRO 91-307 Paper Rails** (`GET /api/v1/darwin/shadow-ledger`, `POST /api/v1/darwin/shadow-ledger/scan`, `OntarioMarketAdapter.ts`): Strictly read-only Polymarket and Kalshi CLOB microstructure auditor (`$0` risked, `0` orders placed) plus Ontario CSA/CIRO 91-307 paper-rail guardrails normalizing venue book sort order, exact quadratic taker fee curves, binary duality asks, and cross-venue wording basis traps (`src/cvrf/PolytopeShadowLogger.ts`, `src/cvrf/OntarioMarketAdapter.ts`).
   - **DARWIN-THYMUS PreMortem Gate** (`POST /api/v1/darwin/premortem`): Closed-API log-odds immune commit score with structural epitope routing (`k_struct`) and Metamorphic CEP verifier-fairness checks (`src/cvrf/ThymusPreMortem.ts`).
   - **Ed25519 `ForensicSeal` Receipts** (`GET /api/v1/seal/public-key`, `POST /api/v1/seal/verify`): Stateless, canonicalized SHA-256 subject commitment signed with Ed25519 (`ML-DSA-65` reserved slot) across backtests, insights, forecasts, premortems, tomography verdicts, shadow snapshots, and spectral radar snapshots (`src/forensics/ForensicSeal.ts`).

---

## Live Production URLs & Public Routes

| Surface | URL | Auth | Notes |
|---|---|---|---|
| **Dashboard + Paper Demo** | [`https://frontier-alpha.metaventionsai.com/`](https://frontier-alpha.metaventionsai.com/) | Public demo / Auth | React 19 SPA with same-origin Fastify REST via `api/fastify.ts` |
| **BoundaryCore Spectral Radar** | [`https://frontier-alpha.metaventionsai.com/boundary`](https://frontier-alpha.metaventionsai.com/boundary) | Public | Interactive Spectral Radar, Tomography `v3.0`, POLYTOPE-ORACLE, and CVRF control plane |
| **Landing Page** | [`https://frontier-alpha.metaventionsai.com/landing`](https://frontier-alpha.metaventionsai.com/landing) | Public | Platform overview, live radar preview, and seal verification |
| **Spectral Radar API** | `GET / POST /api/v1/boundary/spectral-radar` | Public | Rate-limited; presets: `ai_stack_contagion`, `orthogonal_balanced`, `rank1_collapse` |
| **Tomography API** | `GET / POST /api/v1/boundary/tomography` | Public | Alias of `/api/v1/darwin/tomography` |
| **ForensicSeal Public Key** | `GET /api/v1/seal/public-key` | Public | Returns SPKI DER base64 Ed25519 key, `pqcReservedAlg: "ML-DSA-65"`, and scope flags |
| **ForensicSeal Verifier** | `POST /api/v1/seal/verify` | Public | Stateless signature and canonical subject-hash verification |

---

## Live Cryptographic Verification (`curl`)

Fetch a live BoundaryCore Spectral Radar snapshot and verify its Ed25519 receipt and canonical payload hash directly against the server:

```bash
# 1. Inspect the server verification key and explicit scope guarantees
curl -s https://frontier-alpha.metaventionsai.com/api/v1/seal/public-key | jq .

# 2. Fetch a Spectral Radar snapshot and verify both signature and subject hash
curl -s "https://frontier-alpha.metaventionsai.com/api/v1/boundary/spectral-radar?preset=ai_stack_contagion" \
  | jq '{receipt: .data.seal, subject: (.data | del(.seal))}' \
  | curl -s -X POST https://frontier-alpha.metaventionsai.com/api/v1/seal/verify \
      -H "Content-Type: application/json" \
      -d @- | jq .
```

The response reports `valid: true`, `signedByThisServer: true` (when signed by the active persistent key), `pqcReservedAlg: "ML-DSA-65"`, and explicit `scope_and_non_leakage` flags (`paper_trading_only: true`, `proves_byte_commitment_only: true`, `proves_factual_truth: false`, `proves_no_data_exfiltration: false`).

---

## System Architecture

```mermaid
flowchart TB
    subgraph PLATFORM["Frontier Alpha v2.1.0 Platform"]
        direction TB

        subgraph CLIENT["Interface Layer (React 19 + Vite 7 + Tailwind 4)"]
            direction LR
            DASH["Dashboard and Portfolio\n(25 Pages, 123 Components)"]
            BOUNDARY_UI["BoundaryCore /boundary\n(Spectral Radar, Tomography)"]
            CVRF_UI["CVRF Control Center\n(Episodes, Beliefs, FDR)"]
            THEME["Black Amethyst Obsidian\nand Quartz Light Tokens"]
        end

        subgraph SERVER["API Layer (Fastify 5.11 + Node 20)"]
            direction LR
            ROUTES["34 Route Modules\n(148 API Endpoints)"]
            FACTOR_ENG["Factor Engine\n(76 Quantitative Factors)"]
            EXPLAIN["Cognitive Explainer\n(DeepSeek / OpenAI / Template)"]
        end

        subgraph IMMUNE["CVRF and BoundaryCore v0.8.1"]
            direction LR
            SPECTRAL["Spectral Contagion Radar\n(Jacobi, eRank, MP, C_spec)"]
            TOMO["Silent Collapse Tomography\n(5-Sensor Decision Plane)"]
            POLY["POLYTOPE-ORACLE\n(Live L2 Shadow Ledger)"]
            FDR["Dead-Salmon BH-FDR\n(Crowding Quarantine R0=0)"]
            SEAL["ForensicSeal\n(Ed25519 + ML-DSA-65 Slot)"]
        end

        subgraph DATA["Persistence and Market Data"]
            direction LR
            SUPA[("Supabase PostgreSQL\n(18 Migrations + RLS)")]
            PROVIDERS["Failover Chain:\nPolygon -> Alpaca ->\nYahoo Finance -> Alpha Vantage"]
            VENUES["Read-Only CLOB Venues:\nPolymarket and Kalshi"]
        end
    end

    USER(("Investor / Auditor"))
    USER -->|"HTTPS / PWA"| DASH
    USER -->|"Public /boundary"| BOUNDARY_UI
    DASH --> ROUTES
    BOUNDARY_UI --> ROUTES
    CVRF_UI --> ROUTES
    ROUTES --> FACTOR_ENG
    ROUTES --> EXPLAIN
    ROUTES --> SPECTRAL
    ROUTES --> TOMO
    ROUTES --> POLY
    ROUTES --> FDR
    SPECTRAL --> SEAL
    TOMO --> SEAL
    POLY --> SEAL
    FACTOR_ENG --> PROVIDERS
    POLY --> VENUES
    ROUTES --> SUPA

    style PLATFORM fill:#05070D,stroke:#7B2CFF,stroke-width:2px,color:#E6EDF5
    style CLIENT fill:#0F1219,stroke:#22D3EE,stroke-width:1px,color:#E6EDF5
    style SERVER fill:#0F1219,stroke:#7B2CFF,stroke-width:1px,color:#E6EDF5
    style IMMUNE fill:#0F1219,stroke:#22D3EE,stroke-width:1px,color:#E6EDF5
    style DATA fill:#0F1219,stroke:#7B2CFF,stroke-width:1px,color:#E6EDF5
    style USER fill:#22D3EE,stroke:#05070D,stroke-width:2px,color:#05070D
```

---

## Codebase Snapshot (`schemas/arch.json`)

| Metric | Value | Source |
|---|---|---|
| Package version | `2.1.0` | `package.json`, `client/package.json` |
| Server TypeScript files | `176` (`159` non-test + `17` in-source tests) | `schemas/arch.json` |
| Fastify route modules | `34` | `src/routes/*.ts` |
| API endpoints | `148` endpoints | `schemas/arch.json`, `src/routes/*.ts` |
| Vercel serverless entry files | `4` (`api/fastify.ts`, `api/openapi.ts`, `api/docs.ts`, `api/edge/quotes.ts`) | `api/` |
| Supabase SQL migrations | `18` | `supabase/migrations/` |
| Health integration probes | `15` | `src/routes/health.ts` |
| Client pages / routes | `25` pages / `29` static `<Route>` declarations (incl. public `/boundary` and `/radar`) | `client/src/pages/`, `client/src/App.tsx` |
| Client components | `123` non-test `.tsx` components | `client/src/components/` |
| Zustand stores / hooks / API modules | `6` stores / `17` hooks / `10` API modules | `client/src/` |
| Server Vitest suite | `75` test files + `17` in-source test files (`1,200` tests) | `schemas/arch.json`, `vitest.config.ts` |
| Client Vitest suite | `34` test files (`305` tests) | `client/src/` |

Run `npm run arch:check` to verify structural metrics against `schemas/arch.json`.

---

## Visual Preview

<div align="center">
<table>
<tr>
<td width="50%" align="center">
<img src="screenshots/v133-01-landing-hero.png" width="100%" alt="Frontier Alpha desktop hero preview"/>
<br/><sub><b>Landing Hero (Historical Capture)</b><br/>Sovereign spectrum layout with factor radar</sub>
</td>
<td width="50%" align="center">
<img src="screenshots/v133-03-pricing.png" width="100%" alt="Frontier Alpha pricing preview"/>
<br/><sub><b>Pricing Tiers</b><br/>Free, Pro, and Enterprise via Stripe</sub>
</td>
</tr>
</table>
</div>

---

## Quick Start

```bash
# 1. Clone and install root + client dependencies
git clone https://github.com/Dicoangelo/frontier-alpha.git
cd frontier-alpha
npm install && npm run client:install

# 2. Configure environment (optional; keyless Yahoo Finance failover and presets work out of the box)
cp .env.example .env

# 3. Start API (port 3000) and Vite client (port 5173) concurrently
npm run dev:all
```

### Common Commands

```bash
npm run dev:all         # Fastify API (:3000) + Vite client (:5173)
npm run typecheck       # Server TypeScript check (tsc --noEmit)
npm run build           # Build server + client bundle
npm run test:unit       # Run server Vitest unit tests
npm run client:test     # Run client Vitest tests
npm run test:all        # Run both server and client test suites
npm run lint            # ESLint on src/
npm run arch:scan       # Regenerate schemas/arch.json
npm run arch:check      # Verify schemas/arch.json drift (< 5%)
npm run db:migrate      # Push Supabase SQL migrations
```

---

## Metaventions AI Ecosystem

| Surface | URL / Repository | Role |
|---|---|---|
| **Metaventions AI** | [`www.metaventionsai.com`](https://www.metaventionsai.com) | Company home and applied research index |
| **Command HQ** | [`hq.metaventionsai.com`](https://hq.metaventionsai.com) | Live operational console across ecosystem engines |
| **Zero-Upload Browser Auditor** | [`hq.metaventionsai.com/audit`](https://hq.metaventionsai.com/audit) | Client-side receipt and spectral audit tool with zero server upload |
| **Horizon** | [`horizon.metaventionsai.com`](https://horizon.metaventionsai.com) | Research radar and long-horizon intelligence workspace |
| **Darwin Immune Console** | [`darwin.metaventionsai.com`](https://darwin.metaventionsai.com) | Live chokepoint barbell and regime monitoring interface |
| **meta-vengine** | [`Dicoangelo/meta-vengine`](https://github.com/Dicoangelo/meta-vengine) | `mlock-lease v0.3.1` memory-locking proxy and repo firewall |
| **darwin-immune-compiler** | [`Dicoangelo/darwin-immune-compiler`](https://github.com/Dicoangelo/darwin-immune-compiler) | `BoundaryCore v0.8.1` spectral crowding and immune verification compiler (`10.5281/zenodo.25546561`) |
| **harness-index** | [`index.metaventionsai.com`](https://index.metaventionsai.com) | Ed25519-signed agent harness index (`v0.3.1`, 78 specs, 414 edges, `10.5281/zenodo.25546563`) |

---

## Documentation

| Document | Purpose |
|---|---|
| [ARCHITECTURE.md](ARCHITECTURE.md) | Verified technical architecture, route table, auth lifecycle, and migrations |
| [DESIGN-SYSTEM.md](DESIGN-SYSTEM.md) | Black Amethyst Obsidian and Quartz Light CSS tokens, WCAG contrast notes, and component patterns |
| [ROADMAP.md](ROADMAP.md) | Completed milestones through `v2.1.0` and forward engineering queue |
| [CHANGELOG.md](CHANGELOG.md) | Full release history through `v2.1.0` |
| [docs/API.md](docs/API.md) | Complete REST, WebSocket, BoundaryCore, Darwin, and ForensicSeal endpoint reference |
| [docs/DEVELOPER.md](docs/DEVELOPER.md) | Local development, testing, migrations, and deployment workflow |
| [docs/USER_GUIDE.md](docs/USER_GUIDE.md) | End-user guide covering factors, CVRF, BoundaryCore, and PWA install |
| [docs/PROTOCOL.md](docs/PROTOCOL.md) | Original discovery and innovation protocol |
| [docs/archive/MANIFEST.md](docs/archive/MANIFEST.md) | Index of 15 historical Phase 1 and session kickoff docs moved out of root |

---

## Tech Stack

| Layer | Technology |
|---|---|
| **Frontend** | React 19.2, Vite 7.2, TypeScript 5.9, Tailwind CSS 4.1, Zustand 5, TanStack Query 5, Recharts 3.7, D3 7.9 |
| **Backend** | Node.js 20, Fastify 5.11, TypeScript 5.3, Zod 3.22, Pino 10.3 |
| **Database & Auth** | Supabase PostgreSQL with Row Level Security (18 migrations), `rate_limit_check` RPC |
| **Market Data** | Polygon.io -> Alpaca -> keyless Yahoo Finance -> Alpha Vantage + Ken French Library |
| **Prediction Markets** | Read-only Polymarket CLOB and Kalshi public APIs (POLYTOPE-ORACLE shadow ledger) |
| **Cryptography** | Node `crypto` Ed25519 `ForensicSeal` + canonical SHA-256 (`ML-DSA-65` reserved slot) |
| **AI & Billing** | DeepSeek (primary) / OpenAI (fallback) / template mode, Stripe (`Pro` / `Enterprise`), Resend email |
| **Testing & CI** | Vitest 4, Testing Library, MSW 2, Playwright, ESLint, `arch-scanner.mjs` |
| **Deployment** | Vercel (SPA + serverless Fastify via `api/fastify.ts`), Docker, optional Python ML engine |

## License

MIT License. See [LICENSE](LICENSE). Built by [Dico Angelo](https://github.com/Dicoangelo) at [Metaventions AI](https://www.metaventionsai.com).

<img src="https://capsule-render.vercel.app/api?type=waving&height=110&color=0:05070D,50:7B2CFF,100:22D3EE&section=footer" width="100%" alt="Frontier Alpha Footer"/>
