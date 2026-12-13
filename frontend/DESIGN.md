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
- Grid strips with `gap-px` + `bg-ink/10` read as chalk court lines.

## Motion

- `--ease-snap: cubic-bezier(0.23, 1, 0.32, 1)` for everything.
- Press feedback: `active:scale-[0.98]`, 120–150ms. Hover: color only.
- Entrances: one-shot, 400ms rise (10px), staggered 40–90ms apart,
  non-blocking. Never on repeated actions.
- The wordmark ball is the identity animation: served in with a one-shot
  700ms bounce — gravity ease-in on the falls, squash-and-stretch at each
  impact, `transform-origin: bottom`. A looping bounce would fight the form
  for attention; the entrance carries the delight. Hover easter egg on
  fine pointers only (`ball-pop`, 380ms).
- Focus: input border → `court` + 2px `optic/70` ring.
- `prefers-reduced-motion`: opacity cross-fades only, no movement.

## Voice

pt-PT, "tu". Short and scoreboard-like: **Reserva. Joga. Repete.**
Functional copy in the form, character in the display column only.

## Applying it to the rest of the app

The dark slate surfaces inside the app (dashboard, modals) predate this
language. Migrating them: swap `bg-slate-800/900` → `paper`/`cream`,
`slate-*` text → `ink` at opacity, emerald accents → `court`/`optic`,
rounded-xl+ → rounded-md, replace shadow-based cards with hairline borders.
The `AuthContext` flows and modals keep their behavior untouched.
