# Frontier Alpha Design System (`v2.0.0`)

> **Theme Baseline:** Black Amethyst Obsidian (default dark mode) + Quartz Light (`:root`), synced with `client/src/index.css` and `client/src/stores/themeStore.ts`.

All design tokens live in `client/src/index.css` under `@layer base`. Mode switching toggles the `.dark` class on `<html>`, persisted in `localStorage` under `frontier-theme` (`'light' | 'dark' | 'system'`, default `'dark'`).

---

## 1. Core Palette: Black Amethyst Obsidian & Quartz Light

### Surfaces & Backgrounds

| Token | Quartz Light (`:root`) | Black Amethyst Obsidian (`.dark`) | Role |
|---|---|---|---|
| `--color-bg` | `#F8FAFC` | `#0F1219` (deep obsidian `#05070D` hero/banner ground) | Primary page canvas |
| `--color-bg-secondary` | `rgba(255, 255, 255, 0.85)` | `rgba(22, 28, 45, 0.55)` | Translucent card/slab ground |
| `--color-bg-tertiary` | `rgba(0, 0, 0, 0.03)` | `rgba(255, 255, 255, 0.04)` | Subtle inset / table hover |
| `--color-bg-tooltip` | `#0F1219` | `#1a1f2e` | Tooltip / popover background |

### Text & Ink

| Token | Quartz Light (`:root`) | Black Amethyst Obsidian (`.dark`) | Role |
|---|---|---|---|
| `--color-text` | `#0B1020` | `#E6EDF5` | Primary foreground copy |
| `--color-text-secondary` | `rgba(0, 0, 0, 0.6)` | `rgba(255, 255, 255, 0.65)` | Supporting body copy |
| `--color-text-muted` | `rgba(0, 0, 0, 0.4)` | `rgba(255, 255, 255, 0.45)` | Labels, metadata, kickers |
| `--color-text-inverse` | `#ffffff` | `#0B1020` | Inverse button/tooltip ink |

### Borders

| Token | Quartz Light (`:root`) | Black Amethyst Obsidian (`.dark`) |
|---|---|---|
| `--color-border` | `rgba(11, 16, 32, 0.1)` | `rgba(255, 255, 255, 0.12)` |
| `--color-border-light` | `rgba(11, 16, 32, 0.05)` | `rgba(255, 255, 255, 0.06)` |
| `--color-border-hover` | `rgba(11, 16, 32, 0.2)` | `rgba(255, 255, 255, 0.22)` |

### Brand Spectrum & Contrast-Split Accents

Brand hues stay theme-invariant for borders, glows, and gradients; text-specific tokens diverge where required to clear WCAG AA `4.5:1`:

| Token | Quartz Light (`:root`) | Black Amethyst Obsidian (`.dark`) | Contrast Note |
|---|---|---|---|
| `--brand-amethyst` / `--color-accent` | `#7B2CFF` | `#7B2CFF` | Primary brand violet |
| `--color-accent-hover` | `#6920e0` | `#9454ff` | Interactive hover stop |
| `--color-accent-light` | `rgba(123, 44, 255, 0.08)` | `rgba(123, 44, 255, 0.15)` | Active pill / row tint |
| `--color-accent-text` | `#7B2CFF` (`5.76:1` on white) | `#a78bfa` (`6.03:1` on dark card) | Violet used as readable text |
| `--brand-cyan` / `--color-accent-secondary` | `#18E6FF` | `#18E6FF` | Decorative cyan edge/glow |
| `--color-accent-secondary-text` | `#0e7490` (`5.36:1`) | `#18E6FF` (`10.79:1`) | Cyan used as readable text |
| `--chart-cyan` | `#06b6d4` | `#22d3ee` | Spectral MP `lambda_+` edge & charts |
| `--brand-magenta` | `#FF3DF2` | `#FF3DF2` | Sovereign gradient start |
| `--brand-teal` | `#00FFC6` | `#00FFC6` | Decorative live pulse dot |
| `--brand-gold` | `#D7B26D` | `#D7B26D` | Premium tier indicator |
| `--gradient-sovereign` | `linear-gradient(90deg, #FF3DF2 0%, #7B2CFF 50%, #18E6FF 100%)` | same | Primary CTA & active route rail |
| `--gradient-halo` | `linear-gradient(135deg, rgba(0,255,198,0.18), rgba(24,230,255,0.14), rgba(90,167,255,0.18))` | slightly higher alpha (`0.22/0.18/0.22`) | Ambient hero aura |

README and public BoundaryCore banner gradient: `#05070D -> #7B2CFF -> #22D3EE`.

### Semantic State Tokens (WCAG AA Verified)

| Token | Quartz Light (`:root`) | Black Amethyst Obsidian (`.dark`) | Usage |
|---|---|---|---|
| `--color-positive` / `--color-success` | `#047857` (`5.48:1`) | `#34d399` | Verified seals, gains, `HEALTHY` |
| `--color-negative` / `--color-danger` | `#b91c1c` (`6.47:1`) | `#f87171` | Breaches, losses, `RANK1_COLLAPSE` |
| `--color-warning` | `#b45309` (`5.02:1`) | `#fbbf24` | `WATCH`, `CONTAGION_WARNING`, delayed feed |
| `--color-info` | `#1d4ed8` (`6.70:1`) | `#60a5fa` | Informational notices |
| `--color-live` | `#0f766e` (`5.47:1`) | `#00FFC6` | Streaming/live status text |

### Chart Palette (Strokes & Fills)

`--chart-primary` (`#3b82f6` / `#60a5fa`), `--chart-secondary` (`#10b981` / `#34d399`), `--chart-accent` (`#f59e0b` / `#fbbf24`), `--chart-danger` (`#ef4444` / `#f87171`), `--chart-purple` (`#8b5cf6` / `#a78bfa`), `--chart-cyan` (`#06b6d4` / `#22d3ee`), `--chart-pink` (`#EC4899` / `#F472B6`), `--chart-teal` (`#14B8A6` / `#2DD4BF`).

---

## 2. Typography & Motion Tokens

- **Sans:** `'Inter', system-ui, -apple-system, sans-serif` (set on `html`)
- **Mono:** `'JetBrains Mono', monospace` (`--font-mono`, utility `.mono`)
- **Anti-CLS numeric rule:** Always apply `tabular-nums` to prices, eigenvalues, `eRank`, `C_spec`, weights, P&L figures, and status counters. Set explicit `min-h` on all chart/SVG containers.
- **Reduced motion:** `@media (prefers-reduced-motion: reduce)` collapses animation and transition durations globally.

### Motion Tokens (`client/src/index.css`)

| Token | Value | Use Case |
|---|---|---|
| `--motion-duration-fast` | `150ms` | Presses, focus rings, micro-hovers |
| `--motion-duration-base` | `240ms` | Card enter, tab switch, dropdowns |
| `--motion-duration-slow` | `400ms` | Route transitions, panel expansion |
| `--motion-duration-hero` | `620ms` | Landing hero reveals |
| `--motion-ease-out` | `cubic-bezier(0.2, 0.8, 0.2, 1)` | Decelerating enter |
| `--motion-ease-in` | `cubic-bezier(0.4, 0, 1, 1)` | Accelerating exit |
| `--motion-ease-inout` | `cubic-bezier(0.4, 0, 0.2, 1)` | Standard transform |
| `--motion-stagger-step` | `60ms` | Per-item list stagger |

---

## 3. Glass Surface & Component Patterns

| Class / Pattern | When to Use |
|---|---|
| `.glass-slab` | Standard cards, metric panels, BoundaryCore radar tiles (`backdrop-filter: blur(16px) saturate(140%)`) |
| `.glass-slab-floating` | Elevated chrome: sidebar, dropdowns, floating banners, toasts (`blur(24px) saturate(150%)`) |
| `.glass-modal` | Dialogs and sheets; pair with a 3px `.sovereign-bar` top rail |
| `.sovereign-bar` | 3px gradient accent rail across modal headers and key page headers |
| Type-rail banners | `3px` left semantic rail (`info | success | warning | danger`) paired with a mono uppercase kicker |
| Mono kicker register | `mono text-[10px] sm:text-xs tracking-[0.3em] uppercase text-theme-muted` (1 to 3 words only) |
| Active route rail | `3px` sovereign-gradient `before:` bar + `--color-accent-light` background in Sidebar and MobileNav |
| Segmented control | `glass-slab inline-flex p-1 rounded-sm gap-1`; active tab uses `--color-accent-light` + `--color-accent-text` |

---

## 4. BoundaryCore `v0.5.0` Data-Viz Conventions

- **Eigenvalue Spectrum vs Marchenko-Pastur Edge**: Plot bars in `--color-accent` (`#7B2CFF`) for bulk modes and `--color-danger` (`#f87171`) for excursions above `lambda_+`, crossed by a dashed cyan (`#22d3ee`) `MP lambda_+` reference line.
- **ForensicSeal Status Pills**: Verified receipts render with positive green tokens (`--color-positive`) and explicit monospace scope labels (`Ed25519 | ML-DSA-65 READY | PAPER ONLY`).
- **Feed Status Pills**: Shared `useFeedStatus` semantics: `Live` (open WebSocket push), `Delayed` (REST polling failover), `Idle` (no positions), `Offline` (unreachable).

---

## 5. Layout & Modal Sizing Rules

- **Shell:** Fixed header (`h-16`), desktop sidebar (`w-64`, `lg:block`), mobile bottom nav (`lg:hidden`), main container `lg:ml-64 mt-16 pb-20 lg:pb-8`.
- **Spacing convention:** Cards `p-4 sm:p-6`, sections `gap-4 sm:gap-6`, pages `p-4 sm:p-6 lg:p-8`.
- **Touch targets:** Minimum `44px x 44px` on buttons and icon buttons.
- **Modal tiers:**
  - Compact: `max-w-md` or `max-w-lg` (single confirmation, <= 3 fields)
  - Structured: `max-w-2xl lg:max-w-3xl` (reasoning panels, tables, share flows)
  - Workflow: `max-w-4xl lg:max-w-5xl` (multi-step wizards, side-by-side audits)
  - Always add `max-h-[90vh] overflow-y-auto`, `items-start sm:items-center`, and `p-4 sm:p-6 lg:p-8` on modal wrappers.

---

## 6. Accessibility Baseline

- Keyboard-only `:focus-visible` outline (`2px solid var(--color-accent)` with `offset: 2px`).
- Shared helpers in `client/src/components/shared/`: `VisuallyHidden`, `LiveRegion`, `SkipToMain`, `announce`.
- Both Quartz Light and Black Amethyst Obsidian satisfy WCAG AA `4.5:1` for body and semantic metric text.
- Tooltip and glossary disclosures (e.g., `HAR-RV`, `Kim-Jo B_n`, `BH-FDR`, `R0 = 0`, `eRank`, `C_spec`) expose accessible labels and keyboard focus states.
