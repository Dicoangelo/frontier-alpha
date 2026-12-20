# Frontier Alpha User Guide (`v2.0.0`)

Guide to using the Frontier Alpha Cognitive Factor Intelligence Platform and the public Metaventions BoundaryCore `v0.5.0` control plane.

> **Paper-Trading Notice:** Frontier Alpha operates in paper-trading and analytical telemetry mode (`paperTradingOnly: true`, `dryRun: true`). No live brokerage orders are placed by default, and cryptographic receipts attest to canonical byte commitment only.

---

## Table of Contents

1. [Getting Started & Public Routes](#getting-started--public-routes)
2. [Dashboard Overview](#dashboard-overview)
3. [Portfolio Management & Optimization](#portfolio-management--optimization)
4. [Factor Analysis (76+ Factors)](#factor-analysis-76-factors)
5. [CVRF Beliefs & Dead-Salmon Falsification](#cvrf-beliefs--dead-salmon-falsification)
6. [BoundaryCore v0.5.0 & Public `/boundary` Console](#boundarycore-v050--public-boundary-console)
7. [Earnings, Options, Tax, & Alerts](#earnings-options-tax--alerts)
8. [AI Explanations & Receipt Verification](#ai-explanations--receipt-verification)
9. [PWA Installation](#pwa-installation)

---

## Getting Started & Public Routes

You can explore Frontier Alpha without creating an account:
- **Public Landing (`/landing`)**: Overview of the platform with a live BoundaryCore Spectral Radar preview and Ed25519 seal verification button.
- **Public BoundaryCore Console (`/boundary`)**: Direct, login-free access to Spectral Contagion Radar, Silent Collapse Tomography `v3.0`, POLYTOPE-ORACLE shadow ledger, and BurstinessRegime controls.
- **Paper Demo Dashboard (`/`)**: Explore sample analytics immediately, or sign up via Supabase Auth to provision your own `$100,000` paper-trading portfolio automatically on first visit.

---

## Dashboard Overview

- **Portfolio Summary**: Total value, daily change, cash balance, and allocation breakdown. Signed-in accounts always see their true portfolio state (never demo fallback data on errors).
- **Feed Status Pill**: Shared honest indicator across the header and market strip: `Live` (open WebSocket push), `Delayed` (REST polling with keyless Yahoo Finance failover), `Idle` (no positions), or `Offline`.
- **Factor Exposure Overview**: Aggregated factor tilts across your holdings with exposure-unit deltas.
- **Risk Alerts & Earnings Widget**: Active risk breaches and upcoming earnings windows for your symbols.
- **Theme Toggle**: Switch between **Black Amethyst Obsidian** (default dark mode), **Quartz Light**, or system preference.

---

## Portfolio Management & Optimization

- **Positions**: Add, edit, or remove positions manually on `/portfolio`, or submit paper orders via `/trade` (internal `SimulatedBroker`).
- **Optimization (`/optimize`)**: Run Monte Carlo simulation across `Max Sharpe`, `Min Variance`, or `Risk Parity` objectives with configurable risk-free rate and optional CVRF belief weighting.
- **Backtesting (`/backtest`)**: Execute walk-forward historical replays divided into sequential trading-day episodes to compare performance with and without CVRF belief updates.

---

## Factor Analysis (76+ Factors)

Frontier Alpha computes `76` factor definitions grouped into six canonical categories (`style`, `volatility`, `quality`, `sentiment`, `macro`, `sector`):

- **Exposure**: Loading coefficient relative to the factor benchmark.
- **t-Statistic**: Statistical significance (magnitudes above `2.0` indicate stronger evidence).
- **Contribution Waterfall**: Ranked view showing which factors drove portfolio return over the selected window, with click-to-expand factor explainers.
- **Deltas in Exposure Units**: Changes report explicit from/to exposure anchors rather than misleading percent-of-near-zero-baseline numbers.

---

## CVRF Beliefs & Dead-Salmon Falsification

CVRF (Conceptual Verbal Reinforcement Framework) organizes decisions into episodes (default 21 to 30 trading days), compares consecutive episodes, and updates factor weights and conviction scores.

To prevent overfitting and correlated double-counting:
- **Dead-Salmon BH-FDR Gate**: Tests candidate factor adjustments against seeded permutation decoys using Benjamini-Hochberg false-discovery control.
- **Score Centering**: Removes uniform bias across factor adjustments prior to gating.
- **Crowding Quarantine (`R0 = 0`)**: Flags and quarantines pairwise-correlated factor pairs exceeding the correlation threshold so crowded bets do not masquerade as independent alpha.
- **Phase 2B BurstinessRegime**: Combines causal multiscale HAR-RV realized volatility with Kim-Jo (`B_n`) shock-burstiness metrics to recommend defensive reserve haircuts (`GLD` / `SHY` volatility buffer).

---

## BoundaryCore `v0.5.0` & Public `/boundary` Console

Visit `/boundary` (or the **Darwin / BoundaryCore** section inside `/cvrf`) to inspect four live analytical engines:

1. **Spectral Contagion & Factor Crowding Radar**
   - Pick a preset (`AI Stack Contagion`, `Orthogonal Balanced`, `Rank-1 Collapse`) or post custom return/covariance matrices to `POST /api/v1/boundary/spectral-radar`.
   - Read **Effective Rank (`eRank`)**, **Cross-Family Alignment (`C_spec`)**, and the **eigenvalue spectrum** plotted against the cyan dashed **Marchenko-Pastur (`lambda_+`)** bulk edge.
   - Watch for **RMS Spread Illusion**: flags when scalar volatility looks calm near baseline while eigenvalue concentration and cross-family alignment spike ahead of a volatility shock.
   - Inspect **Unified Rank-per-Dollar** entries and `pruneCandidates` showing which redundant holdings consume capital for the least independent dimension.

2. **Silent Collapse Tomography (`v3.0`)**
   - Runs five decision-plane sensors (`SVDCollapseSensor`, `ConstraintRankAuditor`, `AnchorDriftGuard`, `CompactionLivelockGuard` `MAST-4`, and `MissionFileGate`) and emits a canonical `resource_sink_span` digest.

3. **POLYTOPE-ORACLE Live L2 Shadow Ledger**
   - Scans live public Polymarket and Kalshi order books strictly read-only (`$0` risked, `0` orders placed).
   - Walks executable depth at your chosen clip size (`$50` to `$10,000`), applies exact venue taker fee formulas, checks cross-venue wording basis risk, and supports JSONL export.

4. **DARWIN-THYMUS PreMortem Gate**
   - Evaluates proposed actions against structural epitope antibodies and Metamorphic CEP verifier-fairness checks before emitting `COMMIT_ALLOWED`, `VETOED_PRE_EXECUTION`, or `QUARANTINE_VERIFIER`.

---

## Earnings, Options, Tax, & Alerts

- **Earnings (`/earnings`)**: Upcoming dates, consensus EPS, implied expected moves, historical beat rates, and positioning tags (`Hold`, `Reduce`, `Hedge`, `Add`).
- **Options (`/options`)**: Options chain browser, Greeks heatmap, implied volatility surface, and strategy templates.
- **Tax (`/tax`)**: Tax-lot tracking backed by `/api/v1/tax/*`, loss-harvesting scanner, and wash-sale window alerts.
- **Alerts (`/alerts`)**: Concentration, drawdown, volatility, correlation, factor drift, SEC filing, stop-loss, and take-profit alerts with optional Web Push and email notifications.

---

## AI Explanations & Receipt Verification

- **Plain-Language Explanations**: Powered by DeepSeek (primary), OpenAI (fallback), or deterministic local templates when no LLM key is configured.
- **Verify Ed25519 Receipts**: Click **Verify Ed25519 Seal** on `/landing` or `/boundary` (or call `POST /api/v1/seal/verify`) to verify the canonical SHA-256 subject hash and Ed25519 signature (`ML-DSA-65` reserved slot). A green verified badge confirms byte integrity and server signature only, not factual truth or future returns.
- **Zero-Upload External Audit**: Inspect receipts and spectra entirely client-side at [`hq.metaventionsai.com/audit`](https://hq.metaventionsai.com/audit).

---

## PWA Installation

- **Desktop (Chrome / Edge)**: Click the install icon in the address bar and confirm.
- **macOS (Safari)**: Select `File` -> `Add to Dock`.
- **iOS (Safari)**: Tap `Share` -> `Add to Home Screen`.
- **Android (Chrome)**: Open menu -> `Add to Home screen` / `Install app`.
