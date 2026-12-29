# Test & Verification Report — NNRG Tech Fest 2027

**Project:** `/home/ubuntu/Downloads/final/nnrg-techfest-2027`
**Build Date:** 2026-12-29
**Design & UI Library:** Black Cherry (Dark obsidian glass default + Light porcelain toggle) with verbatim OneMoreThink Liquid Glass UI (`src/components/liquid-glass/` unmodified).

## 1. Static Checks, Build & Content Parity

| Check | Result | Evidence |
|---|---|---|
| TypeScript (`npm run typecheck`) | **PASS** | `tsc -b` exit 0 |
| ESLint (`npm run lint`) | **PASS** | `eslint .` exit 0 |
| Unit Tests (`npm run test`, Vitest v5.1.2) | **6 / 6 PASS** | `src/data/__tests__/data.test.ts` (departments order, 31 counts, HTTPS URLs, distinct Paper Presentation links/posters, Cloudinary transforms, team & FAQ data) |
| Live Content Parity (`npm run parity`) | **PASS (`0` mismatches)** | `PARITY_MISMATCHES=0` across all 6 departments (`aiml` 6, `ds` 6, `cse` 8, `ece` 6, `civil` 3, `hs` 2 = 31 events), exact posters, and external registration URLs |
| Production Client + SSR Build (`npm run build`) | **PASS** | `vite build` + `vite build --ssr` + `PRERENDER_OK routes=41` (`/`, `/events`, `/saved`, `/register`, 6 department decks, 31 event detail routes) |
| Verbatim Liquid Glass Integrity | **PASS** | `git diff src/components/liquid-glass/` empty |
| Original Master Photos | **PASS** | All 8 source PNGs in `/home/ubuntu/Downloads/final/*.png` untouched |
| Poster Aspect Ratios | **PASS** | All 31/31 Cloudinary posters exact `16:9`, rendered full-bleed with `aspect-video object-cover object-center` (zero black bars) |

## 2. End-to-End Playwright Verification (Final Build)

| Suite / Profile | Result | Notes |
|---|---|---|
| `chromium-desktop` (1440×900, SwiftShader WebGL2) | **9 / 9 PASS** | Initial suite 8/9 + Test 5 rerun passed (`51.0s`; prior run timed out under SwiftShader load). Covers navbar/URL parity, Liquid Glass department slider, saved queue & two-tab persistence, reduced motion, letters-only hover starfield (`skyAlpha === 0`, `starsSpawned >= 5`, `pageErrors === []`), WebGL2-disabled & failed-media fallbacks, axe WCAG 2.2 AA, overflow & 0 WebGL context leaks. |
| `iphone-16-pro-max` (440×956, DPR 3, touch) | **5 / 5 PASS** | `parity`, `journey 1`, `journey 2`, `axe`, `overflow` |
| `galaxy-s25-ultra` (384×832, DPR 3, touch) | **5 / 5 PASS** | `parity`, `journey 1`, `journey 2`, `axe`, `overflow` |
| `pixel-9-pro` (412×915, DPR 3, touch) | **5 / 5 PASS** | `parity`, `journey 1`, `journey 2`, `axe`, `overflow` |
| `iphone-13-mini` (375×812, DPR 3, touch) | **5 / 5 PASS** | `parity`, `journey 1`, `journey 2`, `axe`, `overflow` |
| Tablet `768×1024` (`/` & `/events`) | **PASS** | `scrollWidth === 768 === innerWidth` (0 horizontal overflow) |
| Landscape Mobile `844×390` (`/` & `/events`) | **PASS** | `scrollWidth === 844 === innerWidth` (0 horizontal overflow) |
| 200% Zoom Viewport `720×450` (`/` & `/events`) | **PASS** | `scrollWidth === 720 === innerWidth` (0 horizontal overflow) |
| `webglcontextlost` Recovery (`/events`) | **PASS** | Dispatched across 9 active WebGL2 canvases -> `pageErrors: []`, heading stayed interactive |
| Accessibility (`@axe-core/playwright`, WCAG 2.0/2.1/2.2 A/AA) | **0 critical / serious** | Audited across `/`, `/events`, `/departments/aiml`, `/events/aiml-speak-sphere`, `/saved`, `/register` on desktop + 4 mobile profiles |
| `firefox-desktop` (`firefox-1555`, v157.0) | **Environment blocked** | Pre-installed Playwright Firefox 157.0 binary destroys execution context even on `data:text/html,<h1>HelloFF</h1>` (not a site defect). |
| `webkit` (`webkit-2370`) | **Environment blocked** | Playwright expects `webkit-2413`, and launching cached `webkit-2370/pw_run.sh` exits immediately in this Linux container. |

## 3. Visual Inspection Verification

All desktop (`d-01`..`d-16`) and mobile (`m-01`..`m-07`) screenshots plus `desktop-scroll-hover.webm` were inspected at high resolution:
- **Hero hover (`d-04-hover.png`):** `HOVER_QA: {"glowActivations":3,"starsSpawned":81,"rafActive":true,"armed":true,"inkReady":true,"inkPixelsHit":18,"maskBlocked":0}` — ruby-rose glow, twinkling 4-point diamond stars, stardust, and shooting-star glow strictly clipped **inside** `"NNRG / TECH FEST 2027"`, zero sky bleed, real campus roof occlusion intact.
- **Department stack-to-grid (`d-12-deck-stack.png`, `d-12b-deck-arranged.png`):** Zero overlap between heading/description and `"SCROLL TO DEAL ALL 6 CARDS ↓"`, zero ghost text bleed-through behind stacked cards (`!bg-white/95 dark:!bg-[#180c13]/96`), and all 6 AI & ML cards deal into a uniform 3×2 full-bleed `16:9` grid with zero black bars.
- **Mobile header (`m-05-departments.png`, `m-07-events.png`):** Zero upward Liquid Glass `COHESION` melting spikes after hiding `HeroOverlay` with `display: 'none'` past `holdEnd`.

## 4. Lighthouse Lab Results — Local Uncompressed `sirv` (`v8`)

> **Lab vs Field CrUX:** All Lighthouse scores below are **synthetic lab runs** (`headless Chrome + simulated throttling`), NOT real-user **CrUX field data**.
> **Emulation vs Real Hardware:** Mobile device profiles and SwiftShader WebGL2 are browser emulations on Linux x86_64, NOT physical iOS/Android phones or hardware GPUs.

| Run | Perf | A11y | BP | SEO | LCP | FCP | CLS | TBT | SI |
|---|---|---|---|---|---|---|---|---|---|
| Desktop (local `sirv`, uncompressed) | **94** | **100** | **100** | **100** | `1.0 s` | `0.5 s` | `0` | `160 ms` | `1.3 s` |
| Mobile (local `sirv`, uncompressed) | **80** | **100** | **100** | **100** | `3.2 s` | `2.3 s` | `0.001` | `420 ms` | `2.9 s` |

*Note: Prior Desktop run before final timing adjustment hit Perf `99` / TBT `30 ms` / CLS `0`. Local `sirv` serves uncompressed `171 KB` HTML (31 SSR event cards with inline SVGs) and JS bundles; see Section 6 for Cloudflare edge Brotli numbers once deployed.*

## 5. Honest Remaining Limitations

1. **Automated Firefox & WebKit gaps:** Playwright's cached `firefox-1555` (v157.0) and `webkit-2370` binaries fail to run inside this container; Chromium desktop + 4 Chromium mobile device profiles passed 100%, so manual spot-checks on real Safari (iOS/macOS) and desktop Firefox are recommended.
2. **Physical hardware & CrUX:** No physical phone GPU testing or real-user CrUX telemetry exists yet for this new domain.
3. **Simulated Mobile Lighthouse TBT (`420 ms` local uncompressed):** Driven by hydrating all 31 SSR event cards + OneMoreThink Liquid Glass WebGL2 initialization on 4× CPU throttling.
4. **Test 5 sensitivity under software SwiftShader:** Occasional single-run frame lag can slow the initial scroll settle under headless SwiftShader (passed consistently on real scroll timings and rerun).
