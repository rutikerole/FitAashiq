# FitAashiq ♥🏋️

**Gym hi mehbooba hai.** The first app from AawaraAashiq: an offline-first gym and strength app. It writes your plan with real coaching rules, explains every choice, and roasts your excuses (never you) in Hinglish.

## Run it (2 commands)

```bash
npm install
npm run dev
```

Open the URL Vite prints (http://localhost:5173). For the full installable, offline PWA, run `npm run build && npm run preview` and open http://localhost:4173.

> Needs Node 26+. Chrome on Android is the primary target; the app also works in any modern browser.

## What's inside

- **Onboarding in about a minute.** One question per screen, chips instead of forms. Original health-safety questions, injury handling, and safety modes for under-18s and older adults.
- **A deterministic plan engine with no LLM** (`src/core/engine`). It picks a split (full body → upper/lower → push/pull/legs) and sets evidence-based weekly volume per muscle _region_. It fits the plan to your session time, then generates a plain-language "Why this plan" from the same rules.
- **Pick your exercises per region.** Every slot targets a region (upper chest, side delts, hamstrings via hinge, …). You choose from gym and home alternatives, and coverage is guaranteed whatever you pick. "Aaj ghar pe" re-picks a whole session for different equipment.
- **A one-handed logger.** Sets are pre-filled with the target and logged in one tap, with ± steps and an in-app keypad. The rest timer shows overtime, the screen stays awake, effort is rated in plain words, there's a plate calculator, warm-up ramps, and a "Kyun?" button on every target.
- **Progression and records.** Double progression with load jumps rounded to real plates, harder bodyweight variations, deloads, PR detection with a celebration, and history.
- **Progress views.** A weekly streak that rest days can never break, a muscle map of the week's volume, and a body-weight trend.
- **Privacy.** No accounts, no servers, no trackers. Data lives on the phone. You can export, import (validated) and delete everything.

## Scripts

| Command                                                       | What it does                                                                                            |
| ------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| `npm run dev`                                                 | Dev server                                                                                              |
| `npm run build`                                               | Type-check + production build (with service worker and CSP)                                             |
| `npm run preview`                                             | Serve the production build on :4173                                                                     |
| `npm test`                                                    | Unit + integration tests (Vitest)                                                                       |
| `npm run test:coverage`                                       | Tests with the engine coverage gate                                                                     |
| `npm run test:e2e`                                            | End-to-end tests on the production build (Playwright, uses installed Chrome)                            |
| `npm run screens`                                             | Regenerate `docs/screens/*.png`                                                                         |
| `npm run lint` / `npm run typecheck` / `npm run format:check` | Static checks                                                                                           |
| `npm run budget`                                              | Performance budget gate (run after build)                                                               |
| `npm run notices`                                             | Regenerate `public/licenses/` (third-party notices and font licences); a test fails when they are stale |
| `npm run check-all`                                           | Everything above, in order                                                                              |

E2E and screenshots use your installed Google Chrome (`channel: 'chrome'`). If you don't have Chrome, run `npx playwright install chromium` and remove `channel` in `playwright.config.ts`.

## Docs

- [`OVERNIGHT_LOG.md`](OVERNIGHT_LOG.md): what was built, why, what's blocked, and what's next
- [`docs/DECISIONS.md`](docs/DECISIONS.md): architecture decision records
- [`docs/RESEARCH.md`](docs/RESEARCH.md): research with sources (exercise science, UX, design, stack, security, DPDP)
- [`docs/PLAN.md`](docs/PLAN.md): build plan and test strategy
- [`docs/CREDITS.md`](docs/CREDITS.md): licences and attribution
- [`docs/screens/`](docs/screens): screenshots of the key screens

## Layout

```
src/core/      pure TypeScript: engine, data (regions, 168 exercises, 356 copy lines), stats, copy rotation
src/db/        Dexie schema, repository, backup import/export
src/platform/  haptics, wake lock, sound, storage persistence
src/ui/        design tokens, components, muscle map, exercise demo rig
src/modules/   feature modules (gym is active; diet/focus/tasks/goals are locked tiles)
src/app/       shell: router, live app state, error boundary
e2e/           Playwright user-flow, offline and screenshot specs
```

_Not medical advice. FitAashiq gives general fitness guidance; check with a doctor if you have a health condition, an injury, are pregnant or take regular medicine._
