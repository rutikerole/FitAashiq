# FitAashiq — Overnight Log

Running log of what was done, why, what is blocked, and what is next.
Newest phases are appended at the bottom.

**Current state (kept up to date):**

- **Production:** v1 is live at https://fit-aashiq.vercel.app from `main`. Every push to `main` deploys.
- **v2 "Ishq Mode":** in progress on `v2/ishq` (Vercel preview). It merges to `main` only after two consecutive clean verification passes. Spec: `docs/V2_BRIEF.md`; decisions: ADR-027 to ADR-031.
- **Verification:** 80 passes so far. Every finding is fixed with a test that fails without it, or is recorded below.
- **Real-phone checks for the owner:** `docs/PHONE_CHECKLIST.md`.

---

## Phase 0 — Environment (2026-11-27)

- Machine: macOS 26.6, 8 cores, 8 GB RAM. Node 26.13, npm 11.20, git 2.50. Google Chrome installed. No Xcode simulators / Android emulator.
- **The brief said the folder was empty. It was not.** It contained an untouched `create-vite` React + TypeScript template (Vite 8.4, React 19.3, TypeScript 6.0, ESLint 10), created minutes before the session. I took it as a hint about the owner's preferred stack, committed it _as found_ on the work branch for traceability, and replaced the demo content during scaffolding.
- Git: `main` = one empty commit (`chore: empty baseline`). All work on `overnight/fitaashiq-v1`. Git had no identity configured; I set repo-local `user.name`/`user.email` to the exact values git had auto-detected (no change of identity, it just silences the warning). Owner can rewrite authorship with `git rebase --exec 'git commit --amend --no-edit --reset-author' main` if they prefer another email.

---

## Phase 1 — Comprehend

### The goal, restated

Ship v1 of **FitAashiq**, the first AawaraAashiq app: a gym / strength / bodybuilding companion that a serious lifter would pick over Hevy or Strong **because it feels better and coaches better**, and that a beginner can trust because it explains itself. Its edge is twofold:

1. **A real coach in the box.** A deterministic, rule-based, explainable programming engine (split, volume, reps, effort, progression, deloads) built on the training literature, not an LLM.
2. **A personality.** Devotion-themed, funny, Hinglish ("gym is the mehbooba, skipping is bewafai") that roasts excuses, never people.

The signature mechanic is **region-based exercise selection**: each plan slot targets a muscle _region_; the user picks from several valid alternatives (gym and home) and can swap any time without breaking the plan, because the engine reasons about regions and coverage, not about specific exercises.

### Constraints (hard)

- v1 = gym only. Diet / focus / tasks / goals = locked tiles with funny copy; architecture must make them easy to add later.
- Pure black `#000000` OLED base, one or two passion accents, a real design system (tokens for colour, type, space, motion, radius).
- Engine: deterministic, rule-based, explainable, **works with zero network and zero LLM**.
- Media: only self-made or licence-verified assets, credited in `docs/CREDITS.md`. No scraping or hotlinking.
- Health data → privacy first: local-first, no tracking without consent, export + delete, DPDP Act (India) awareness, OWASP practices, validated input, no secrets in code, audited deps.
- Accessible (contrast, ≥44 px touch targets, reduced motion), fast (explicit performance budget), offline, one-handed, works on bad gym network.
- "Not medical advice" notice; conservative guidance for injuries and positive health screens.
- Copy: 150+ lines tied to moments, playful by default, Savage mode opt-in, never body/weight/looks shaming, never creepy or toxic, rotated so it doesn't repeat.
- Process: git on `overnight/fitaashiq-v1`, small commits, no force-push, no deploys, no secrets, nothing destructive outside this folder. No stubs, mocks passed as real, TODOs, or skipped tests.

### Success criteria (how I will judge "done")

1. A new user can go from first launch → onboarding → generated plan → "Why this plan" → picking exercises per region → logging a full workout (sets / reps / weight / effort, rest timer) → finishing with a summary and PRs, **entirely offline after first load**.
2. Plan engine is a pure, framework-free TypeScript module with unit + property-based tests proving: determinism, region coverage, volume within evidence-based bounds, session time budget respected, equipment and injury filters respected, swaps never break coverage.
3. Progression suggestions for the next session are produced from logged data by documented rules.
4. History, PRs, streak, body-weight trend and a muscle map that reflects real logged volume all work.
5. Copy bank ≥150 lines across all required moments, Savage toggle, non-repeating rotation, and an automated test that guards against banned (body-shaming) vocabulary.
6. Settings: units (metric default, imperial toggle), Savage mode, export JSON, import JSON (validated), delete all data.
7. Lint, type-check, unit/integration tests, E2E tests and production build all pass; bundle within budget.
8. README (run in 2 commands), `OVERNIGHT_LOG.md`, `docs/RESEARCH.md`, `docs/DECISIONS.md`, `docs/CREDITS.md`, screenshots in `docs/screens/`.

### Hidden assumptions and places the brief may be naive (to be tested in research)

- **"Streaks" can backfire.** A daily streak punishes rest days, which are part of training. A streak should count _planned sessions kept per week_, so rest never breaks it ("Rest day hai, breakup nahi" must be literally true in the logic).
- **"Balanced coverage" ≠ equal coverage.** Front delts get a lot of indirect work from pressing; "lower chest" barely exists as a training target separate from flat/dip work. Coverage must count indirect (fractional) sets and use evidence-based region weights, not one exercise per region.
- **Region granularity should follow evidence and function**, e.g. triceps long head (overhead work), hamstrings via hip-hinge _and_ knee-flexion, calves straight-knee vs bent-knee. Upper/lower abs is weak science and should not be sold as "regions".
- **Alternatives must respect the person's real constraints** (equipment, injuries, experience). Showing a barbell lift to a bodyweight-only user is noise; but travelling users need a way to see home versions.
- **Beginners can't estimate RIR/RPE well.** Effort input should be one tap with plain words mapped to RIR, and optional.
- **Bodyweight-only without a pull-up bar** leaves the back badly under-trained. The app should say so honestly and offer the best available options.
- **Sex** has little programming relevance per the evidence; collect it (useful for starting-load guesses and future modules) but don't pretend it changes the plan much, and offer "prefer not to say".
- **Minors and older adults** need conservative defaults. Minors also raise DPDP "verifiable parental consent" questions if any data ever leaves the device, another reason for local-only v1.
- **"Health-safety screen"**: the well-known PAR-Q+ text is copyrighted; I must write original screening questions following the published logic (symptoms / known disease → see a doctor first).
- **"App"** doesn't have to mean an app-store binary. For India (Android-dominant, low-end devices, patchy data), an installable offline PWA may beat native for v1. To be decided in research (f).
- **Bad gym network** means the app must never wait on the network: local database, service-worker precache, no remote fonts or CDNs.
- **Days per week 1–2** is legitimate (minimal effective dose) and must produce a sensible full-body plan, not an error.

---

## Phase 2 — Research (done)

Seven agents ran in parallel (science, exercise library, competitor UX, design and motion, copy bank, stack, security and privacy). All reports, with citations, are in `docs/RESEARCH.md`; its header table summarises what each track changed. The two data drafts (168 exercises, 355 copy lines) were validated by their authors' scripts and are reviewed again in Phase 5–6 before they enter `src/core/data/`.

---

## Phase 3 — Gap analysis

### Where the brief is wrong or naive (and what I do instead)

| Brief says / implies                      | Reality (source)                                                                                                             | Decision                                                                                                                                                                                                                              |
| ----------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| "Folder is empty"                         | It held an untouched create-vite React-TS template                                                                           | Keep it as the base. It fits the PWA choice (ADR-001).                                                                                                                                                                                |
| Chest regions upper / mid / **lower**     | No good evidence that "lower chest" can be trained independently; flat presses already load it (RESEARCH §B.1)               | `chest_lower` is _counted_ (and shown on the map) but never gets a mandatory slot. UI says so honestly.                                                                                                                               |
| "Balanced coverage"                       | Front delts and lower back get plenty from presses and hinges; equal coverage would waste time                               | Coverage = fractional sets vs evidence-based region weights (RESEARCH §A.13.2); some regions are "indirect OK".                                                                                                                       |
| Streak (implied daily)                    | Daily streaks punish rest; broken streaks cause drop-off; repairable or pausable streaks retain (RESEARCH §C.5)              | **Weekly** streak of planned sessions; rest days can never break it; sick / injured / travel can pause a week.                                                                                                                        |
| Health-safety screen (PAR-Q style)        | PAR-Q+ licence forbids app use without written permission (RESEARCH §A.11)                                                   | Ten original questions on one screen with a one-tap "None of these" path; any yes → conservative mode; chest pain or fainting → plan locked until the user attests clearance.                                                         |
| Seed line "kisi aur gym ke chakkar mein?" | Jealousy / possessiveness is exactly the "toxic" the brief bans                                                              | Cut. Ghosting / seen-zone jokes keep the romance metaphor without control.                                                                                                                                                            |
| Collect height and sex                    | Neither changes the programme per the evidence; DPDP-style minimisation says don't collect what you don't use                | Both are collected (the brief asks, and the diet module will need them) but are **skippable**, and the "Why this plan" screen says plainly they don't change the plan. Sex is used only to choose gendered Hinglish lines.            |
| RPE/RIR per set                           | Extra input between every set slows logging; effort in plain words per exercise is the best-retained pattern (RESEARCH §C.2) | One optional plain-word effort tap after an exercise's last set (Aasaan / Sahi / Bas ho gaya / Fail), mapped to RIR. Per-set RIR stays editable for nerds.                                                                            |
| Rest timer alert in background            | Offline PWAs cannot schedule local notifications (Notification Triggers is dead) (RESEARCH §C.4, §F.1)                       | End-timestamp timer + Screen Wake Lock during workouts + vibration/sound when visible, stated honestly in-app. Capacitor wrapper later if needed.                                                                                     |
| "Several alternatives incl. gym and home" | Showing exercises the user cannot do is noise                                                                                | Alternatives are filtered to the user's equipment, plus a **"Aaj ghar pe" (today at home)** switch that re-picks a whole session for different equipment while keeping its regions. Only the region-based design makes this possible. |

### Risks (ranked) and mitigations

1. **Exercise data accuracy.** It is machine-researched. → A validator test suite (enums, refs, one primary region per exercise, coverage matrix) plus an independent exercise-science review agent in Phase 10.
2. **Engine edge cases** across roughly 10⁵ input combinations. → Exhaustive matrix tests on the core axes plus fast-check properties (determinism, time budget, filters, coverage, swap-safety).
3. **Data loss** (crash mid-workout, storage eviction, cleared site data). → Every set is committed in one transaction, a debounced draft, `navigator.storage.persist()`, backup nudges, export/import.
4. **Copy brand-safety.** → A banned-vocabulary and markup test over the whole bank, Savage off by default and forced off for under-18s, no wit on medical, privacy or destructive screens.
5. **Art quality** (muscle map, demos) looking amateur. → Stylised anatomy with negative-space grooves, a parametric rig (no hand animation), and screenshot review in Phase 9.
6. **Bundle size** on low-end Android. → Budget script in the pipeline (initial JS ≤ 160 KB gzip). Valibot and heavy screens are lazy-loaded.
7. **iOS limits** (no vibration, sound needs a gesture). → Progressive enhancement only; the core flow never depends on them.
8. **Scope** for one night. → Strict priority order (P0 core loop → P1 delight → P2 nice-to-have) in `docs/PLAN.md`.

### Edge cases the build must handle (each gets a test)

- Age under 13 (friendly block, **nothing stored**), 13–17 (youth mode), 50+, 65+ (day cap 4, beginner volumes, RIR ≥ 2).
- 1 and 2 days/week (full body, minimal effective dose, honest "time tight" warning). Beginner asking for 5–6 days (beginner volume cap, shorter sessions, ≥ 1 rest day).
- Bodyweight-only with no extras (no lat option → honest gap message and a ₹300 band suggestion). Home dumbbells with no bench.
- Injuries at several joints at once (stress-2 exercises hidden; a region with zero safe candidates is dropped _with an explanation_, never silently).
- 30-minute sessions on high-volume goals (scale towards the floor; report regions under target).
- Health screen locked, pregnancy, unwell (re-ask later).
- Mid-workout reload, crash or second tab (resume from DB). A workout left open for hours (stale → prompt to finish or discard). Workouts that span midnight.
- Unit switch mid-workout (kg is canonical; display converts). Imperial increments (5 lb / 10 lb).
- Swapping an exercise to one with a different load type (weight → reps → time). Progression history is per exercise, so this stays correct.
- First-ever log of an exercise: no fake "PR", a "baseline" marker instead. e1RM only for reps ≤ 10.
- Import of a malformed, huge, future-version or prototype-polluting file → rejected, existing data untouched.

---

## Phase 4 — Plan (done)

- 20 ADRs in `docs/DECISIONS.md`, and the build plan with test strategy and two rounds of skeptical critique in `docs/PLAN.md`.
- **Overrides of research recommendations, with reasons:**
  - The UI body font is the system font, not Geist. This keeps the font budget at 2 files.
  - The two OFL font files are vendored into `src/ui/fonts/` with their licences, rather than kept as npm dependencies.
  - The `.npmrc` keeps a **7-day release cooldown** (`min-release-age=7`), a supply-chain control. So the toolchain is pinned to the newest versions at least 7 days old: Vite 8.3.8 instead of 8.4.0, Vitest 5.1.1, typescript-eslint 8.73.0, ESLint 10.15.0, fast-check 4.10.3.

## Phase 5 — Baseline (done)

- Strict TypeScript project references: `core` (no DOM lib, so engine purity is checked by the compiler), `app`, `sw` and `node`.
- ESLint strictTypeChecked + react-hooks + jsx-a11y-x, a ban on HTML/eval sinks, and an import-purity rule for `src/core`. Prettier.
- Vitest (jsdom + fake-indexeddb), Playwright on the installed Chrome, and vite-plugin-pwa (injectManifest, prompt-to-update).
- A CSP meta tag added only to production builds, and a performance-budget script.
- All checks were green before any feature work (commit `42d48ad`).
- `npm audit --omit=dev`: 0 vulnerabilities. Dev-only: 5 moderate advisories (minimatch ReDoS via eslint-plugin-jsx-a11y-x / glob). These are build-time tools only and do not ship. `npm audit signatures`: all verified.

## Phase 6 — Core implementation (done)

Built so far:

- **Engine.**
  - Region model (24 regions) and the 168-exercise library.
  - Split matrix, weekly fractional-set targets, and a deficit-driven allocator with time budget and per-session limits.
  - Swap-safe _guaranteed_ coverage, prescription derived from the chosen exercise, double progression with plate-true rounding, block position from completed sessions, and the "Aaj ghar pe" session re-pick.
  - Explanations generated from rule ids.
- **Stats.** PRs (Epley ≤ 10 reps; the first log is a baseline; only earlier sessions count), weekly streak with paused weeks, region volume and heat, moving average.
- **Copy.** Rotation with savage and gender filters; the brand-safety test.
- **DB.** Dexie schema v1 with strict durability; one transaction per set; resume after reload; "sirf aaj" vs "hamesha" swaps; a hardened backup import (size cap, pollution-stripping reviver, bidi stripping, strict valibot schemas, all-or-nothing replace).
- **Design system and components.** Tokens, base, Button, Choice/Toggle/Segmented/Stepper, Sheet (native `<dialog>`), Keypad, Ring, Toast, TabBar, Layout.
- **Screens.** Onboarding, PlanReady, Why, Plan (+ alternatives sheet), Home (+ skip-excuse and at-home sheets), Workout (set dock, rest dock, effort, edit, swap, PR celebration), Summary, Progress, ExerciseDetail, More (modules, settings, health, data), Blocked.
- **Art (parallel subagents).**
  - The original SVG muscle map is done and committed.
  - The parametric exercise-demo rig is in progress.

Engine fixes found by running real profiles (before tests were written):

1. Gym beginners got pull-up negatives as the main lat lift. Loadable exercises now rank higher at the gym.
2. Back squat was followed by front squat on the same day. A second slot for the same region on one day is now an accessory.
3. 30-minute strength sessions had only 2 exercises. Only the first main lift is "heavy" in short sessions, and rests are capped for ≤ 30 min.
4. A 15-year-old's session grew to 11 exercises. There is now an exercise cap per session by experience and session length.
5. Set 2 of a first-ever session showed as a "PR" because it was heavier than set 1. PRs now only count against earlier sessions, and each exercise is celebrated once per session.

- **Exercise demos (subagent).** A parametric figure rig with key poses for all 31 movement patterns animates all 168 exercises (210 rig tests). It is lazy-loaded so it stays out of the initial bundle.

## Phase 7 — Edges (done)

Handled and tested:

- **Age and health gates.** Under-13s are stopped and nothing is stored (E2E-verified). Youth mode, 50+ and 65+ modes. Chest pain or fainting locks the plan until clearance. Pregnancy requires clearance and then runs a pregnancy-safe mode. "Unwell or recovering from surgery" blocks the plan until the user taps "I'm better" (fixed after review).
- **Low frequency, short sessions.** 1–2 days per week, and 30-minute sessions with tighter rests and a warm-up only on the heavy lift.
- **Limited kit.** Bodyweight-only without a bar: honest "no exercise with your kit" warnings and the ₹300-band hint; main regions fall back to a sibling region, so no day loses its push or pull.
- **Injuries.** Stress-2 exercises are hidden. Caution lifts are never "heavy" (8+ reps, RIR ≥ 3).
- **Crash safety.** A reload mid-workout lands back in the workout (E2E). Double-tapping Start, or a second tab, can't create two workouts. A stale workout can be finished as it was.
- **Offline.** Reload offline keeps the app and its data (E2E).
- **Migrations.** DB v1 → v2 is tested with a real upgrade, and backups have a format-1 → 2 migration.
- **Imports.** Malformed, oversized, future-format, polluted, unknown-exercise and dangling-reference files are rejected, leaving existing data untouched.

## Phase 8–9 — Test and verify end to end (done)

- **515 unit and integration tests** in 15 files. Engine coverage is ≥ 90% statements and lines (gated). They include an exhaustive matrix of 2,250 profiles, fast-check properties (invariants, determinism, **swap-safety**, rotation never repeats), brand-safety checks on the copy bank, DB integration tests against real Dexie, and component tests.
- **4 Playwright E2E specs on the production build** (service worker, CSP), run on installed Chrome. The full first-run flow includes a swap, a workout, a reload mid-workout, the summary, progress and **offline reload**. There are also an under-13 block test and a bodyweight user with the skip-excuse flow. Every spec asserts **zero CSP violations, zero cross-origin requests and zero page errors**.
- **Screenshots of 16 key screens** in `docs/screens/`, captured by `e2e/screens.spec.ts` driving the real UI, including a real PR in the 4th workout. I reviewed every screenshot by eye.
- **Performance budget:** initial JS 155.7 KB gzip of 160, CSS 7.2 of 20, fonts 96.7 KB in 2 files, precache 808 KB of 1.5 MB.

## Phase 10 — Adversarial review (done; 3 fresh reviewers)

| Reviewer                                   | Findings                | Outcome                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| ------------------------------------------ | ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Bugs & security                            | 19 (1 critical, 3 high) | All fixed except the PLAUSIBLE clickjacking note, which is mitigated with `public/_headers` (`frame-ancestors 'none'`, `X-Frame-Options: DENY`) for whenever the app is hosted. Fixes include self-validating exports, clamps, one active workout, sets keyed by slot and exercise, deloads excluded from history, a graduation switch, swaps preserved across rebuilds, catalogue and cross-row import checks, week keys (DB v2), a safe router decode, lazy-chunk retry and an error-screen escape hatch.                                                                                            |
| UX & accessibility (with axe on 17 states) | 22                      | All fixed apart from the deferred items below. Fixes include an always-visible set panel with a compact rest bar (1 tap per set), stacked full-size steppers, two-step discard, effort asked for the last exercise, a swap button on every card with "Sirf aaj" as the default, auto-advancing onboarding (about 12 taps), focus and title on every route and step, a live "Rest khatam" announcement, a native-dialog PR overlay, demo pause, 44 px segments and a wider heat ramp. Copy: removed the "sach-sach batana" implication and the savage soreness lines (soreness can be an early injury). |
| Exercise science                           | 24                      | All safety items fixed. Fixes include the unwell blocker, rep floors only for loaded lifts, pregnancy exclusions (prone, inverted, fall risk, `lower_back:2`), ankle/neck/back/hip stress flags, good morning moved to level 3, deadlift as the strength hinge, caution prescriptions, short-session time model, unilateral timing, pull-ups rested as compounds, sibling fallback, variety that never raises risk, and an honest frequency text.                                                                                                                                                      |

### Deferred (documented, not silently skipped)

These are real improvements that didn't fit tonight; none is a safety issue.

1. ~~**Supersets**~~ (done after v1, ADR-025) (antagonist pairing) to pack more volume into 30–45-minute sessions. They would remove most "time is tight" warnings for 1–2 days a week.
2. ~~**Volume progression across blocks.**~~ (done after v1, ADR-026) Weekly sets currently stay at the evidence-based _start_ value; the `max` column is there for a +1–2 sets per block rule.
3. **Strength-goal specificity.** Bench and squat run heavy once a week; a heavy day plus a volume day would be better.
4. **Senior extras.** Power cues ("up fast, down slow") and one balance or carry slot.
5. **A separate postpartum flag.** Currently it is treated like pregnancy, which is conservative.
6. **Equipment-specific load steps.** For example 5 kg machine stacks or 2 kg dumbbell racks (a gym-profile setting).
7. **Background rest-timer alert.** An offline PWA cannot schedule notifications. The app keeps the screen on and announces the end in the foreground. A Capacitor wrapper can add native notifications (ADR-012).
8. **Trusted Types.** The policy is drafted but not enforced; it needs an enforcement E2E run with the service-worker registration path (ADR-016).
9. **Drag-to-close sheets.** The misleading grip was removed instead.

## Phases 11–13 — Rethink, regression sweeps, reinforcement loop (done)

**Rethink (Phase 11).** Is this the simplest correct solution? Things I removed or simplified rather than added:

- The template's devtools packages.
- Two font npm packages, replaced by two vendored files.
- A Geist web font: the system UI font is used instead.
- The sheet grip, which promised a drag that didn't exist.
- Copy-bank lines that crossed the brand-safety line.
- Cross-region ladder links, which broke the coverage invariant.

Nothing in the stack is speculative: no state library, no router library, no chart library, no CSS-in-JS. Diet, focus, tasks and goals are registry entries only (ADR-019).

**Reinforcement loop (Phases 8–13).** Fresh verification reviewers were run until two consecutive passes came back CLEAN. Every pass re-ran unit, E2E, lint, typecheck, build and budget (`npm run check-all`, exit code checked).

| Pass | Kind                                                                                                                                                   | Result                | Notable fixes                                                                                                                                      |
| ---- | ------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1    | Regression review of the first fix batch                                                                                                               | 12 findings           | v2 upgrade dedupe; graduation walk; rebuild re-picks; PR dialog reopen loop; discard reset; transactional single-session; cancellable auto-advance |
| 2    | Fresh review                                                                                                                                           | 4                     | Graduation persists on finish only; swaps never promote                                                                                            |
| 3    | Fresh review                                                                                                                                           | 2                     | At-home graduations never touch the plan; legacy swaps                                                                                             |
| 4    | Fresh review                                                                                                                                           | 3                     | Graduation within slot region/role; finish never throws; `swapped: false` stamp                                                                    |
| 5    | Fresh review                                                                                                                                           | 1 (high)              | Push-up ladder data rebuilt within regions, plus a data test                                                                                       |
| 6    | 288 profiles × 45 sessions simulation                                                                                                                  | 2                     | Rep cap never lowers targets; `graduated` flag is kit-bound                                                                                        |
| 7    | Fresh review                                                                                                                                           | 1                     | A graduation clears an earlier swap flag                                                                                                           |
| 8    | Randomised long-run simulation (4 seeds × 40–60 profiles × 30–70 sessions, swaps, discards, at-home, deloads, rebuilds, mid-way export → import) + E2E | 2                     | Target clamps (a typo can't break backups); "fail" at the top of the range holds                                                                   |
| 9    | Long-run simulation on 6 new seeds                                                                                                                     | **CLEAN**             | (none)                                                                                                                                             |
| 10   | Fresh user walkthrough in the real build + code read                                                                                                   | 2, then 1 → **CLEAN** | Block continues across same-shape rebuilds; local-date backup name; `levelSince` stops double level-up                                             |
| 11   | Long-run simulation on HEAD (6 new seeds) + block-carry / levelSince checks                                                                            | **CLEAN**             | none: passes 10 and 11 are two consecutive clean passes on the same code                                                                           |

**Final state** (see the last line of this log for the closing check):

- 529 unit and integration tests;
- 4 E2E specs on the production build;
- engine coverage about 95% statements;
- initial JS 156.3 / 160 KB gzip;
- precache about 810 KB;
- zero CSP violations and zero third-party requests;
- `npm audit --omit=dev`: 0 vulnerabilities.

---

## What's blocked / needs a human

1. **Legal (DPDP).** Fiduciary status for on-device-only data, and parental consent if sync is ever added for under-18s. The questions are listed in `docs/RESEARCH.md` §G.4 and §G.8. Nothing in v1 sends data anywhere.
2. **Real-device checks I could not do here** (no Android device or iPhone attached):
   - OLED smear at low brightness;
   - Android vibration patterns;
   - iOS 18+ standalone behaviour and wake lock;
   - Chrome's `storage.persist()` decision after install;
   - whether IndexedDB survives hard kills on real phones. In emulation, Chrome once lost the database after a kill, with storage not persistent (pass 24).
   - the 350 ms double-tap guard on real touch screens: does it ever eat a deliberate tap?
3. **Deploy.** Not done, by instruction. `public/_headers` is ready for Netlify or Cloudflare Pages (CSP with `frame-ancestors 'none'`, HSTS, nosniff, Permissions-Policy). Any static host works because it's a hash-routed SPA.
4. **Git identity.** Commits use the auto-detected local identity. To rewrite: `git rebase --exec 'git commit --amend --no-edit --reset-author' main`.
5. **Added after v1:**
   - **Real-device checks:**
     - Licence links opened from an installed iOS app while offline (Safari keeps its own storage).
     - The update flow across two real installed windows. It was tested only with Playwright and two builds.
   - **At deploy time:**
     - Exclude nothing extra: the build manifest now lands in `dist-meta/`, outside `dist`.
     - Decide on HSTS `preload`, which is not set (pass 47).
     - Pick the host; `public/_headers` covers Netlify and Cloudflare Pages.

## Next steps (in order of value)

0. From the verification loop: a "restore from backup" entry on the welcome screen, arrow-key radio groups, and real-phone checks of the double-tap guards (see "needs a human").

1. ~~Supersets for 30–45-minute sessions~~: done after v1 (ADR-025).
2. ~~Volume progression across blocks~~: done after v1 (ADR-026).
3. Strength-goal heavy/volume days for the main lifts. Senior power, balance and carry slot. A postpartum flag separate from pregnancy.
4. Gym equipment profile (dumbbell steps, machine stack increments) for perfectly loadable targets.
5. A Capacitor wrapper for background rest alerts and native haptics, and a Play Store listing (or TWA via Bubblewrap).
6. Diet module: flip the registry entry, add `diet_*` tables in Dexie v3 and a backup section (ADR-019).
7. Enforce Trusted Types after an E2E run under enforcement (ADR-016).
8. Before any Dexie schema change (v3 for the diet module): every migration that changes a row's shape must also read the old shape, as `weekOf` does (ADR-003). Old tabs keep writing the old shape until they reload.
9. Small known gaps, all low-impact and recorded in the passes below:
   - Progress reads every set; records need them all.
   - On a first visit with a wrong `navigator.onLine`, a pending update reload waits for an `online` event.
   - A Shift+Reloaded tab ignores the next takeover (it is caught by the stale-chunk and `versionchange` paths).

---

## Closing check (end of the overnight v1 run; for today's figures see "Current state" at the top)

`npm run check-all` exit 0:

- Prettier, ESLint (0 warnings) and `tsc -b` pass.
- **529 tests** pass, with engine statement coverage **95.4%**.
- The production build passes the budget: initial JS **156.3 / 160 KB** gzip, precache **811 KB**.
- **4/4 Playwright E2E** specs pass, and screenshots were regenerated.
- `npm audit --omit=dev`: **0 vulnerabilities**.

---

## After v1: continued session (2026-11-28)

The owner said "keep going", so I worked down the "Next steps" list in order. Each change followed the same loop: build, test, review by a fresh subagent given only the diff, fix, then a full `check-all`.

### 1. Supersets for short sessions (ADR-025)

- **What changed.** Plans of 45 minutes or less pair exercises that don't compete. Main lifts are never paired, and pairs are off in pregnancy mode and for 65+. The logger runs A1 → A2 with no rest, then one rest for the pair.
- **Result.** Measured on 900 profiles:

  | Session length | "Time is tight" before | After | Working sets/session |
  | -------------- | ---------------------- | ----- | -------------------- |
  | 30 min         | 95%                    | 84%   | 9.7 → 11.0           |
  | 45 min         | 82%                    | 55%   | 13.0 → 14.8          |

- **Review found:**
  - a reload after A1 lost the A2 focus;
  - the quick workout picked an accessory;
  - the rest ring was the wrong length after a reload;
  - screen-reader labels ran together.

  All are fixed and covered by regression tests. The reload test was checked to fail without the fix.

- **Bug that predated supersets.** Default exercise picks could cost more time than budgeted: 295 of 3,780 plan days were over by up to 9.5 minutes. Picks now match the budgeted time class, and the invariant test times the actual picks.

### 2. Volume progression across blocks (ADR-026)

- **What changed.** A recovered block raises weekly volume, but only if the sessions have room. Growth is additive: a step never takes sets from any muscle, and a property test checks this across 125 profiles × every step.
- **Result.** 50–127 of 150 profiles per session length can grow, by +2.5 (30 min) to +17.5 (90 min) sets a week at full growth. Full sessions stay as they are and claim nothing.
- **Review found** that the first version claimed sets it didn't add, let a mid-block rebuild hide "fail" ratings, treated unrated blocks as recovered, and rebuilt twice on a double tap. All are fixed and tested.

### Checks

`npm run check-all` exit 0:

- **557 tests**, statement coverage **96.1%**;
- initial JS **158.3 / 160 KB** gzip;
- **4/4** end-to-end tests.

Two runs failed only on time. A matrix test took 196 s instead of about 5 s, and an end-to-end test spent 13.9 minutes waiting on an onboarding control the change doesn't touch. Both passed unchanged on rerun, so I put them down to machine stalls and contention (a reviewer was running tests at the same time). I didn't raise any timeout.

### Verification passes 12–13 (both found problems, so the loop continued)

- **Pass 12** was a walkthrough of the real build in Chrome as a 45-minute lifter. The superset flow, reloads, quick workout, "Aaj ghar pe" and the volume card all worked. It found:
  - The "Why this plan" _title_ still showed the raised target ("About 12 sets per muscle") after a raise. It now shows the start volume; the body reports the sets really added.
  - The list never scrolled to the card being logged, which hid it behind the set panel in supersets. The current card now scrolls to just below the header (smoothly unless reduced motion is on).
  - A swap dropped the user's added set. Added or removed sets are now kept for the slot.
  - Some pairs needed two stations at once (barbell bench + row, pulldown + hip thrust). Two loaded compounds are no longer paired. At 30 minutes the warning rate went from 152 to 154 of 180 plans (11.0 → 10.8 sets/session); 45 minutes is unchanged.
  - Wording: Plan Ready now explains "+"; the Plan screen joins the cards of a pair; the "Why" example pairings match the real ones.
- **Pass 13** simulated 18,739 random sessions through the repository: random efforts, at-home and quick sessions, discards, deloads, swaps, profile edits and backup round trips. **No violations** of the superset or volume invariants. It found one bug that predated v1: an early ("I'm wrecked") deload in block 3 or later reset the block number shown on the Plan screen and stored on sessions. Fixed in `blockPosition`, with a test.
- **Size budget.** The copy bank now loads on first use. Initial JS went from 158.3 KB to **148.5 / 160 KB** gzip, leaving 11.5 KB of headroom.

`npm run check-all` exit 0: **559 tests**, coverage **96.1%**, **4/4** end-to-end tests.

### Verification passes 14–15 (both found problems, so the loop continued)

- **Pass 15** was an adversarial review of everything since v1. It confirmed several things hold:
  - plans are deterministic across 2,250 profiles at every volume step;
  - step-0 plans are byte-identical to before staged allocation;
  - the time budget holds with actual picks across 9,150 plans;
  - coverage never drops from step to step.

  It found two problems:
  - **A second early deload miscounted the block** (display only). `startManualDeload` now stores the block it ends (`manualDeloadBlock`).
  - **A failed post-finish plan update was invisible.** Finish failures are now surfaced: `PlanUpdateError`, plus a toast saying whether the workout was saved.

- **Pass 14** was a walkthrough of the real build. Offline, CSP, reduced motion, scroll and pair flow were all fine. It found:
  - **Bug: A1 never got its effort question** (A2's prompt overwrote it), costing progression and volume evidence. Effort prompts are now a short queue, at most one pair.
  - **Accessibility:** "+ Set" and "− Set" were both named "Set". They now say "Add a set to X" and "Remove a set from X". A polite live region announces "Superset: now A2 …, no rest" and "Rest 90 seconds. Next: …".
  - **"Last set" hype lines came after the last set.** They now appear inside the set panel when an exercise's last set comes up, so no toast covers the card. One line implied the workout was over and was reworded.
  - **Home pairs that need re-plating.** At home at least one half of a pair is unloaded (bodyweight or timed), with one set of adjustable dumbbells in mind. The same check runs on "Aaj ghar pe" sessions. Cost: at 45 minutes, home pairs drop from 1.9 to 1.2 per session (14.4 → 13.8 sets); the 30-minute warning rate improved slightly (56 → 54 of 60).
  - **Nits:** swap options no longer repeat the exercise name (the demo is decorative there, and still poses are no longer called "animated"); the set-panel header no longer wraps; "Why" states the real pair range per session ("1–2 pairs").
- **Found while testing the pass 14 fixes: a dropped tap.** In a superset the panel moves to A2 the moment A1's set is written, but the old "busy" guard ignored taps until the rest timer was saved too. A quick tap on A2 was silently lost. Now a second tap from the same screen state counts as a double tap and logs nothing, and any later tap is queued, never dropped. Save errors show a toast. Both directions are tested (each test fails without its fix). The rest clock is read in `startRest`, not in component code.

`npm run check-all` exit 0: **567 tests**, coverage **96.1%**, initial JS **149.0 / 160 KB**, **4/4** end-to-end tests.

### Verification pass 17: model-based fuzzing of the logger (found problems)

Pass 17 drove the real workout screen in jsdom with random seeded action sequences against a reference model: 32 sessions, 816 actions, 73 reloads. As a control, it injected five wrong model behaviours, and each one was caught. There were **no violations** in set logging, double-tap handling, rest timing, `afterSet` flow, ring length or live-region text. It found:

- **Effort questions were lost on reload** (66 of 73 reloads), and jumping out of order could push A1's question out of the two-item queue. Questions are now derived from saved data: every finished, unrated exercise stays askable, most recently finished first. They survive reloads, and nothing is dropped.
- **Identical consecutive announcements** ("Rest 150 seconds." twice) were probably not re-read. The live region now alternates a trailing no-break space.
- **Untested edge it flagged: right after a reload, the first render pointed at the first exercise** before the logged sets loaded, so a tap then could log on the wrong exercise. The set panel now renders only once the sets have loaded, and "Set done" is ignored until then.

All three are covered by new logger tests: a reload keeps the question; an out-of-order A1 → B1 → B2 jump gets all three asked.

`npm run check-all` exit 0: **569 tests**, **4/4** end-to-end tests.

### Verification pass 16: real build on a throttled phone (found problems)

Pass 16 ran the production build with the CPU slowed 6×, at 360×740. Kill and reload, home pairs (4,320 plans swept), Summary, Progress and history were all fine. It found:

- **Bug: double taps logged two sets.** On a slow phone the screen updates 25–40 ms after a tap, and a double tap's second touch lands 44–102 ms later. The "same screen state" guard alone missed every one (10–12 sets meant, 15 logged). The same timing let one double tap rate the _next_ exercise's effort, and open the finish sheet after the last set.
  - Fix: a **350 ms time-based guard** (`src/platform/tapGuard.ts`) on "Set done", the effort answers and "Workout poora karo". No real set follows another that fast; Android counts under 300 ms as a double tap. During the window the buttons show `aria-disabled` and dim, rather than silently ignoring taps. They aren't `disabled`, so keyboard focus stays put.
  - The guard was first stuck "on" when a timer fired a hair before the clock said the window was over. It now re-checks instead of giving up; there's a unit test with a skewed clock.
- **Keyboard:** it took 58 Tabs to reach "Set done". A skip link ("Skip to the set panel") now comes first. Focus no longer falls to `<body>` after the last set or the last effort answer; it moves to the set panel's first control.
- **Announcements in straight sets** now name the next set as well: "Rest 150 seconds. Next: Goblet Squat, set 2 of 3."
- **Carries count as loaded** (they need dumbbells) for home pairing: `needsWeights()` judges by kit, not exercise type. Bands count as unloaded.
- A rest line that claimed "80% ho gaya" at the start of a rest was reworded.
- **Found while testing these: a user's card tap could be overridden.** In a superset, the logger's automatic "go to A2" move ran a few milliseconds after the set was saved. A card the user tapped in that gap lost out, so the next set was logged on the wrong exercise. Automatic moves now apply only if the user hasn't picked an exercise since the tap.
- Each new test was checked to fail without its fix. The effort double-tap test freezes the guard's clock so jsdom's speed can't decide the result. Two flaky test assertions were traced to React reusing a DOM node, not to app behaviour, and rewritten to assert the real property. The full suite then passed 8 of 8 runs under coverage.

`npm run check-all` exit 0: **573 tests**, coverage **96.1%**, initial JS **149.1 / 160 KB**, **4/4** end-to-end tests.

### Verification passes 18–19 (no data bugs; small issues fixed)

- **Pass 19** was model-based fuzzing again: 32 sessions, 1,610 actions, 207 deliberate double taps, 249 reloads (37 mid-write), plain and under coverage. **No violations** of any hard invariant: one set per accepted tap, on the right exercise; double taps add nothing; rest follows `afterSet`; every finished exercise gets rated; the guard always released (worst 364 ms). Two small inconsistencies, both fixed with tests that fail without the fix:
  - After a reload the panel could leave a half-done exercise whose superset partner was already finished. It now resumes on the exercise last worked on while it still has sets.
  - When the user picked a card while a set was saving, the live region still announced the superset's automatic next. It now says "Set saved.", and a rest announcement drops "Next".
- **Pass 18** was the throttled real-phone re-run. Results:
  - 15 double taps logged 15 sets.
  - Effort double taps never rated the next exercise.
  - All catch-up taps 400–600 ms apart counted; taps under about 330 ms were ignored _visibly_.
  - Card taps during a save went where the screen showed.
  - 66 forced Chrome kills lost or duplicated nothing.

  It found three issues, all fixed:
  - **Focus still fell to `<body>`** after the last set, the last effort answer, or skipping or ending a rest: the one-shot refocus flag was cleared too early. Focus recovery is now continuous: whenever focus was in the set panel and lands on `<body>`, it returns to the panel. The test fails without it.
  - **Effort buttons didn't dim** during the guard window. A class-name clash (`.skip` already existed) had silently stopped that CSS from being added.
  - **The skip link** is now the first Tab stop, before the header.

`npm run check-all` exit 0: **576 tests**, **4/4** end-to-end tests. Five extra full-suite runs under coverage all passed.

### Verification passes 20–21 (no data bugs; minor issues fixed)

- **Pass 20** was the throttled real-phone run again, keyboard-only end to end. Data was solid:
  - 67/67 sets and 28/28 ratings at human pace;
  - double taps 42–135 ms apart: 33/33 sets, 14/14 ratings;
  - catch-up taps: 17/17 counted;
  - 24 Chrome kills: nothing lost or duplicated;
  - Summary, Progress and history matched the database.

  It found:
  - **The skip link wasn't the first Tab stop in practice.** A new screen focuses the `<h1>`, which came after the link, so the first Tab hit "Finish". The link now sits right after the heading and before every other control.
  - **The rest bar appears under the finger** about 80 ms after "Set done", so a tap meant for a card could land on "−15". −15, +15 and Skip now share the 350 ms guard and dim while it's on.
  - **Effort questions appeared silently** for screen readers. The rest announcement now leads with "X kaisa laga?", and answering one announces the next.
  - **Known limitation, not fixed:** a dumbbell-only "Aaj ghar pe" session can run about a minute over its time budget. At-home re-picks were never time-guaranteed, because the plan is budgeted on the usual kit.

- **Pass 21** was model-based fuzzing (about 1,640 actions, 129 reloads, 157 picks during a save) plus an adversarial review of everything since v1. It found:
  - **Skip rest could still drop focus** when activated between renders. Focus is now tracked by `focusin`/`focusout` events, not only at renders.
  - **Focus was pulled back** after the user left the panel on purpose. That no longer happens.
  - **A set queued behind a slow save (over 350 ms) used stale counts.** Its rest and next exercise could be wrong. Counts now come from the database after the write.
  - **After a swap, the old rating stuck to the new exercise** and would have misled its progression. A swap clears the slot's rating so the new exercise gets asked, and history falls back to the RIR recorded on a swapped-out exercise's last set, so the old one keeps its rating.

  Each fix has a test that fails without it.

- **One end-to-end failure I couldn't explain at the time** (explained in passes 22–23: the finish race). The screenshot spec hung once inside `check-all`: 9.1 minutes, against a 3-minute limit, with a blank page after "Haan, finish karo". It then passed alone, in 3 full end-to-end runs in a row, and in 2 more full `check-all` runs. The stall matches the earlier machine stalls, but I couldn't prove that's the cause. I'm recording it rather than hiding it; watch for it.

`npm run check-all` exit 0 twice in a row: **580 tests**, initial JS **149.2 / 160 KB**, **4/4** end-to-end tests. Five extra full-suite runs under coverage all passed.

### Verification passes 22–23 (two real bugs, including the end-to-end hang)

- **Pass 23** was model-based fuzzing (94 sessions over 3 runs, swaps, slow saves, double taps) plus a review. The logger core was clean. But the review showed that **per-slot ratings are the wrong data model for swaps**: each swap fix last round traded one loss for another.
  - Clearing a slot's rating on swap hid a "fail" from the block-recovery check.
  - Swapping X → Y → X lost X's rating.
  - Rating, adding a set, then swapping lost the rating.

  **Ratings are now keyed `slotId|exerciseId`** (`effortOf`), so a swap never touches anyone else's rating. Old sessions keyed by slot alone are still read correctly, and the backup schema accepts both. Pass 23 also found a focus race: a render before a 0 ms timeout pulled focus back after a deliberate move. Focus recovery now remembers the last focused control and acts only if that control was **removed** from the page. It runs as a layout effect, so nothing can interleave.

- **Pass 22** was the throttled real phone with swaps. No data was lost or duplicated. It found:
  - **Ghost taps:** the second touch of a double tap on Skip, or on a swap-sheet choice, landed on whatever was underneath (another card, which switched the exercise, or the weight keypad). Skip and sheet choices now arm the 350 ms guard, and the card controls, set tools and keypad-opening respect it. The ± steppers stay live: a stray step is visible and undone with one tap.
  - **The Summary and history grouped sets by slot,** so a swapped-out exercise's sets showed under the new exercise's name. Rows are now per exercise actually trained.
  - **A swapped-out exercise that was never rated could never be asked about.** Questions now cover every exercise trained in a slot.
  - **Cold resume lost focus:** the route's heading focus stopped at the first heading found, even the outgoing screen's. It now re-runs when a workout is resumed, and for 1.5 s re-focuses the current heading whenever focus has fallen to `<body>`. It never takes focus from something the person has moved to.
  - After the last effort answer, focus went to "−15". It now goes to the panel's primary action.
- **Found while testing these: the finish race, and the cause of last round's end-to-end hang.** Finishing on `/workout` made the live "active workout" disappear before the finish handler (which first runs the block-advance step) had navigated to the Summary. `WaitForWorkout` then redirected home, so people could finish and land on Home instead of their Summary. A wider window on slow phones and at block boundaries matches the blank-page hang. When a workout finished in the last 10 s, `WaitForWorkout` now goes to its Summary (`justFinished`). The test fails with the old redirect.
- All new tests were checked to fail without their fixes. Logger and app tests passed 8 of 8 runs under coverage; the full suite passed 5 more runs; end-to-end passed 3 of 3 plus `check-all`.

`npm run check-all` exit 0: **588 tests**, initial JS **149.3 / 160 KB**, **4/4** end-to-end tests.

### Verification passes 24–25 (one data-loss bug; the rest minor)

- **Pass 25** was model-based fuzzing: 35 sessions, 989 actions, 81 swaps including X→Y→X, 27 reloads, and 35 finishes, 10 of them at a block boundary. **0 violations** in logging, ratings, Summary rows, finish routing, focus or the guard. It found three minor issues:
  - a duplicate React key in the whole-number keypad (older than this work);
  - a "− Set" double-tapped within about 5 ms could plan fewer sets than logged, which hid a logged set. `addExtraSet` now never goes below the logged count, and cards always show every logged set;
  - on iOS-style taps, a blur to `<body>` left a stale "last focused" record. Focus-out now clears it when the control is still on the page.
- **Pass 24** was the throttled real phone: 13 superset sessions, swaps including X→Y→X, a block-boundary finish (with the "Naya block" card), 40 of 40 catch-up taps, a full keyboard run, 40 kills. It found:
  - **Data-loss bug: a double tap on "Workout poora karo" set up a one-tap delete of the whole workout.** The second touch hit "Discard this workout…" in the sheet that had just opened, and the red delete button then sat where the finish button had been. Fixes:
    - **Every sheet** now swallows clicks, its buttons and its backdrop alike, for 350 ms after opening (`SHEET_GUARD_MS`, capture phase). That also fixes Kyun?, swap and the header Finish opening and instantly closing.
    - The discard link arms the logger's guard, and the delete button respects it.
  - **A kill right after a block-boundary finish lost the volume raise for good:** the workout is saved, then the plan updated, in two steps. On launch the app now re-runs the plan update for the latest finished workout (`resumePendingAdvance`). That's idempotent, and a test covers it.
  - **Keyboard users** are now taken to a rating question when it appears (pointer users keep their focus).
  - **Not fixed, needs a human: once in 40 hard kills, Chrome lost the whole database.** Its log said it re-created the database "since it was missing", with storage not persistent. A repeat run of 20 kills was clean. This is browser storage behaviour after a hard kill. Mitigations:
    - the app now asks for persistent storage again after the first finished workout (the unused `persistAsked` flag), not only at onboarding;
    - the backup reminder already exists.

    It needs checking on real phones (installed PWA vs browser tab).
- Each fix has a test that fails without it. The end-to-end specs now wait like a person (`sheetSettled`) before tapping inside a sheet they just opened.

`npm run check-all` exit 0: **594 tests**, initial JS **149.5 / 160 KB**, **4/4** end-to-end tests. Five more full-suite runs under coverage passed, and end-to-end passed 3 more times.

### Verification passes 26–27 (ghost taps app-wide)

- **Pass 26** was the whole app on a throttled phone: every control double-tapped, deliberate taps measured, backup, keyboard, kills, offline. It showed ghost taps were **systemic**: whenever the screen changed under the finger, the second touch hit what was now there.
  - The keypad's "Done" logged an unlifted set.
  - "Delete set" was undone by a new set.
  - Skip-sheet reasons paused the streak or started a quick workout.
  - Onboarding double taps skipped or answered questions.
  - Closing sheets opened tabs underneath.

  **Fix: one app-wide guard** (`src/platform/ghostGuard.ts`). For 350 ms after a sheet closes, the route changes or an onboarding step advances, real (trusted) taps anywhere are ignored, marked by `<html data-ghost>`; programmatic clicks are never affected. An end-to-end test does real mouse clicks 80 ms apart on the keypad's Done: 0 sets logged with the guard, 1 without it. The E2E suite now waits like a person (`humanPace`, which waits for `data-ghost` to clear).

  It also found, and these are fixed:
  - **Import during an active workout** silently deleted it. Import is now disabled while a workout runs, with the reason shown.
  - **Export double-tapped** downloaded twice. It now downloads once.
  - **Keyboard users could finish with the last exercise unrated.** Focus recovery now prefers a waiting rating question.
  - **A backup without a profile was accepted.** It's now rejected.
  - **A restored backup showed "no backup yet".** It now shows the backup's date.

  Verified fine:
  - deliberate taps from 400 ms after a sheet opens always worked;
  - every table round-tripped through backup, and 9 of 9 corrupted files were rejected with data untouched;
  - the app works fully offline after the first load;
  - 30 kills lost nothing.

- **Pass 27** was fuzzing (30 UI sessions; block lifecycles with kills and relaunches matching normal runs exactly) plus a review. **0 violations.** The review found:
  - **Bug: Finish before the logged sets loaded** (right after a relaunch) offered a one-step discard of a workout that had sets. Finish is now unavailable until the sets load, and that discard re-checks the database.
  - **The swap sheet's second step** ("Sirf aaj / Hamesha") had no guard: one double tap could change the plan for good. It's guarded now.
  - **A rebuild or early deload before the launch repair** voided an owed raise. `rebuildPlan` and `startManualDeload` now complete it first, and the error text is corrected.
  - **A double tap on "Haan, finish karo"** finished twice (nothing was duplicated). It now finishes once. No test, since it has no observable outcome left.
- **Deferred, logged here:**
  - a "restore from backup" option on the welcome screen. On a new phone you currently have to finish onboarding before you can import;
  - arrow-key navigation inside radio groups. Each option is currently its own Tab stop.

`npm run check-all` exit 0: **600 tests**, initial JS **149.7 / 160 KB**, **5/5** end-to-end tests. Five more full-suite runs under coverage passed.

### Verification passes 28–29 (ghost-guard gaps closed, guard costs reduced)

- **Pass 29** was fuzzing (32 sessions, 16 block boundaries, kills plus relaunches) and a review. **0 invariant violations.** Two bugs:
  - **Sheets closed by unmounting them** (Edit set, exercise info, swap) never armed the app-wide guard. "Delete set" followed by a ghost tap on "Set done" still undid the deletion, the very case the last commit claimed to fix. Sheets now arm the guard when unmounted while open. An end-to-end test with real mouse clicks proves it: 0 sets with the fix, 1 without.
  - **One failing owed raise blocked every profile rebuild,** including "I'm better now". Completing an owed raise before a person's own action is now best effort; the launch-time repair still retries it.
- **Pass 28** was the whole app on a throttled phone, every control double-tapped, deliberate taps timed, keyboard and screen reader. It confirmed the two bugs above and found:
  - **The Skip sheet's second step** (content swapped in place) let the second touch start a quick workout or pause the streak. Sheets now take a `stepKey`; a change is guarded like a fresh open.
  - **Export double-tapped** still saved two files: the first export finished before the second touch. A repeat within 1.5 s is now ignored.
  - **The guard's cost:**
    - Deliberate taps 300 ms after a screen change were eaten. The app-wide and sheet windows are now 250 ms; every measured double tap's second touch came 40–135 ms after the first.
    - Keyboard Enter was eaten too. Keyboard-activated clicks (`detail === 0`) are now exempt from both; the logger's own 350 ms guard still stops Enter auto-repeat from logging duplicates.
  - Sheets now also set the shared `<html data-ghost>` marker, so every guard window is visible to tests, and the end-to-end specs pace themselves automatically.
  - Verified fine:
    - 40–120 ms double taps on tabs, Back, Set done, effort, delete-all, import, the Finish/Discard confirms and "Sirf aaj";
    - backup → delete-all → onboard → import round trip;
    - offline reload;
    - a kill 60 ms after "Set done" keeps the set;
    - no unnamed controls.
- Each fix has a test that fails without it.

`npm run check-all` exit 0: **604 tests**, initial JS **149.9 / 160 KB**, **6/6** end-to-end tests. Five more full-suite runs under coverage passed, and end-to-end passed 3 more times.

### Verification passes 30–31 (no data loss; remaining step-swap gaps closed)

- **Pass 31** was fuzzing and a review.
  - **UI:** 30 sessions. 270 ghost taps at 40–120 ms caused **0** writes or navigations, and **0** of 122 keyboard clicks were swallowed.
  - **Lifecycle:** 30 seeds with 477 kills, 351 rebuilds and 63 deloads. Raises came exactly once per block.
  - **The `detail === 0` keyboard exemption** was judged about 85–90% safe: real taps report a tap count of at least 1 on Android Chrome and iOS Safari.

  It found:
  - **An owed raise could still be lost** if completing it fails _inside_ a rebuild or deload: afterwards there is nothing left to retry against. It now retries once in place. If storage fails twice, the person's action still goes ahead and that one block's +1-set raise is forgone. That choice is documented in code; losing a raise beats blocking a health update.
  - **Export** had lost its in-flight check, so a slow export could repeat, and a failed check couldn't be retried for 1.5 s. Fixed: no repeat while one is running, and the repeat guard arms only after a successful export.
  - **Under StrictMode (development only),** every sheet armed the guard on mount. The step comparison now uses the previous key.
  - **The swap sheet's own guard** ate keyboard clicks. It now uses the same keyboard exemption.

- **Pass 30** was the whole app on a throttled phone: 45 screen and sheet states double-tapped, deliberate taps at 250/300/400/600 ms all counted, a full keyboard run, screen reader, backup, 12 kills and offline. **No data lost or duplicated.** It found:
  - **"Aaj ghar pe":** choosing a kit changed the sheet's height, so the second touch picked a different kit.
  - **"Back to options" in the swap sheet** let the second touch pick an option.
  - Both sheets now pass `stepKey`, so any content change re-arms their guard.
  - **Focus fell to `<body>`** after a swap-step change. It now moves to the new step's first control.
  - **Closing the PR overlay** didn't arm the guard. It does now.
  - **Enter in the nickname field** didn't advance. It does now.
  - **Kept as designed:** a Skip-rest tap 320 ms after "Set done" is ignored by the logger's 350 ms guard, which dims while active.
- **One more environment stall.** A `check-all` run stalled for 35 minutes, two end-to-end tests taking about 17 minutes each, and two coverage runs had failures in the same window. Straight afterwards, with no code change, coverage passed 3 of 3, end-to-end passed 6 of 6 in 1.3 minutes, and `check-all` passed. Same pattern as the earlier stalls; recorded rather than hidden.

`npm run check-all` exit 0: **608 tests**, initial JS **149.9 / 160 KB**, **6/6** end-to-end tests.

### Verification passes 32–33 (no data loss; focus and toast gaps closed)

- **Pass 33** was a code review of the step-swap and overlay paths. It found:
  - **The PR overlay** armed the ghost guard only when closing: the second touch of the tap that logged the PR could press the overlay's button. Opening it now arms the guard too.
  - **Sheets closed by unmounting** (Edit set, exercise info, Swap, "Sirf aaj") left focus on `<body>`. A native close returns focus to the opener; removing the dialog does not. Sheets and the PR overlay now hand focus back to the control that opened them (`platform/focus.ts`).
  - **Enter while composing** (an IME, e.g. a Hindi keyboard) in the nickname field advanced onboarding mid-word. Composition Enter is now ignored.
- **Pass 32** was the whole app on a throttled phone (6× CPU, 360×740), run against `08f09b5`.
  - **Double taps:** 650+ controls in about 70 screen and sheet states, including every onboarding step and branch. No unintended writes, navigation or choices. The only differences were toggles and checkboxes flipping twice, which is two real taps.
  - **Deliberate taps** at 250/300/400/600 ms: 72 of 72 counted.
  - **Other checks:** 30 hard kills with no orphans, duplicates or lost sets; backup round trip with a double-tapped import; offline workout; screen-reader checks.
  - **It found:**
    - **Focus fell to `<body>`** when unmount-closed sheets closed. This is the same bug pass 33 found, and pass 33's fix covers it: a keyboard re-run of all 11 cases on the fixed build returns focus to the opener, or to the swapped-in exercise's control.
    - **"Discard this workout…"** swapped the link for the red delete button and focus fell to `<body>`. The Finish sheet now passes a `stepKey`, and a sheet whose step change removed the focused control moves focus to the new step's `data-autofocus` control, or else its first button. The swap sheet's own copy of this logic was removed in favour of the shared one.
    - **Toasts swallowed taps** for about 3.3 s: a tap on Finish after "Sirf aaj", or on "Kyun?" after a plan swap, hit the toast. Toasts are text only, so they no longer take pointer events.
- Each fix has a test that fails without it. The toast check is end-to-end, because jsdom has no CSS; it failed with `pointer-events: auto` on a rebuilt `dist`.

`npm run check-all` exit 0: **612 tests**, initial JS **150.0 / 160 KB**, **6/6** end-to-end tests. Three more full-suite runs under coverage passed.

### Verification pass 35 (code review: one regression of mine, four older gaps)

- **Holding Enter on "Discard this workout…" deleted the workout.** This was a regression from pass 32's fix, which put focus on the red delete button. Key auto-repeat (about 400 ms) outlasts the screen's 350 ms guard, and keyboard clicks are exempt from the ghost guards. Focus now goes to "Abhi nahi, continue", the safe choice, as the WAI-ARIA alert-dialog pattern says. In real Chrome, 9 repeated Enters left the workout intact.
- **An early deload pressed during a workout gave one light workout fewer** than the sheet promised: the running workout, built heavy, took the first deload slot. The button is now disabled while a workout runs, with a one-line reason. `startManualDeload` refuses with `WorkoutRunningError`, and Plan shows that as a toast.
- **A raise completed at launch while a workout had already started** left that workout on the old plan. It never counted, so the same day came round again. A same-shape rebuild now moves the active workout to the new plan, in the same transaction; slot ids match by construction.
- **Importing a file with an out-of-range `exportedAt`** (e.g. `"0"`, 1999, 2150) stored a `lastBackupAt` that later failed the export's own check, so backups failed for good. Only in-range dates are taken now (`TS_MIN`/`TS_MAX`, shared with the schema); otherwise the file's own value is kept.
- **Info sheet → Swap → pick an option left focus on `<body>`**: the second sheet opened with nothing focused, so it had no opener. A sheet removed while open now hands its opener to a sheet that opens in the same commit. In real Chrome, focus returns to the exercise card.
- Each fix has a test that fails without it (`src/db/activeWorkout.test.ts`, `Plan.test.tsx`, plus new cases in `Sheet.test.tsx` and `Workout.test.tsx`).

`npm run check-all` exit 0: **620 tests**, initial JS **150.1 / 160 KB**, **6/6** end-to-end tests.

### Verification pass 34 (throttled phone, keyboard and touch, against `57a392d`)

- **Double taps:** 30 scenarios × 40/80/120 ms gaps (90 runs) left no trace. A second tap on the red delete button was blocked at every gap up to about 320 ms.
- **Keyboard and other checks:** 42 keyboard-only checks never stranded focus or lost a deliberate key. Import restored 3 sessions by keyboard. The PR overlay hands focus back to "Set done" (3 of 3). Taps go through toasts.
- **Holding Enter on "Discard this workout…" deleted the workout.** This is the same regression pass 35 found, already fixed in `09bc464`. Pass 34's repro script re-run on the fixed build at 375/500/700 ms repeat delays: 3 of 3 runs kept the workout.
- **Every held key auto-repeated as a fresh press, app-wide.** A held Enter on a swap option applied "Sirf aaj", the first button of the next step. Held on "Set done", it logged about 3 extra sets in 750 ms and then answered the effort question. The app-wide guard now drops repeated Enter keydowns (`KeyboardEvent.repeat`; a textarea is exempt). Only the first press counts. In real Chrome, a held Enter on "Set done" now logs one set (5 → 6, was 5 → 8). Held on a swap option, it only reaches the scope step.
- **Kept as designed:** a deliberate tap at about 300 ms can still be eaten by the workout's 350 ms cooldown on the delete button, and by the 250 ms window after the PR overlay appears.
- **Open:** Safari can send the composition-ending Enter with `isComposing=false` (keyCode 229). We have no Safari to test with, so this is recorded rather than guessed at.

`npm run check-all` exit 0: **621 tests**, initial JS **150.2 / 160 KB**, **6/6** end-to-end tests.

### Verification pass 37 (code review, with fresh eyes on stats and units)

- **A backup that passed its own check could not be restored** if the nickname contained precomposed nukta letters (क़ ज़ ड़ फ़…). Import normalises text to NFC, which makes each of these two UTF-16 units, so a 30-letter name became 60 and the whole restore was refused. Fixes:
  - Nicknames are now cleaned on input: NFC, unsafe characters removed, cut to 30 units on code-point boundaries (`src/core/text.ts`).
  - The export file now holds exactly what an import of it will read, so the check tests what will be restored. Older stored nicknames are fitted at export.
- **Confirming a weight unchanged in pounds celebrated a fake PR**: 60 kg shows as "132.3 lb", and pressing Done logged 60.01 kg. A metric 61.25 kg shown as 61.3 did the same. Fixes:
  - A keypad confirmed unchanged keeps the exact kg (`weightFromInput`).
  - PR comparisons treat weights within 0.03 kg as equal. That is under the 0.1 lb display step and far under any real plate step.
- **A block volume raise swapped exercises the lifter never touched** in 6% of raises, e.g. barbell curl → DB curl. Their history and targets restarted. A raise now keeps every slot's exercise while it is still a valid candidate (ADR-026 updated).
- **The exercise chart mixed estimated 1RMs with raw weights** for sessions above 10 reps. It now uses one measure per chart: e1RM when every session can be estimated, otherwise heaviest weight for a rep, labelled to match.
- **Records counted a 0-rep set** (a failed attempt saved from Edit set) as the best weight. A weight needs a rep to count.
- **A streak goal above the plan's days** (set at 5 days, then the profile changed to 3) failed every week. It is now capped at the days trained.
- **Body weight "vs last week"** compared against entries of any age and could read "−0 kg". It now uses an entry 6–13 days back, measured as shown ("Same as last week").
- **Found while verifying: the first tap on Welcome could be eaten.** The launch screen renders after the data loads, and Onboarding armed the ghost guard on mount, so the first 250 ms of Welcome ignored taps. Two end-to-end tests caught this once the bundle's timing shifted. They failed 3 of 3 times with nothing else running; a trace and a marker log showed the window. App and Onboarding now arm only when a screen or step actually replaces another, compared with the previous one (StrictMode-safe).
- Each fix has a test that fails without it.
- **Not changed:** a phone clock set before 2015 (e.g. reset by a dead battery) would write timestamps the backup schema rejects. This is unconfirmed on a real device and recorded here.

`npm run check-all` exit 0: **633 tests**, initial JS **150.4 / 160 KB**, **6/6** end-to-end tests. Two more full-suite runs under coverage passed.

### Verification pass 36 (throttled phone, against `6003ab2`)

- **Five recent changes confirmed on the device:** held keys, the safe Discard focus, the early deload disabled during a workout, the opener handed over when one sheet replaces another (info → Swap), and the raise moving a running workout (7 launches plus 6 hard kills, always one active session on the active plan).
- **Sweeps:**
  - 168 double-tap runs and 223 single-vs-held key comparisons, with no differences.
  - 42 keyboard focus checks; focus never stranded.
  - Offline workout, and 30 hard kills with no orphans or duplicates.
  - A held key no longer auto-steps the ± steppers. This is expected.
- **A race at launch could still strand a workout on the old plan.** It happened only at 10× and 20× CPU throttling: 2 of 6 clean runs at 10× (and 3 more in earlier 10×/20× runs), and 0 at 6×/8×.
  - Home handed `startSession` its copy of the plan. When the launch-time raise committed between that and the insert, the raise's move of active workouts had already run, so the new workout stayed on the old plan and the same day came round again.
  - Fix: the insert transaction now also checks `activePlanId`. If the plan changed, the session is built again from the active plan (once; a second change is reported as an error, not hidden).
  - Pass 36's repro script on the fixed build at 10×: 6 of 6 runs on the new plan.
  - The regression test fails without the fix.

`npm run check-all` exit 0: **634 tests**, initial JS **150.5 / 160 KB**, **6/6** end-to-end tests.

### Verification pass 39 (code review: my pass 37 raise fix was wrong)

- **The pass 37 raise fix caused two bugs.**
  - **The same exercise twice in one day:** 113 of 1,824 raises, in 50 of 1,125 profiles. The session then quietly re-picked a harder main lift for an accessory slot.
  - **Kept exercises lost on the next ordinary profile edit:** 16 of 172 raised profiles changed an exercise after a body-weight-only edit.
  - **Root cause, in the engine:** default picks and slot ids were made in display order, so a new slot sorted ahead of an old one took its pick, or even its id.
  - **Fix:** picks and ids are now made in creation order (`ENGINE_VERSION` 3). Allocation is staged and additive, so every existing slot keeps its id, role and exercise through any raise, by construction. The rebuild special case is removed.
  - **Verified:** pass 37's sweep (1,668 raises, 0 changes) and pass 39's sweeps (0 duplicates; 0 of 172 changed by an edit) pass on the new engine. A new sweep in `generate.test.ts` covers about 900 profiles and every raise; it and the raise tests fail on the old engine.
  - ADR-026 updated.
- **A start that failed** (e.g. two rebuilds racing it) left Home's Start button disabled for good. It now shows the error and the button works again.
- **An export whose checker chunk can't load** (the app updated in another tab) failed silently, with an unhandled rejection. It now shows the error and suggests a reload, and the export can be retried.
- **Checked clean:** the `startSession` retry (traced the transaction ordering against the raise's move), export cleaning, `weightFromInput`/`WEIGHT_EPS`, `streakGoalFor`, `weekChange`, the first-mount guard skip, `dates.ts` across DST, copy rotation, and precache sizes.

`npm run check-all` exit 0: **638 tests**, initial JS **150.6 / 160 KB**, **6/6** end-to-end tests.

### Verification pass 38 (throttled phone, against `34acda6`)

- **A raise could put the same exercise twice in one day.** This is the same regression pass 39 found, and `436184d` already fixes it in the engine. Pass 38's own fuzz drove the real `saveProfileAndPlan` through 6,440 raises (every kit, including 30-minute sessions and extras); on the current code it finds 0 duplicates and 0 changed exercises. Before the fix it found 149 issues.
- **A session saved with only 0-rep sets** flipped the exercise chart to "Heaviest weight" and plotted a fake drop to 0 kg. Weighted sessions with no completed rep are now left out of the chart.
- **The nickname field could show something other than what was saved.** `maxLength` counted raw units, while saving measured after NFC and cut by code point (a trailing क़ was saved as क). The field now holds the fitted text as typed: NFC, cut between visible characters (grapheme clusters, so क़ or a family emoji is never split). It is left alone mid-IME-composition and fitted when the composition ends. What the field shows is what gets saved.
- **Verified fine:**
  - **First taps after a cold load:** Welcome and Home, 4 of 4 each at 6× and 10×. Resume at launch works.
  - **Double taps:** blocked across 9 route and step changes and about 30 sheet steps.
  - **The `startSession` race:** about 50 runs, same-tab and cross-tab, at home, quick, and double-tapped, always one session on the new plan.
  - **Imperial keypad:** no fake PR, and a real change still converts.
  - **Records, streak goal, and body weight:** Records ignore 0-rep sets, the streak goal is capped, and "vs last week" was right in 16 cases.
  - **Held keys and keyboard:** 223 held-key comparisons and 42 keyboard checks.
  - **Offline, kills, and errors:** offline works; 44 hard kills, including during the launch raise, all clean; no page errors.
- Each fix has a test that fails without it.

`npm run check-all` exit 0: **641 tests**, initial JS **150.6 / 160 KB**, **6/6** end-to-end tests.

### Verification pass 41 (code review: engine confirmed; silent failures closed)

- **The creation-order engine holds.**
  - **Sweep:** 42,750 profiles and 153,150 plans across every volume step. That covers all goals and levels, 1–6 days, 30–90 min, every extras combination, and the injury, pregnancy, 70-year-old and teen modes.
  - **Results:** 0 lost or changed slots, 0 duplicate ids, 0 days with the same exercise twice, 0 malformed superset pairs, and 0 days over budget.
  - **Plan quality against the old display-order picks:** more main lifts sit on their best option (382,014 vs 379,298; 3,416 plans better, 660 worse). Accessories are 0.5% fewer on their first option.
- **Action failures that were silent or left a stuck button:**
  - **Import:** a failed run left "Replace my data" disabled with no message.
  - **Delete all:** a failure gave no message.
  - **Rebuilds:** Level up, "A doctor has cleared me" (More and Blocked) and "I'm better now" failed with no message. Level up and Blocked could also run twice on a double tap.
  - **Onboarding's final save:** a failure left the button busy.
  - **Plan swap:** a failure gave no message.
  - **Backup date:** a failure to record it after a successful export gave no message.

  Each now shows its reason and frees the button. As a backstop, every rejection nothing else handles (a rating, a rest change, a setting) is shown as a toast with its reason, never swallowed.

- **The Plan screen's swap sheet offered an exercise another slot of the same day already had** (95 offers in 1,080 days). The day would then list it twice and the workout would quietly run something else. It now excludes them, as the workout's sheet already did.
- **Text cleaning wasn't idempotent.** It normalised before stripping, so a stripped character between a letter and its accent left them uncomposed, and the restored nickname differed in bytes. It now strips first. A 2,000-run fast-check property covers cleaning twice and the import reviver.
- **Recorded, not changed:**
  - **Plans saved by engine 2** re-pick some unflagged defaults once, at their next rebuild (ADR-026). No engine-2 plan exists outside this branch: nothing was ever deployed.
  - **Without `Intl.Segmenter`** (Firefox before 125), nicknames are cut by code point, so a ZWJ emoji at the limit can be split.
- Each fix has a test that fails without it.

`npm run check-all` exit 0: **646 tests**, initial JS **150.7 / 160 KB**, **6/6** end-to-end tests.

### Verification pass 42 (code review: safety screens, youth rules, sound, contrast, copy)

- **Clearing one safety screen could confirm the next by accident.** Someone pregnant and also unwell double-tapped "A doctor has cleared me". The unwell screen's "I'm better now" then appears in nearly the same place, on the same path, so the ghost guard never armed. The screen key now includes which safety screen is shown, so clearing one (or reaching Home) arms the guard.
- **Under-18s saw estimated 1RMs,** which ADR-010 forbids: in the PR overlay, on the Summary, in Records and on the exercise chart. Youth sets are 8+ reps, so this came up regularly. `detectPR` now takes `noEstimate`. A teen's PR is now heavier weight or more reps at a weight, and every e1RM display is hidden for youth.
- **No rest-end chime after a reload, or when sound was turned on mid-session.** Audio was unlocked only by Home's Start tap, and only if sound was already on. Now every tap or key press unlocks audio, or resumes it after iOS suspends it in the background, while sound is on. A refused resume (autoplay policy) is not reported as an error.
- **Contrast below WCAG AA:**
  - Finished exercise cards were faded to 0.72, which put `--text-3` and the done badge at 3.5:1. They are now set back on the page colour instead.
  - The under-18 Savage hint sat on a row faded to 0.5 (2.3:1). Now only the switch itself fades.
  - A test computes the real ratios from `tokens.css` (all body text tokens are at least 4.5:1 on every surface) and checks that no container with text is faded.
- **"Go all out" copy for people whose plan says otherwise.**
  - The last-set lines ("Sab kuch de do", "Jaan laga do") are no longer shown in pregnancy mode, on a light start, with an injury, or during a deload.
  - Savage roasts (e.g. a tiredness roast) are off while pregnant or unwell, as well as under 18 (`savageAllowed`).
- **Smaller fixes:**
  - The app-wide backstop said "save" for failures that aren't saves. It now reads "Kuch galat hua (reason)".
  - A backup file that can't be read (a cloud file not on the phone) now says so.
  - "A doctor has cleared me" in More now runs once on a double tap.
  - Onboarding saves the plan before the units, so a failed save changes nothing.
  - A swap sheet with nothing else to offer (22% of slots in some modes, mostly pregnancy-mode accessories) now says so, instead of showing a lone row that does nothing.
- **Checked clean:**
  - **PWA update:** it can't reload mid-workout, because the banner is hidden while any tab has an active workout.
  - **Backstop false alarms:** no false toasts from Dexie, `liveQuery`, lazy chunks, persistence, wake lock or the service worker.
  - **Copy and accessibility basics:** the copy bank's under-18 rules, icon-button names and reduced motion all hold.
  - **Summary numbers:** correct for swapped, at-home and deload workouts.
- **Not changed (unconfirmed):** if `deleteAllData` deletes the database but reopening it then fails, the toast says the delete failed although the data is gone.
- Each fix has a test that fails without it.

`npm run check-all` exit 0: **658 tests**, initial JS **150.9 / 160 KB**, **6/6** end-to-end tests.

### Verification pass 43 (code review: safety, honesty of "Why", copy, accessibility)

- **Over-65s were prescribed isolation work to failure.** The 50+ floor skipped isolation, and the late-block step took RIR to 0, which contradicted the engine's own "seniors never grind". 65+ now keeps at least 2 reps in reserve on every exercise.
- **"Why this plan" stated things the plan didn't do.**
  - "Twice a week" for 2-day Upper/Lower plans, where each muscle trains once.
  - "3–6 reps" for strength plans whose main lifts are 8–12 (senior, light start, pregnancy) or 10–14 (youth).
  - "1–3 reps in reserve" when some isolation sets reach 0.
  - "8–15 reps" for 65+, while lateral raises are prescribed 12–20.

  These claims are now stated from `planFacts`, measured live from the sessions the plan really produces across every loading week (ADR-003). That covers big-muscle frequency, the main-lift rep range and reps in reserve. A sweep of 270 profiles checks every claim against the sessions.

- **People the app blocks couldn't pause their streak,** and a week the app forbade training broke it. When a block lifts, every week since the health answer is paused (ADR-009).
- **Copy that pushed people the plan treats gently.** Examples:
  - "Sab kuch de do" and "Jaan laga do" for teens, 50+ and deloads;
  - "Ek rep zyada" during a deload;
  - "Gehra squat" for injured knees and for pregnancy;
  - "Skip karna bewafai hai";
  - roasts after coming back from being ill;
  - tiredness roasts on a light start.

  These 14 lines are now tagged `push` and filtered for gentle contexts, and Savage is held while health says so; the switch shows it as paused (ADR-010). A test checks that no pushing line can be drawn in a gentle context in any moment, and that pregnancy mode still gets a gentle last-set line.

- **Feeling unwell alone was promised "a light plan, no hard sets" and offered a doctor's-clearance switch.** That answer actually pauses the plan until "I'm better now". It now gets the rest notice and no switch.
- **Accessibility:**
  - The current tab was shown by hue alone (1.05:1). It now has an underline and bold text.
  - The selected segment was 1.20:1. It is now an inverted pill.
  - The nickname placeholder (the field's visible label) was 3.67:1. It now uses `--text-3`.
  - Finished workout cards are now told apart by a dashed border.

  The contrast test covers each of these.

- **Chime on iOS:** audio now unlocks on `pointerup`, `touchend`, `click` and `keydown`. A touch's `pointerdown` is not a user activation, so iOS would refuse it, and Chrome warned on it.
- **Smaller fixes:**
  - Old session reviews no longer change when the age is edited (youth is judged by the session's own plan).
  - The first plan replacing onboarding, and a light start's clearance folding its card away, now arm the ghost guard.
  - A units save that fails after the plan saved now says exactly that.
- Each fix has a test that fails without it.

`npm run check-all` exit 0: **672 tests**, initial JS **151.7 / 160 KB**, **6/6** end-to-end tests.

### Verification passes 40 and 44 (throttled phone against `5fdb59c`; code review of `e565178`)

- **Pass 44: my pass 43 fixes had gaps.**
  - **The automatic pause hid weeks that were trained.** It paused the week someone fell ill and their comeback week, and a paused week never counted even when its goal was met (streak 4 instead of 6). The streak rule is now: a pause only ever protects. A paused week that met its goal still counts; one that missed it is skipped. This holds for manual pauses too.
  - **Re-saving the health check while still unwell moved `screenedAt`** and shortened the paused range (streak 5 → 1). Blocked weeks are now paused on every rebuild during the block, not only when it lifts.
  - **"Why this plan" still had false sentences:**
    - "8+ reps" for youth and 65+, where bodyweight lifts are 3–15;
    - "chest, back, legs and shoulders get one session each", where shoulders can get none;
    - "accessories use more reps", where they often don't;
    - "every big muscle" on 1-day plans missing shoulders.

    `planFacts` now also measures per-group days, other lifts' rep range and the weighted-lift rep floor, and the text says exactly that ("Each week: chest 2×, back 2×, legs 2× and shoulders 1×"). A 1,215-profile sweep checks each sentence directly against the generated sessions, and pass 44's own sweep passes.

  - **Six more pushing lines tagged** (soreness praise on leg day, "zero bahaana", "Garmi hai… par aao" for pregnancy). Three gentle leg-day lines were added, so every moment keeps at least 5 gentle lines.
  - **Accessibility:**
    - High-contrast (forced-colors) mode drops box-shadows and backgrounds. The current tab and the chosen segment now keep explicit fallbacks: an underline and a `Highlight` outline.
    - The done card's dashed border is now 3.9:1.
    - The exercise page's looping demo has a pause button (WCAG 2.2.2).
  - **"Aaj ghar pe" sessions ran over their time** (156 of 29,484 by more than 5 minutes, worst 46 minutes for a 30-minute plan). `OVERNIGHT_LOG` had understated this as "about a minute". At-home sessions are now re-timed with the generator's own timing (`plannedMinutes`) and trimmed set by set until they fit: the biggest non-main slot first, never below one set. A sweep of more than 3,000 at-home sessions checks the budget; gym sessions, timed the same way, all fit, which confirms the timing matches.
  - **Home's card showed full sets in a deload week.** It now previews the session the workout will really run.
- **Pass 40 (device):**
  - **A raise could repeat a swapped-in exercise on the same day** (69 of 18,332 single swaps). The engine picks defaults without knowing kept swaps, so a final pass now re-picks any engine default that repeats an exercise that day. The person's own choices stay. Its fuzzes through `saveProfileAndPlan`: 0 duplicates (was 14 on engine 3 and 58 on engine 2).
  - **Rebuilding an engine-2 plan could move a swap to the other same-region slot** and bring back the exercise the person removed: engine 2 numbered in display order, engine 3 by creation. Older plans are now matched by day, region and place in the list. A workout in progress has its items, logged sets and effort keys translated in the same transaction. In pass 40's repro the swap now stays in place.
  - **The nickname caret jumped to the end** when fitting rewrote the middle of the text: typing at the limit dropped the last character, and a nukta typed mid-name sent the next letter to the end. `fitNicknameEdit` now behaves like `maxLength`: text already there is never cut, only the inserted part is trimmed to the room left, and the caret stays after it. IME commits are fitted against the text from before the composition.
  - **Verified fine:**
    - 6,440-raise fuzz;
    - engine 2 vs 3 shapes across 8,540 configurations;
    - failed start and export;
    - nickname round trips, including real CDP IME input;
    - about 55 double-tap targets;
    - 223 held-key checks;
    - keyboard focus;
    - offline;
    - 32 kills;
    - the launch-raise race at 10×.
- Each fix has a test that fails without it.

`npm run check-all` exit 0: **684 tests**, initial JS **152.4 / 160 KB**, **6/6** end-to-end tests.

### Verification pass 46 (code review of `bd8c18d`)

- **A "Sirf aaj" swap during a deload halved the sets a second time.** This predates recent work: `swapInSession` prescribed from the item's already-halved count with `deload` on again. A swap now keeps today's set count, whether halved by a deload or trimmed at home.
- **"Why" counted a plank's seconds as reps** ("Other lifts: 6–60 reps" after a swap to a timed hold). Timed holds are now left out of rep ranges.
- **Dropping text into a full nickname could delete existing text.** The browser selects the dropped text, so its start is where the drop began. The edit is now measured from the selection's end, and where new text starts comes from the common prefix with the previous value, so a replaced selection is fitted too (e.g. क़ pasted over a letter).
- **Smaller fixes:**
  - The forced-colors test now matches only inside the `@media` block.
  - A doc comment that had drifted above `withoutRepeats` is back on `saveProfileAndPlan`.
- **Checked clean:**
  - **Streak:** a 5,000-run fast-check model agrees on `current`, `best`, `brokeLastWeek` and `thisWeek`, and more pauses never lower anything.
  - **Nickname editing:** a 20,000-edit fuzz.
  - **`pauseBlockedWeeks`:** no future weeks are paused, and repeats add no duplicate flags.
  - **At-home trimming:** 1,500 random profiles fit their time, and trimmed sets persist on the session.
  - **Legacy effort keys:** they translate, and no two old ids collide.
- **Recorded, not changed:**
  - On an engine-2 plan, a raise that inserts a same-region slot ahead of a swapped one moves the swap onto the new slot (3 of 68 cases). The exercise stays where the person saw it, and engine-2 plans never shipped.
  - Home's preview doesn't apply a ladder graduation earned that day.
  - `withoutRepeats` may fall back to a different-timing option at the gym. This wasn't reproduced.
- Each fix has a test that fails without it.

`npm run check-all` exit 0: **688 tests**, initial JS **152.4 / 160 KB**, **6/6** end-to-end tests.

### Verification pass 47 (fresh-eyes audit: licences, security, platform, docs, router)

- **Licences: the font licences didn't ship.** The OFL texts were in `src/ui/fonts/`, but nothing copied them into the build. The OFL requires the licence to travel with every copy.
- **Licences: no notices for the bundled libraries.** MIT (React, scheduler, valibot, workbox, the PWA registration code) requires the copyright and permission notice. Apache-2.0 (Dexie) requires the licence and its `NOTICE`. None of these shipped.
- **The licence fix:**
  - `scripts/notices.ts` (`npm run notices`) writes every runtime library's licence, verbatim, plus Dexie's NOTICE, to `public/licenses/third-party-notices.txt`, and copies both OFL texts beside it.
  - These files are precached (`.txt` is now in the patterns) and linked from More → About.
  - A test fails if the file is stale or misses a runtime dependency.
  - The scan found no copyleft licence in anything that ships.
- **The budget check now fails if any shipped file is missing from the service worker's precache.** Workbox skips files over its size cap with only a build warning, so offline they would be missing for good. The check was verified by taking `.txt` out of the patterns: it then names all three licence files.
- **Tapping "Update" in one window could reload another window mid-workout.** The PWA plugin reloads every open window when the new version takes over. `onNeedReload` now marks a reload pending, and App reloads only when no workout is active, so a window with a workout reloads after it ends (ADR-016's promise, now true for every window).
- **Docs claims that didn't match the code:**
  - ADR-016 said a Trusted Types policy "ships". None exists; it now says so, and `RESEARCH.md`'s threat table marks it planned.
  - ADR-012's rest ring "every frame" (it is 250 ms) and "chime unlocked on the Start tap" (it is any tap).
  - Copy-bank counts: 356 lines.
  - CREDITS' runtime list now includes scheduler, workbox-core, workbox-strategies, workbox-window and the PWA registration code.
- **Mistyped links** (`#/progressx`, `#/plan/foo`, `#/plan?x=1`) showed Home but were titled and tabbed as the near-miss. Title and current tab now come from `screenOf`, the same exact matching the routes use.
- **Imports accepted impossible dates** (`2024-99-99`, `2024-02-30`) and week flags that weren't a week start. One such flag kept "recovering" on for good. Dates must now be real days, and week flags must be week starts.
- **Text cleaning** now also strips LRM, RLM, ALM and the Unicode line and paragraph separators.
- `_headers` no longer lists the retired `interest-cohort` permission, and HSTS no longer opts into the preload list. That is a domain-wide commitment to make deliberately at deploy time.
- **Checked clean:**
  - **Assets:** every shipped asset is original or OFL.
  - **Security and privacy:** a strict CSP, no HTML sinks, and no network requests or trackers.
  - **Import parsing:** size caps, prototype stripping, and linear regexes.
  - **Platform code:** wake lock, persistence, haptics, and download.
  - **Manifest and offline:** the manifest and icons are valid, and the precache is complete.
- **Recorded, not changed:**
  - `.vite/manifest.json` (source paths) is in `dist`: the budget script reads it, so the deploy config should exclude it.
  - The offline end-to-end test only reloads after everything was fetched online.
  - The rest timer re-renders the Workout screen 4 times a second; the cost is small.
  - Progress reads the whole sets table.
- Each fix has a test that fails without it.

`npm run check-all` exit 0: **694 tests**, initial JS **152.6 / 160 KB**, precache **888.7 KB**, **6/6** end-to-end tests.

### Verification pass 48 (code review of `6373f4b`, every npm script run)

- **No data loss or serious bug found.** Confirmed:
  - The reload deferral is correct for the plugin's paths: one reload in the tapping window, no reload while a workout starts or finishes.
  - The notices are deterministic.
  - The precache check doesn't match URLs as substrings.
  - The date checks pass across 10 timezones, DST included.
  - The corrected docs match the code.
  - Every npm script passes.
- **Licences: Vite's runtime ships but wasn't in the notices.** That runtime is the modulepreload polyfill and the preload helper in the entry chunk. Vite's core MIT licence is now included. Its LICENSE.md also lists build-time dependencies that never ship, so only the core part is taken. CREDITS updated, and `npm run notices` is in the README.
- **The precache check now covers every shipped file, whatever its type.** It used to check only a hand-copied list of extensions, so a `.webp` added to `public/` would have gone unchecked. Only host files (`_headers`, `sw.js`) are exempt. A stray `extra.webp` fails it by name.
- **`screenOf` now mirrors App's two overrides:** no plan yet ("Welcome") and a safety block ("Health check first", no current tab).
- **An exercise demo whose chunk can't load** (a stale window after an update) took the whole workout to the error screen. It now says "Demo is not available right now", without an error screen or a reload, so a workout is never reloaded for a non-essential demo.
- `.gitattributes` pins LF, so the notices test can't fail on a Windows checkout. A filename test no longer hard-codes a date that only holds in some timezones.
- **New end-to-end test: a fresh install works from an offline cold start.** The first page waits until the service worker controls it, the context goes offline, and a new page then runs onboarding, Why, a workout and Summary, an exercise demo and More. Every lazy chunk must come from the precache, with no failed request. It fails when JS is left out of the precache (checked).
- Each fix has a test that fails without it.

`npm run check-all` exit 0: **696 tests**, initial JS **152.7 / 160 KB**, precache **871.1 KB**, **7/7** end-to-end tests.

### Verification pass 45 (throttled phone, against `bd8c18d`)

- **Undo in the nickname field went one letter at a time.** This was a regression from the caret fix: `setSelectionRange` after every key started a new undo step. The caret is now moved only when it is not already in place, so plain typing keeps the browser's whole-word undo.
- **In high-contrast (forced-colors) mode, most choices looked the same chosen or not.** That covers the streak-goal chips, the "Aaj ghar pe" kit cards, onboarding answer cards and the switches, whose thumbs came out black on black. Every chosen chip, card and segment now gets a `Highlight` outline. Switches keep system colours: on is a highlighted track with a light thumb, off a plain track with a dark thumb. Checked in Chrome's forced-colors emulation; the contrast test covers the CSS.
- **With reduced motion, the exercise demo overflowed.** It was drawn 2.1× its box (462 px on a 360 px screen), clipping the end pose and scrolling the page sideways, and it still offered "Pause demo" with nothing animating. It now scales to the space there is, and has no pause.
  - **Found while testing this:** the demo read the motion setting once, while rendering. On a cold start straight onto an exercise page it kept animating despite "Reduced", because App applies the setting only after its screens first render. `useReducedMotion` now follows the setting and the OS preference live.
- **"Why this plan" told bodyweight plans about weights.** It said "the weight goes up… comes down 10%" and promised "slightly lighter weights" in the deload. `planFacts` now counts how lifts are loaded, so progression and deload are described for the lifts the plan has: weights, harder variations or more reps, and longer holds. The sweep checks that a plan with no weighted lift is never told about weights.
- **At home, compounds were trimmed before accessories** (a day's only back compound went 3 → 1 while a calf raise kept 2). Trimming now takes accessories first, then secondary lifts, main lifts last. A property test across every home kit checks that no compound loses a set while an accessory still has more than one.
- **Verified fine:**
  - 34 nickname caret cases, including real IME input at 6× and 10×.
  - No duplicate after a raise with a kept swap.
  - Engine-2 rebuilds with a workout in progress, items, sets and ratings remapped.
  - 78 at-home starts, all within budget.
  - The Home preview matched in 18 snapshots.
  - 5 streak scenarios.
  - "Why" on 5 profiles.
  - 54 double-tap targets, held keys, keyboard focus, offline, and 15 kills.
- **Recorded, not changed:**
  - On the day a ladder graduation is earned, Home's preview shows the old exercise name; counts and sets match.
  - A travel-paused week's comeback line can push (by design: travel isn't sick or injured).
- Each fix has a test that fails without it.

`npm run check-all` exit 0: **699 tests**, initial JS **152.7 / 160 KB**, **7/7** end-to-end tests.

### Verification pass 50 (code review of `d1d884c`): no bugs

- **No data-loss, security, accessibility or functional bug found** in `6373f4b..d1d884c`.
- **Checked:**
  - `useReducedMotion` correctness.
  - CSP and inline styles: a real build in Chrome with the CSP meta tag, at 360 px, OS and in-app reduced motion, showed no violations and no sideways scroll.
  - `fitted()` can't starve main lifts, and pairs left with unequal sets are timed right.
  - Deload and progression claims against `progression.ts`.
  - The caret fix under IME.
  - The focus ring in forced colours.
  - Title effects as a block lifts.
  - `.gitattributes`: every binary file is detected.
- **Three nits, fixed anyway:**
  - The motion hook re-subscribed on every render (6 observers for 6 renders). Its subscribe function is now at module scope; a test counts 1.
  - The progression sentence could mention timed holds in a plan with none. It now names only the kinds of lift the plan has, and the sweep checks it.
  - A renamed heading in Vite's LICENSE.md would have silently shipped all 98 KB, or lost the licence. The notices test now requires Vite's section to contain the MIT licence and stay under 4 KB.

`npm run check-all` exit 0: **700 tests**, **7/7** end-to-end tests.

### Verification pass 49 (throttled phone, against `d1d884c`)

- **Update flow, verified with two real builds and two tabs:**
  - While any tab has a workout, no tab is offered Update.
  - Forcing the new worker in anyway never reloaded a tab during the workout; both reloaded once when it ended.
  - With no workout, one tap reloads both tabs once.
- **A tab still on the old version reloaded mid-workout if the person left the workout for a screen whose code was gone** (Progress → 404 → `retryOnce` reloaded). Lazy screens now never reload while a workout runs. The screen says "Naya version aa gaya hai" with a way back to the workout, and reloads itself once the workout is over (ADR-016). A test mocks the missing chunk and checks there is no reload during the workout and exactly one after.
- **"Pause demo" showed beside a demo that couldn't load.** The pause control now belongs to the loaded demo, drawn only when it really animates: not when it failed to load, and not under reduced motion.
- **The font licences couldn't be reached from the app.** About now links all three licence files, in a new tab, because an installed iOS app has no back button out of a text file.
- **The nickname field dropped the selection an undo restores.** When fitting changes nothing, the field now leaves the browser's caret and selection alone.
- **Already fixed:** "timed holds" in plans without them (fixed by `128c405`, pass 50's nits).
- **Verified fine:**
  - Licences load online and offline.
  - 33 title and tab cases.
  - 6 reduced-motion cases, including a cold start and a live change.
  - About 120 controls in forced colours.
  - 27 nickname caret cases.
  - 24 at-home trimming combinations.
  - 6 invalid-date imports refused with the database unchanged.
  - A Kolkata export imported in Los Angeles round-trips identically.
  - The double-tap and held-key sweeps.
- **Not finished (stopped on request):** the keyboard, keys, first-tap, offline and kill sweeps, and an offline cold start. The end-to-end suite now covers the offline cold start, and the next device pass reruns the rest.
- Each fix has a test that fails without it.

`npm run check-all` exit 0: **704 tests**, initial JS **152.9 / 160 KB**, **7/7** end-to-end tests.

### Verification pass 52 (code review of `02aa52b`)

- **If the Workout screen's own code was gone, the person was stuck.** They saw "Naya version" with a "Workout pe wapas" button that navigated to the page they were already on, so nothing happened. With no tab bar and no Update banner, the app had to be killed (no data lost).
  - Fix: for the Workout screen, a missing chunk now reloads (once). Nothing of the workout lives in a tab before that screen has loaded, since every set is in the database, so a reload loses nothing and is the only way on.
- **Whether a workout is running is now asked of the database when the load fails.** The flag set in an effect could still be unset on a cold start. That race let the old code reload mid-workout, and also made the first version of the Workout test pass by luck.
- **The waiting screen could outlive the workout with the wrong text** if the one automatic reload had already been spent. Outside a workout it now says so and offers a Reload button the person controls, with no automatic loop.
- **Checked clean:**
  - The licence links are served the precached `.txt` by the service worker, not the app shell.
  - The `Loaded` demo wrapper keeps a stable identity, and its pause control can't strand a paused demo.
  - The caret condition is correct by construction.
- **Recorded:** from an installed iOS app, `target="_blank"` opens Safari, which has its own storage. A licence link opened offline there may not load. This is unverified without a device; the files load offline inside the app's own context.
- Each fix has a test that fails without it.

`npm run check-all` exit 0: **706 tests**, **7/7** end-to-end tests.

### Verification pass 53 (code review of `90ead5c`): no bugs

- **No bugs found:**
  - No data loss.
  - No screen without a way forward.
  - No reload while the Workout screen is mounted.
  - The Workout reload path cannot loop: a second failure goes to the error screen, whose Reload needs a tap.
- **Every lazy import traced:**
  - **Route screens:** they wait during a workout.
  - **Summary:** it loads after the finish has committed.
  - **Demos:** they say "not available".
  - **The copy bank:** its callers catch the failure.
  - **The import schema:** export and import show a toast.
- **Three notes, done anyway:**
  - Offline before the app was ever installed, a missing Workout chunk no longer reloads into the browser's offline page. The app stays on its error screen, with Reload and a way to settings.
  - A version taking over from another window no longer reloads the middle of onboarding, whose answers are saved only at the end.
  - ADR-016 now states the update rules, including the Workout-chunk exception.
- Each change has a test that fails without it.

`npm run check-all` exit 0: **708 tests**, **7/7** end-to-end tests.

### Verification pass 54 (code review of `be91863`)

- **Tapping Update while editing details did nothing.** The banner showed, but pass 53's onboarding deferral cancelled the reload it asked for, and a second tap had no waiting worker left. The banner is no longer offered while a reload would wait (workout, onboarding, editing details).
- **A database upgrade from a newer tab left old tabs writing old-shaped rows, silently.** Dexie closes the old connection, but the next write reopens the upgraded database with no upgrade run for those rows. No live bug exists at today's schema (v2).
  - Old tabs now reload on `versionchange`, as soon as no workout or onboarding is in progress (`reloadOnUpgrade`).
  - ADR-003 now requires every shape-changing migration to also read the old shape, for those moments.
  - A test opens a newer version of a live database and checks that the reload is requested.
- **A deferred reload could fire while onboarding's own last steps were still running** (the units, the move to the plan screen). It now waits a beat after it becomes safe.
- ADR-016's wording now matches the code (this tab's Update too, and the offline guard applies to every lazy screen).
- **Checked clean:**
  - Blocked users aren't deferred.
  - A wrong `navigator.onLine` is never worse than before.
  - `clients.claim()` makes the first install's tab controlled.
  - In-flight writes during a version change complete.
- Each fix has a test that fails without it.

`npm run check-all` exit 0: **710 tests**, initial JS **153.0 / 160 KB**, **7/7** end-to-end tests.

### Verification pass 51 (throttled phone, against `02aa52b`)

- **Finished the sweeps pass 49 couldn't, all clean:**
  - **Keyboard:** 42 `kbd` checks plus `kbdclose`, `kbdfocus`, `kbdob` and `kbdplan`; focus never on `<body>`.
  - **`keys` and `firsttap`.**
  - **Offline:** reload on 6 routes plus an offline workout, and the offline cold start on 8 routes, the licences and the demo.
  - **30 hard kills:** no orphans or duplicates, and the workout always resumes.
  - **7 kills during the launch raise:** always one active session on the active plan.
- **The trapped Workout screen** (the Workout chunk itself stale) is the bug pass 52 found, already fixed in `90ead5c`.
- **After a discard, a tab on an old build never reloaded.** Discard lands on Home, which is in the entry bundle, so nothing noticed the stale build until the next stale screen. A stale screen during a workout now marks a reload pending, and Routes does it once no workout or onboarding is in progress, wherever the person is. The waiting screen no longer reloads on its own. A test checks exactly one reload after a discard on Home, and no loop.
- **Verified fine:**
  - Stale screens wait mid-workout; finishing gives one reload onto the new Summary.
  - The demo pause control in 5 modes.
  - All three licence links open in a new tab, online and offline.
  - The nickname keeps Chrome's selection after undo, matching a native input over 14 steps.

`npm run check-all` exit 0: **710 tests**, **7/7** end-to-end tests.

### Verification pass 55 (code review of `5e8b4b1`): no code bugs

- **Confirmed:**
  - The 1 s reload timer can't be re-armed forever.
  - The banner comes back after editing details.
  - `reloadOnUpgrade` adds to Dexie's default close rather than replacing it: in a scratch test, the newer version's open completes, `blocked` never fires and the old connection closes.
  - The upgrading tab never asks itself to reload.
- **One doc mismatch, fixed in code.** ADR-003 said reads accept v1's numeric week keys, but only the upgrader and the importer did. An old tab writing a pause after the upgrade would have been ignored by the streak, and would have made every later export fail its own check. `weekOf` now reads both shapes, and the streak, the "recovering" check and the export all go through it. A test writes a v1-shaped row and checks the export.

`npm run check-all` exit 0: **711 tests**, **7/7** end-to-end tests.

### Verification pass 56 (code review of `9a4d96e`)

- **Pass 51's change broke pass 53's offline guard on the workout path.** A stale screen mid-workout requested a reload before the offline-before-install check. Offline and never installed, the reload after the workout then landed on the browser's offline page. The check now comes first: offline before install, no reload is ever scheduled, and after the workout the screen offers its Reload button.
- **An old tab's v1-shaped pause row could sit beside today's row for the same week.** The person's chosen reason was shadowed, the export listed the week twice, and import silently kept one. Now:
  - `pauseBlockedWeeks` reads through `weekOf`, so the old row counts as chosen.
  - `pauseWeek` replaces an old-shaped row for that week.
  - The export lists each week once, with today's row winning.
- **Stale comments in `App.tsx` corrected.** The manual Reload button has a test again.
- **Checked clean:**
  - No reload mid-workout or mid-onboarding.
  - No loop: the pending flag is in memory, and the once-guard catches a still-stale build.
  - A reload can't land on the same stale build (`cleanupOutdatedCaches` plus `clients.claim`).
  - Every week-flag reader goes through `weekOf`.
  - The importer agrees with it.
- Each fix has a test that fails without it.

`npm run check-all` exit 0: **713 tests**, **7/7** end-to-end tests.

### Verification pass 58 (code review of `86dd1d6`): no confirmed bugs

- **All three changes do what they claim:**
  - The `reloadable` order is right for both branches.
  - `pauseWeek` can't delete a string row.
  - The export dedupe is stable and leaves normal data unchanged.
- The new tests fail on the old code.
- **One unconfirmed edge, closed anyway:** whether a reload is safe was decided when the chunk failed, not when the pending reload ran. If the signal was lost in between (a gym basement), before the first install, it would land on the browser's offline page. `canReloadNow()` is now asked again at run time, and an offline tab waits for the `online` event. A test schedules the reload online, drops the signal, and checks that nothing happens until the connection returns.
- **Wording:**
  - The waiting screen no longer promises "the new version" when no reload is pending (offline before install).
  - ADR-016 states the offline rule for both cases.
  - The offline test restores its spies in a `finally`.

`npm run check-all` exit 0: **714 tests**, **7/7** end-to-end tests.

### Verification pass 59 (code review of `d361c51`): no bugs. Two consecutive clean passes (58, 59)

- **No data-loss and no confirmed functional bugs.** The full suite passes: 714/714.
  - The `ready` flag stops an `online` event from reloading before the beat, including mid-onboarding.
  - The listener can't leak.
  - StrictMode is safe.
  - An installed tab always reloads, whatever `navigator.onLine` says.
- **Ten concrete claims from the README and ADRs checked against the code; all hold.** They cover exercise and copy counts, the Node version, the coverage gate, Playwright's channel, locked modules, the session limits, the 10% drop, the rest-timer tick, the ghost-tap windows, `weekOf`, Monday weeks and the 365-day pause cap.
- **Nits, fixed:**
  - With no reload pending (offline before install), the waiting screen's heading and its after-workout line no longer claim "a new version". They now read "Yeh screen abhi load nahi hui" and "…once you are online".
  - ADR-013's router is ~60 lines, not ~40.
  - ADR-007's load steps now include kettlebells (4 kg / 9 lb), and say that 5 kg applies only to lower-body compound lifts.
  - The README now describes exactly what `check-all` runs.
- **Recorded, not changed (unconfirmed):** on a first, uncontrolled visit, if `navigator.onLine` wrongly reports false, a requested reload waits for an `online` event. That needs a wrong `onLine` and a new version arriving during the first visit.

**Loop exit:** passes 58 and 59 are consecutive clean verification passes, with no confirmed bug in either. The fixes after them are wording, a re-check at reload time with its own test, and docs.

`npm run check-all` exit 0: **714 tests**, initial JS **153.2 / 160 KB**, **7/7** end-to-end tests.

### Verification pass 57 (throttled phone, every update flow, against `9a4d96e`): no confirmed bugs

- **Every update and stale-build flow behaved as intended**, using two real builds, two or three tabs and 6× CPU:
  - Resuming or starting a workout whose code was gone reloaded once onto the new build, with the logged set intact.
  - Stale Progress and More waited mid-workout, with no reload.
  - A discard on Home gave exactly one reload about 1.2 s later; a finish gave exactly one reload onto the Summary.
  - The real Update button reloaded each tab once.
  - While editing details, no banner showed and nothing reloaded until the person left.
  - A database upgrade from a third page: idle tabs reloaded once; mid-workout no reload, the next set still saved, and one reload after the finish; mid-onboarding no reload until the person left.
- **Regression sweep:**
  - 56 double-tap runs.
  - 5 held-key scripts, plus 125 held-key sweep checks; the sweep was stopped at the time box.
  - `kbdfocus`: focus never on `<body>`.
  - Offline sweep and offline cold start.
  - 30 kills, all clean.
- **One low-severity edge in the PWA library, closed anyway.** If Update is tapped in another tab within about 200 ms of a recently opened tab registering, workbox-window never fires its takeover event there. That tab stayed on the old build until its next missing screen. `reloadOnTakeover` now also listens for the browser's own `controllerchange`, which fires in every tab the new version takes over, and marks the reload pending under the same rules. A first install taking control doesn't count. Re-running pass 57's exact repro on two fresh builds: the second tab now reloads once after the finish, onto the new build (before: never). A unit test covers the first-install case.

`npm run check-all` exit 0: **715 tests**, **7/7** end-to-end tests.

### Verification pass 60 (code review of `e93f42b`): no bugs. Loop complete

- **The `controllerchange` backstop holds:**
  - A first install's `clients.claim()` is ignored, because there was no controller at startup.
  - A change while a controller exists is a new worker, so it is never a false update.
  - Together with workbox-window's own signal it gives exactly one reload: `requestReload` is a flag, and a scratch test fired both plus a duplicate and an `online` event.
  - No other cause of `controllerchange` produced a spurious reload, and any reload is still barred during a workout or onboarding and offline before install.
- **One nit, shared with the library and not new:** a Shift+Reloaded tab has no controller, so it ignores the next takeover. The stale-chunk and `versionchange` paths still catch it.

**Exit criterion met.** Passes 57 (device), 58, 59 and 60 (code reviews) are consecutive passes with no confirmed bug. Pass 60 reviewed the final code.

`npm run check-all` exit 0 at `e93f42b`: **715 tests**, initial JS **153.2 / 160 KB**, **7/7** end-to-end tests.

### After the loop: closing recorded gaps

- **Home's preview on a graduation day.** It named the old exercise while the workout started the harder rung. Building a workout now lives in `buildItems`, shared by `startSession` and a read-only `previewSession`, and Home previews through it. So the preview names exactly what "Workout shuru karo" starts, graduations included. A test earns a rung (beginner, bodyweight, top of the range) and checks that the preview and the started workout agree; it fails on the old preview.
- **The build manifest (source paths) was deployable in `dist/.vite`.** A build plugin moves it to `dist-meta/` (gitignored), where the budget check reads it. The budget check fails if `dist/.vite` ever reappears (verified).
- **Kept as is:** Progress reads every logged set because records need every set; it stays small after years of training. Also kept as is: iOS standalone licence links opened offline, which need a device to check.

`npm run check-all` exit 0: **716 tests**, initial JS **153.3 / 160 KB**, **7/7** end-to-end tests.

### Verification pass 61 (code review of `f5fa1ad`): no bugs

- **Checked:**
  - `buildItems` is character-for-character the old `startSession` body, so Start is unchanged.
  - The preview equals the started workout from the same state.
  - Home doesn't re-query constantly.
  - A Plan swap reaches the preview.
  - The manifest plugin works for an absolute `outDir`, and the service worker never needed the manifest.
- **One perf note, fixed:** `exerciseHistory(id, 2)` read every set and session of an exercise before taking the newest two. That costs about 9 ms per 1,000 sets (about 300 ms on 32,000) on every Home preview and workout start, growing with years of training.
  - **Fix:** it now reads newest-first, 200 sets at a time, and stops once enough complete sessions are in. A session is complete once an older one's set appears.
  - **Equivalence:** a fuzz compares it with the old implementation, kept verbatim in the test, on random histories. Sessions are big enough to straddle pages, and up to 80% of them are deload sessions to force deep reads. It catches a mutant that judges a session before its last page (checked).
  - **Speed:** a long-history test requires it to be at least 4× faster than reading everything. It fails on the old code.
- The budget script now checks for `dist/.vite` before reading the manifest, so an old `dist` gets the clear message instead of a raw ENOENT.

`npm run check-all` exit 0: **718 tests**, initial JS **153.4 / 160 KB**, **7/7** end-to-end tests. Two more coverage runs passed.

### Verification pass 62 (code review of `ff3571e`): my paged history had three bugs

- **The paged `exerciseHistory` assumed a session's sets are contiguous in time and paged by offset across separate reads.** Pass 62 broke it three ways, each confirmed against the old full read:
  - **A phone clock fixed mid-workout split a session.** The next weight came from 3 of 5 sets and a missing effort. With a high limit, late sets were appended to an array already returned and sorted.
  - **A set logged in another tab between pages shifted the offsets,** so a set came back twice.
  - **A workout discarded between pages shifted them the other way,** so sets were skipped.
- **Fixed by dropping the assumption, not patching it.** The paging now runs inside one read transaction, so no write can shift it, and it only finds which sessions, in the order the full read gave them (by each session's newest set). Each chosen session's sets are then loaded whole, by session id.
  - **Tests:**
    - The fuzz now jumps the clock mid-session, so sets interleave.
    - Pass 62's clock scenario is a test with limits 1, 2, 5 and 100.
    - A set is added and a workout discarded while a read runs; the result must be the snapshot from before.
    - All three fail on the previous paged version.
  - **The speed test** now warms up and takes the best of 5 runs per side, so a pause can't decide it. 6 of 6 runs passed at about 12× (5.5 ms vs 65 ms).
- **Confirmed impossible or harmless:**
  - two active sessions;
  - `updateSet` changing `doneAt` (it never does);
  - import merging (it replaces everything);
  - `addExtraSet` writing sets;
  - `doneAt` ties (the page order is stable).
- The budget guard reorder is correct.

`npm run check-all` exit 0: **720 tests**, initial JS **153.3 / 160 KB**, **7/7** end-to-end tests. Two more coverage runs passed.

### Verification pass 63 (code review of `a794e46`)

- **One exercise in two slots of a session** (swapped in twice) gave tied set `order`s. The new read broke ties by random primary key, the full read newest-first, so the effort rating could come from the other slot and change the next target. The sort now ties exactly as the full read did: order, then newest, then key descending. A test uses keys chosen to disagree with time; it fails on the previous version.
- **Deep reads were quadratic.** Offset paging re-skipped every earlier set on each page, all inside the read transaction that `logSet` waits for: 4,000 sets of mostly deload sessions took 28.7 s. Now:
  - The usable sessions (done, not deload) are read first.
  - One newest-first cursor walks up to 150 sets and stops as soon as enough sessions are found, which covers every normal read.
  - A deeper read falls back to one bulk read, the cost of the original code.
  - All of this is in one transaction, in the full read's order, with each chosen session's sets loaded whole.

  A deep-read test requires it to stay within a small constant of one full read; offset paging was about 100× there.

- **Confirmed:**
  - Every edge case matches the full read: warm-up-only sessions, discarded sessions with sets, an active session, a deload newest, a limit above the session count, a never-logged exercise. A limit of 0 now returns nothing, and no caller passes 0.
  - No caller runs inside another transaction.
  - Home's live query still re-fires on new sets.

`npm run check-all` exit 0: **722 tests**, initial JS **153.4 / 160 KB**, **7/7** end-to-end tests. Two more coverage runs passed.

### Verification pass 64 (code review of `ac54856`): correct, but slower than the full read

- **No correctness bug.** A 1,600-comparison fuzz matched the full read exactly. It covered random keys, ties in `doneAt`, `order` and `startedAt`, one lift in up to 4 slots, ±40-day clock jumps, warm-up-only, active, discarded and deload sessions, orphan sets, and walks past the 150-step cap. The Dexie semantics were confirmed: `until` stops before the entry, `each` and `toArray` give the same order, and it works inside the read transaction.
- **Perf regression, fixed.** Reading every done session up front on each call cost more than the old full read on a 4-day split (each lift in a quarter of the sessions): 1.4–1.5× slower, 5–8 times per workout start. Now:
  - The short cursor walk collects candidate session ids (no lookups), stopping at `limit + 6` or 150 sets.
  - Only those candidates are read.
  - If too few are usable, it falls back to the bulk read and fetches only the sessions containing this lift.
- **On pass 64's realistic histories** (old code vs new):

  | History                        | Old full read | New    |
  | ------------------------------ | ------------- | ------ |
  | 624 sessions                   | 7.0 ms        | 1.5 ms |
  | 2,000 sessions                 | 24 ms         | 1.6 ms |
  | 2,000 sessions, twice the sets | 34 ms         | 3.5 ms |

  Pass 64's fuzz still matches exactly.

- **A new test** with full session rows and a 4-day split requires the new code to beat the full read. It fails on the previous version.

`npm run check-all` exit 0: **723 tests**, initial JS **153.4 / 160 KB**, **7/7** end-to-end tests. Two more coverage runs passed.

### Verification passes 65 and 66 (code review and throttled phone, `dc2d190`)

- **Pass 65 (code review): no bugs.**
  - The history read matched the full read on pass 64's 1,600-comparison fuzz and on a new boundary grid. The grid covered walks ending at exactly 150 steps or `limit + 6` candidates, at the true end of the data and short of it, with 0–12 newest sessions unusable.
  - `exhausted` can only be wrongly false, which costs a redundant fallback, never a wrong answer.
  - Deep deload runs cost 1.01–1.08× the full read; normal reads are about 15× faster.
- **Pass 66 (device): 78 of 78 progression targets correct** on 1–2-year histories:
  - 12 started workouts: gym at about 12,000 sets and bodyweight beginners at about 3,700;
  - deload days and graduations included;
  - every rule exercised: add_load, add_rep, the three holds, reduce_load, rep_ceiling, deload and graduation.

  Expected values were computed independently. All 12 Home previews matched the started workout. Start takes 490–540 ms at 6× CPU, against 690–730 ms before the history change. The regression sweep was clean: 165 double taps, held keys, keyboard focus, offline and cold start, 30 kills, and the stale-chunk update flow.

- **Two brief visual flashes on Home, fixed:**
  - On a graduation day, the old rung was listed for 0.2–0.35 s until the preview resolved. This came from the plan-based stand-in added with the preview.
  - Every load first painted day 1, week 1 for 25–100 ms while stats loaded. This one predates the work.

  The card now waits, as a same-size busy placeholder, until both the exact preview and the block position are known. In Chrome, pass 66's frame recorder shows the right day, week and rung from the first frame in both scenarios. Two tests watch every DOM mutation from the first render for the old rung and for the wrong day; both fail on the previous version.

`npm run check-all` exit 0: **724 tests**, initial JS **153.5 / 160 KB**, **7/7** end-to-end tests.

### Verification pass 67 (code review of `4c65de5`)

- **The waiting card's `aria-busy` never reached the page.** `Card` passed on only `children` and `className`, and TypeScript doesn't check dashed JSX attribute names, so it compiled silently. `Card` now forwards every other attribute to its element. A test watches for `aria-busy="true"` on the waiting card; it fails on the previous version.
- **Theoretical, closed anyway:** stats and the preview are separate live queries, so a workout finished in another tab could have left the old list under the new day heading until the preview re-ran. The card now shows only when both describe the same position (day, week, deload). A test finishes a workout behind Home's back and watches for a mixed frame. jsdom couldn't reproduce the race with the old code either, so this test guards the behaviour without proving the fix.
- **Checked clean:**
  - The card can't stay a placeholder forever: a throwing preview reaches the error boundary, an active workout takes the branch above, and an empty preview counts as ready.
  - Start is held back only for the preview time.
  - No focus targets inside the card.
  - Discard and finish from Home go placeholder → correct card, with no stale frame.

`npm run check-all` exit 0: **726 tests**, **7/7** end-to-end tests.

### Verification pass 69 (code review of `1c0842d`): no product bugs

- **`Card` forwarding attributes is clean.** Of 21 usages, only the waiting card passes an extra attribute (`aria-busy`), and `className` is pulled out by name.
- **The readiness gate can't leave a permanent placeholder.** `planDone` and `doneCount` apply the same rule to the same plan, and any gap between the two live queries closes once both re-run. A scratch test drove Home through a raise, a same-shape rebuild, an early deload, a rebuild to 4 days, and an export and import. The card was right after every step.
- **Test fixed: the "finished elsewhere" test passed on the old code.** Starting the workout swapped Home's card and hid the race. The test now writes the finished workout in one write, so Home never sees it running (another tab's changes arriving together, or an import). It fails on the pre-fix Home (checked) and passes now.

`npm run check-all` exit 0: **726 tests**, **7/7** end-to-end tests.

### Verification passes 68 and 70 (throttled phone, `4c65de5` and `4dc4912`)

- **Pass 68** (ran before pass 67's fix landed): its one finding was the missing `aria-busy`, already fixed in `1c0842d`. Everything else was clean:
  - progression 78/78;
  - 4 flash recordings, each correct from the first frame;
  - placeholder 0.2–0.4 s, never stuck: finish, discard, "Purana hai" and a two-tab finish;
  - double taps, held keys, `kbdfocus` and the offline cold start;
  - 22 of ~30 kill points.
- **Pass 70: nothing new from this round's changes.**
  - 5 flash recordings each show a single correct card state.
  - `aria-busy` reaches the DOM.
  - The placeholder shows for 160–380 ms in 7 flows on the 2-year history and is never stuck.
  - Progression 78/78; the sweeps are clean, including 30 kill points.
- **Pass 70 found one older flash, now fixed.** After a discard from the Workout screen, Home painted "Workout chal raha hai / Resume karo" for 30–70 ms, because the app's `active` live query hadn't seen the delete yet. The `dc2d190` build does the same.
  - **Fix:** `discardSession` remembers ids discarded in this tab (session ids are never reused), and `useApp` treats such a session as gone at once.
  - **Test:** watches every DOM change on Home after the discard; it fails without the fix.
  - **Device:** pass 70's recorder shows 0 stale frames in 6/6 runs, down from 7/7.
- **Not changed:**
  - The 280 px placeholder grows into the real card (a layout shift once, on load).
  - A throwing `previewSession` reaches the error boundary rather than leaving the placeholder stuck (pass 67: dexie-react-hooks rethrows in render).

`npm run check-all` exit 0: **727 tests**, initial JS **152.3 / 160 KB**, **7/7** end-to-end tests.

### Verification passes 71 and 72 (`c6f237c`): two consecutive clean passes, loop closed again

- **Pass 71, code review: no bugs.**
  - A discarded id can't return as active. `startSession` always uses a fresh UUID, and backups export and accept only `done` sessions.
  - A failed discard hides nothing: the id is recorded only after the transaction commits.
  - Every reader of `active` goes through `useApp`, so no consumer disagrees and no reload can fire during a real workout.
  - There is no import cycle.
  - The new test fails 3/3 with the fix disabled.
  - Nits, left alone:
    - Home's own discard sheet still relies on the live query. Passes 68, 70 and 72 saw no stale frame there.
    - The Set is shared across test databases. All ids are UUIDs.
- **Pass 72, throttled phone, built from a clean export: no bugs.**
  - Discard flash: 0 frames in 8 runs, down from 3–4 per run.
  - A new workout right after each of 3 discard kinds works: Resume, Plan and More, Finish.
  - Two-build update after a discard: no reload during the new workout, and a reload 205–238 ms after Finish, in 3 scenarios. One of them is a new start inside the 1 s reload window.
  - Two tabs: clean exit and handover.
  - Flash recorder: 3/3 show a single state. Progression: 78/78.
  - Sweeps clean, with 30/30 kills. The one `sweep-dt` 300 ms line is a deliberate tap and has been flaky across earlier passes.

## Deployed (2026-12-02)

The owner asked for the push and deploy.

- **GitHub:** `main` was fast-forwarded to the verified branch and pushed to `github.com/rutikerole/FitAashiq`. Before pushing, I scanned the tracked files and the full history for secrets and found none. A stray empty `athome49.mjs` was removed.
- **Vercel:** the owner imported the repo, and production is at **https://fit-aashiq.vercel.app**. Every push to `main` redeploys.
  - `vercel.json` sets the Vite preset, `npm ci`, `npm run build` and `dist`.
  - It mirrors `public/_headers`, which Vercel ignores. `scripts/hostHeaders.test.ts` fails if the two ever differ; it was checked by changing a value.
  - Vercel builds on Node 26 by default, which matches `engines`.
- **Live checks:**
  - Every security header (CSP, HSTS, X-Frame-Options, nosniff, Referrer-, Permissions- and Cross-Origin-Opener-Policy) is served.
  - `sw.js` is `no-cache`, and `/assets/*` is immutable for a year.
  - All 51 precache URLs return 200.
  - `npm run test:e2e:live` runs the 6 flow specs against production: all pass, with no CSP violations, no foreign requests and no page errors. That covers onboarding through to a workout, the summary and Progress, the under-13 stop, the bodyweight plan, ghost taps, and the offline cold start from the precache.
  - To support this, `E2E_BASE_URL` points Playwright at a deployed site, and the e2e guard treats that host as our own.
- **Still open:**
  - The real-phone checks under "What's blocked".
  - Optional at Vercel: a custom domain; HSTS `preload` only once that domain is final.
  - Commit authorship: the 93 earlier commits carry the machine's default email.

## v2 "Ishq Mode" (2026-12-03 onwards)

The owner asked for "one of the best applications ever": visually stunning, crazy ideas, many agents, full autonomy. The work happens on branch `v2/ishq` (Vercel preview). `main` (production) stays on v1 until v2 passes the verification loop. The spec is `docs/V2_BRIEF.md`. It keeps every v1 non-negotiable: offline, private, no Dexie schema change, licensed-or-self-made media, reduced motion, budgets.

**Build.** Four builders ran in parallel git worktrees, each owning separate files. A fifth then ran across the app.

- **W1 Rishta (Home):**
  - a relationship level, from Crush to Saat Janam, with a liquid-heart meter, an explainable "Rishta ka hisaab" and a level-up ceremony;
  - 23 Yaadein badges with emblems drawn in code;
  - muscle love letters, at most one a week, never shaming.

  See ADR-027.

- **W2 Purana Tu vs Naya Tu (Workout):** a ghost race against last time, an SVG barbell in IWF colours, the Saans breathing rest ring, an opt-in on-device voice coach, set-done hearts and a hardware-keyboard keypad. See ADR-028.
- **W3 Date poori hui (Summary):** an end-credits reveal, sourced volume equivalents ("3.2 haathi") and a 1080×1920 Instagram story card drawn on canvas. See ADR-029.
- **W4 Ishq Calendar (Progress):** a year heatmap, strength curves, a records wall and a lifetime hero. See ADR-030.
- **W5 Motion and polish:** screen motion, a sliding tab pill, an aurora welcome, onboarding motion, the remaining screens in the v2 card language, and one gold for everything earned. See ADR-031.

**Found along the way, fixed in v1 code too.** The plan engine could pair two dumbbell exercises in a home superset (ADR-025). The cause was a paired bodyweight slot being given a dumbbell exercise for variety. fast-check found it. The regression test fails without the fix, and 20,000 random profiles now pass every invariant.

**Verification, passes 74–79.** Every fix has a test that fails without it.

- **74 (review, Home and Summary):**
  - With full storage the ceremony re-showed forever and covered Start.
  - A plan rebuild lowered the level and re-locked badges; past weeks are now judged by their own plan's goal.
  - The story card carried the nickname.
  - Plus a doubled "1" in copy, kg-only badges, a pause not stopping a "miss you" letter, a ceremony used up by a Start tap, and the week's letter changing daily.
- **75 (review, Workout and Progress):**
  - The voice coach spoke after leaving the workout.
  - The calendar's arrow keys wrapped at the grid ends.
  - Zero-value sessions and 0 kg sets distorted records.
  - The two screens showed different "% stronger" in imperial.
  - Plus a sparkline that could drop the best value, records naming different sets, a stale race line, and both reviewer-"unconfirmed" items, which proved real.
- **Integration:** a flaky unhandled `DatabaseClosedError` in tests, caused by a test ending before Finish's writes settled. 2/10 failed before the fix, 0/10 after.
- **77 (review, the seams between workstreams):**
  - "= naya record" was promised for sets that are not records; the line now reads "= purane tu se aage".
  - Delete-all and import left `fa:` keys behind, so a deleted history's letter came back.
  - An earlier transition could clear a later one's `data-nav`.
- **76 and 78 (throttled phone) found taps lost during screen transitions:**
  - First the guard armed about 33 ms late. Then transitions outlived the guard. Then a capped transition still ate taps when its timer fired late under load.
  - Resolution: View Transitions were replaced by CSS entrances on the incoming screen, which is live from its first frame (see ADR-031).
  - Also from 78: a stale story-card chunk mid-workout showed a raw module URL.
- **79 (review):** restoring your own backup replayed the ceremony. Import now forgets the `fa:` state only for a different history.
