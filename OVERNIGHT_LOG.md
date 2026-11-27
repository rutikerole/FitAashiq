# FitAashiq — Overnight Log

Running log of what was done, why, what is blocked, and what is next.
Newest phases are appended at the bottom.

---

## Phase 0 — Environment (2026-11-27)

- Machine: macOS 26.6, 8 cores, 8 GB RAM. Node 26.13, npm 11.20, git 2.50. Google Chrome installed. No Xcode simulators / Android emulator.
- **The brief said the folder was empty. It was not.** It contained an untouched `create-vite` React + TypeScript template (Vite 8.4, React 19.3, TypeScript 6.0, ESLint 10), created minutes before the session. I took it as a hint about the owner's preferred stack, committed it *as found* on the work branch for traceability, and replaced the demo content during scaffolding.
- Git: `main` = one empty commit (`chore: empty baseline`). All work on `overnight/fitaashiq-v1`. Git had no identity configured; I set repo-local `user.name`/`user.email` to the exact values git had auto-detected (no change of identity, it just silences the warning). Owner can rewrite authorship with `git rebase --exec 'git commit --amend --no-edit --reset-author' main` if they prefer another email.

---

## Phase 1 — Comprehend

### The goal, restated
Ship v1 of **FitAashiq**, the first AawaraAashiq app: a gym / strength / bodybuilding companion that a serious lifter would pick over Hevy or Strong **because it feels better and coaches better**, and that a beginner can trust because it explains itself. Its edge is twofold:

1. **A real coach in the box.** A deterministic, rule-based, explainable programming engine (split, volume, reps, effort, progression, deloads) built on the training literature, not an LLM.
2. **A personality.** Devotion-themed, funny, Hinglish ("gym is the mehbooba, skipping is bewafai") that roasts excuses, never people.

The signature mechanic is **region-based exercise selection**: each plan slot targets a muscle *region*; the user picks from several valid alternatives (gym and home) and can swap any time without breaking the plan, because the engine reasons about regions and coverage, not about specific exercises.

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
- **"Streaks" can backfire.** A daily streak punishes rest days, which are part of training. A streak should count *planned sessions kept per week*, so rest never breaks it ("Rest day hai, breakup nahi" must be literally true in the logic).
- **"Balanced coverage" ≠ equal coverage.** Front delts get a lot of indirect work from pressing; "lower chest" barely exists as a training target separate from flat/dip work. Coverage must count indirect (fractional) sets and use evidence-based region weights, not one exercise per region.
- **Region granularity should follow evidence and function**, e.g. triceps long head (overhead work), hamstrings via hip-hinge *and* knee-flexion, calves straight-knee vs bent-knee. Upper/lower abs is weak science and should not be sold as "regions".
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
