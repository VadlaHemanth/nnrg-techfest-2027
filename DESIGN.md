---
version: 1.0
name: NNRG Tech Fest 2027 — Black Cherry Design System
direction: Approved Top-Left "A — Black Cherry"
ui-library: bilalgursen/liquid-glass (OneMoreThink Liquid Glass UI)
framework: React 19 + TypeScript + Tailwind CSS v4 + Vite
---

# NNRG Tech Fest 2027 — DESIGN.md

## 1. Visual Identity & Color System

The palette pairs warm porcelain editorial surfaces with deep Black Cherry accents and natural daylight campus photography (sky blue, green foliage, white campus blocks, blue glazing preserved faithfully without color tinting).

| Token | CSS Variable | Hex | Role |
|---|---|---|---|
| Warm porcelain canvas | `--color-canvas` | `#FAF8F5` | Global page background after hero exit |
| White surface | `--color-surface` | `#FFFFFF` | Cards, panels, content wells, logo backing |
| Ink / primary text | `--color-ink` | `#171417` | Headings, body copy, high-contrast labels |
| Secondary text | `--color-ink-muted` | `#625960` | Subtitles, metadata, captions (≥ 5.8:1 on `#FAF8F5`) |
| Hairline | `--color-hairline` | `#E5DDDF` | Subtle 1px dividers, panel rims, table rules |
| Dark glass base | `--color-glass-dark` | `#110E12` | Scrim anchor and dark backdrop glass tone |
| Black cherry | `--color-cherry` | `#450D20` | Headline mid-stop, deep emphasis surfaces |
| Primary crimson | `--color-crimson` | `#A6192E` | Priority CTAs (Register), active underlines |
| Pressed crimson | `--color-crimson-pressed` | `#800E25` | Active / pressed CTA state |
| Pale rose selection | `--color-rose-tint` | `#F7E9EC` | Selected states, soft chips, hover wash |
| Ruby light (effects only) | `--color-ruby-fx` | `#FF5367` | Pointer-hover ink glint inside hero title only |

### Hero Headline Vertical Gradient (per line, independent of WebGL)
- `0%`: `#100D12` (dense near-black crown)
- `48%`: `#450D20` (black cherry body)
- `100%`: `#99142F` (rich crimson lower edge)

## 2. Typography

Self-hosted webfonts (`font-display: swap`, size-adjusted fallbacks):

- **Display / Hero Title:** `Archivo Black` (400). Used exclusively for the hero `<h1>` ("NNRG" / "TECH FEST 2027") and major editorial display moments. Tight tracking (`-0.015em` hero, `-0.02em` section titles), `line-height: 0.84` on hero stack.
- **UI & Reading:** `Inter Variable` (400–800). Used for navigation, buttons, cards, catalogue, FAQ, team directory, and body prose.

| Role | Size | Line Height | Weight | Tracking |
|---|---|---|---|---|
| Hero `<h1>` (desktop) | 89vw measured to the widest line, bounded by roof and header | `0.84` | `400` (Archivo Black) | `-0.015em` |
| Hero `<h1>` (portrait <600px, 3 lines) | 91vw measured to the widest line | `0.84` | `400` (Archivo Black) | `-0.015em` |
| Section Display (`h2`) | `clamp(30px, 4vw, 52px)` | `1.06` | `700` | `-0.025em` |
| Card / Chapter Title (`h3`) | `clamp(20px, 2vw, 26px)` | `1.2` | `700` | `-0.015em` |
| Lead Paragraph | `clamp(17px, 1.3vw, 20px)` | `1.55` | `400` | `-0.005em` |
| Body (mobile min 16px) | `16px` | `1.65` | `400` | `0` |
| UI Control / Nav | `14px` (48px row) | `1.2` | `500–600` | `0` |
| Caption / Meta | `12–13px` | `1.4` | `500` | `0.01em` |

## 3. Spacing Scale

Single coherent scale: `4 / 8 / 12 / 16 / 24 / 32 / 48 / 64 / 96` px.
- Independent glass controls sit **at least `8px` (`gap-2`)** apart to prevent WebGL droplet merging.
- Control rows use a consistent **`48px`** height on mobile and hero/catalogue bars (`size="lg"` for `GlassButton` / `GlassButtonGroup` / `GlassTabs` alongside `GlassSelect` and `GlassSearch`).
- Related group spacing is at least 2× inner control gap.
- Section vertical padding: `64px` mobile, `96px` desktop.

## 4. Liquid Glass Component Map

`GlassSurfaceProvider` wraps the app with `surface="hybrid"`. Large structural panels, event catalogue cards, and layout boxes remain **plain semantic HTML** with porcelain surfaces and subtle hairline rims. Liquid Glass is reserved for interactive controls and one small hero preview card.

| Product Location | Primary Kit Component (`full` / WebGL2) | Fallback (`lite` / no WebGL2) | Notes |
|---|---|---|---|
| Explore Events, Register, Saved, Directions | `GlassButton` (`asChild` for links) | Styled `<a>` / `<button>` | Register uses `material="tinted"` + `#A6192E` |
| Motion On/Off Toggle (desktop header) | `Switch` (`controls/Switch`, lazy) | Native `button[role="switch"]` | Mobile uses a compact waveform, with no sound |
| Mobile Header Menu | `GlassMenu` (`glass-menu`) | Native disclosure with real links | Safe-area inset respected |
| Deck Prev / Next Controls | `GlassButtonGroup` | Grouped `<button>` pair | Single shared glass lens |
| Departments, About, Team and queue source | `GlassTabs` | Native radio group with arrow-key navigation | One selection track per choice |
| Catalogue search | `GlassInput` | Native search input | Controlled value filters the same cards and follows the URL |
| Event Detail Modal / Clear Saved Confirm | `GlassDialog` (`glass-dialog`) | Native `<dialog>.showModal()` | Long content scrolls inside child |
| FAQs | `GlassAccordion` (`glass-accordion`) | Native `<details>` / `<summary>` | `variant="tiles"`, 4 exact Q&As |
| Bookmark Feedback | Status toast with Undo | `role="status"` toast with Undo | Single feedback animation |

### Rules Enforced
- Preserve upstream MIT components verbatim except for the renderer lifecycle and startup adaptation documented in `src/components/liquid-glass/SOURCE.md`.
- All wrappers live in `src/components/ui/`.
- No WebGL lens inside repeating catalogue grids.
- Icon-only controls always carry `aria-label`.
- Zero nested buttons or duplicate focus traps.

## 5. Imagery & Depth Architecture

- **Masters (never modified):**
  - Desktop wide: `NNRG-Shot-01-Desktop-Master-V3.png` (1672×941)
  - Mobile wide: `NNRG-Shot-02-Mobile-Master-V3.png` (2160×3840)
  - Desktop medium guide: `NNRG-Shot-03-Desktop-Medium-V3.png` (1216×684)
  - Mobile medium guide: `NNRG-Shot-04-Mobile-Medium-V3.png` (1800×3200)
  - Desktop portico: `NNRG-Shot-05-Desktop-Entrance-Closeup.png` (3840×2160, matched to V2)
  - Mobile portico: `NNRG-Shot-06-Mobile-Entrance-V2.png` (2160×3840)
  - Logo: `logo.png` (1424×1105), original white field intact, natural aspect ratio, never tinted.
- **Hero layers** — One photographic plane retains the original sky, building, signs and foliage. A matching alpha mask limits the title and hover canvas to the visible sky. The two share one camera transform. The desktop roof and mobile sign provide baseline anchors. No badges or event previews float over the campus.
- **Events** — A measured stack at the right deals into a three-column grid, with two columns on tablets and one on phones. The heading moves up and left during the first deal. Each following row uses its own native scroll interval. Search, saved-only results and reduced motion show the grid immediately.

## 6. Interaction States & Accessibility

- Minimum contrast: `4.5:1` normal text, `3:1` large text (checked over brightest sky and darkest trees with local contrast scrims, never full-screen dark washes).
- Visible focus ring: 2px crimson on light backgrounds and pale ruby on dark backgrounds, with inset focus on segments.
- Touch targets: `≥ 44×44px` on mobile.
- Selection is never indicated by color alone (active underline, aria-current, lift/rim, checkmarks).
- Reduced motion (`prefers-reduced-motion: reduce`) and manual Motion Off immediately unpin the hero, render the static masked composition and editorial portico section in normal flow, disable pointer glints, disable auto-turn, and preserve current section, selection, saved items, and focus.

## 7. Mobile & Safe-Area Rules

- Portrait breakpoint: `(max-aspect-ratio: 4/5)` selects mobile campus composition.
- Header breakpoint: `< 1024px` switches to compact bar (logo, Saved icon + count, compact Register, one-tap Motion toggle, compact menu).
- Respect `env(safe-area-inset-top)`, `env(safe-area-inset-right)`, `env(safe-area-inset-bottom)`, `env(safe-area-inset-left)` on fixed header, footer, and dialogs.
- Use `16px` minimum body text and prevent horizontal overflow at `360px` width and `200%` zoom.
- Mobile uses a single swipeable selector with fades only on the edges that have more choices.
