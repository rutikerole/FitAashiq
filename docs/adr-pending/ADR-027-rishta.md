## ADR-027 · Rishta: a relationship status, badges and letters, all derived

**Context.** v2 asks for the gym app people screenshot and share (V2_BRIEF.md). Home was calm but gave nothing to come back for, or to show. The brand already calls a workout a date ("Date poori hui"), so the person's history can read as a relationship with the gym.

**Decision.** Three features, all derived from the finished sessions, sets, pauses and plans on every read (ADR-003). There is no schema change, and nothing new is stored as user data.

### Rishta meter (`src/core/engine/rishta.ts`)

- **Levels.** Crush (0) → Pehli Date (10) → Dating (120) → Committed (500) → Sagaai (1,400) → Shaadi (3,000) → Saat Janam (5,200 pyaar). "Sagaai" replaces the brief's "Engaged": it is the desi word, and "Rishta pakka" already means the plan reveal.
- **Rules.** Each rule is listed, with its count, in the breakdown ("Rishta ka hisaab"):
  - +10 for every finished workout. The weekly goal and the streak count workouts the same way.
  - +25 for every week the weekly goal was met. This uses the streak's goal (`streakGoalFor`), and the current week counts once it is met.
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
  - It is marked when shown, so a reload mid-ceremony doesn't repeat it. It never shows over a running workout. A history that jumps levels (a v1 user's first v2 launch) sees only its current level.
  - **Ghost taps.** Only a close by the person arms the ghost-tap guard. Closing by itself arms nothing, so a tap that was waiting for it to go (the e2e first run's Progress tab) goes through.

### Yaadein (`src/core/engine/yaadein.ts`, `#/yaadein`)

- 23 badges, each with an emblem drawn in code (one medal plus its own glyph), a name, a line, the unlock date (the start of the workout that did it), and a hint plus progress while locked:
  - workouts: 1, 10, 50, 100;
  - sets: 100, 1,000; reps: 10,000;
  - kilos lifted: 10 t and 100 t (weight × reps; bodyweight sets add nothing);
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
- **Never a "we miss you" letter when going gently:** back from being ill or injured, a paused week, or `gentleFor` (pregnancy, light start, injuries, under 18, 50+).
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

| Key                    | Value                                 | Lost?                                             |
| ---------------------- | ------------------------------------- | ------------------------------------------------- |
| `fa:rishta-seen`       | `{"level":n,"since":<first workout>}` | The current level's ceremony may show once again. |
| `fa:letter-YYYY-MM-DD` | `"1"` (this week's letter put away)   | This week's letter comes back.                    |

Where `localStorage` throws (some private modes), both are remembered in memory for the page's life only. Working storage is always the truth.

**Consequences and limits.**

- Points use today's weekly goal for every past week, as the streak does. A goal changed later re-scores old weeks.
- Badges and letters judge by local time. A workout logged while travelling counts at the hour it was on the phone.
- The ceremony auto-dismisses (like a PR's), which helps a hands-free gym and the existing e2e and screens specs. A screenshot can be retaken from the sheet's replay.
