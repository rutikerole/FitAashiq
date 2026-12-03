# Architecture & product decisions (ADRs)

Each record covers the context, the decision, the alternatives considered, and the consequences. Evidence lives in [RESEARCH.md](RESEARCH.md); section references such as §F.1 point there.

---

## ADR-001 · Platform: installable offline-first PWA

- **Context.** India is ~95% Android and Chrome is ~91% of browsers (§F.1). Devices are often low-end, data is metered, and gym basements have bad signal. The build must be verifiable tonight on a Mac without simulators.
- **Decision.** An installable PWA on the template that was already in the folder: Vite 8, React 19.3, TypeScript 6.0.
- **Alternatives.**
  - _Expo / React Native_: native haptics and notifications, but app-store friction and nothing to verify on tonight.
  - _Flutter_: same problems, plus a new language and no reuse.
  - _Capacitor wrapper_: kept as the upgrade path.
- **Consequences.**
  - Android Chrome gives vibration, wake lock, install and offline. iOS loses vibration and background alerts.
  - The rest timer is timestamp-based and the screen is kept awake (ADR-012).
  - Play Store later via TWA/Bubblewrap or Capacitor. The engine is framework-free, so a native app can reuse it (ADR-004).

## ADR-002 · No backend in v1; local-first

- **Context.** This is health data, DPDP Act obligations apply to any processing, and users include minors. A backend would add authentication, breach duty and parental-consent flows.
- **Decision.**
  - All data stays in IndexedDB on the device: no accounts, no analytics, no third-party requests.
  - Backups are JSON export/import. Delete-all lives in Settings.
- **Consequences.**
  - No cross-device sync.
  - The publisher arguably isn't processing personal data (DPDP s.3(c)(i) personal-use reading, §G.4). **This needs a lawyer's confirmation before any sync, analytics or hosting logs are added.**
  - ASVS 14.3.3 (no sensitive data in browser storage) assumes a server. Here local-first _is_ the privacy control. This is a documented deviation.

## ADR-003 · Storage: Dexie 4 + `useLiveQuery`; derive, don't store

- **Decision.**
  - Use Dexie 4.4 with `chromeTransactionDurability: 'strict'`.
  - Tables: `profile`, `settings`, `plans`, `sessions`, `sets` (indexed `[exerciseId+doneAt]`), `bodyweights`, `copyState`, `weekFlags`.
  - PRs, streaks, progression targets and muscle-map volume are **pure functions of the logs** and are never stored. Nothing can drift out of sync.
- **Alternatives.** `idb` (1 KB, but no live queries or migrations); SQLite-wasm (397 KB gzip).
- **Consequences.**
  - 31 KB gzip of the JS budget, in exchange for transactional migrations and reactive UI without a state library.
  - Every schema version with an upgrader is kept forever and tested.
  - **Old tabs during a schema bump (pass 54).** When a newer version upgrades the database from one tab, Dexie closes the other tabs' connections, but their next write silently reopens the upgraded database. Their old code then writes old-shaped rows, which the upgrade never sees.
    - Those tabs reload onto the new version on `versionchange`, but never during a workout or onboarding.
    - So for those moments, **every migration that changes a row's shape must also accept the old shape when reading**, as `weekOf` (`src/db/db.ts`) does for v1's numeric week keys: the streak, the "recovering" check and the export all read through it.

## ADR-004 · The engine is pure TypeScript in `src/core`

- **Decision.**
  - `src/core` (engine, data, copy, units, dates) imports no React, DOM, Dexie or platform code.
  - ESLint `no-restricted-imports` enforces this, and it is tested in Node without jsdom.
- **Consequences.** It can be unit-tested and property-tested exhaustively, and reused in a future native app or a server.

## ADR-005 · Plan engine: templates + deficit-driven set allocation over muscle regions

- **Context.** The engine must be deterministic, explainable, evidence-based and swap-safe, and it must never depend on an LLM.
- **Decision.**
  1. **Split** from a days × experience matrix (§A.13.3), with age caps (13–17: ≤ 3 days, 4 if advanced; 65+: ≤ 4).
  2. **Weekly fractional-set targets** per muscle group from goal × experience (§A.13.1). Each region's target is the group target × region weight (§A.13.2).
  3. **Day templates** list which regions a day may train, in priority order. Main slots require compound exercises.
  4. **Allocation loop.**
     - Repeatedly give one more set to the region with the largest weighted deficit.
     - Prefer opening a slot on a second day (frequency ≥ 2) before stacking sets.
     - Limits: ≤ 4 sets per slot (5 for advanced main lifts), ≤ 2 slots per region per session, ≤ 6 direct sets per region per session.
     - Respect the session time model (§A.13.8).
  5. **Coverage is computed on guaranteed contributions:** for each slot and region, the _minimum_ `targets` weight across all of the slot's valid alternatives. **Any swap among the alternatives therefore preserves coverage by construction.** Property tests prove it.
  6. **Honest warnings, no silent drops.** A region that can't be covered (no safe exercise, no equipment, no time) yields an explicit warning with a reason.
- **Alternatives.**
  - A fixed programme per split: not adaptive to time, equipment or injury.
  - An optimiser or ILP: opaque and hard to explain.
- **Consequences.**
  - The "Why this plan" screen is generated from the same rule IDs the engine applied.
  - `engineVersion` is stored on each plan.

## ADR-006 · Prescription is derived from (goal, exercise type, week), not stored per slot

- **Decision.**
  - A slot stores only region, role, sets and the chosen exercise.
  - Reps, RIR and rest are computed when shown from the goal table (§A.13.4), the _chosen exercise's_ type (heavy compound / compound / isolation / bodyweight / timed), the mesocycle week, and the age and conservative modifiers.
- **Why.** Swapping a squat for a leg extension must change the reps automatically. Storing the prescription would go stale.

## ADR-007 · Progression is derived from the last two sessions of that exercise

- **Decision.**
  - Double progression (§A.13.6). Beginners progress after one session at the top of the range, others after two.
  - Load jumps are rounded to the equipment step: 5 kg (10 lb) for lower-body compound lifts on a barbell, machine or cable, 2.5 kg (5 lb) for everything else; dumbbells 2.5 kg (5 lb); kettlebells 4 kg (9 lb). Missing the bottom of the range twice drops the load 10%.
  - Bodyweight exercises go reps → slow negatives → the `harder` variation. Timed exercises add +5 s.
- **Consequences.**
  - No progression state to corrupt.
  - Every suggested number has a "Kyun?" (why?) explanation, produced from the rule that fired.

## ADR-008 · Mesocycles and plan position follow completed sessions, not the calendar

- **Decision.**
  - The next workout is the next day in rotation. Missing Tuesday doesn't skip Tuesday's workout.
  - Mesocycle week = ⌊completed sessions in this block ÷ days per week⌋ + 1. Loading weeks are 6 / 5 / 4 by experience (§A.13.5), then a deload week (sets × 0.5, load × 0.9, RIR ≥ 4).
  - Users can trigger a deload early ("Bas, body ko break chahiye").
- **Why.** Calendar-based blocks punish people who miss days (they'd deload before progressing) and confuse comeback users.

## ADR-009 · Streak = weeks in a row hitting the weekly session goal

- **Decision.**
  - ISO weeks, Monday start, local time.
  - The goal defaults to the planned days per week and is editable down to 1.
  - Rest days can never break a streak. A week can be **paused** from the skip flow (sick / injured / travel). The current week only counts once its goal is met.
- **Evidence.** §C.5: repairable and pausable streaks retain users; daily streaks that punish rest do the opposite.

**Weeks the app blocked never count (pass 43).** While someone is unwell, or waiting for a doctor's clearance, the app shows no plan, so they can't reach the pause button either. When the block lifts, every week since the health answer that caused it is paused automatically (`pauseBlockedWeeks`, at most a year back). A pause reason the person chose themselves is kept.

## ADR-010 · Safety rules

- **Ages.** Under 13: friendly block, and **nothing is stored**.
- **13–17 (youth mode).** Reps ≥ 8, RIR ≥ 2, exercise level ≤ 2 unless advanced, ≤ 3–4 days, no e1RM in the UI, Savage forced off, the supervision note shown.
- **50+.** RIR ≥ 2 on compounds, extra warm-up.
- **65+.** ≤ 4 days, beginner volumes (capped at 12), reps 8–15, level ≤ 2.
- **Health screen.**
  - Ten original questions (§A.11). Any yes → **conservative mode**: RIR ≥ 3, reps ≥ 8, no failure, beginner volumes.
  - Q2 (chest pain) or Q3 (fainting) yes → the plan is locked until the user attests medical clearance.
  - Pregnancy → no plan until clearance is attested, then conservative mode, a no-supine filter and a stop-signs banner.
  - Unwell → re-ask in 7 days.
  - Only these minimal flags are stored, never the individual answers.
- **Injuries.** Mapped to joints. `stress = 2` exercises are hidden; `stress = 1` exercises rank lower and carry a caution chip. Pain-scale guidance and referral triggers are in the exercise sheet.
- **Copy.** None of this wording is jokey. Health, privacy and destructive screens use plain, warm English (§G.5, §E.8).

**Gentle copy (passes 42–43).** Some lines push: all-out effort ("Sab kuch de do"), shame for skipping, depth or load cues, or doubt about tiredness. These are tagged `push`. They are never shown when the plan or health says go gently:

- pregnancy;
- a light start;
- an injury;
- under 18 or 50+;
- a deload;
- a comeback from a week paused for illness or injury.

Savage roasts are off for under-18s, and while someone is pregnant, unwell or on a light start for a health reason. The switch in More shows this as paused, not on. No e1RM is shown to under-18s anywhere. Past reviews judge this by the plan the session was trained on.

## ADR-011 · Number entry: pre-filled target → ± steps → custom keypad

- **Evidence.** §C.4: a numeric keypad beats a stepper for arbitrary numbers, but gym values are almost always last-time ± one step. The native keyboard covers half the screen and varies by Indian OEM.
- **Decision.**
  - Each set row is pre-filled with the engine's target. One tap on **Set done** logs it.
  - ± buttons move in equipment-sized steps.
  - Tapping a number opens an in-app keypad sheet with `inputmode="none"`, so the OS keyboard never appears.
  - The primary action is a full-width button in the bottom third of the screen.

## ADR-012 · Rest timer: end-timestamp, wake lock, honest limits

- **Decision.**
  - Rest auto-starts on Set done. `restEndsAt` is persisted, and the ring is recomputed from `Date.now()` every 250 ms and on `visibilitychange`, so it is right after a sleep or a tab switch.
  - Controls are −15 / +15 / Skip. After zero the timer counts overtime upwards.
  - The Screen Wake Lock is held during workouts. At zero it vibrates (Android) and plays an optional Web Audio chime. Audio unlocks on any tap or key press while sound is on (pass 42–43: the Start tap alone missed reloads and sound switched on later).
  - No push notifications in v1: offline PWAs cannot schedule local notifications reliably (§C.4, §F.1).

## ADR-013 · Routing: a hand-written hash router (~60 lines)

- **Decision.** Use `useSyncExternalStore` + `hashchange`, with `React.lazy` per heavy screen.
- **Why.** Hash URLs need no server rewrites, work offline and in a TWA, and cost 0.2 KB, compared with wouter (3 KB) or react-router (30 KB).

## ADR-014 · Styling: CSS custom-property tokens + CSS Modules; no CSS-in-JS

- **Decision.**
  - `src/ui/tokens.css` is the single source of design tokens (§D.10). Components use CSS Modules.
  - Runtime style injection (styled-components, emotion and similar) is banned because it breaks the strict CSP (ADR-016).
- **Fonts.** All are self-hosted, Latin subset, SIL OFL.
  - **Bricolage Grotesque** (display, opsz/wght variable) for numbers and headlines: it has character, tabular figures and a condensed feel at large optical sizes.
  - **Instrument Serif Italic** for the "love-letter" copy lines: the gym-meets-ishq contrast is the brand in two typefaces.
  - Body and UI text use the **system stack** (Roboto on Android). This deliberately overrides the design agent's Geist suggestion: it saves 29 KB and keeps the fonts budget at 2 files (~97 KB), per §F.8.
- **Colours.**
  - **Ishq `#FF3D6E`** is the accent: sindoor/gulaal rose-red, the colour of passion and exertion, 6.14:1 on black.
  - **Sona `#FFB627`** is marigold gold, _reserved for earned moments_ (PRs, streak milestones), 11.97:1. Keeping it scarce is what makes it feel earned.
  - Text on either accent is black. Off-white `#EDEAE4` text avoids halation on OLED. Surfaces step up from pure black `#000` with hairline borders.
  - There are no red/green semantics anywhere, for colour-blind users.

## ADR-015 · Validation: valibot for the import path only, lazy-loaded

- **Decision.** Use valibot `strictObject` schemas, with ranges and length caps, behind the import flow's dynamic `import()`. The initial bundle cost is 0.
- **Why.** Hand-written validators for nested, untrusted JSON are a bug farm. Valibot is 2 KB against zod's 7–24 KB (§F.5).
- **Onboarding.** It uses plain range checks, because its inputs are steppers and chips, not free text.

## ADR-016 · Security baseline

- **CSP.** A strict meta CSP (`default-src 'none'; script-src 'self'; style-src 'self'; …`) is injected at **build time only**, because the dev server needs an inline refresh script. `assetsInlineLimit: 0` keeps it free of `data:` URIs.
- **Banned patterns.** ESLint bans `dangerouslySetInnerHTML`, `innerHTML`, `eval` and `new Function`.
- **Import hardening.** A 10 MB cap, a reviver that strips `__proto__` / `constructor` / `prototype`, strict schemas, bidi/control-character stripping, and a replace-all inside one transaction with confirmation.
- **Copy-bank test.** It fails on any markup or URL in the copy.
- **Service worker.** Prompt-to-update, so an update never reloads a workout screen. Same-origin GET only. Passes 47–53 closed the cross-window and stale-chunk paths:
  - The Update banner is hidden while any tab has a workout.
  - A new version taking over, from this tab's Update or another window's, reloads only when no workout or onboarding (including editing details) is in progress. The Update banner isn't offered while it would wait.
  - A lazy screen whose old chunk is gone shows "Naya version aa gaya hai" during a workout, and reloads once after it.
  - One exception: when the missing chunk is the Workout screen itself, the tab reloads at once, because nothing of the workout lives in a tab before that screen loads; every set is in the database.
  - Offline before the first install, a reload would only show the browser's offline page. Nothing reloads by itself then: outside a workout a missing chunk stays on the error screen with its Reload button, and during one the waiting screen says so. A reload scheduled while online checks again before it runs, and waits for the connection.
- **Trusted Types.** **Not implemented in v1:** no policy exists yet, in the code or in the CSP. (An earlier version of this line said a policy shipped; pass 47 found none.) The app has no HTML sinks, and lint bans `innerHTML`, `eval` and `new Function`, so the CSP and React's escaping are the protection today. Enforcing Trusted Types needs the service-worker registration through vite-plugin-pwa tested under enforcement first. Recorded as a follow-up, not silently skipped.
- **Supply chain.** An `.npmrc` with `save-exact`, the lockfile, `npm ci`, `npm audit --omit=dev` and `npm audit signatures`.

## ADR-017 · Tooling

- **Linting and formatting.** ESLint 10 with `typescript-eslint` strictTypeChecked (it catches floating promises in Dexie code), react-hooks 7, and `eslint-plugin-jsx-a11y-x` (the original plugin doesn't support ESLint 10). Prettier for formatting. Biome was rejected because its floating-promise rule is still in its experimental "nursery" group.
- **Tests.**
  - Vitest 5 with jsdom, fake-indexeddb, fast-check and Testing Library.
  - Playwright 1.65 on the **installed Chrome** (`channel: 'chrome'`, no browser download) for E2E, offline, the performance budget and screenshots.
- **TypeScript** stays on 6.0: typescript-eslint doesn't support 7.0 yet.
- **Removed.** The template's `@vitejs/devtools` packages, which the build doesn't need.

## ADR-018 · Exercise demos: one parametric rig, not ~150 animations

- **Decision.**
  - A 2D capsule-figure rig with forward kinematics and per-pattern key poses (about 31 movement patterns).
  - Exercise parameters vary the props (dumbbell, barbell, cable, band, bench, bar).
  - Working segments glow in Ishq, mapped from `targets`.
  - Reduced motion shows the start and end poses side by side.
- **Why.** It's legally clean (all original), tiny (~15 KB), and scales to every exercise. The same component serves thumbnails, the alternatives sheet and the exercise sheet.

## ADR-019 · Future modules through a registry

- **Decision.** `src/modules/registry.ts` lists `ModuleDef`s (`gym` active; `diet`, `focus`, `tasks` and `goals` locked with their `coming_soon_*` copy moment). The More screen tiles iterate the registry.
- **Adding diet later.** Add `modules/diet/`, add a new Dexie version with `diet_*` tables, add a backup section and flip `status`.
- **Not built.** No speculative diet or focus code ships.

## ADR-020 · Copy system

- **Decision.**
  - `pickLine(moment, ctx, state, rng)` is pure.
  - Filters: Savage lines only when Savage mode is on (forced off for under-18s); `{g:…}` lines only when sex is known.
  - Tokens are substituted as plain text.
  - No repeats within the last ⌊n/2⌋ lines shown per moment (capped at 8).
  - The rotation state is persisted per moment.
- **Consequences.** Tests assert the bank's size and per-moment counts, banned vocabulary, absence of markup, and that rotation never repeats inside the window.

---

## Decisions made during adversarial review (Phases 10–13)

## ADR-021 · Ladders climb within one region; graduation is earned, kit-bound and saved on finish

- **Context.** Bodyweight progressions move users to harder variations. If a harder rung belongs to a different muscle region (push-up → decline push-up is mid chest → upper chest), a slot would silently stop training its region. That breaks the coverage guarantee (ADR-005).
- **Decision.**
  - `harder` links stay inside one primary region, and a data test enforces it. The mid-chest ladder is wall → push-up → archer.
  - A graduation is used only if the harder rung is a valid alternative for that slot, fits today's kit, and isn't already in the session.
  - It is saved to the plan only when the session finishes, the harder rung was actually trained, and the session wasn't "Aaj ghar pe". It is saved with a `graduated` flag (not `swapped`), so a kit change re-picks the slot.
  - With no rung available, targets climb in reps up to 40, then hold at the logged value and suggest slower tempo. Targets are never lowered.

## ADR-022 · Plan rebuilds respect the user

- **Decision.**
  - Rebuilding the plan (detail edits, clearance, level-up) keeps:
    - "hamesha" swaps (`swapped: true`);
    - graduations, only while the kit is unchanged;
    - legacy unflagged choices that differ from the old engine default.
  - With the same split, days and loading weeks, the training block continues (`carriedSessions`, `manualDeloadAt`).
  - Level-up counts sessions since `levelSince`: 36 sessions for beginner → intermediate, 200 for intermediate → advanced.
  - Rebuilds are disabled while a workout is active.

## ADR-023 · Safety gates added from review

- **Unwell or post-surgery.** It now blocks the plan until the user says they are better. It was previously stored and ignored.
- **Rep floors.** Floors apply only to loaded lifts. On bodyweight moves they forced near-failure eccentrics.
- **Pregnancy.** Pregnancy mode also excludes prone, inverted, fall-risk and `lower_back:2` lifts.
- **Injured joints.** An exercise that loads an injured joint is never prescribed as "heavy": 8+ reps, RIR ≥ 3.
- **Soreness copy.** The skip-sheet copy for soreness has no Savage lines, because soreness can be an early injury.

## ADR-024 · Data contracts are enforced at both ends

- **Export.** Every export is validated against the import schema before download. A backup the app can't restore is never handed over.
- **Clamps.** Every stored value is clamped to the schema's limits: steppers, extra sets, rest seconds and progression targets.
- **Import.** Imports also check:
  - catalogue ids;
  - cross-row references (active plan, set → session, duplicate ids);
  - range ordering;
  - `status: 'done'` only.
- **Migrations.** Schema v2 (paused weeks keyed by local date) and backup format 2 both ship with migrations and tests.

## ADR-025 · Supersets for short sessions

**Context.** At 30 and 45 minutes, most plans warned "time is tight": 95% and 82% of a 900-profile matrix (5 lengths × 5 day counts × 4 goals × 3 levels × 3 kits). RESEARCH §A.7 and §13.8 call for supersets of non-competing work when time is short.

**Decision.**

- **When.** Sessions of 45 minutes or less (`SUPERSET_MAX_MINUTES`). Never in pregnancy mode or for 65+: the heart rate and the walking between stations stay calm. At 60 minutes, supersets would only cut the warning rate from 48% to 34%, and a 60-minute session has room for straight sets.
- **What pairs.** Any slot that is not a main lift and not heavy. The two slots must come from different muscle zones (push, pull, side delts, legs incl. lower back, calves, core). Antagonists (push ↔ pull) are preferred; otherwise the first later non-competing slot is used. Pairing is greedy, order-preserving and deterministic (`src/core/engine/superset.ts`).
- **Time model.** One round costs the work time of A and of B, plus a 0.25-minute walk, plus the _longer_ of the two rests. That is more conservative than Iversen's "about half the time": each muscle still gets at least its own prescribed rest. The logger uses exactly this rule (`afterSet`), so plan time and gym time agree.
- **Limits.** A pair counts as one _station_ against the session-length cap; the exercise cap rises by up to 2 (still under the experience/age cap). Both the time budget and the final plan order come from one function (`orderDay`), so a plan never costs more time than was budgeted.
- **Storage.** `Slot.pair` and `PlannedExercise.superset` hold a label ('A'…'J'); both are optional, so older plans and backups stay valid. A session keeps a pair only when both halves are present: "Aaj ghar pe" skips and the 3-exercise quick workout turn a lone half back into straight sets (`withoutHalfPairs`). `ENGINE_VERSION` is now 2.
- **Logger.** After a set of A1, focus moves to A2 with no rest. After A2, one rest (the longer of the two), then back to A1. Whoever is behind goes next, so logging out of order still works. Cards are tagged "Superset A1/A2" and joined visually. The "Why this plan" screen explains supersets.

**Result.** The "time is tight" rate drops to 84% at 30 minutes and 55% at 45. Working sets per session rise by 1.3 at 30 minutes (9.7 → 11.0) and by 1.8 at 45 (13.0 → 14.8). The 30-minute warnings that remain are honest: 2–3 short days cannot cover 24 regions.

**Review fixes (a fresh reviewer read the diff).**

- **Reload mid-superset.** The next exercise is rebuilt from the last logged set, not from React state, so a reload after A1 still goes to A2. The rest ring's full length is the pair's rest.
- **Quick workout.** It picks its 3 lifts by role (main lifts first) and keeps them in session order. Pulling partners forward had let an accessory in.
- **Default picks match the budget.** This bug predated supersets. Default picks now have to match the budgeted exercise type and the one-side-at-a-time flag. A muscle's second slot on a day is budgeted on its first option that isn't the first slot's default. Before the fix, 295 of 3,780 days ran over by up to 9.5 minutes. The invariant test now times the exercises actually picked.
- **Screen readers.** The labels read "· Superset A1" everywhere, including Home.

**Pass 12 changes.** Two loaded compounds are never paired (`practical`): each would need its own station, held at once on a busy floor. At least one half is an isolation, bodyweight or timed exercise. Cost: at 30 minutes the "time is tight" rate goes from 152 to 154 of 180 plans; 45 minutes is unchanged.

**Pass 14 changes.**

- `practical()` takes the kit. At home at least one half of a pair is unloaded (bodyweight or timed), since most people have one set of adjustable dumbbells. The check also runs per session, so "Aaj ghar pe" drops a pair that re-picking made impractical.
- Effort prompts are derived from saved data (pass 17): every finished, unrated exercise, most recent first. Reloads and out-of-order jumps never lose one. Ratings are stored per exercise (`slotId|exerciseId`, pass 23), so swaps never move or drop one; old per-slot keys are still read.
- A live region announces superset moves and rests.

**Ghost taps (passes 16–27).** A double tap's second touch lands 40–120 ms after the first, by which time the screen has often changed. The defences are layered:

- **Logger buttons:** a 350 ms guard on the buttons that record something (Set done, effort answers, rest controls, finish), dimmed with `aria-disabled` while active.
- **Sheets:** they swallow clicks for 250 ms after opening or after a second step is swapped in (`stepKey`).
- **App-wide:** for 250 ms after a sheet closes (or unmounts while open), the route changes or an onboarding step advances, trusted pointer taps are ignored. Keyboard-activated clicks are exempt.

No deliberate tap comes that fast: Android counts under 300 ms as a double tap, and tests showed every tap from 400 ms on counted. Programmatic clicks are never blocked.

**Not done.** There is no user toggle for supersets. Users can still do the sets in any order by tapping a set. If people ask for straight sets in short sessions, add `profile.supersets` and a setting that rebuilds the plan.

## ADR-026 · Volume grows block by block, only when it is real

**Context.** The plan's weekly sets stayed at the table's _start_ forever, although the tables already held a _max_ (RESEARCH §13.5: "start, then +1 set/muscle/week if recovered, up to max"; "the next mesocycle starts at the previous one's week-2 volume").

**Decision.**

- **One raise per block, not per week.** The app can't see soreness, so it moves only on evidence from a whole block.
- **"Recovered"** means all three of these:
  - no early ("I'm wrecked") deload inside the block;
  - effort ratings on at least half of the block's loading sessions (no evidence, no raise);
  - fewer than 25% of rated exercises were "fail".
  - The block is the last _block-length_ finished sessions, whichever plan they were on. A rebuild in the middle of a block (body weight, clearance) carries the block, so it carries the evidence too.
- **Who.** Beginners progress load, not volume, and they level up after 36 sessions anyway. Youth, 65+, conservative and pregnancy modes stay at their start volume.
- **Growth is additive (`generatePlan`, staged allocation).** The generator first allocates against the start targets exactly as before, so step-0 plans are unchanged. Then it keeps allocating from that result for each earned step. The plan for step _k_ is the plan for step _k − 1_ plus whatever more fits, so a step can never take sets from any muscle. A property test checks this across 125 profiles × every step.
- **Only real steps are taken (`nextVolumeStep`).** Sessions are time-capped, so a higher target often changes nothing. The block raise picks the smallest step whose plan asks for more weekly sets with no coverage loss; if none does, nothing changes and nothing is claimed.
- **Warnings stay honest.** "Time is tight" is measured against the person's _start_ volume. Earned extra volume is a bonus, never a reason to warn.
- **How it's applied.**
  - When the session that completes a block is finished, `advanceBlock` rebuilds the plan through `saveProfileAndPlan`. Swaps, graduations and the block position (`carriedSessions`) carry over as for any rebuild.
  - Calls are serialized, so a double-tapped finish rebuilds once.
  - Profile edits keep the earned step; a new goal or level restarts at that table's start.
- **Storage.** `Plan.volumeStep` and `Plan.volumeRaised` (`{ by: sessionId, sets }`) are optional, so old plans and backups stay valid.
- **Shown to the user.** That session's Summary shows "Naya block, zyada pyaar" with the weekly sets really added. "Why this plan" states how many working sets a week the plan has above the start-volume plan. Both report delivered sets, never targets.

**Result.** Across 750 intermediate/advanced profiles:

| Session length | Plans that can grow | Average raises | Average extra sets/week at full growth |
| -------------- | ------------------- | -------------- | -------------------------------------- |
| 30 min         | 50/150              | 1.2            | +2.5                                   |
| 45 min         | 93/150              | 1.9            | +5.9                                   |
| 60 min         | 90/150              | 2.1            | +6.7                                   |
| 75 min         | 110/150             | 2.7            | +12.0                                  |
| 90 min         | 127/150             | 3.4            | +17.5                                  |

Plans whose sessions are already full stay as they are.

**Review fixes (a fresh reviewer read the first version).** The first version raised the _target_ and rebuilt from scratch:

- 17 of 125 configs gained nothing, and 36 lost coverage somewhere, while the app said "the new sets are already in your plan".
- A rebuild in the middle of a block hid the block's "fail" ratings.
- An unrated block counted as recovered.
- A double-tapped finish rebuilt twice.

All four are fixed above and covered by `src/db/volume.test.ts`.

**A raise keeps every exercise (passes 37 and 39).** Default picks and slot ids used to be made in display order, after each day was sorted. A slot added by a raise could sort ahead of an existing one and take its pick, or even its id. So 6% of raises swapped an exercise the lifter never touched (barbell curl → DB curl), and its history and target restarted. Pass 37 first patched the rebuild to keep every old exercise. Pass 39 showed that patch made duplicates within a day (113 of 1,824 raises), and that the kept picks were lost again at the next ordinary profile edit. The real fix is in the engine (`ENGINE_VERSION` 3): picks and ids are made in creation order. Allocation is staged and additive, so a higher step's slots extend a lower step's, and every existing slot keeps its id, role and exercise by construction. A sweep over 900 profiles checks this for every raise, along with no repeats within a day (`generate.test.ts`). The rebuild needs no special case. One cost: a plan from engine 2 may re-pick some unflagged defaults once, at its next rebuild. Swaps and graduations are kept as before.

**Not done.**

- Volume never steps back down. A failed block holds volume; reactive deloads still handle fatigue.
- There are no per-muscle steps (e.g. growing only lagging muscles).
- The Summary card shows only on the Summary of the session that earned it. A stale workout finished from Home raises volume without that card; "Why this plan" still explains it.

## ADR-027 · Rishta: a relationship status, badges and letters, all derived

**Context.** v2 asks for the gym app people screenshot and share (V2_BRIEF.md). Home was calm but gave nothing to come back for, or to show. The brand already calls a workout a date ("Date poori hui"), so the person's history can read as a relationship with the gym.

**Decision.** Three features, all derived from the finished sessions, sets, pauses and plans on every read (ADR-003). There is no schema change, and nothing new is stored as user data.

### Rishta meter (`src/core/engine/rishta.ts`)

- **Levels.** Crush (0) → Pehli Date (10) → Dating (120) → Committed (500) → Sagaai (1,400) → Shaadi (3,000) → Saat Janam (5,200 pyaar). "Sagaai" replaces the brief's "Engaged": it is the desi word, and "Rishta pakka" already means the plan reveal.
- **Rules.** Each rule is listed, with its count, in the breakdown ("Rishta ka hisaab"):
  - +10 for every finished workout. The weekly goal and the streak count workouts the same way.
  - +25 for every week the weekly goal was met. This uses the streak's goal (`streakGoalFor`), and the current week counts once it is met.
    - **Each week keeps the goal it had.** What was earned stays earned, and stays explainable. A week is judged by the lower of today's goal (`streakGoalFor(settings.streakGoal, plan.daysPerWeek)`) and the default goal of each plan its sessions were trained on (`streakGoalFor(null, thatPlan.daysPerWeek)`; sessions carry `planId`, and plans are kept). A rebuild from 3 to 4 days therefore takes back no kept week: 26 weeks at 3 a week stay Sagaai, and Vaada Nibhaya, Mahina Bhar Saath and Teen Mahine stay unlocked (they once fell to Committed and re-locked). A rebuild to fewer days lowers the bar for every week, so it never takes points away either. A week rebuilt mid-way takes its lowest plan goal. A plan that is no longer stored falls back to today's goal.
    - The sheet says so: the rule's line explains it, and adds "N weeks were kept on an earlier plan's lower goal" when any were.
  - +15 for every new record, at most 2 a workout. A record is exactly what each workout summary lists under "Naye records": per exercise, against the working sets of other finished sessions logged before it started, with no estimated 1RM on youth plans. `recordsBySession` does this in one pass, with a per-weight summary of the bar to beat. A property test checks it against `detectPR` over the full list of earlier sets, and it caught the clock-changed-mid-workout case.
  - +20 for every workout after a gap of 14 days or more ("Wapsi"). It is a warm welcome back, not an incentive: two weeks off loses far more than it earns.
  - +50 for every 4 weeks in a row with the goal met. Runs are counted like the streak's best run (ADR-009): a paused week that missed its goal is skipped, not a break.
- **Pacing.** The first workout reaches Pehli Date. Three workouts a week, with the goal kept and about one record a workout (~112 pyaar a week), reach Saat Janam in about 46 weeks; tests pin "not at 39 weeks, yes at 52". Showing up alone, with no records, takes about 18 months. On the pass-66 snapshots, two years at 4×/week with many records reached Saat Janam at week 41. A bodyweight history that mostly missed its 4-a-week goal reached Shaadi.
- **Why records are capped at 2.** On double progression, a beginner sets several rep records every session. Uncapped, records would outweigh showing up.
- **Traceable.** The sheet shows each rule's count × points, the total, and the ladder with the day each level was reached (`reachedAt`, from the time each point was earned).

### Home meter, sheet and ceremony (`src/modules/gym/components/rishta/`)

- **Heart.** A heart fills like liquid towards the next level. The clip, waves and shine are HTML layers moved only by `transform` and `opacity`, so the compositor runs them. It beats faster per level (1.7 s → 0.8 s), and the waves and beat stop under reduced motion. At 6× CPU it holds 60 fps (worst frame 17 ms).
- **Ceremony.** A full-screen `<dialog>`: the heart fills (anticipation), pops in a fixed burst of hearts and gold sparks with rings and slow rays, and haptic `pr` fires on the pop (settle). Reduced motion gets a fade with no burst, rings or rays. It goes by itself after 6.5 s, like a PR celebration, and the sheet's "Woh pal dobara jiyo" replays it.
  - Once per level per device, via `localStorage` `fa:rishta-seen` = `{ level, since }`. `since` is the first finished workout's start, so deleting everything or importing another backup starts a new journey.
  - It is marked seen only once it was seen: the person dismissed it ("Haan, pakka!", Esc, or a tap on the overlay outside the words), or its 6.5 s ran out while the page was visible (a phone put away mid-ceremony finds it still there). Removed any other way, such as Start tapped just as it appeared, which leaves Home under it, it is not used up and shows on the next visit to Home. A reload mid-ceremony shows it again for the same reason. It never shows over a running workout. A history that jumps levels (a v1 user's first v2 launch) sees only its current level.
  - **Ghost taps.** Only a close by the person arms the ghost-tap guard. Closing by itself arms nothing, so a tap that was waiting for it to go (the e2e first run's Progress tab) goes through. Removal because the person left Home arms nothing either: the next screen's first tap is theirs.

### Yaadein (`src/core/engine/yaadein.ts`, `#/yaadein`)

- 23 badges, each with an emblem drawn in code (one medal plus its own glyph), a name, a line, the unlock date (the start of the workout that did it), and a hint plus progress while locked:
  - workouts: 1, 10, 50, 100;
  - sets: 100, 1,000; reps: 10,000;
  - kilos lifted: 10 t and 100 t (weight × reps; bodyweight sets add nothing). The targets are in kg; the hint and progress are in the person's units ("Kul 22,046 lb uthao", 2,116/22,046). The 10 t line says "Dhaai haathi", two and a half elephants, which agrees with the equivalents table's 4,000 kg elephant;
  - records: the first, and 5 in one calendar month;
  - weeks: the first kept week, 4 and 12 kept in a row;
  - a year since the first workout; a comeback after 14+ days;
  - start times: 4–7 am, and 9 pm–4 am (Raja, Rani, or Sitara when sex isn't given);
  - every weekday trained; 10 workouts with 4+ leg sets; all 10 muscle groups;
  - a finished deload workout; a workout at home.
- Reached from the Rishta card and from the sheet. The route is lit under the Aaj tab.

### Muscle chitthi (`src/core/engine/letters.ts`, `src/core/data/letters.ts`)

- **At most one letter a week**, by fixed rules, in this order:
  - In a deload week, only a deload letter ("Is hafte halka rakhne ka shukriya").
  - Otherwise, a group the plan trains that has waited 8+ days writes. The longest wait wins; ties take turns by week.
  - Then the latest record this week.
  - Then the group trained most this week, from 6 sets.
- **Never a "we miss you" letter when going gently:** back from being ill or injured, or `gentleFor` (pregnancy, light start, injuries, under 18, 50+). Nor for a wait that overlaps a paused week, any week from the one the group was last trained in to this one: a week off for travel last week is not "10 din ho gaye" this week. A review found that only this week's pause counted.
- **One letter a week, the same all week.** The letter is remembered once shown (`fa:letter-<Monday>:shown`: its template, its group and its numbers, plus when a "miss" wait began). For the rest of the week it is that letter, word for word: "9 din ho gaye" on Monday still says 9 on Thursday, and a praise letter doesn't turn into a miss letter on Friday. Before, `{days}` followed the clock and the kind could change mid-week. The rules still win: a deload week gets only a deload letter (and a deload letter goes when the week is no longer one), and a kept "miss" letter goes if a pause or being unwell later covers its wait. A template removed by an update is written afresh.
- **Templates.** 35 Hinglish templates. Words are picked by an FNV hash of the week, so the same week and history always read the same. The tests ban body and pain words ("dard", "pain", "kamzor", "fat"…), markup and URLs, and check every template is reachable with its tokens filled.
- **Card.** A sealed envelope with a wax-heart seal. A tap swings the flap up and slides the letter out; it is set in Instrument Serif on cream paper (ink 13.9:1, rose 7.4:1, `scripts/rishtaContrast.test.ts`). Focus moves to the letter.
- **Dismissal.** "Dil se shukriya" or × puts it away for the week (`fa:letter-<Monday>`; older weeks' keys are removed). Focus then moves to the meter.

### Performance (Home is eager)

- **Initial JS** is unchanged: 152.3 KB, +16 bytes. Home renders one lazy chunk (`RishtaHome`, 5.4 KB gzip) holding the meter, sheet, ceremony and letter. The engines and templates are a shared lazy chunk (~6.4 KB); Yaadein is a lazy screen (3.2 KB).
  - An earlier layout put the meter in the eager bundle and split the sheet, ceremony and letter into three chunks. That cost +3.2 KB initial: +2.75 KB of code, plus ~0.6 KB from extra shared-chunk fragmentation.
  - The meter shows nothing until the engines run anyway, so it lost nothing by going lazy.
- **Ordering.** Today's card comes first. The Rishta block starts only once today's card is ready, and reuses `useStats`' finished sessions; reading them twice had delayed the start button at 6× CPU from 0.4 s to 1.5 s.
- **Cost on two years of sets (12,192).**
  - The first working-out is split into tasks of ≤ ~120 ms at 6× CPU.
  - The result is kept per page under a fingerprint: finished sessions, set count, newest set, pauses, plans and the day. A return to Home reads no sets, and the meter appears with the start button.
  - Only a workout, an import or a delete-all changes sets, and each changes the fingerprint.
- **Stale chunks.** If an update removed the chunk from an old tab, Home shows "Rishta meter abhi load nahi hua…" in its place and everything else works (tested).

### Per-device UI state (documented, per the brief)

| Key                          | Value                                                                               | Lost?                                                        |
| ---------------------------- | ----------------------------------------------------------------------------------- | ------------------------------------------------------------ |
| `fa:rishta-seen`             | `{"level":n,"since":<first workout>}`                                               | The current level's ceremony may show once again.            |
| `fa:letter-YYYY-MM-DD`       | `"1"` (this week's letter put away)                                                 | This week's letter comes back.                               |
| `fa:letter-YYYY-MM-DD:shown` | `{"id","from","days"?,"sets"?,"exercise"?,"since"?}` (this week's letter as shown)  | This week's letter is picked again, with today's numbers.    |
| `fa:rest-open`               | `"<session id>:<rest start>"` (the rest the workout logger was opened for, ADR-028) | After a reload mid-rest the logger folds again until tapped. |

Older weeks' letter keys are removed whenever this week's are written. Where `localStorage` can't be written (blocked in some private modes, or full, when writes throw but reads still work), the values are remembered in memory for the page's life only, and that memory wins over anything storage still returns, so nothing put away comes back on the next visit to Home. A review found that with full storage the ceremony came back after every dismissal and covered Start. A write that works clears the memory: working storage is the truth.

"Delete all data" and a backup import forget every `fa:` key, in storage and in memory (`src/platform/localState.ts`). A kept letter names an exercise and a ceremony remembers the first workout; neither may outlive the history it described. Pass 77 found a deleted history's record letter coming back word for word after onboarding again.

**Consequences and limits.**

- **Weekly goal history.** Points and badges judge each past week by the lower of today's goal and its own plan's default goal (above), so a plan rebuild never takes anything back. The weekly goal chosen in settings (`settings.streakGoal`) has no stored history, so for it the rule can only be "never above today's choice, never above that week's plan": lowering it never takes points away, but raising it re-judges earlier weeks on the same plan against the new goal (tested, as the documented limit). Storing a goal history would need a settings change and a backup-schema change; it was judged not worth it for a goal the app only lets go below the plan's days.
- The streak card keeps v1's behaviour (ADR-009): it judges every past week by today's goal. So after a rebuild to more days, the streak can read lower than the Rishta's kept weeks. The two answer different questions: the streak is "am I keeping today's promise", the Rishta is "what have I earned".
- Badges and letters judge by local time. A workout logged while travelling counts at the hour it was on the phone.
- The ceremony auto-dismisses (like a PR's), which helps a hands-free gym and the existing e2e and screens specs. A screenshot can be retaken from the sheet's replay.

**Revision (v2 polish, design critique #1 and #10).** Home stops opening on zeros and puts the Rishta first.

- **Order:** today's card, the Rishta card, this week's letter, this week. The letter is a 72 px row (a 56 × 40 envelope, "Tumhari Chest ne chitthi likhi hai · Kholo").
- **Streak pill:** at 0 it shows the best run ("Best 12 hafte", no flame). With no kept week ever, there is no pill. The label still reads "Streak: 0 weeks. Best 12."
- **This week:** with no session, one row (dots and "Is hafte ki pehli date baaki hai"). With sessions, the count and the map, centred and at most 180 px tall.
- **Body weight:** always on Progress. On Home only once a weight has been logged.
- **Heart:** the fill is the share of the heart's area (the waterline per 10 % of area is measured from the heart's path), from 18 % at 0 progress to full at the next level, so a new level never looks empty. The wave on Home and in the sheet is slow (4 s); the ceremony keeps its own. Under reduced motion it is still. The line under the name reads "110 pyaar → Dating" (read out "110 pyaar to Dating").
- **Sheet:** the weekly-goal rule is one Hinglish line; "Kaise?" opens the engine's exact words, kept-week count included.
- **Loading:** the card's placeholder is its skeleton (heart, name, Yaadein row) at its exact height, before and after the chunk arrives.
- **Yaadein:** each kind of badge has its own gold edge: a rosette for showing up, a plate for what was lifted, a star for records, a calendar tile for kept weeks, sun rays for the hour, a shield for the journey.
- **Initial JS** 157,822 → 158,109 B gzip (+287 B: the week card's two states, the skeleton and the body-weight rule). Initial CSS 8,595 → 9,054 B.

**Revision (v2 polish, P4): the ceremony's craft and its card.**

- **Backdrop.** The dialog's `::backdrop` is black at 0.9, never blurred, under a stage that is itself black at 0.9. Before, the backdrop was transparent and the stage 0.975, and Home still showed through in screenshots; now about 1 % of it can (`scripts/cardPalette.test.ts` holds the 0.9 and the absence of any blur).
- **Numeral.** The level is pressed into the heart in `--font-display` 800 at 96 px: white on the pink heart, `#3a2400` with a light lower edge on the gold one (8.4:1 on `--gold`; white on `--accent` is 3.2:1, large text). It is drawn over `LiquidHeart`, which is unchanged, and is `aria-hidden` (the heading and "Level n of 7" say it).
- **"Rishta card banao"** ("Shaadi card banao" at Saat Janam) is a second, quieter button. A tap loads the card sheet (`RishtaCardSheet`, a lazy chunk) on top of the ceremony: the level card, drawn by the story card's pipeline (ADR-029), previewed, then shared or downloaded. From Saat Janam, and once a year has passed since the first date (the first finished workout's local day, a year on; 29 February → 1 March), the sheet offers both cards (`src/core/fun/shaadi.ts`, tested). It opens on the card its button names: the ceremony's "Rishta card banao" (levels 1–6) opens on the level card with the shaadi card one tap away, and "Shaadi card banao" (Saat Janam, and the Rishta sheet's gold button) opens on the shaadi card (`opensOn`; `LevelUp.test.tsx`, `RishtaCardSheet.test.tsx`). The sheet carries that card's name, as its title and as the preview's accessible name, from its first frame: while the history it needs is still being read (about 1.8 s on a slow phone), `opensOn` names it, and once read, the card actually offered does (device pass 87). The ceremony never fires on the anniversary, so the Rishta sheet ("Rishta ka hisaab") offers a gold "Shaadi card banao" whenever `shaadiReason` is not null (Saat Janam, or from the anniversary on). It opens the same card sheet, loaded on tap, on top of the Rishta sheet (`RishtaSheet.test.tsx`). A shared card's toast names that card: "Story chali gayi. Pyaar phailao!", "Rishta card chala gaya. Ab sabko pata hai!" or "Shaadi ka card bant gaya. Baraat taiyaar!" (`RishtaCardSheet.test.tsx`).
- **A card whose code is gone.** After an update this tab may no longer find the card sheet's chunk (`RishtaCardSheet`, `CardSheet`). Both buttons follow the story card's rules (`cardGone()` in `src/app/chunks.ts`, shared with the summary): mid-workout, "Naya version aa gaya hai. Shaadi card workout ke baad khulega, naye version pe. Workout safe hai." and the reload is requested for after the workout; with no workout, the page reloads once onto the new version; offline before install, a kind word and no reload. Never a raw module URL. Device pass 83 found the old "App reload karke dobara try karna" here mid-workout (`src/app/staleCard.test.tsx`). Only a chunk that could not be fetched counts as gone (`isChunkGone()`: each browser's "failed to fetch / load the module" words, or Vite's CSS preload, also when wrapped as an error's `cause`). Any other error in the card's code gets "Shaadi card nahi khula (<reason>). Dobara try karo." and no reload, since a reload would not fix it (review pass 86).
- **Every ceremony rule holds** (`rishta.test.tsx` passes unchanged). While the card sheet is open the ceremony's clock is stopped, so it never leaves from under the sheet; when the sheet closes the ceremony is back with a whole `LEVEL_UP_MS`, and seen is still "dismissed by the person, or timed out on a visible page". Esc on the sheet closes the sheet, not the ceremony. A card chunk that cannot load says so in a toast, and the ceremony carries on (`LevelUp.test.tsx`).
- **Cost.** The `RishtaHome` chunk grows by about 0.55 KB gzip (the button and its clock); the sheet is 1.3 KB more, and the drawing code is shared with the story card's chunk. Initial JS is unchanged by it.

## ADR-028 · Purana Tu vs Naya Tu: the workout races your past self

- **Status.** Accepted (v2 "Ishq Mode", W2).
- **Scope.** The workout screen: a ghost of last time's sets, the "Saans" rest ring, an SVG barbell, an opt-in voice coach, and the set-done moment. One new setting (`voice`). No Dexie schema change.

### 1. The ghost: what "last time" means

- **Decision.** An exercise's ghost is its **last finished, non-deload session**: `exerciseHistory(id, 1)`, the same read the engine's target comes from (ADR-007). So the ghost line and "Kyun?" always talk about the same numbers.
  - Deload weeks are skipped because they are light on purpose. A deload session itself **races nobody**: the logger says "Deload hafta: aaj purane tu se race nahi, bas recovery", and no set is judged.
  - It is read once per exercise list when the screen opens (and again after a swap). Nothing else can finish a session while one is running, so it cannot go stale. If the read fails, the logger works exactly as in v1 without a ghost.
- **Set by set.** Set _n_ today races set _n_ last time, by its position among today's sets of that exercise (orders can skip after a delete). A set beyond last time's count is a **bonus set** and is not judged.
  - **By design: a tag can move after a delete.** Because the race is positional, deleting set 1 makes today's set 2 race last time's set 1, so a "Naya tu" tag can appear on, or leave, a different row. Each row always shows the race it is in now; nothing is stored, so there is no stale tag to clean up.
- **First time.** No history, so no ghost. The existing calibrate line ("Pehli baar: start light…") takes its place.

### 2. The rules (`src/core/stats/ghost.ts`, pure, tested)

- **Beat:**
  - more reps (or seconds) at the same or a heavier weight; or
  - more weight for the same or more reps; or
  - for weighted sets, a higher estimated 1RM (Epley, trusted only to 10 reps, as `pr.ts`).
- **Tie:** the same weight and the same reps. Weights within 0.03 kg are the same weight, so a load re-typed in lb is never a race won or lost (the `pr.ts` epsilon).
- **Under:** anything else. It is never shamed.
- **Under-18s** never win on an estimate (ADR-010), only on weight or reps.
- **Live line on the logger** (`liveHint`):
  - Ahead: "+2.5 kg, +1 rep / vs last time". An estimate-only win names the estimate first: "est. 1RM +0.9 kg", so it is never read as a weight change.
  - Close: "1 rep aur / = purane tu se aage", for the smallest step that would beat last time, at most 2 reps or 5 s. It never says "record": a record means beating every earlier set (detectPR), and the race only beats the same set last time (pass 77).
  - Otherwise just the ghost's numbers.
  - "Ahead" before logging ⇔ "beat" after (a property test holds them together).
- **Gentle profiles are never nudged.** People whose plan says go gently (`gentleFor`: pregnancy, a light start, an injury, under 18, 50+, unwell) see the ghost and any gain, but never "1 rep aur".

### 3. The moments

- **Naya tu jeeta.** A set that beats its ghost gets four things:
  - a "Naya tu jeeta" pill for 2.6 s, popped on the button that logged the set, its sparks flattened sideways along it (P2: it used to sit above the panel, over the list and the rest line). **Never over a button that has moved on** (device pass 83): in a superset the logger goes straight to the partner with no rest, so for those 2.6 s "Set done" logs A2 (or B1), and a tap under the pill logged it unseen. Whenever the button no longer logs this exercise (a superset's partner, or the next exercise after the last set) the pill pops just above the dock, over the foot of the list, with the same pop, sparks and heartbeat; "Set done" and the logger naming its exercise stay in plain sight, and the double-tap guard is unchanged (`WorkoutSupersetPill.test.tsx`);
  - a row that glows and carries a "Naya tu" tag for the rest of the day (worked out from the data, so it survives a reload);
  - a line from the new `ghost_beat` copy moment in the rest panel;
  - its own clause in the screen-reader announcement.
  - The haptic is the existing `success` (a PR still gets `pr`), so a win does not add a second buzz to the same tap.
  - **A tap before the ghost has loaded** waits for that read (after the set is saved and the rest has started), so the pill, the announcement and the row's tag always agree.
  - **The rest's race line follows the set.** The `ghost_beat` / `ghost_under` line shows only while the last set still beats (or trails) its ghost. If the set is edited so the race changes, the usual rest line returns.
- **Tie:** nothing special. **Under:** a kind `ghost_under` line in the rest panel ("Aaj ka din alag hai, koi baat nahi"). `ghost_under` is a kind moment: no savage lines (copy test).
- **Set done.** Hearts burst from the button's top edge and skate outwards along it, lifting at most 6 px, so they stay below the stepper row and never cover the plate label (P2), and the new row stamps in. They play only for the tap that logged the set: a logger that mounts again later (opening after a calm rest) does not replay them. The hearts are rendered only for a tap that passed the existing guards (`isCooling`, same-state check). They are `aria-hidden` and `pointer-events: none`, and nothing is awaited for them. The logging path and its tests are unchanged.

### 4. Saans (the rest ring)

- **Decision.** The rest ring breathes in for **4 s** and out for **6 s** (`src/core/breath.ts`), with the countdown large in the centre and one calm word: "Saans lo" through the rest, "Taiyaar?" for the last 10 s (`READY_MS`), "Chalo!" in gold when it is over. (P2 dropped "Chhodo" for the out-breath: it reads as "quit".)
  - The last 3 seconds beat like a heart, with `haptic('timer')` at 3, 2 and 1. Zero keeps the existing buzz and chime. Overtime turns gold.
  - The breath is anchored to when the rest began (the set that started it): the CSS animation starts at a negative delay computed once per rest, so a reload or ±15 keeps the rhythm.
  - Reduced motion shows a still ring whose arc and words still count down.
- **Kept.** All ADR-012 behaviour is unchanged: the end timestamp, −15/+15/Skip with the shared tap guard, the wake lock and the chime.
- **Short phones.** On phones up to 760 px tall, the barbell hides while resting (the bar is already loaded from the set before), so the dock stays as tall as v1's.

### 5. The barbell

- **Decision.** The "Per side: 20 + 10" text becomes an SVG bar (`src/core/barbell.ts` + `Barbell.tsx`).
  - Plates use IWF colours: 25 red, 20 blue, 15 yellow, 10 green, 5 white, then a small red 2.5 and a silver 1.25.
  - Imperial plates take the colour and size of the metric plate nearest in weight: 45 → blue, 35 → yellow, 25 → green, 10 → white, 5 → small red, 2.5 → silver. That is also how US bumper sets are coloured.
  - Thickness and diameter grow with weight. Crowded stacks squeeze evenly, so even 1000 kg draws.
  - Plates slide on and off. Under reduced motion they change at once.
  - The text alternative is the per-side list (`role="img"`), and a compact label ("3×25 + 2.5 kg / side") sits on the bar. "Empty bar" is unchanged.
- **Colours.** These are real-world plate colours, not red/green status (ADR-014). Size and the label also tell the plates apart.

### 6. Voice coach

- **Decision.** It is opt-in and off by default: `settings.voice`, independent of `sound`. When a rest ends it says the next set: "Chalo Rutu. Leg Press, set 2. 10 kilo, 10 reps." (`src/core/voice.ts`).
- **Privacy: on-device voices only.** The line carries the nickname and the workout. A cloud voice (`localService: false`, such as Chrome's "Google …" voices) would send it off the phone, so it is never used (ADR-002).
  - The preference is local `en-IN`, then `hi-IN`, then the device default, then any English voice.
  - Where the browser can't speak, the More switch is hidden. Where it has only cloud voices, the switch is off and disabled, and says why.
- **Not stale.** A rest that ended more than 5 s ago (the phone slept) is not announced. With the chime on, speech waits 0.5 s so it does not talk over it.
- **Quiet when you leave.** `stopSpeech()` drops a line still waiting for the chime and cancels one being said (only the coach's own utterance; when the coach is quiet it does nothing). The workout calls it on Skip, on Finish and when the screen unmounts (any route away from `/workout`).
- **iOS.** Speech is primed from a tap: the More switch says a sample line, and Set done speaks a silent empty line once per page.
- **Data.** `voice?: boolean` is optional in the settings row. Rows and backups from before it read as off. The import schema accepts it as optional (round-trip and old-backup tests in `src/db/voiceSetting.test.ts`).

### 7. The calm rest (P2 polish)

A design review found the screen busiest exactly when it should be simplest: during rest, at arm's length.

- **Fold.** `REST_SETTLE_MS` (2 s) after a set, the logger folds into one 56 px row, "Agla: 32.5 × 7 · Set 3/3 ›", and the rest has the screen: a 140 px ring with the digits centred, the rest line under it, −15 / +15 / Skip in one row. The 2 s let the set's moment (hearts, stamp, verdict) play where the thumb was, and keep the old "Set done stays put, then cools" contract for a moment (the e2e ghost-tap specs rely on it). A rest already under way when the screen opens is calm at once.
- **Open.** A tap on the row opens the logger; so do the last 10 s, the rest ending, and Skip (the last 10 s and the rest ending only once the rest controls are left alone; see below). A rest the logger was opened for stays open, even after a +15, and a step, the keypad, a picked set or a −15 / +15 in the first 2 s count as opening it: it never folds away under someone using it. Once folded, ±15 only changes the rest; the logger stays folded. Which rest it was opened for is kept per device (`fa:rest-open`, the session's id and the rest's start, which is the set's own time), so a reload mid-rest keeps it open, and the next rest folds as usual. The key is forgotten once its workout has really ended: after the finish or discard succeeds, whether from the workout or from Home's "Purana hai: finish it" or discard (`RestOpenKey.test.tsx`). Logging mid-rest is therefore one tap on the row, then "Set done".
- **The dock never changes shape on its own under a thumb that is using it (device pass 83).** At 6× CPU and 360 × 740, someone tapping −15 every 450–700 ms crossed 10 s left, the logger opened by itself, and every later tap landed on "Decrease Reps" (6 → 1 reps, silently); +15 landed on the reps keypad, and a tap on the row during the open logged a set through "Set done". The 350 ms guard ends long before a tapping rhythm does; the keyboard was fine only because focus stays on the control. So every **automatic** change of layout (the fold at 2 s, the open at 10 s left, the open when the rest runs out or a −15 ends it) waits until the rest (its ring, −15, +15, Skip) has been untouched for `REST_HOLD_MS` (2 s). A press counts when the pointer goes down or the click (or Enter) arrives, even one the double-tap guard ignores. The ring's words (Saans lo, Taiyaar?, Chalo!) still change at once; only the layout waits. Someone who touches nothing still gets the logger at 10 s left, as before. When the held change finally happens it arms the double-tap guard as any fold or open does. What the person does themselves changes the dock at once, as before: a tap on the row, a step, the keypad or a picked set opens it, and Skip or a new set ends the rest. After a −15 that ends the rest, the stepper and keypad take the next tap: from an open logger nothing moves, and from the calm layout the logger opens only once the thumb has rested (`WorkoutRestHold.test.tsx`). And an automatic change ignores taps for longer than a double tap: `AUTO_SHIFT_MS` (900 ms) instead of 350 ms, because a finger already travelling toward −15 or the row cannot know the layout is about to change. An ignored tap is harmless; a silently changed rep count or an unseen logged set is not (the remaining gap from pass 83's fix).
  - **Which kind a change is depends on its trigger, not on touch proximity (review pass 86).** The handlers for what the person does (a tap on the row, a step, the keypad, a picked set, Skip, "Set done") mark the commit their state change causes. The fold or open in that commit gets the normal 350 ms; every unmarked one (the fold at 2 s, the open at 10 s left, the open when the rest runs out) gets `AUTO_SHIFT_MS`. The layout effect reads the mark, and it is cleared after every commit, so it never leaks into a later automatic change. This replaced a "within 300 ms of a touch on the dock" rule that failed both ways. A thumb that went down on the row just before the automatic open made that open "caused" (350 ms), and its click 400 ms later logged a set through "Set done". A 330 ms press on the row, or a set picked in the list (outside the dock), made the person's own open "automatic" (900 ms), and their next step 450 ms later was dropped.
  - **A pointer going down on the "Agla" row counts as touching the rest**, exactly like a press on −15, +15 or Skip, so it holds off automatic changes. Someone pressing the row is acting, and nothing moves under them.
  - **Skip opens the logger at once**, as the person's own change, and the rest ends when its database write lands. Otherwise the open would come a few milliseconds later, look like the dock moving by itself, and get the long guard.
  - **An ignored step is never silent.** While a fold or open is ignoring ± steps, the steppers' − and + are `aria-disabled` and dimmed. While the double-tap guard is up, the number (which opens the keypad) is `aria-disabled` and dimmed too, like "Set done" (`WorkoutRestHold.test.tsx`).
- **No mis-taps.** Folding or opening changes the dock under the thumb, so that moment arms the 350 ms double-tap guard ("Set done", the row and the rest controls are `aria-disabled`) and ignores ± steps, which otherwise stay live. The row lands where "Set done" was and shares the guard.
- **Keyboard and screen readers.** The row is a button (`aria-expanded="false"`) named by its text. When it folds away "Set done", focus moves to the row; when the row opens the logger, focus moves to the logger, a named group ("Bench Press: set 2 of 3"), not to "Set done". That rule is for focus on "Set done" or the row. The rest controls (−15, +15, Skip) keep one element structure in both layouts (the calm layout's wrapper is `display: contents`), so folding at 2 s and opening at 10 s only restyle them: a keyboard user on one of them stays there, and can press −15 again and again through the auto-open (`WorkoutCalmRest.test.tsx`).
- **One love line.** At most one Instrument Serif line on screen: the list's opening line until the first set, the rest line only while the rest has the screen. The set's hint ("Aakhri set…") is plain 14 px text. The rest line carries a kicker naming the set it follows ("Set 1 · 7 vs 8 reps", or "Set 1 ho gaya · 32.5 × 7"), and the ghost line's right side names the set it targets ("Set 2 ka target", "Set 2 vs purana tu"), so a verdict on one set never reads as one on the other.
- **Header.** The two 30 px muscle maps became a thin progress bar, one segment per exercise filled by its sets (`role="progressbar"`, "5 of 24 sets done, 1 of 8 exercises"). The exercise title lost its link-style underline; the pressable title row ends in a small "i".
- **Measured** (production build, 6× CPU, 360 × 740, big data, DrawFrame intervals): the set-done burst and the fold, median 16.7 ms, p95 21.1 ms (before: 16.7 / 19.8); the calm ring, 16.7 / 18.6 (before 16.7 / 18.5); across the auto-open, 16.7 / 19.8 (before 16.7 / 19.3).

### 8. Keyboard

- The in-app keypad takes a hardware keyboard: digits, `.` or `,`, Backspace and Enter for Done. Enter on one of the pad's own keys stays that key's press. Esc still closes without saving.

### Consequences

- **Bundle.** The Workout chunk grows from about 10.8 to 15.0 KB gzip. Initial JS is unchanged at 152.3 KB, because everything lives in the lazy Workout chunk plus a 0.8 KB `speech` chunk shared with More.
- **Copy.** Two new moments, `ghost_beat` and `ghost_under`, take the copy test's moment count from 34 to 36.
- **Not done.**
  - The ghost does not look past the last session (no "best of the last 4 weeks"). That is deliberate: one rival you can see on screen.
  - The voice line is not localised beyond Hinglish in Latin script.
- **P2 polish.** Workout chunk 15,074 → 16,030 B gzip (its CSS 4,633 → 5,074 B); initial JS unchanged (157,822 → 157,827 B, chunk-name noise). The workout screen's visible English lines became Hinglish with the same meaning ("Yeh workout discard karo…", "Set badlo", "Aaj pehle:"); "Set done", "Finish", "Delete set" and the screen-reader announcements are unchanged.

## ADR-029 · Date poori hui: the summary as end credits, and a story card to share

**Context.** The post-workout summary is the moment people would share, and in v1 it was a static list of tiles. W3 of the v2 brief: make it feel like the end credits of a love story, add fun volume equivalents, and make it shareable as an Instagram story, without breaking anything that makes v1 trustworthy. That means offline, no network, the strict CSP, deterministic numbers, accessible, and under +0.5 KB of initial JS.

### 1. The reveal is decoration over a complete page

- **Sequence** (`src/modules/gym/screens/summaryReveal.ts`, one pure timeline in ms):
  1. "Date poori hui" and the title, over a pink bloom.
  2. The three stats count up for 900 ms.
  3. The fun line.
  4. The muscle map lights region by region.
  5. The PRs land as gold "NAYA RECORD" rubber stamps; `haptic('pr')` fires once, at the first stamp's impact.
  6. The love line, then the buttons.

  The total is about 3.2 s without records and at most 3.9 s with many. Stamps after the third land together with it, so a long list never drags (tested).

- **"In order of work done"** is read as the order the session first worked each region: the time of its first set. The body lights up the way the date went. Ties go to the hotter region (`regionOrder`, tested). The other reading, most-worked first, would light the brightest regions first and end on the dimmest, which is an anticlimax.
- **Always usable.** Every element is in the DOM from the first frame. The counting number is an `aria-hidden` copy laid over the final value, which keeps its place (RESEARCH §5, number roll-ups). Screen readers and layout therefore always have the final state, and the e2e and unit tests check it. Only `opacity` and `transform` animate. The count-up re-renders three small spans per frame for 900 ms.
- **Skip.**
  - Any `pointerdown`, `keydown` or `wheel` ends the reveal and shows the final state.
  - So does keyboard focus reaching a button or link. Focus arriving on the heading does not: App focuses every new screen's `h1`. This is tested with a mutation that fails without the filter.
  - While the reveal plays, the buttons have `pointer-events: none`, and a skip by tap also swallows that tap's own click, within 600 ms (the same idea as the app's ghost-tap guard, ADR-025, done locally: importing the shared guard into this lazy chunk reshuffled Rollup's shared chunks and cost about 260 B of first-download overhead). On a touchscreen the click is aimed when the finger lifts, which is after the `pointerdown` has already shown the buttons, so `pointer-events` alone does not stop a skip tap pressing a button it never saw. A fresh review found this. An e2e test on a tall screen, where the hidden buttons are in view, fails without the guard. The tap shows the buttons, and the next tap works.
  - Skipping lands every stamp at once, so it buzzes then if it hasn't yet.
- **Credits roll.** On a phone the records, love line and buttons are below the fold (about 1,000 px of content on an 844 px screen). While the person is hands-off, each stage that lands below the fold is scrolled into view (`scrollIntoView` smooth, `block: 'end'`), and the sequence ends with the buttons on screen. Any touch, key or wheel ends the reveal and with it the roll, so it never fights the person. There is none under reduced motion, and none after a skip.
- **No sideways wobble.** The credits column is full-bleed with `overflow-x: clip`, with `hidden` as the fallback for Safari < 16. The glows and the stamps' ink rings are clipped only at the screen edge and never widen the layout viewport. Pass 1 caught this: the hero glow had made `innerHeight` 989 on an 844 px phone.
- **Reduced motion** (OS or in-app setting): `useReducedMotion()` means the reveal never starts. The CSS also drops the animations under both reduced-motion selectors as a backstop. Haptics stay (RESEARCH §5, "Keep: … haptics"), so records still buzz once on arrival (tested).
- **History reviews** (`/progress/session/:id`) are an everyday screen: no reveal and no haptic, but the share button is there.
- **Bodyweight sessions** show Reps (or Hold) as the third stat instead of an empty "Volume —". Volume is shown whenever there is any kg.
- **Volume unit.** It moved into the stat label ("VOLUME · KG"). The number is sized by its tile (`cqi`, with a `vw` fallback), so "1,23,456" fits a 360 px phone.
- **Stale data.** The router can reuse the Summary for another session, and the live query keeps the old result until the new one arrives. The screen waits for the new data, and the credits are keyed by the loaded session, so they restart with the right numbers (tested with a mutation).

### 2. MuscleMap: opt-in props only

- **`revealDelays?: Partial<Record<RegionId, number>>`.** Each listed trained region fades in over an unlit (`heat-0`) copy of itself at its delay, with a brief outline flash (stroke opacity pulse).
- **`glow?: boolean`.** A second, `aria-hidden` SVG holds only the clearly trained regions (step ≥ 2). It is blurred by CSS once and screened over the map. Only that layer's opacity animates: it rises over 900 ms, and the timeline never ends before that, so nothing jumps when the reveal props go (tested). RESEARCH §5 bans animating blur; it is never animated here.
- **Compatibility.** Without the new props the DOM is byte-for-byte the old one. A test checks that there are no styles, no extra SVG and no flash paths. Home, Workout and Progress are unchanged.
- **Reduced motion.** `.lit`, `.flash` and `.rising` join `.pulse` in both reduced-motion rule sets.

### 3. Volume equivalents (`src/core/fun/equivalents.ts`)

- **The table.** Thirteen familiar things, lightest first. Each weight is approximate and sourced in a comment, and every weight line says "approx" in the UI:
  - 1 L milk pouch, 1.03 kg
  - 5 L pressure cooker, 1.7 kg
  - atta bag, 10 kg
  - chawal ka bora, 25 kg
  - full LPG cylinder, 29.5 kg
  - Honda Activa 6G, 106 kg
  - Royal Enfield Classic 350, 195 kg
  - Bajaj RE auto, 362 kg
  - Maruti Alto K10, 770 kg
  - Tata Ace ("chhota haathi"), 865 kg
  - Mahindra Thar, 1,750 kg
  - Asian elephant, 4,000 kg
  - JCB 3DX, 7,500 kg

  The brief's suggested Alto (~730 kg) and auto (~350 kg) figures were replaced by the makers' published ones. Neighbours are at most 6× apart, so some object always gives a count of 2–12 between about 2 kg and 90 t (property test).

- **Choice.** Deterministic. Among objects giving a count in the sweet range 2–12 (else 1.5–30), an FNV-1a hash of the session id picks one. The line varies from session to session but never changes for one session, and the screen and the card always agree. Above the table's reach the heaviest object is used; below it, the next branch.
- **No kg.** Reps become cricket: an over is 6 balls, a T20 innings 120 (Laws of Cricket / ICC), for example "Aaj tumne 23 over ka spell daala 🏏". Holds become "2-minute" Maggi, labelled approx. A very short session gets a small honest line ("Aaj 5 reps. Har ek gina gaya"), never a fake big number. Nothing logged gives no line. Every branch is tested; coverage of `src/core/**` holds.
- **Hinglish agreement.** Feminine things (gaadi, scooty) take "utha li", the rest "utha liye".

**Sources** (checked 2026-12-03; weights are approximate by design):

- Royal Enfield, "The 2026 Classic 350" brochure: kerb 195 kg.
- bajajauto.com, RE specifications: 362 kg petrol (377–398 kg for other fuels).
- Maruti Suzuki Alto K10 brochure: 769–784 kg.
- Honda 2Wheelers e-brochure, Activa: 106 kg.
- Tata Motors Ace product page: 865 kg petrol.
- Cars24 and Bajaj Finserv spec listings, Mahindra Thar: 1,660–1,845 kg. Mahindra publishes no single figure.
- Smithsonian's National Zoo, Asian elephant: 2,750–5,420 kg.
- Tractor Junction, JCB 3DX Plus: 7,510 kg (dealer listings give 7,300–8,200 kg).
- IndianOil Indane: 14.2 kg net. The tare is about 15.3 kg and is stamped on each cylinder.
- University of Guelph, Dairy Science and Technology eBook: milk is 1.027–1.033 g/mL.
- Retail listings, Hawkins CL50: about 1.7 kg without the carton.

### 4. The story card (`src/ui/share/`)

- **Layout.** A pure function, `layoutStory(input, measure)`, returns draw ops; `draw.ts` only paints them. The text measurer is injected (canvas `measureText` in the app, a fake in tests), so every position, colour, wrap and cut is unit-tested in Node. The card's palette is a copy of the tokens, and `scripts/storyPalette.test.ts` keeps it equal to `tokens.css`.
- **1080 × 1920, on brand.** From the top:
  - pure black with pink and gold radial glows and a little seeded grain;
  - the real brand mark (the heart and dumbbell from `public/icon.svg`) and "FitAashiq · by AawaraAashiq";
  - the kicker, the day's name (shrunk to fit) and the date;
  - the muscle heat figure from `paths.ts` via `Path2D`, front and back, with the empty viewBox margins cropped and a shadow glow under hot regions;
  - three big stats;
  - the fun line with its approx note;
  - a tilted, double-ruled gold "NAYA RECORD" stamp with worn-ink specks, and up to three records (+N more);
  - the love line in Instrument Serif. It goes on one line if it fits at 56 px or more, else on two balanced lines.

  Everything sits in Instagram's safe area (y 150–1770). A busy card gives up detail, least important first, rather than shrink the figure below 420 px or spill into the reply bar: the love line goes to one line, then fewer records are listed (the rest counted in "+N aur"), then the fun line's note goes, then a single record is listed. Cuts land on word breaks. The safe-area test runs on the busiest inputs, including 12 records.

- **Fonts.** `document.fonts.load()` is awaited for both self-hosted faces (`font-src 'self'`, precached) before drawing. If a face can't load, the card still renders in the fallback face rather than failing: `Promise.allSettled` is used, and this is tested.
- **Preview first.** "Story share karo" opens a sheet showing the exact image (the canvas itself), then "Share karo" or "PNG download karo".
  - _Why two taps._ The person sees what they're about to post, since it shows their training. And `navigator.share` needs transient user activation, which a long render after the first tap could outlive, especially on Safari. The share is called straight from a fresh tap on a file that already exists.
  - _Share and download._ With Web Share Level 2 (`navigator.canShare({ files })`) the PNG file itself is shared, with nothing else attached, because some targets drop files when text rides along. Otherwise, or when the share fails for any reason but the person cancelling, the PNG is downloaded and a toast says so. Cancelling the share sheet is not an error. All branches are tested (`deliver.test.ts`, `StorySheet.test.tsx`).
- **CSP: unchanged.** Canvas drawing needs no policy. The preview is the `<canvas>` element, not an `<img src="blob:…">`, so `img-src 'self'` stays as it is. The download is an anchor to an object URL: a download, which `img-src`/`connect-src` don't govern. The e2e spec runs it on the production build under the meta CSP and asserts zero violations. There is no network: the only fetches are the app's own lazy chunk and CSS, and the e2e asserts no foreign requests.
- **Lazy.** The sheet and everything under it (layout, draw, deliver, render) are a separate chunk, `StorySheet`, fetched by `import()` on the first tap. The e2e checks that it is not requested before then. The filename (`fitaashiq-YYYY-MM-DD-<day>.png`, local time) is computed inside the lazy chunk.
- **Love line on the card.** It is the summary's own line. In a history review, which picks no line, one `workout_done` line is picked at share time. That advances that moment's rotation by one, a deliberate and harmless side effect.
- **No personal details on the card.** The card is made for a public story, so it never carries the nickname or anything else about the person: it shows only the day's name, the date, the numbers, the records, the fun line and the love line. A love line with `{name}` ("{name}, aaj ka din tumhara tha.") is drawn with "Aashiq" in its place: the same line, rendered a second time without the name (`nextCopyLine`'s `nameless`). The Summary on screen still greets by name. A review found the nickname on the card; `SummaryStoryPrivacy.test.tsx` lays out the card for a profile named "Zorawar", for a fresh summary and for a history review, and checks that no text it draws contains the name.

### 5. Numbers

- **Initial JS:** 155,937 → about 156,170 B gzip (about +235 B; the limit was +512). This is the MuscleMap props.
- **Summary chunk:** 1.9 → 6.0 KB gzip.
- **StorySheet chunk:** 5.2 KB gzip, lazy.
- **Initial CSS:** 7.5 → 7.1 KB. Rollup now puts Button, Layout and Sheet CSS (and the small Icon, haptics and motion modules) in shared chunks because a second lazy chunk uses them. It is the same code in a few more small, precached files.
- **Frames:** at 6× CPU throttle, median and p95 frame time are 16.7–16.8 ms through the whole reveal, with a worst frame of 33 ms (production build, headless Chrome).
- **PNG:** about 1.9 MB. Smooth gradients compress poorly in PNG, which Instagram accepts.

### 6. Not done, and risks

- **Copy bank.** No changes. The card's love line reuses `workout_done` / `streak_kept`. A new moment would have broken the copy test's moment count, which another workstream also touches.
- **Emoji.** These render with the system emoji font, on screen and on the card. 🛺 needs Emoji 12 (Android 10+), and on an older phone it shows as a box. The text still reads correctly.
- **Approximate weights.** They are approximations by design. Three come from third-party listings rather than makers: Thar, the pressure cooker and the JCB.
- **Web Share with files** works on Android Chrome and iOS Safari 15+. Firefox and some desktops get the download path.
- **The credits roll** moves the page by itself for about 1.5 s. It stops at the first touch, key or wheel and never runs under reduced motion. If testers find it unwelcome, deleting the `data-roll` attributes removes it.
- **Review.** A fresh reviewer read the whole diff cold. It found 2 medium and 5 low issues, all now fixed with tests:
  - the touch ghost click;
  - one failing font killing the card;
  - busy cards spilling out of the safe area;
  - stale data on a reused Summary;
  - a glow jump at the end of short reveals;
  - a kg figure in an imperial note;
  - old Safari fallbacks.
- **Shared-file hand-off for the integrator.** New files only, outside the owned list:
  - `scripts/storyPalette.test.ts`: a Node test that reads `tokens.css`, the same way as `contrast.test.ts`.
  - `e2e/share.spec.ts`.

### 7. Revision (v2 polish, P4)

- **Code-drawn icons, not emoji.** The fun line's picture is one of eleven line drawings on a 48-unit grid (`src/core/fun/icons.ts`): bag (milk, atta, chawal), pot (cooker, Maggi), cylinder, bike, rickshaw, car, truck (Tata Ace, JCB), elephant, bat (overs, innings), heart and stopwatch. Each has a pink shape and a gold detail. The Summary renders them as SVG (`FunIcon`), the card as canvas paths, from the same data, so the shared PNG looks the same on every phone; the "Emoji" risk in §6 is gone. Tests check that no object, line or note carries an emoji and that each line has an icon.
- **The card's line.** The weakest default, "Workout done. Aaj ki date successful.", is now "Aaj ki date ka bill: thoda pasina, poora pyaar." (same id). The very first finished workout has its own moment, `first_date` (7 lines, e.g. "Pehli date. Yaad rahegi."), on its summary and on its card, also when that first date is reviewed from history; the copy test's moment count goes from 36 to 37. The line is picked once the stats are in, so a first date never spends a `workout_done` line first. The card stays nameless: "{name}, pehli date ho gayi…" is drawn with "Aashiq" (`SummaryStoryPrivacy.test.tsx`).
- **One sheet for every card.** `CardSheet` holds the preview, share and download that `StorySheet` had; `StorySheet` is now a thin wrapper, and `renderCard` draws any `CardSpec` (story, Rishta level, shaadi). Ops gained one thing: a paint can be a linear gradient (the foil), in the op's own space.
- **The shaadi card, "Aashiq weds Barbell".** An Indian wedding invitation, 1080 × 1920: a gold-foil border and a fine inner rule, petal fans in the corners, "SHUBH VIVAH", a mandala of rotated petal paths (48 dots, 24 slim gold petals, 16 pink lotus petals with gold tips, 8 inner petals, a gold bindu with the brand heart), then "Aashiq weds Barbell" in Instrument Serif foil, "414 dates ke baad", "Baraat: 57.2 lakh kg" and "Sthaan: jahan roz milte hain". The numbers come from `digest()` and `bigNumber()`, exactly as the Lifetime card shows them (pounds in western style for imperial, reps for bodyweight training). The layout is pure ops and tested op by op: its exact words, the safe area, the rings' even turns, the foil's contrast, and that no name reaches it (`cards.test.ts`, `RishtaCardSheet.test.tsx`). Its colours are the card palette plus a foil highlight `#fff4d8`, a fold `#a86f12` and `--sona-600` (`scripts/cardPalette.test.ts`).
- **Sizes.** The shared card chunk is about 8.7 KB gzip (story, cards, draw, render, deliver); the icons are a 0.7 KB chunk shared by the Summary and the card. Initial JS: 157,822 → 157,866 B.

## ADR-030 · Ishq Calendar: Progress as a love story you can scroll

**Context.** v1's Progress was honest but flat: a streak number, the muscle map, twelve record rows and a history list. Long-term users fall in love with their own consistency, so v2 (W4) makes it visible and screenshot-worthy, without a schema change, a new dependency or a byte of initial JS.

**Decision.**

- **One read, pure models.** Progress reads finished sessions and every set once per data change (`useProgressDigest`, a live query with no per-render or per-minute work), and hands them to pure functions in `src/core/stats/`:
  - `digest.ts`: one pass gives lifetime totals, sets per day, and each lift's sets per session.
  - `calendar.ts`: the 53 × 7 grid model, the heat steps and the year's summary.
  - `records.ts`: what a lift's curve plots (`liftSeries`) and the records wall ranking.
  - `chart.ts`: chart geometry (ticks, projection, a monotone curve, records, ranges, thinning, sparklines).
  - `format.ts`: lakh/crore numbers and hours.

  Nothing is stored (ADR-003). The only new per-device state is in memory: what each lifetime counter last showed in this app launch.

- **Lifetime hero.** Workouts ("dates"), total kg lifted and hours trained. Each number is a sum of what each workout's Summary showed (Volume = Σ weight × reps of working sets; Time = finish − start), so it is traceable. Bodyweight-only training shows total reps, because a kg total would read 0. Metric totals use Indian grouping and lakh/crore ("55.9 lakh kg"); imperial uses K/M. Big totals are rounded down, so they never overstate.
  - **Count-up.** It counts up on the first view in an app launch. Coming back counts only the change since the last view (after a workout, the kg total climbs from the old number). The digits are written to the DOM each frame without a React render. Screen readers get the final value at once.
  - **Reduced motion:** no count-up.
- **Streak card.** It uses the same weekly streak (ADR-009): a flame drawn in SVG, gold from 6 weeks like the badge, a dot for each session in this week's goal, and a "Best" pill. Its copy fits the situation and never shames:
  - "2 aur dates is hafte, aur streak shuru."
  - "Is hafte ka vaada poora."
  - "Is hafta pause pe hai. Streak safe."

  The header no longer shows the badge, because the card says the same thing larger.

- **Ishq Calendar.**
  - **Layout.** 53 weeks, starting Monday like `weekStart`, end on the current week, and the scroller opens there. Month labels sit on each month's first column, at least 3 columns apart, with the year on January. Today is outlined, and days still to come are dashed.
  - **Colour.** Each day's colour is measured against the person's own normal day: the median working sets on a training day in the window. 0.9–1.25× the median is the brand pink `--heat-4`, ≥1.25× is the brightest, and lighter days are deeper reds. So a bodyweight beginner's full session glows as much as a powerlifter's. The exact numbers are in every label.
  - **Paused weeks.** These are sick, injured or travel weeks from the skip flow. Their rest days are striped, never "missed". The legend counts them ("2 hafte pause · streak safe"), and the longest-streak figure uses the streak's own rule, so a pause never breaks it.
  - **Summary.** "Ek saal, 202 dates. Saal ka sabse lamba streak: 50 hafte." (the year's run, beside the all-time "Best" on the streak card) A history younger than the window says "3 hafte, 9 dates." Each part is one line, so the card's height doesn't change while the data loads.
  - **Opening a day.** A tap or Enter opens that day's session at `#/progress/session/:id`. With several sessions on one day, it opens the one with the most working sets (the real workout, not a short extra), then the later one. A rest day or a future day opens nothing.
  - **Accessibility.**
    - The calendar is a `grid` of 7 rows, with one tab stop (roving tabindex).
    - Arrows move by day and by week, and never past today. Home and End go to the ends of a row (Ctrl to the ends of the grid). PageUp and PageDown move 4 weeks.
    - At the grid's two ends a key holds still: ArrowUp on the first day and ArrowDown on today never wrap back into the same week (`calendarStep`, tested over every cell and key for each weekday).
    - Every cell is labelled: "Wednesday 11 November 2026, 23 sets, Upper B" or "…, rest, paused week". Today is `aria-current="date"`, and future days are `aria-disabled`.
    - Each day is a 20 px square on a 24 px pitch, which passes WCAG 2.5.8 (24 px) by spacing.
    - A focused day scrolls clear of the tab bar (`scroll-margin`).
- **Records wall.** It shows the top 5 lifts as "trophies": #1 is a wide gold-lit tile, and #2–#5 are a 2 × 2 grid. Each tile links to the lift's strength curve.
  - **Ranking.** e1RM lifts come first, by best e1RM. Next come lifts whose curve shows the heaviest weight (under-18s, ADR-010, or a lift with high-rep sessions), by that weight. A heaviest weight is never ranked against an estimate. Bodyweight rep and hold exercises fill the wall when there are fewer than 5 weighted lifts.
  - **Traceability.** The number is traced to its set ("93.3 kg e1RM · 70 × 10 se"). When two sets tie (90 × 10 and 100 × 6 are both a 120 kg e1RM), the heavier set names it, then the earlier, then the lower id, so the wall and the strength curve always name the same set.
  - **Gain.** "X% stronger since you started" is the first session's value → the best, in whole percent. Since the best is at least the first, this is never negative. One session reads "Pehli date. Baseline set.", with a dashed level line to beat.
    - It is computed once, from unrounded kg (`liftRecord`), and the strength curve shows the same number, so imperial never reads +12% on one screen and +13% on the other.
    - A session that lifted nothing is never the baseline: a 0-rep or 0-second session of a bodyweight or timed lift is left out, and so is a weighted set with 0 reps or 0 kg (a 0-kg set also can't flip the lift from e1RM to heaviest weight).
  - **Sparklines.** The sparkline is the same series, with each stretch's best when there are many sessions. The latest session ends the line as its own point, so it never overwrites the last stretch's best, and the all-time best is always drawn.
  - **The rest.** The remaining exercises stay reachable under "Saare exercises".
- **Strength curves (ExerciseDetail).**
  - **What is plotted.** The rules are the same as v1 (`liftSeries`): best e1RM per session, unless a session has no set of 1–10 reps (then the heaviest weight), and never an estimate for under-18s. Bodyweight lifts plot reps, and holds plot seconds.
  - **How it looks.** A gradient area sits under a monotone cubic curve (Fritsch–Carlson). The curve passes through every point and never shows a peak or dip that wasn't lifted. New bests are gold markers.
  - **Thinning.** More than 40 sessions in view become 40 equal stretches of time, each showing its best session, plus the first and the latest. Two years of a lift is otherwise a comb. A tie goes to the earlier session, the one that set the number, so a stretch that holds a record keeps a record. The hint says so: "101 sessions: har point us daur ka best."
  - **Range chips.** 3M, 6M, 1Y and All appear only when a range would hide something and still leave two sessions.
  - **Scrubbing.** The scrubber is a `slider` over the plotted sessions: drag or hover with a pointer, use the arrows, Home, End and PageUp/PageDown from the keyboard, and screen readers hear "1 Sep 2025: 42.5 kg, naya record". The label rides on the latest session until someone scrubs. A touch that the browser turns into a page scroll (`pointercancel`) returns the scrubber to where it was, so no scrub line is left behind.
  - **Draw-on.** A `scaleX` on the clip rect draws the curve on (transform only), and the markers pop in as the line reaches them.
  - **Reduced motion:** none of it.
  - **Traceability.** The header traces the best: "Best on 25 Jul 2026, from 50 × 7 · Shuru: 30 kg on 4 Dec 2024".
- **LineChart is unchanged.** It is in the initial bundle through Home's body-weight card, so upgrading it would cost initial JS. The new chart lives in the lazy Progress/ExerciseDetail chunks.
- **Copy.** The new lines are fixed labels and states, not rotating moments, so they live in the components, as v1's labels do. No copy-bank moment was added, which keeps `copy.test.ts`'s moment count unchanged for the integrator.

**Performance (production build, 390 × 844, 6× CPU, 2-year history of 12,192 sets).**

- **Paint first, fill in.** The screen paints with the streak and a same-size lifetime card as soon as the fast queries land. The totals, calendar and records fill in when the one full read lands, into space already kept for them. The 371-cell grid renders in a second, deferred pass (`useDeferredValue`), so the first frame is not one long task.
- **Costs avoided.** Cell labels are built from the day key (no `Date` per cell). The ranking compares ids with `<`, not `localeCompare`, which was 17 ms per render at 6×. The calendar model is rebuilt only when the data or the day changes, and the session names it shows come with the data, so the per-minute clock never re-renders the 371 cells.
- **Size.** Initial JS is unchanged (152.3 KB gzip). The new code is in the lazy Progress and ExerciseDetail chunks and the chunk they share.

**Not done.** The calendar is not restored to the scroll position you left it at, so it reopens on the current week. A day with several sessions opens the main one; the others are in History.

**Revision (v2 P3, design critique #5, #6, #7 and the records wall).**

- **Streak.** The big streak card is gone. The streak is the Ishq Calendar's header line, "0 hafte · best 12 · is hafte 0/4", with a small SVG flame and the same situation line ("2 aur dates is hafte, aur streak shuru."). It is still gold from 6 weeks. The calendar's own line reads "Is saal ka best: 9 hafte.", the run inside its 53 weeks. The all-time "best" and the year's best now sit in one card and say which is which, so a big "0 hafte" never contradicts "Best 12 hafte".
- **History by month ("Dates ki diary").** Each month is a native `<details>` with a summary of "Nov · 12 dates · 1.8 lakh kg" (Σ weight × reps of working sets, counted like the lifetime total; bodyweight months show reps). Only the newest month opens by default. A folded month renders no rows, so two years cost nothing until opened. Months of earlier years sit under a year divider, and each summary also carries its year for screen readers. Each row shows that workout's volume. The totals come from the digest's per-lift sets (`historyMonths.ts`), so there is no extra read.
- **Records wall ranking.** The wall is ranked by tier (`wallTier`): compound by e1RM, then compound by heaviest weight, then isolation by e1RM, then isolation by heaviest weight, then reps and holds. `mechanic` comes from the exercise library. Before, a 110 kg reverse pec deck or a 100 kg Pallof press stack could headline over a squat. Now an isolation lift only fills the wall when there are fewer compound lifts than tiles. Each tier holds one measure, and where the measure changes part-way, a caption ("Sabse bhaari weight") says so.
- **Tile names are never cut (device pass 83).** At 360 px a small tile's name was clamped to two lines beside its rank, about 116 px wide, and 17 of the 168 exercise names lost their ends ("Dumbbell Romanian…"). The rank and the name now share one block clamped to three lines, with the rank inline at the start of the first line, so every later line has the tile's full width. Measured over every exercise name in a real tile, no name is cut at 360 or 390 (the block is at most 53 px tall). The clamp stays as a backstop (`scripts/recordsTileName.test.ts`).
- **Per-hand dumbbells.** The library has no field for this, so `perHand()` derives it conservatively. It applies to a weighted lift loaded only by dumbbells (plus an optional bench) that is not one-sided and is not a known single-dumbbell lift (goblet squat, pullover, overhead extension, dumbbell hip thrust, dumbbell leg curl). A test checks that any two-sided lift whose cues say "one/a dumbbell" is excluded. The logged weight is one dumbbell's (the starter weight is a single 5 kg dumbbell, and progression goes to "the next pair"), so the wall and the strength curve read "53.3 kg/haath". When unsure it says nothing, as before. The rule lives in `src/core/perHand.ts`, and the summary's "Naye records", the story card's record rows ("12 kg/haath · pehle 10 kg/haath") and the logger's weight stepper and keypad use it too, so no surface shows one dumbbell as the whole load. The label is one helper beside the rule (`PER_HAND`, `withHand`, `weightUnit`): "/haath" on screen, in the brand's voice, and "per hand" for screen readers (the stepper's name, the keypad, the wall, the summary rows, the curve's headline and its scrubber's value text). A test fails if any other source file spells the mark itself.
- **Copy.** The section titles are now "Records ki deewar" and "Dates ki diary". Exercise counts read "N dates". The exercise page's English empty and one-session lines are now Hinglish.

**Plan and More (ADR-031 follow-up, same round).**

- **Plan.** Each day is a card. The header row is a button with `aria-expanded`, and shows the day name, "8 ex · ~68 min" (timed as Home times the next workout: `plannedMinutes` plus the warm-up), a 56 px MuscleMap (decorative there; the list names the muscles) and NEXT. Only the next day is open until the person toggles one. A closed day's list stays in the page `hidden`, so every swap button, the sheet and its tests work unchanged. Opening fades and slides in. Closing fades out for 180 ms, then hides; while it fades the list is `inert`, so a tap on a swap button that is already closing does nothing (`Plan.test.tsx`). Only transform and opacity animate, and under reduced motion the list appears and goes at once. The helper line is now "Koi bhi exercise badlo: wahi muscle, wahi balance."
- **More.** It opens with a profile card: the 48 px Rishta heart, the nickname, "414 dates · Saat Janam", and the backup status. "Last backup: kabhi nahi" comes with a gold "Backup lo", which runs the same checked export as Export, as does a backup older than 30 days. The level is read through `useHistory`, the hook Home's Rishta card uses, so it is never worked out a second way. Its result is cached per page, and the card keeps its shape while it loads. At Saat Janam the card wears the earned gold. The four locked app tiles became one muted line at the bottom: "AawaraAashiq ke aur apps aa rahe hain: Diet · Focus · Tasks · Goals". Each tap tells about the next app in turn, using the existing coming-soon lines.
- **Size.** Initial JS is 157,822 → 157,880 B gzip (+58 B, the lazy chunks' preload map in the entry). The rest is in the lazy Progress, Plan and More chunks, and More now shares the `useHistory` chunk with Home's Rishta card.

## ADR-031 · Motion and polish: one product, moving like a heartbeat

**Context.** W1–W4 each designed their screens in isolation. The screens nobody upgraded (Welcome, onboarding, Plan, Why, More, the health screen, sheets, toasts, empty states) still looked like v1, routes changed with a hard cut, and the four new screens used several slightly different golds, radii and shadows. W5 makes the whole app read as one product. It changes how things look and move, never what they do.

**Decision.**

### Screen transitions (`src/platform/viewTransition.ts`, `src/app/router.ts`, `base.css`)

> **Superseded in pass 80.** View transitions lost deliberate taps on slow phones. CSS entrances on the incoming screen replace them: see "Revision (pass 80)" at the end of this ADR. This subsection is kept as the record of what was tried.

- **Progressive enhancement.** On a `hashchange` the router asks `navKind(from, to, back)` how the move should look, and renders the new screen inside `document.startViewTransition`. For the one frame the browser captures the outgoing screen, `usePath` keeps returning the old path. The store change then renders in React's microtask, and the update callback resolves on the next task, so the browser captures the new screen without `flushSync` (which would have pulled react-dom's top-level module, about 0.4 KB, into the initial bundle).
- **Where it does nothing.** With no API, in a hidden tab, or under reduced motion (the in-app setting or the OS), the screen changes at once, exactly as before (tested). `viewTransition.ts` restates `prefersReducedMotion` rather than importing `motion.ts`, which would have moved that lazy module into the initial bundle; a test holds the two to the same answers.
- **Kinds.** Tab to tab cross-slides 6 % in the tabs' order (160 ms). A deeper screen pushes in from the right over the old one, which drifts 12 % left. A shallower screen, or the screen you came from (a 20-deep trail), pops out to the right (200 ms). Only the root snapshot moves, by transform and opacity. The tab bar has its own `view-transition-name`, so it stays put while its pill slides, and fades when a workout takes it away.
- **Input.** While a transition runs, the browser sends taps to `<html>`. So the root group's default 250 ms animation is off, and screens move for 160–200 ms. Measured (`block.mjs` in the W5 scratchpad), a tap reaches the new screen 190–220 ms after the navigating tap at 1× CPU and 220–270 ms at 6×. That is inside the 250 ms ghost-tap window a route change already arms (ADR-025). The ghost-tap and double-tap e2e specs pass unchanged.
- **Safety.** A transition cut short rejects its `ready` promise. That is caught, so it never reaches the app's unhandled-rejection toast (tested). If the browser never calls back, a 300 ms timer changes the screen anyway, once (tested). If `startViewTransition` throws, the screen changes at once (tested).
- **Untouched.** Routing semantics, `screenOf`, focus management (App still focuses the new `h1`), the ghost guard, and ADR-016's update and reload machinery.

### Tab bar

- One pink pill slides between tabs on a soft spring, and the lit icon pops once. The "not by hue alone" mark (WCAG 1.4.1) moved from the tab's inset underline to a 3 px accent bar on the pill; `contrast.test.ts` now asserts it there. Forced-colors mode keeps its text underline.

### First impression

- **Welcome.** Three soft lights (pink, gold, rose) drift behind the heart-dumbbell mark. Each is a static radial gradient on its own compositor layer, moved by transform only. The mark beats lub-dub, with a pink and a gold ring of light per beat, and the title rises in. On tall screens (≥ 780 px) a heartbeat trace sits above the promises, swept by a soft-edged window (two opposite translations and a static mask).
- **Onboarding.** Each question slides in from the side it came from (forward or Back), its heading, hint and answers a beat apart. The progress bar is a pink-to-gold fill that springs forward. Option cards gained a check ring that fills pink on a spring when chosen, and the card warms to the pink card; chips pop. The name field glows when focused. Every rule, label, the under-13 block, the health screening and every line of copy are unchanged, and every onboarding test passes untouched. (P4 later changed that: the health step's header became "Sehat pehle" and PlanReady's buttons "Kyun yeh plan?" and "Exercises chuno", so `e2e/flow.spec.ts`, `e2e/screens.spec.ts` and `e2e/helpers.ts` were updated for the new names, and `Onboarding.test.tsx` gained tests for the heart mark and the health step while its existing tests still pass unchanged.) The heart mark fills by area, like the Rishta heart: its own waterline table, measured from its clip path, goes through the same `lineAt` (`heartFill.ts`), so step 1 of 11 stands about a quarter of the way up instead of looking empty.
- **Plan ready.** A seal is pressed onto the plan: a bloom gathers (anticipation), the heart is pressed on with gold and pink rings and nine sparks (pop), then it beats twice (settle). "Rishta pakka" turns gold, and the days arrive on a spring. The existing `haptic('success')` on "Mera plan banao" is the pairing. Reduced motion: the heart fades in, with no rings or sparks.

### One card language (`tokens.css`)

- New tokens: `--card-love` (everyday: black glass with a pink breath in one corner), `--card-gold` with `--gold-line` and `--gold-halo` (earned), `--shadow-card` and `--glow-cta`.
- **Gold means earned, everywhere, the same way.** The records wall's top tile, Yaadein's hero and won badges, the summary's records card, the Rishta card at the top level and a gold streak now share one gold edge, wash and halo. Before, they used five border alphas from 0.25 to 0.55. Yaadein's hero turns gold only once a badge exists. Plan warnings, which were gold, are now a dashed note with a pink title: a warning is not an achievement (ADR-014).
- **Radii.** Top-level cards and lists are `--radius-lg` (22 px). That now includes the plan's lists, More's tiles, onboarding's option cards and notices, the records wall's small tiles, history rows and toasts. Nested tiles keep `--radius-md`.
- **Headings.** A tab's own screen (no back button: Progress, More, Plan) gets Home's `--fs-d2` title. Pushed screens keep `--fs-d1` beside a round back chip.

### The screens nobody upgraded

- **Plan:** the block card is the pink card with a bigger week line. Swap icons sit in round chips and turn when pressed, and the "Next" pill glows.
- **Why:** each rule is a chapter, with a big soft numeral; the cards rise one after another, the first on the pink card.
- **More:** module tiles on the pink card with a glowing icon; locked ones stay dashed.
- **Health screen (Blocked):** a calm heart in a soft ring, a "Sehat pehle" kicker, a bigger heading and the pink card. No jokes (ADR-010).
- **Exercise detail:** form cues and mistakes sit on cards, like everything else.
- **Empty states:** a heart beating softly in a ring, on a dashed card with a pink glow.
- **Sheets:** they rise on a soft spring, with a grip and a pink glow at the top edge. The sheet's own surface is painted below it, so the overshoot never shows a gap. The double-tap guard (`SHEET_GUARD_MS`) is unchanged.
- **Toasts:** they drop on a pop spring, tinted pink (or the earned gold), with a shadow.

### Micro-interactions

- **Buttons** go down fast (90 ms, scale 0.95) and spring back (`--ease-spring-pop`). A light film fades in on press (opacity only). Primary and gold buttons carry a soft glow. Haptics are unchanged: every control that buzzed still buzzes, once.
- **Count-ups** where W1–W4 had none: the Yaadein count and the Rishta sheet's pyaar total, with W4's `CountUp`. It gained `speak={false}` for callers that already give screen readers the value in words, so Yaadein's "21 of 23" is not read twice. Home's week count stays still, because Home is eager and every byte there counts against the budget.
- **Focus** is a gold 2 px ring held 3 px clear of the control; buttons add a soft gold halo.

### Measurements (production build, headless Chrome, 6× CPU, 390 × 844, two-year history)

- **Transitions.** Compositor `DrawFrame` intervals between each transition's `ready` and `finished`, on eight moves (four tab changes, two pushes, two pops): the median frame is 16.1–17.4 ms on every move. The worst frame is 17.8–20.9 ms, except one 29.0 ms frame when popping back to Progress, the heaviest screen to render. The longer frames just before a move are React rendering the incoming screen, which happens without transitions too (baseline worst frames on the same moves: 29–205 ms).
- **Welcome:** 180 frames in 3 s, entrance and heartbeat trace included, every frame at most 19.1 ms.
- **Initial JS:** 156,636 → 157,336 B gzip (+700 B of the +2 KB allowed): the transition module, the router's held path and the tab pill. Initial CSS is 6.9 → 8.6 KB (outside the JS budget).

### Per-device state

None. Nothing new is stored, in Dexie or in `localStorage`.

**Consequences and limits.**

- Browsers without the View Transitions API get the old hard cut, by design. (Until pass 80; see the revision below.)
- A screen whose lazy chunk has not loaded yet slides in as the black splash, then fills in. Chunks are precached, so this only happens on a first visit.
- While a transition runs, a tap lands on nothing. That window sits inside the ghost-tap window a route change already arms, so no deliberate tap is lost that v1 would have taken. (Device pass 78 proved this wrong on a slow phone; see the revision below.)
- The Welcome aurora is three large composited layers. On a very old GPU they cost fill rate; reduced motion stops them.

**Review fixes (passes 76–77).** The ghost guard now arms when a screen change starts (router.ts), not when the new screen renders. Under a transition the new screen renders only after the old one is captured (~33 ms, 60–80 ms at 6× CPU), and that gap was unguarded. And no transition outlives the guard: at `GHOST_MS` it is skipped (`skipTransition()`), because while one runs the browser sends taps to the page root. On a slow phone Progress's transition ran 280–370 ms and ate deliberate taps at 300–330 ms. With the cap they land. Taps inside `GHOST_MS` of any screen change are still ignored on purpose, as in v1 (a probe tap 200 ms after a `history.back()` only landed because the probe's back navigation started the window early). Skipping trims only the last frames of a slide.

**Revision (pass 80): CSS entrances replace view transitions.** Device pass 78 (6× CPU) still lost deliberate taps that v1 accepts, after both review fixes. The `GHOST_MS` skip timer fired up to ~50 ms late under load, and a pointerdown that came before the transition ended lost the whole tap, because while a view transition runs the browser hit-tests the page root and nothing else (`vt.txt`, `vtA2.txt` in the pass 78 scratchpad: second taps at d = 220–260 ms landing on `HTML`, where v1, `vtA-rm.txt`, lands them). No skip timer can close that window: it is the API's own model. **Decision: taps that are never lost beat an outgoing-screen animation.**

- **Mechanism.** `startViewTransition` is gone, and so is the held path: on a `hashchange` the router changes the path at once, so the new screen is the live screen from its first frame. `navKind()` and the back/forward trail stay (`src/platform/navMotion.ts`, which replaces `viewTransition.ts`). The router records each navigation's entrance (`{ kind, seq }`), and App renders the screen inside `<div class="stage" key={seq} data-nav={kind}>`: a fresh wrapper per navigation, so even a move between two screens of the same kind (summary to summary) re-triggers it.
- **Look.** Only the incoming screen moves, by transform and opacity, with `--ease-out`: a push enters from 24 px right, a pop from 24 px left (200 ms); between tabs it enters 12 px from the side of the tab order (180 ms). The outgoing screen is simply replaced. The tab bar sits outside the wrapper, so it stays put while its pill slides. Fill mode is `backwards`, never `forwards`, and App removes `data-nav` on `animationend` (or `animationcancel`), so no transform outlives the entrance. `body` has `overflow-x: clip`, so the slide never adds a sideways scroll.
- **Input.** Nothing lies over the new screen and nothing sets `pointer-events: none`; a tap mid-entrance hits the element drawn under it. A transform on the wrapper would make it the containing block of the workout's fixed dock (dropping the dock to the foot of the list for 200 ms), so while `data-nav` is set the dock is `position: sticky` at the bottom of the screen instead, the same place on screen, and fixed again when the entrance ends.
- **Where nothing moves.** The first screen of a launch, reduced motion (the in-app setting via `<html data-motion>` or the OS; the router records no entrance, and base.css's `animation: none` is the backstop), and a screen that changes without a navigation, such as the first plan replacing onboarding on the same path. An entrance not ended by its animation (none ran: onboarding before a plan has no wrapper) is dropped after `ENTRANCE_KEPT_MS` (1 s), so a later swap never inherits it.
- **Ghost guard.** Unchanged from the review fixes: the router arms it when the screen change starts, and App re-arms it when the new screen renders. The window therefore ends `GHOST_MS` (250 ms) after the screen change, exactly as in v1. By design, a `history.back()` made during a push counts as a second screen change and re-arms it, so the guard stays up for 380–395 ms after the first arm and a tap 258–321 ms after that arm is ignored (device pass 87): every screen change gets its own 250 ms.
- **Measured** (production build, the pass 78 probe `vt.mjs` with the same snapshot, 6× CPU, 360 × 740). Tab then tab after d ms, four pairs each: d = 150 lost 4/4 (v1, `vtA-rm.txt`: 4/4), d = 220 lost 3/4 (v1 1/4), d ≥ 260 lost 0/28 (v1 0/8 at 260–300). Every lost tap's click came 184–252 ms after the guard armed, with the guard still on; every click 255 ms or more after it landed, and the second tap always reached the tab under the finger, never `HTML`. d = 220 sits on the guard's edge either way: the same build with reduced motion (no entrance at all) lost 2/4 there. Double taps on Start, Finish → Haan and Ghar chalo still make one session, one summary and one navigation.
- **Initial JS** 157,837 → 157,822 B gzip (154.1 KB of 160 KB), with the pass 78 stale story-card fix (its rules now shared with the lazy screens, `src/app/chunks.ts`) included: the transition module and the held path out, the wrapper and its listener in. Initial CSS 8,779 → 8,595 B.
- **Consequences.** There is no outgoing-screen animation (no old screen drifting left under a push). A screen whose lazy chunk is not loaded yet enters as the black splash and fills in, as before. Every browser gets the entrance, not only those with the View Transitions API.

**Toasts above modals (device pass 87).** A sheet and the level-up ceremony are modal `<dialog>`s: the browser draws them in the top layer, above any `z-index`, and makes the rest of the page inert, which also hides it from screen readers. A toast raised while one was open (the "Shaadi card workout ke baad khulega" message from the ceremony, any failure over a sheet) sat dimmed under the backdrop and was never announced. Now the one live region (`Toast.tsx`, `role="status"`) is a node made once and moved, never recreated: a `MutationObserver` on `open` and on removals keeps it inside the top-most open modal dialog, or at the end of `<body>` with none, and the toasts render into it through a portal. Where the Popover API exists it is also a manual popover, shown after each move, so it is drawn in the top layer above the dialog it sits in, free of the sheet's `overflow: hidden` and its opening slide; being inside the modal dialog, it is not inert. Checked in Chrome (`rishta.spec.ts`: `elementFromPoint` over the toast hits the toast, and Chrome's accessibility tree exposes its text, over the ceremony, over a sheet and on the page; before, the dialog answered and the tree had no such text) and in jsdom (`Toast.test.tsx`: where the region lives as sheets open, stack, are removed and close, and that it is the same single node throughout). Cost: `createPortal` brings react-dom's small entry module into the initial bundle, 155.3 → 155.6 KB gzip.
