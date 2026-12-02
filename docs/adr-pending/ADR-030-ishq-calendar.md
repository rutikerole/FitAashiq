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
    - Every cell is labelled: "Wednesday 11 November 2026, 23 sets, Upper B" or "…, rest, paused week". Today is `aria-current="date"`, and future days are `aria-disabled`.
    - Each day is a 20 px square on a 24 px pitch, which passes WCAG 2.5.8 (24 px) by spacing.
    - A focused day scrolls clear of the tab bar (`scroll-margin`).
- **Records wall.** It shows the top 5 lifts as "trophies": #1 is a wide gold-lit tile, and #2–#5 are a 2 × 2 grid. Each tile links to the lift's strength curve.
  - **Ranking.** e1RM lifts come first, by best e1RM. Next come lifts whose curve shows the heaviest weight (under-18s, ADR-010, or a lift with high-rep sessions), by that weight. A heaviest weight is never ranked against an estimate. Bodyweight rep and hold exercises fill the wall when there are fewer than 5 weighted lifts.
  - **Traceability.** The number is traced to its set ("93.3 kg e1RM · 70 × 10 se").
  - **Gain.** "X% stronger since you started" is the first session's value → the best, in whole percent. Since the best is at least the first, this is never negative. One session reads "Pehli date. Baseline set.", with a dashed level line to beat.
  - **Sparklines.** The sparkline is the same series, with each stretch's best when there are many sessions.
  - **The rest.** The remaining exercises stay reachable under "Saare exercises".
- **Strength curves (ExerciseDetail).**
  - **What is plotted.** The rules are the same as v1 (`liftSeries`): best e1RM per session, unless a session has no set of 1–10 reps (then the heaviest weight), and never an estimate for under-18s. Bodyweight lifts plot reps, and holds plot seconds.
  - **How it looks.** A gradient area sits under a monotone cubic curve (Fritsch–Carlson). The curve passes through every point and never shows a peak or dip that wasn't lifted. New bests are gold markers.
  - **Thinning.** More than 40 sessions in view become 40 equal stretches of time, each showing its best session, plus the first and the latest. Two years of a lift is otherwise a comb. A tie goes to the earlier session, the one that set the number, so a stretch that holds a record keeps a record. The hint says so: "101 sessions: har point us daur ka best."
  - **Range chips.** 3M, 6M, 1Y and All appear only when a range would hide something and still leave two sessions.
  - **Scrubbing.** The scrubber is a `slider` over the plotted sessions: drag or hover with a pointer, use the arrows, Home, End and PageUp/PageDown from the keyboard, and screen readers hear "1 Sep 2025: 42.5 kg, naya record". The label rides on the latest session until someone scrubs.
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
