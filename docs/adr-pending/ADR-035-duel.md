## ADR-035 · Purana Tu vs Naya Tu, the card: the same lift, a year apart

- **Status.** Pending (v3, W7). For the integrator to fold into `docs/DECISIONS.md`.
- **Context.** In the workout every set already races last time (ADR-028). That race is private and
  one session deep. The design critique's crazy idea #3 asked for the version people post: the same
  lift, months apart, side by side. It had to stay honest (every number traceable), nameless,
  code-drawn, offline, and off the first download.
- **Scope.** New `src/core/stats/duel.ts`; new card files in `src/ui/share/` (`duelCard.ts`, `duelInput.ts`,
  `duelDraw.ts`, `DuelCardSheet.tsx`, `DuelButton.tsx`, `summaryDuel.ts`); one button on
  `ExerciseDetail.tsx`; one optional row on `Summary.tsx`. No Dexie schema change, no new setting,
  no new `fa:` key, no copy-bank moment.

### 1. Which two sessions (`pickDuel`, pure)

- **The numbers are the strength curve's.** The duel runs `liftSeries` over the lift's whole
  finished history, with the same `noEstimate` rule, and takes two of its points. So each side's
  value, and the set that gave it, is exactly what the curve plots and scrubs to on that date, and
  the gain is the records wall's `percentGain`. Consequences:
  - The measure is the curve's measure for the whole lift: e1RM, or the heaviest weight when any
    session of the lift has no set of 1–10 reps (`liftSeries`), reps for bodyweight lifts, seconds
    for holds. On a lift the curve plots by heaviest weight, the card compares heaviest weights
    ("heavier"), even if both chosen sessions could have been estimated. Two screens never disagree.
  - Under-18s (`plan.modes.youth`, ADR-010) never get an estimate: heaviest weight, "heavier".
  - A session that lifted nothing (0 reps, 0 kg, a 0-second hold) is not on the curve, so it is
    never either side.
- **"Now"** is the latest point, or a chosen session (`nowId`; the Summary passes its own). A chosen
  session that is not on the curve gives no duel.
- **"Then"** is the point closest to the same local date a year before "now" (ties to the earlier
  one), among points at least **3 calendar months** older (`monthsBefore`, clamped: 31 May − 3
  months is 28/29 Feb). With under a year of history that is simply the oldest point ≥ 3 months
  old, which is the brief's fallback. Nothing that old: **null**, and nothing is offered.
- **A loss or a tie is still an honest duel.** `pickDuel` returns it; the card says it plainly (see
  §3). Only the Summary filters to gains.
- **Same weekday** is a fact about the two local dates. Only then does the card say "same
  Tuesday"; otherwise its dates speak for themselves.

### 2. Words (`duelText`, pure)

- Weighted: the big line is the set ("57.5 × 9"), the small line the value with its unit ("74.8 kg
  e1RM", "45 kg"). Reps: "10" over "reps". Holds: "45 s" over "hold".
- Imperial converts through `toDisplayWeight`, rounded to 0.1 as everywhere ("132.3 × 8",
  "214.6 lb e1RM").
- Dumbbell pairs carry the per-hand mark through `withHand` (`perHand`, ADR-030): "77.2 lb/haath"
  on the card, "77.2 lb per hand" in the description a screen reader hears.
- The headline: "+28%" and the curve's own word (stronger, heavier, more reps, longer hold); "0%"
  and "barabar"; a loss "−8%" (a real minus) and "comeback loading".

### 3. The card (`duelCard.ts` → ops; `duelDraw.ts` paints)

- **Pure layout, as the story card** (ADR-029): input + an injected text measurer → draw ops, so
  every word, colour and position is tested in Node. It reuses the story card's palette (`INK`,
  already kept equal to `tokens.css`), the brand mark, `fitSize`/`ellipsize`/`wrapBalanced`, the
  safe area (y 150–1770) and `draw.ts`'s `drawOp` for every story op. `draw.ts`, `story.ts`,
  `render.ts` and `CardSheet.tsx` are unchanged.
- **One new op, `dash`,** lives only in the duel files: a dashed stroke of a path in the path's own
  units. `drawDuel` paints it and hands every other op to `drawOp`; `renderDuel` loads the fonts
  (`loadStoryFonts`) and draws, exactly as `renderCard` does.
- **Layout, top to bottom:** the brand row; "PURANA TU VS NAYA TU"; the exercise's name (one line
  if it fits at ≥ 80 px, else two balanced lines, shrinking to 56 px until both lines are whole; a
  test draws every name in the library and checks none is cut); the delta in gold at 230 px with a
  gold glow, and "stronger · same Tuesday" under it; two columns, "PURANA TU" with its date over a
  ghost figure, "NAYA TU" with its date over a glowing one, an Instrument Serif "vs" between; under
  each, the set and its value (now's value in gold); the love line, resting on the safe bottom.
- **The figures.** One view of `paths.ts` per side, front or back, whichever holds more of the
  lift's target weight (`viewFor`; a tie shows the front). The heat is the exercise's own `targets`
  (1 primary, 0.5 significant, 0.25 minor), so both figures light the same muscles: the card is
  about the lift, not about the day.
  - **"Then" is a ghost:** an opaque, faint silhouette (`--text-3` at 20% over black, mixed: two
    translucent halves would overlap and draw a seam down the middle), the trained muscles in their
    heat colours at **30%** opacity, no black seams and no glow, and a dashed outline of the body,
    the arms and each trained muscle. The body's outline drops the path's closing segment along
    x = 100 (`BODY_OUTLINE`), so no dashed line runs down the ghost's centre.
  - **"Now" glows:** the story card's figure, with a blurred heat layer under the clearly trained
    muscles and a pink bloom behind the column.
- **A loss is said, not shouted:** the percentage drops to 150 px in plain white, nothing is gold,
  and the line is "Comeback ki kahani yahin se." A gain reads "Wahi lift. Naya aashiq."; no change
  "Wazan wahi, wafa wahi." Never mean, never a fake win.
- **Nameless.** The card draws only the brand, the lift's name, dates, sets, values and fixed
  words; a test lists every word the layout may draw and fails on any other. There is no `{name}`
  anywhere in it.
- **Preview, then share or download:** `CardSheet` (ADR-029), unchanged: the canvas is the preview,
  then Web Share Level 2 with the PNG file or a download. The file is
  `fitaashiq-<now's date>-duel-<exercise>.png`. The preview's label reads every number.

### 4. Entry points

- **Exercise page.** A "Duel card banao" button at the foot of the strength-curve card, shown only
  when `pickDuel` returns a duel for the latest session. The duel is computed in the same `useMemo`
  as the curve, from the history the page already reads. (The first label, "Purana Tu vs Naya Tu
  card", wrapped to two lines at 360 px.)
- **Summary.** An optional card under the actions: "PURANA TU VS NAYA TU · Romanian Deadlift:
  +23% heavier than 28 Nov 2025 wala tu", with a gold "Duel card banao". It appears only when one
  of the session's lifts has a duel with **a gain** whose "then" is **at least 6 calendar months**
  back (`SUMMARY_MIN_MONTHS`). Among several, the lift is chosen as the records wall chooses
  (`wallTier`: compound before isolation, an estimate before a heaviest weight, rep and hold work
  last), then the bigger gain, the longer span, the lift done first. Pass 1 on big data picked a
  +36% Pallof press over a +23% Romanian deadlift; the wall's ranking fixed that. "Now" is the
  session being summarised (also in a history review), and the under-18 rule is the plan that
  session was trained on, as for its records. It sits below the buttons, so its late arrival never
  moves "Story share karo" under a thumb; it is part of the credits' last stage.
- **Lazy.** Both entries import only `DuelButton` (and `duel.ts`, which the lazy Summary and
  ExerciseDetail chunks carry). The sheet, layout and painter are fetched by `import()` on the
  first tap, into their own chunk. A chunk that cannot load gets `cardGone('Duel card')`, as every
  card does.

### 5. Numbers

- **Initial JS:** 158,852 → 158,895 B gzip (+43 B: the entry's preload map for the new lazy
  chunks). The first build cost +360 B: the lazy card chunk imported the exercise library and
  `duelText`, and Rollup split `candidates`, `regions` and `pr` out of the first download's shared
  chunk. The card's input is now built beside the button (`duelInput.ts`), in the screens that
  already carry those modules, and the shared chunks are byte-identical to before.
- **Chunks (gzip):** `DuelButton` (with `duel.ts` and `duelInput.ts`, shared by the two screens)
  1.9 KB; `DuelCardSheet` (layout, painter, sheet) 3.3 KB, fetched on tap; ExerciseDetail 4.4 →
  4.5 KB; Summary 6.6 → 7.0 KB; CardSheet unchanged in code.
- **Tests:** 49 new (1,314 → 1,363): `duel.test.ts` 22 (with a property test against the curve and
  `percentGain`), `duelCard.test.ts` 13 (every library name drawn whole, the safe area, nameless,
  the ghost), `duelDraw.test.ts` 3, `DuelCardSheet.test.tsx` 2, `DuelButtonGone.test.tsx` 1,
  `DuelEntry.test.tsx` 8 (both screens through the real app and database). Every behaviour test was checked against a mutation of the code it
  covers (15 mutants, all killed): the ranking, `nowId`, youth, the gain filter, both month limits,
  the tie-break, calendar months, the dash, the seam cut, the opaque ghost, the loss colour, the
  name fitting, the exercise page's gate and the chunk-gone toast.

### 6. Risks and not done

- **The curve's measure decides.** On a lift with any high-rep session the duel compares heaviest
  weights; a "then" of 45 × 11 against a "now" of 45 × 10 reads "0% barabar" even though "then"
  did one more rep. This is the curve's rule, kept on purpose so the two never disagree.
- **Imperial weights logged in kg** show as their exact conversion ("60.6 × 10"), as on every other
  screen.
- **The same muscles on both figures.** The map shows what the lift trains, not how much: the gain
  is in the numbers. Scaling the "now" heat by the gain was rejected as a number nobody could trace.
- **A loss is shareable from the exercise page.** "Comeback loading" is a real genre; the Summary,
  a celebration, never offers it.
- **Not done:** choosing "now" by scrubbing the curve; a duel across two different lifts; a
  duel for a lift trained under a year with nothing 3 months old.
