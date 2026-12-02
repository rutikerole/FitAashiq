# FitAashiq v2 — "Ishq Mode" brief

v1 is live at https://fit-aashiq.vercel.app and has been verified hard: 72 passes, 729 tests. It works, and it looks clean. But it is **flat**: few surprises, little motion, nothing you'd show a friend.

v2 has three aims:

- Make it **the gym app people screenshot and share**.
- Keep everything that makes v1 trustworthy: it is offline, private, deterministic and honest.
- Stay accessible and fast on a ₹10k Android phone.

## Non-negotiables (from the original brief and the v1 ADRs)

**Honest code**

- No stubs, no mocks passed off as real, no TODOs, no skipped tests, no silent fallbacks, no fake success.
- Every behaviour has a test. Every bug fix has a test that fails without it.
- `npm run check-all` stays green.

**Licensing and privacy**

- **Media licensing is non-negotiable.** No downloaded images, icons, sounds or fonts. Everything new is drawn in code (SVG, CSS, canvas) or synthesised (WebAudio). `docs/CREDITS.md` and the notices stay true.
- **Data never leaves the device.** No network calls, no analytics, no third-party scripts. The CSP in `public/_headers` and `vercel.json` (`default-src 'none'`, `self` only) must keep working: no inline `<style>` and no inline scripts. React `style={{}}` (set through the CSSOM) is fine.

**Data and storage**

- **No Dexie schema change** (no new version, no new tables or indexes). Derive everything from the existing sessions, sets, bodyweights and plans.
- Tiny per-device UI state may use `localStorage`, under keys prefixed `fa:`. Examples: "letter dismissed", "level ceremony seen". Document it.
- Anything that is user data or a setting goes in the settings row and must round-trip through backup export and import (`src/db/backup.ts`, `src/db/importSchema.ts`).
- Existing users' data must keep working (ADR-003).

**Product rules**

- The engine stays deterministic and explainable. Any number we show must be traceable. If we say "level 4", the user can tap and see exactly why.
- ADR-016: no reload during a workout or onboarding. Don't touch the update machinery.

**Performance**

- Initial JS is 152.3 / 160 KB gzip, so there is only ~7.7 KB of headroom for all of v2.
- New screens and heavy pieces must be **lazy chunks**. Home is eager, so be frugal there.
- Animate only `transform` and `opacity`. Keep 60 fps at 6× CPU throttle.

**Accessibility**

- Every animation has a reduced-motion path (`useReducedMotion()` / `prefersReducedMotion()` in `src/platform/motion.ts`, plus the `@media (prefers-reduced-motion)` rules).
- Touch targets ≥ 44 px (`--tap-min`).
- Contrast passes `scripts/contrast.test.ts`.
- Everything is reachable and operable by keyboard and screen reader.
- Decorative art is `aria-hidden`; meaningful visuals have text equivalents.

**Voice**

- Hinglish, warm, funny, never mean, never body-shaming, never pushing anyone past pain or illness.
- The "aashiq" (devoted lover) metaphor is the brand: the gym is the beloved.
- Every line can be read by a 14-year-old and their mum.

## Visual language (use what exists)

**Tokens and type**

- Tokens are in `src/ui/tokens.css`:
  - pure-black `--bg`;
  - `--surface-1..4`;
  - pink `--accent*` / `--ishq-*`;
  - gold `--gold*` / `--sona-*` for records;
  - `--heat-0..5` for the muscle map;
  - `--dur-*` and `--ease-spring-*`;
  - `--stagger`.
- Display type is Bricolage Grotesque (`--font-display`). Love lines are Instrument Serif italic (`--font-love`).

**Mood: "midnight romance meets iron"**

- Black space with pink and gold light: glows, soft radial gradients, a little grain.
- Big confident numbers.
- Motion that feels like a heartbeat: anticipation → pop → settle.
- Celebrate hard work loudly (gold, bursts, haptics) and keep everyday screens calm.

**Existing pieces to reuse**

- `src/platform/haptics.ts` (`haptic('tap' | 'success' | 'pr' | 'timer' | 'warn')`)
- `src/platform/sound.ts` (synthesised chime)
- `src/ui/muscle-map/*` (SVG body, `heat.ts`, `paths.ts`)
- `src/ui/components/Ring.tsx`, `LineChart.tsx`, `PRCelebration.tsx`, `Sheet.tsx`, `Toast`
- `src/core/plates.ts`, `src/core/stats/*` (e1rm, PRs, streak, volume)
- the copy bank (`src/core/copy/*`, `src/core/data/copy.ts`)

**Screenshots are part of the work.** Review your own screens as images: render at 390×844 and 360×740 with Playwright, then look at the PNGs with the Read tool. Iterate until they would make someone say "wow", not "fine". At least two design rounds per feature.

## Workstreams (parallel; each owns its files to avoid merge conflicts)

| #   | Name                                 | Owns                                                                                                                                                 |
| --- | ------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| W1  | **Rishta** (Home)                    | `Home.tsx/.css`, new `src/core/engine/rishta.ts`, `src/core/engine/letters.ts`, new Yaadein screen + route (`router.ts`, `App.tsx` route table only) |
| W2  | **Purana Tu vs Naya Tu** (Workout)   | `Workout.tsx/.css`, `Keypad`, `More.tsx` (settings toggles), settings type + backup/import schema                                                    |
| W3  | **Date Poori Hui** (Summary + Share) | `Summary.tsx/.css`, `src/ui/muscle-map/*` (additive, backwards-compatible props only), new `src/ui/share/*`, new `src/core/fun/*`                    |
| W4  | **Ishq Calendar** (Progress)         | `Progress.tsx/.css`, `ExerciseDetail.tsx`, `LineChart.*`, new calendar/chart components                                                              |

After those merge, **W5 Motion & Polish** runs across the whole app: screen transitions, the tab bar, onboarding, empty states, and consistency between W1–W4.

**Shared files** (`src/core/copy/types.ts`, `src/core/data/copy.ts`, `docs/CREDITS.md`): append your additions at the end of the relevant list; the integrator resolves the overlaps.

- Do **not** edit `OVERNIGHT_LOG.md` or `docs/DECISIONS.md`. W1–W4 wrote ADR-027 to ADR-030 as pending files, which the integrator folded into `docs/DECISIONS.md`. W5 adds ADR-031 there directly.
- Do **not** commit regenerated `docs/screens/*.png`.
