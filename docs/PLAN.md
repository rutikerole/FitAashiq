# Build plan (v1)

## Priorities

- **P0, the core loop** (must ship): onboarding → plan → why → pick per region → log a workout (rest timer, progression) → summary and PRs → history, streak, body weight → settings (units, Savage, export / import / delete) → offline PWA.
- **P1, delight**: exercise demo rig, muscle map lighting, PR celebration, skip-excuse flow, "Aaj ghar pe" equipment switch, plate calculator, warm-up sets, plan reveal.
- **P2, only if time remains**: sound chime, share card, supersets.

## File map

```
src/
  core/                         # pure TS, no React/DOM/Dexie (ADR-004)
    types.ts                    # domain types (Profile, Plan, Slot, Session, SetLog, ...)
    data/regions.ts             # regions, groups, labels, weights, indirect-OK flags
    data/exercises.ts           # 168-exercise library (from research draft, reviewed)
    data/copy.ts                # copy bank (from research draft, reviewed)
    engine/context.ts           # profile -> resolved constraints (equipment set, flags, limits)
    engine/split.ts             # split matrix -> day kinds
    engine/templates.ts         # day-kind region menus
    engine/volume.ts            # weekly targets
    engine/candidates.ts        # filter + rank alternatives for a slot
    engine/generate.ts          # allocation loop -> Plan (+ reasons, warnings)
    engine/coverage.ts          # guaranteed + actual fractional sets per region
    engine/prescribe.ts         # reps / RIR / rest for (slot, exercise, week)
    engine/progression.ts       # next-session target from history
    engine/explain.ts           # reason ids -> plain-language text
    engine/session.ts           # build a session from a plan day (+ equipment override)
    stats/pr.ts  stats/streak.ts  stats/volume.ts
    copy/pick.ts                # rotation
    units.ts  dates.ts  rng.ts
  db/db.ts  db/repo.ts  db/backup.ts  db/importSchema.ts
  platform/haptics.ts wakeLock.ts sound.ts persist.ts download.ts
  ui/tokens.css base.css  components/*  muscle-map/*  demo/*
  app/main.tsx App.tsx router.ts ErrorBoundary.tsx  (+ sw.ts at src/)
  modules/registry.ts
  modules/gym/screens/{Onboarding,PlanReveal,Why,Plan,Home,Workout,Summary,Progress,ExerciseDetail,More,Settings}.tsx
scripts/check-budget.ts  scripts/make-icons.ts
e2e/flow.spec.ts offline.spec.ts screens.spec.ts
```

## Steps

1. **Baseline (Phase 5).**
   - Remove the template demo and devtools packages; add dependencies (ADR-017).
   - Set up tsconfigs (app / node / sw / core), ESLint strict + a11y + purity rule, Prettier, Vitest config and a smoke test, Playwright config and a smoke test, and the budget script.
   - `npm run check-all` must be green. Commit.
2. **Core data.** Move and review the exercise and copy drafts; regions with weights. Integrity tests. Commit.
3. **Engine.** context → split → volume → templates → candidates → generate → coverage → prescribe → progression → explain. Unit, property and exhaustive tests. Commit after each green slice.
4. **Stats.** PRs, streak, volume. Tests. Commit.
5. **DB layer.** Schema v1, repo functions, autosave semantics, backup export/import with valibot. Tests with fake-indexeddb. Commit.
6. **Design system.** Tokens, base, components (Button, Chip, Sheet, Stepper, Toggle, Segmented, Ring, Icon, Toast, TabBar, Keypad). A component test for Sheet focus handling. Commit.
7. **Parallel art (subagents).** Muscle map in `src/ui/muscle-map/`, demo rig in `src/ui/demo/`. Strict contracts; neither touches other files.
8. **Screens.**
   - Onboarding, then plan reveal and why, then Plan and the alternatives sheet.
   - Home, then Workout (set rows, keypad, rest bar, effort, swap, PR toast), then Summary and celebration.
   - Progress (history, exercise detail, body weight), then More and Settings (modules, units, Savage, data).
   - Commit per screen.
9. **PWA.** Manifest, icons, `sw.ts`, update prompt, CSP meta plugin, `persist()`.
10. **Edge phase (7).** Under-13, youth, 65+, injuries, 1–2 days, bodyweight-only, stale workout, imports.
11. **E2E, screenshots, verification, reviews and reinforcement** (phases 8–13).

## Test strategy

| Layer                     | What                                                                                                                                                                                                                                                                                                                                     | Tooling                          |
| ------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------- |
| Data integrity            | enums, unique ids, refs resolve, exactly one primary region, string caps, coverage matrix ≥ thresholds per equipment profile; copy counts, savage rules, banned words, no markup                                                                                                                                                         | Vitest (node)                    |
| Engine                    | split matrix table tests; exhaustive matrix (experience × goal × days × minutes × equipment) asserting invariants; fast-check over random profiles including injuries and ages; **swap-safety property** (random alternative per slot keeps every required region ≥ its guaranteed coverage); determinism (same input → deep-equal plan) | Vitest + fast-check              |
| Progression / PR / streak | table-driven cases from §A.13.6, unit rounding, week boundaries, paused weeks, DST-safe dates                                                                                                                                                                                                                                            | Vitest                           |
| DB                        | migrations, active-workout autosave and resume, export → import round-trip, import rejections (pollution, oversize, unknown keys, out-of-range, future version) leave data intact                                                                                                                                                        | Vitest + fake-indexeddb          |
| Components                | onboarding happy path, set logging updates the DB, rest timer with fake timers, sheet focus                                                                                                                                                                                                                                              | Vitest + Testing Library + jsdom |
| E2E                       | full first-run flow on a 390×844 Android profile; offline reload keeps working with data; zero CSP violations and zero cross-origin requests; screenshots                                                                                                                                                                                | Playwright (system Chrome)       |
| Budget                    | initial JS ≤ 160 KB gzip, CSS ≤ 20 KB, fonts ≤ 2 files / 100 KB, precache ≤ 1.5 MB                                                                                                                                                                                                                                                       | `scripts/check-budget.ts`        |

## Skeptical senior-engineer critique (round 1) → revisions

1. _"The allocation loop is a mini-optimiser; you'll spend the night debugging it."_ → Kept, but bounded: a fixed iteration cap, deterministic ordering and a pure function, with property tests written **alongside** it rather than after. If it isn't converging by mid-build, fall back to templates with fixed set counts plus a coverage check (the plan already enforces coverage separately).
2. _"Guaranteed coverage via min-over-alternatives will be too pessimistic. Flies as an alternative to bench give delt_front 0, so you'll add front-delt slots nobody needs."_ → Main slots only accept compound alternatives, and `delt_front`, `lower_back`, `chest_lower`, `brachialis`, `forearms` and `adductors` are "indirect OK" regions that never trigger new slots. Coverage _warnings_ use guaranteed numbers; the _display_ uses actual picks.
3. _"Storing sets in a separate table makes the active workout awkward."_ → The session row holds the plan snapshot (exercise list, prescriptions, order) and a `draft`. Sets are separate rows written on Set done. Undo deletes the row. The resume path reads both.
4. _"Two art subagents writing into the repo while you edit will collide."_ → Each owns exactly one new directory and receives the shared types as read-only. They don't run git and don't edit shared config. I integrate and commit.
5. _"Plan regeneration will orphan history."_ → History is keyed by `exerciseId`, not by plan. Regenerating creates a new plan, keeps all sessions, and restarts the mesocycle count.
6. _"Too many screens for one night."_ → The P0 list is the contract. P1 items are only started after the P0 E2E test passes.
7. _"An exhaustive matrix plus fast-check could make the test suite slow."_ → The generator is pure and fast (< 2 ms per plan target). The matrix is ~1,800 plans; fast-check is capped at 300 runs per property in CI mode.

Round-2 critique found no new structural issue. The remaining risk is art quality, which Phase 9's screenshot review addresses.
