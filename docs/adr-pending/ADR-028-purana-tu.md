## ADR-028 · Purana Tu vs Naya Tu: the workout races your past self

- **Status.** Proposed by W2 (v2 "Ishq Mode"), for the integrator to merge into `docs/DECISIONS.md`.
- **Scope.** The workout screen: a ghost of last time's sets, the "Saans" rest ring, an SVG barbell, an opt-in voice coach, and the set-done moment. One new setting (`voice`). No Dexie schema change.

### 1. The ghost: what "last time" means

- **Decision.** An exercise's ghost is its **last finished, non-deload session**: `exerciseHistory(id, 1)`, the same read the engine's target comes from (ADR-007). So the ghost line and "Kyun?" always talk about the same numbers.
  - Deload weeks are skipped because they are light on purpose. A deload session itself **races nobody**: the logger says "Deload hafta: aaj purane tu se race nahi, bas recovery", and no set is judged.
  - It is read once per exercise list when the screen opens (and again after a swap). Nothing else can finish a session while one is running, so it cannot go stale. If the read fails, the logger works exactly as in v1 without a ghost.
- **Set by set.** Set _n_ today races set _n_ last time, by its position among today's sets of that exercise (orders can skip after a delete). A set beyond last time's count is a **bonus set** and is not judged.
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
  - Close: "1 rep aur / = naya record", for the smallest step that would win, at most 2 reps or 5 s.
  - Otherwise just the ghost's numbers.
  - "Ahead" before logging ⇔ "beat" after (a property test holds them together).
- **Gentle profiles are never nudged.** People whose plan says go gently (`gentleFor`: pregnancy, a light start, an injury, under 18, 50+, unwell) see the ghost and any gain, but never "1 rep aur".

### 3. The moments

- **Naya tu jeeta.** A set that beats its ghost gets four things:
  - a pink pill with sparks above the set panel, for 2.6 s;
  - a row that glows and carries a "Naya tu" tag for the rest of the day (worked out from the data, so it survives a reload);
  - a line from the new `ghost_beat` copy moment in the rest panel;
  - its own clause in the screen-reader announcement.
  - The haptic is the existing `success` (a PR still gets `pr`), so a win does not add a second buzz to the same tap.
- **Tie:** nothing special. **Under:** a kind `ghost_under` line in the rest panel ("Aaj ka din alag hai, koi baat nahi"). `ghost_under` is a kind moment: no savage lines (copy test).
- **Set done.** Hearts rise from the button and the new row stamps in. The hearts are rendered only for a tap that passed the existing guards (`isCooling`, same-state check). They are `aria-hidden` and `pointer-events: none`, and nothing is awaited for them. The logging path and its tests are unchanged.

### 4. Saans (the rest ring)

- **Decision.** The rest ring breathes in for **4 s** and out for **6 s** (`src/core/breath.ts`), with the countdown large in the centre and the phase in words ("Saans lo" / "Chhodo").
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
- **iOS.** Speech is primed from a tap: the More switch says a sample line, and Set done speaks a silent empty line once per page.
- **Data.** `voice?: boolean` is optional in the settings row. Rows and backups from before it read as off. The import schema accepts it as optional (round-trip and old-backup tests in `src/db/voiceSetting.test.ts`).

### 7. Keyboard

- The in-app keypad takes a hardware keyboard: digits, `.` or `,`, Backspace and Enter for Done. Enter on one of the pad's own keys stays that key's press. Esc still closes without saving.

### Consequences

- **Bundle.** The Workout chunk grows from about 10.8 to 15.0 KB gzip. Initial JS is unchanged at 152.3 KB, because everything lives in the lazy Workout chunk plus a 0.8 KB `speech` chunk shared with More.
- **Copy.** Two new moments, `ghost_beat` and `ghost_under`, take the copy test's moment count from 34 to 36.
- **Not done.**
  - The ghost does not look past the last session (no "best of the last 4 weeks"). That is deliberate: one rival you can see on screen.
  - The voice line is not localised beyond Hinglish in Latin script.
