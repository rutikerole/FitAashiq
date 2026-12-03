## ADR-034 · Saal bhar ka ishq: the year as a story you can post

**Context.** Design critique, crazy idea #2: a Wrapped-style year in review, the thing people post in December. It has to keep every v2 rule (V2_BRIEF.md): offline, code-drawn art, deterministic and traceable numbers, reduced motion, contrast, the strict CSP, nameless share cards (ADR-029), and almost no initial JS.

**Decision.** A lazy screen at `#/saal`: eleven full-screen cards, each shareable as a 1080 × 1920 PNG through the existing card sheet. Below eight weeks of history it is a teaser.

### 1. The numbers (`src/core/stats/wrapped.ts`)

A pure function of the history, a window and the settings. Nothing in it is new maths for an idea the app already counts; each number comes from the function that shows it elsewhere:

| Card                      | Number                                    | Same function as                                                              |
| ------------------------- | ----------------------------------------- | ----------------------------------------------------------------------------- |
| Dates, kg, reps, hours    | `digest(windowSessions, sets).lifetime`   | Progress' Lifetime card                                                       |
| Hearts calendar, streak   | `buildCalendar(...)`, its `bestRun`       | The Ishq Calendar ("Is saal ka best: N hafte"), the streak rule (ADR-009)     |
| Pehli mohabbat            | `liftRecord(liftSeries(...)).sessions`    | Progress' "Saare exercises" (most dates, ties by id)                          |
| Sabse bhaari din          | Σ kg × reps of a session's working sets   | That workout's summary "Volume"; its line is `funEquivalent` seeded by its id |
| Sabse wafadar mahina      | Finished workouts per local month         | "Dates ki diary" groups (same `YYYY-MM` local key)                            |
| Naye records              | `recordsBySession` over the whole history | Each summary's "Naye records" (uncapped here; the Rishta caps at 2 a workout) |
| Sabse bada record         | `rankRecords(..., 1, isCompound)`         | The records wall, among lifts whose best was set inside the window            |
| Body, and who was ghosted | `regionSets` and `heat` per average week  | The weekly muscle map, against the active plan's targets                      |
| Rishta                    | `rishta().reachedAt` read at both ends    | The Rishta sheet's ladder                                                     |

- **The window.** The last 365 days (today included), or a calendar year once it has ended and held at least eight weeks of training. In January the year that just ended is the default; otherwise the last 365 days, with the year as a second choice on the first card.
- **Heaviest day.** The workout with the biggest summary "Volume". With no kg in the window (bodyweight training) it is the workout with the most reps, called "Sabse lambi date". Its quote is the summary's own fun line, word for word, so the card and that summary always agree (tested).
- **Ghosted, gently.** Among the muscle groups the active plan asks for, the one with the lowest share of its asked-for sets over the trained weeks, only when that share is under 60 % (`GHOSTED_BELOW`). The words are "Calves ko call kar lo. Yaad kar rahe hain.", in the muscle letters' names (`MUSCLE`, ADR-027). When no group is under, "Kisi ko ghost nahi kiya. Sabko barabar pyaar." Nothing about the body, only about attention.
- **Teaser.** With the first finished workout fewer than eight weeks (56 local days) ago, the screen shows "Abhi kahaani shuru hui hai", a heart with "2/8" and a bar. With eight weeks but nothing in the last 365 days, "Is saal ka panna abhi khaali hai". No card is shareable from either.

### 2. The cards (`src/ui/share/saalCards.ts`, `saal.ts`, `saalArt.ts`)

- **One model, two renderers.** `saalCards(wrapped, units)` returns the cards (kicker, number and its formatter, unit, a big word, the serif line, a note, the hero, and a full sentence for screen readers). The screen renders them as DOM and SVG; `layoutSaal` lays the same card out as draw ops for `draw.ts`. The heroes share one set of path data (`saalArt.ts`), so the PNG looks like the screen. A test checks that every word on a PNG is a word of its screen card, the brand or the edition.
- **Heroes, all drawn in code.** A heart with rays and the year; the hearts calendar (twelve month blocks, four to a row, a heart a day in the Ishq Calendar's heat ramp; the last 365 days fold the month they touch twice into one block, since its days never overlap); a weight plate stamped "ISHQ" and "AASHIQ"; the fun line's icon (ADR-029); the brand mark; month bars with the loyal month in gold; the streak's flame; a foil trophy with a heart; the muscle map (the story card's `figure`); the Rishta heart with its numeral and pips; and the recap, set like the back of a ticket.
- **Pipeline.** `renderSaal` loads the fonts and paints with `drawStory`, like `renderCard`; `render.ts` and `CardSheet` are unchanged. Two small exports were added to `story.ts` (`figure`, `MARK_BARS`), nothing else in it changed. Text that will not fit two lines shrinks rather than being cut (`fitLines`); every word stays inside Instagram's safe area (tested on metric, imperial, bodyweight and a near-empty year).
- **Nameless.** No card input has a field for a name. The recap's title is "Aashiq ka saal". A screen test walks every card with the nickname "Rutu" in the profile and finds it nowhere.
- **Files.** `fitaashiq-saal-<2025 | rolling-YYYY-MM-DD>-<card>.png`.

### 3. The screen (`src/modules/gym/screens/Saal.tsx`)

- **A story.** Full screen, no tab bar. Tap the left third to go back and the rest to go on; swipe 48 px sideways; arrow keys (not while a sheet is open). The ends hold still. A segmented bar at the top shows where you are; the current segment fills in gold. There is no auto-advance: people read at their own pace, and a screen reader is never hurried.
- **Motion.** Each card's hero pops in (anticipation, pop, settle) and then breathes (heart, mark, rishta), floats (icon, trophy), turns (plate) or flickers (flame). The numbers count up over a second. Only transform and opacity move. Reduced motion (OS or in-app) stops every animation and shows the final numbers.
- **Screen readers.** One `<h1>`. Each card has a visually hidden sentence with everything it says; the visible words and the art are hidden from assistive tech, since they repeat it. One polite live region reads each new card as it arrives ("Card 3 of 11. …"); it is empty on arrival, since the first card is the page. The tap zones are real buttons ("Pichla card", "Agla card").
- **Share.** The top bar's share button, and on the last card a full-width one, load `SaalCardSheet` on the first tap (preview, then share or download, ADR-029). A card whose chunk is gone after an update follows `cardGone()`.
- **Close.** Back to where the story was opened from (history back); to Progress when it was opened straight from a link.

### 4. Ways in, and the one key

- **Progress:** a row under the Lifetime card, "Saal bhar ka ishq · Pichle 365 din aur 2025, card dar card", with a gold "Naya" until this edition has been opened. Not shown before the first workout.
- **Yaadein:** "Saal bhar ka ishq dekho" under the count, once a badge is earned.
- **`fa:saal-seen`** = the edition last opened: a calendar year's key once one is offered ("2025"), else `"rolling"`. Losing it only brings "Naya" back. Like every `fa:` key it is forgotten on "Delete all data" and on a backup import (`forgetLocalState`, ADR-027).

| Key            | Value                   | Lost?                       |
| -------------- | ----------------------- | --------------------------- |
| `fa:saal-seen` | `"2025"` or `"rolling"` | Progress says "Naya" again. |

### 5. Cost

- **Initial JS:** +214 B gzip (the route and its title). Everything else is lazy.
- **Chunks (gzip):** the screen about 9 KB (`Saal`), 1.8 KB shared with Progress (`saalSeen`, the window helpers), the card sheet 4.1 KB (`SaalCardSheet`, the layouts), with `CardSheet` and the story drawing shared with the other cards.
- **Work:** one read of the logs (sessions, sets, plans, pauses), then `recordsBySession` and `rishta` once, with a breath between steps; the year itself is two `digest` passes. Two years of sets (12,192) are read once per visit.

**Consequences and limits.**

- **Targets are today's.** The ghosted group is judged against the active plan's targets. A plan rebuilt mid-year changes the judgement for the whole year. Storing a target history would need a schema change; not worth it for one gentle line.
- **Calendar year and streak.** The best run is the Ishq Calendar's rule: today's weekly goal, every week. It can read lower than the Rishta's kept weeks after a rebuild to more days (ADR-027 explains the difference).
- **Months.** In the last 365 days the first and last months are partial; their bars and blocks show only the days inside the window.
- **PNG size:** about 1.5–2 MB, like the other cards (smooth gradients compress poorly).
- **No auto-advance and no music:** deliberate. A tap is cheap and a hurried story is unreadable.
