# Campo — Design Language

The visual voice of the app: the physical objects of tennis — court surface,
chalk lines, the optic ball — composed like a printed club scoresheet.
Editorial, warm, quiet. No glass, no gradients, no dark-neon.

## Color

| Token | Value | Use |
| --- | --- | --- |
| `paper` | `#F2EFE6` | Page background — warm court-side paper |
| `cream` | `#FAF8F1` | Raised surfaces (panels, form columns) |
| `ink` | `#1C2419` | Text; green-tinted near-black. Hairlines = ink at 10–15% |
| `court` | `#2E5B3E` | Primary actions, brand, links |
| `court-deep` | `#234830` | Hover state for primary actions |
| `optic` | `#D8F34F` | Tennis-ball accent. **Accents only**: the ball mark, focus rings, highlights. Never large fills, never text |

Errors: `red-50` surface, `red-800` text, `red-900/15` hairline. Everything
else is ink/court.

## Type

- **Archivo Variable** (`@fontsource-variable/archivo`), the only face.
- Display: weight 900, `font-stretch: 125%` (expanded = scoreboard/jersey),
  uppercase, `letter-spacing: -0.02em`, line-height ≤ 0.95.
- Body: weight 400, normal width, 15px, relaxed leading.
- Meta labels, letterhead, footers: system mono, 11px, uppercase,
  `tracking: 0.14em`, ink/60. Mono is the "chalk" voice.
- Tracking is size-specific: negative on display, wide on tiny mono.

## Shape & space

- Radius ≤ 6px. Sharp, printed.
- Structure comes from **1px hairlines** (`border-ink/10`), never shadows.
  Shadows are for nothing on this page; depth comes from cream vs paper.
- Asymmetric two-column compositions over centering. Generous margins.
- **One content column.** Every interior page uses the same centered
  `max-w-3xl` (768px) column with identical padding (`px-5 sm:px-8`).
  Pages must never change width when navigating — a column that grows
  or shrinks per page breaks immersion. (The auth pages keep their own
  full-height two-column layout.)
- Grid strips with `gap-px` + `bg-ink/10` read as chalk court lines.

## Motion

- `--ease-snap: cubic-bezier(0.23, 1, 0.32, 1)` for everything.
- Press feedback: `active:scale-[0.98]`, 120–150ms. Hover: color only.
- Entrances: one-shot, 400ms rise (10px), staggered 40–90ms apart,
  non-blocking. Never on repeated actions.
- Loading screens: the ball bounces in place (`ball-loading`, 1.6s
  infinite with a rest beat) — continuous motion as state indication.
  Reduced motion: opacity pulse.
- The wordmark ball (auth pages) is a draggable physics toy: grab it,
  fling it into the panel/buttons with gravity and collisions, and
  after 7s idle it fades back into the wordmark. It carries **no CSS
  animations** — the physics transform is the only motion on it, so
  entrance/hover effects never fight the simulation. Inert under
  `prefers-reduced-motion`.
- Focus: input border → `court` + 2px `optic/70` ring.
- `prefers-reduced-motion`: opacity cross-fades only, no movement.

## Dark mode — "night court"

The same tokens flip in place: utilities reference the CSS variables, so
`html.dark` overrides them and every Campo surface restyles with zero extra
CSS. No `dark:` variants scattered through components.

| Token | Light | Dark |
| --- | --- | --- |
| `paper` | `#F2EFE6` | `#141914` |
| `cream` | `#FAF8F1` | `#1A211B` |
| `field` | `#FFFFFF` | `#20261F` |
| `ink` | `#1C2419` | `#ECE9DE` |
| `court` | `#2E5B3E` | `#3E7C55` (hover `court-deep` goes **brighter**) |
| `optic` | `#D8F34F` | unchanged — it reads even better on dark |
| `alert-*` | `#FEF2F2` / `#991B1B` | `#2B1715` / `#F0968F` |

Mechanics:

- `.dark` lives on `<html>`, set pre-paint by an inline script in
  `index.html` (stored choice first, then system preference) — no FOUC.
- `useTheme` (`hooks/useTheme.ts`) toggles + persists `"rio-tinto-theme"`.
  `ThemeToggle` is a cream chip with the sun/moon of the mode you'd
  switch to.
- `html { background-color: var(--color-paper) }` so overscroll never
  reveals the legacy slate canvas.
- `color-scheme` follows the mode for native controls and scrollbars.
- Primary buttons in dark mode keep contrast by design: `text-cream`
  becomes the dark ink, on the brighter court green.

## Materials

- **Liquid glass chip** (`.glass-chip`, used by the theme toggle): frosted
  tinted glass — `backdrop-filter: blur(12px) saturate(180%)` over a flat
  `ink/6` fill, one crisp inset catch-light on the top edge, a soft float
  shadow. Deliberately no gradient stack. Press-in is quick (100ms, scale
  0.9); release springs back on a 220ms overshoot curve. Hover (fine
  pointers only) lifts 1px and deepens the shadow. Night mode dims the
  catch-light (`white/12`) and deepens the shadow to `black/40`.

## Banned motifs — no ball dots, ever

**The user fucking hates the ball dots.** The small round ball used as a
status or decoration marker — today markers, active-account dots,
week-state dots, legend dots, booked-cell dots — is banned outright.
They read as AI slop. Do not reintroduce them in any color, size or
context, and do not let a future redesign resurrect them.

Status is **written out in words** instead: `HOJE`, `ATIVA`,
`Esta semana: Já reservado`. If a marker is truly needed, use text, a
bar, or a square from the existing palette — never a round ball.

The single exception is the `BallMark` as a *logo*: the login wordmark
period, the rail logo, and the loading-screen bounce. It is a brand
mark, not a bullet — never shrink it into a status dot, and never use
it as decoration anywhere else.

## Voice

pt-PT, "tu". Short and scoreboard-like: **Reserva. Joga. Repete.**
Functional copy in the form, character in the display column only.

## Applying it to the rest of the app

The dark slate surfaces inside the app (dashboard, modals) predate this
language. Migrating them: swap `bg-slate-800/900` → `paper`/`cream`,
`slate-*` text → `ink` at opacity, emerald accents → `court`/`optic`,
rounded-xl+ → rounded-md, replace shadow-based cards with hairline borders.
The `AuthContext` flows and modals keep their behavior untouched.
