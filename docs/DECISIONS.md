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
