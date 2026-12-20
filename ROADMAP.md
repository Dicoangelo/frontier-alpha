# Frontier Alpha Roadmap

Living document tracking completed milestones through `v2.0.0` (December 2026) and the forward engineering queue. Updated alongside [`CHANGELOG.md`](CHANGELOG.md) on every release.

---

## Completed Milestones (Through `v2.0.0`)

| Date | Version | Headline |
|---|---|---|
| 2026-12-19 | `2.0.0` | **BoundaryCore `v0.5.0` & All-Time Overhaul**: Cross-Family Spectral Contagion & Factor Crowding Radar (`#97`), POLYTOPE-ORACLE live L2 executable-depth shadow ledger (`#96`), `/api/v1/boundary/tomography` alias and `ML-DSA-65`/scope seal metadata (`#95`), Silent Collapse Tomography `v3.0` (`#94`), POLYTOPE-ORACLE & DARWIN-THYMUS PreMortem APIs (`#92`), Phase 2B BurstinessRegime & `DarwinImmunePanel` UX (`#88`, `#89`, `#90`), Dead-Salmon BH-FDR + Crowding Quarantine `R0 = 0` (`#87`), public `/boundary` route, Black Amethyst UI overhaul, root doc archive (`docs/archive/`), and complete `v2.0.0` doc sync |
| 2026-09-06 | `1.15.0` | Make-it-work wave: `ensurePortfolio()` auto-provisioning, unified `usePortfolio` query shape, `aggregateFactors` envelope unwrap, keyless Yahoo Finance failover, honest `useFeedStatus` pill (`Live` / `Delayed` / `Offline`), nightly E2E API bootstrap |
| 2026-07-30 | `1.14.0` | Silent-failure sweep: provider entitlement classification (`PROVIDER_NOT_ENTITLED`), column-drift DB schema probe (`databaseSchema`), 13 runtime fixes |
| 2026-06-16 | `1.13.0` | Factors drill-down explainer (contribution, avg exposure, significance, holdings) |
| 2026-06-15 | `1.12.0` | Backtest preview empty state ghosting metric tiles and equity curve |
| 2026-06-15 | `1.11.0` | Factors Signal Contribution Waterfall |
| 2026-06-15 | `1.10.0` | Tax page live `/api/v1/tax/*` hydration seam (`taxRowMapper`, `loadTrackerFromDb`) |
| 2026-06-11 | `1.9.0-1.9.3` | Deep trust wave: Ed25519 `ForensicSeal`, multi-method consensus, CVRF two-phase episode retrieval, persistent seal key |
| 2026-06-11 | `1.8.0-1.8.1` | Saliency wave: temporal window attribution engine and Signal Timing card |
| 2026-06-11 | `1.7.0` | Lineage wave: provenance DAG, Decision Lineage explorer, `?demo=true` share link |
| 2026-06-10 | `1.6.0` | Trust wave: append-only forensic hash chain, trade audit, quota classification |
| 2026-06-10 | `1.5.0` | Intelligence wave: substrate routing, temporal anchors, insight ledger, real health probes |
| 2026-05-08 | `1.2.0-1.3.7` | Two-tier deploy, Stripe billing, SimulatedBroker paper trading, Connect Alpaca (AES-256-GCM), `arch-scanner.mjs` fingerprint, composite cache warmer |
| 2026-05-07 | `1.1.0` | Metaventions AI design system baseline (glass-slab surfaces, sovereign spectrum gradient, motion grammar) |

---

## Active Forward Roadmap (`v2.1.x` and Beyond)

### 1. Update 3: `APEX` & External-Oracle Paired Receipts
- Anchor `ForensicSeal` commitments to external timestamping / transparency logs so receipts carry third-party time-ordering proofs in addition to canonical byte commitment.
- Extend `POST /api/v1/boundary/spectral-radar` and `/api/v1/darwin/shadow-ledger` with paired pre-trade and post-window realization receipts (still strictly paper-trading until explicitly promoted).
- Emit machine-verifiable bundle exports consumable directly by [`hq.metaventionsai.com/audit`](https://hq.metaventionsai.com/audit) (zero-upload browser auditor).

### 2. Post-Quantum `ML-DSA-65` Signing Activation
- Current receipts reserve `pqcReservedAlg: "ML-DSA-65"` while signing with Ed25519 via Node `crypto`.
- Add dual-signature (`Ed25519 + ML-DSA-65`) issuance and verification behind a feature flag once Node/FIPS-204 runtime primitives stabilize across Vercel serverless Node targets.
- Keep Ed25519 verification backwards-compatible for all previously issued receipts.

### 3. Multi-Broker Paper-to-Live Adapters
- Build cleanly separated adapter contracts behind `src/trading/BrokerAdapter.ts` supporting read-only market-data verification, paper simulation, and opt-in live execution (requiring explicit per-account Mission Contract caps from `SilentCollapseTomography`).
- Expand beyond `SimulatedBroker` and encrypted `AlpacaAdapter` to additional retail-accessible API brokers with unified dry-run preview receipts.

### 4. Market Data & Operator Backlog
- Keep keyless Yahoo Finance failover as the zero-cost baseline while evaluating paid tick/options feeds only when active multi-user traffic triggers the thresholds below.
- Apply and verify any pending Supabase column migrations via `GET /api/v1/health/integrations` (`databaseSchema` probe).
- Complete credential rotation workflow documented in [`docs/CREDENTIAL-ROTATION-2026-08.md`](docs/CREDENTIAL-ROTATION-2026-08.md).

### 5. Product & UX Follow-Ons
- Per-holding attribution breakdown inside the Factors waterfall once `/portfolio/factors` exposes symbol-level weights consistently.
- Ghosted result skeleton during active backtest execution (`isPending`).
- Seeded open tax lots for the demo account so Harvest and Wash-Sales tabs show live rows.
- Mobile portfolio swipe actions and personalized dashboard layouts (deferred until sustained multi-user adoption).

---

## Infrastructure Spend Triggers

| Trigger | Cost | Status |
|---|---|---|
| **Paid market-data feed** (Polygon/Massive Starter or equivalent) when active multi-user load exceeds keyless Yahoo Finance + Alpha Vantage budgets or options chains become load-bearing | ~$29/mo+ | Deferred (keyless Yahoo Finance failover active since `v1.15.0`) |
| **Supabase free -> Pro** when row counts exceed free tier or PITR/storage becomes required | $25/mo | Not triggered |
| **Vercel Hobby -> Pro** when bandwidth exceeds 100GB or multiple human collaborators require preview access | $20/mo | Not triggered |
| **Dedicated Redis / Upstash** when Supabase `rate_limit_check` RPC p99 exceeds 50ms or sustained traffic exceeds 100 req/s | TBD | Not triggered |
