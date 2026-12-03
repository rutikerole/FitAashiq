## ADR-033 · Khana: the diet engine and its storage

**Context.** v3 adds Khana, an opt-in diet module (`docs/DIET_BRIEF.md`). This ADR covers K2's half: the pure engine in `src/core/diet/` and Dexie version 3. The science is in `docs/research/diet-R2-science.md` (R2) and the logging design in `docs/research/diet-R3-ux.md` (R3). Every number below cites R2's source or is marked **[C]**, our own convention. K1's food data (ADR-032) plugs into the same contract (`src/core/diet/types.ts`, created exactly as in the brief). Until then the engine is tested against a hand-written list of 24 foods (`src/core/test/dietFoods.ts`).

**Decision.**

### The engine (`src/core/diet/`, pure, ADR-004)

| File          | What it does                                                                                                                                                                                                                                                                              |
| ------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `types.ts`    | The shared contract, verbatim from the brief.                                                                                                                                                                                                                                             |
| `model.ts`    | Shapes the engine and storage share: the diet profile and its defaults, food logs with their snapshot, recipes, "Packet se" foods, day types, the water counter, food refs (`food:` / `custom:` / `recipe:` / `quick:` / `vague:` + id) and the trace `Reason`. Types and constants only. |
| `safety.ts`   | The 12 non-negotiable rules as pure gates; the low-intake check-in; the add-food rule; fasting cautions; supplement gating; a copy checker.                                                                                                                                               |
| `targets.ts`  | Energy, protein, the optional macros, water, and the weight-trend fine-tuning, each with an explanation trace.                                                                                                                                                                            |
| `parse.ts`    | Hinglish "bol-chaal" parsing, household units to grams, and the nutrient snapshot a log is saved with.                                                                                                                                                                                    |
| `search.ts`   | Typo-tolerant search over names and aliases, and learning the person's own spellings.                                                                                                                                                                                                     |
| `predict.ts`  | Predicted meals with a reason, "kal jaisa", and template suggestions.                                                                                                                                                                                                                     |
| `suggest.ts`  | Gap-closing protein suggestions.                                                                                                                                                                                                                                                          |
| `daytypes.ts` | The eight day types, slots, totals and averages that leave set-aside days out, and multi-day presets.                                                                                                                                                                                     |

**Every target carries a trace.** `dietTargets()` returns `trace: Reason[]`: ordered `{ id, params, cite }` steps, the same pattern as the gym's plan reasons. Each gate that changed the result is a step too ("gate_youth", "underweight_no_deficit", "floor", "protein_cap_energy", "custom_target"…). The "Kyun?" sheet prints them. Case B of R2 §6 produces: gate steps (none) → `bmr` {1297, 62 kg, 158 cm, 30 y, female, −161} → `pal` {1.456, sitting 1.40, 2.25 h, 0.025} → `maintenance` {1900} → `deficit` {15 %, BMI 24.8, 283 kcal, cap 500} → `target` {1600} → `protein_goal` {1.8} → `protein` {110 g, 30 a meal, band 100–135} → `water` → `estimate` {±10 %}.

#### Energy (R2 §1)

- **BMR**: Mifflin–St Jeor (Mifflin 1990): `10W + 6.25H − 5A + c`, c = +5 men, −161 women, **−78 unspecified** (the paper's combined equation at sex = 0.5). No ethnic correction (R2 §1.1).
- **PAL**: `min(2.0, base + 0.025 × weekly training hours)`; base 1.40 sitting / 1.55 on feet / 1.75 physical work (ICMR 2020; FAO 2004). Weekly hours = gym profile `daysPerWeek × sessionMinutes / 60`. If the new activity question hasn't been answered, R2's days-only table (1.40 / 1.45 / 1.50 / 1.55).
- **Maintenance**: BMR × PAL, rounded to 50.
- **Goal**: fat loss cuts 10 / 15 / 20 % for Asian BMI < 23 / 23–27.4 / ≥ 27.5 (DGI 2024 cut-offs; ISSN 2017), **never more than 500 kcal** (Murphy & Koehler 2022). Muscle adds 10 % (5 % advanced), at most 400 (Iraki 2019; cap [C]). Strength, recomp and general: maintenance. Percentages are taken of the unrounded TDEE and the final target is rounded to 50, which reproduces every R2 §1.7 worked example (tested).
- **Floors** (applied last): ≥ 1200 kcal women, ≥ 1500 men and unspecified, ≥ BMR (rounded up to 50), ≥ 800 always (Jensen 2013). When a floor eats the whole cut, the trace says so (`floor_binds_deficit`).

#### Protein (R2 §2)

- g/kg of **W_ref = min(weight, 25 × height²)**: general 1.2, strength and muscle 1.6, recomp and fat loss 1.8 (ISSN 2017; Morton 2018); vegan +0.2 (Reid-McCann 2025); 65+ clamped to 1.2–1.5 (PROT-AGE 2013); teens 1.2 of actual weight, as servings.
- Rounded to 5 g. Capped at **2.2 g/kg** and **35 % of the energy target**. Per meal = daily ÷ 4, rounded to 5.
- The band is R2's "shown range" for the goal, clamped so it contains the target and respects both caps.

#### Optional macros, water (R2 §3, §5)

Computed whenever there is an energy target; the numbers mode only decides whether they are shown. Fat 25 % of energy (≥ 20 g and ≥ 0.5 g/kg W_ref; range 20–30 %), carbs the rest (≥ 130 g), fibre 15 g per 1000 kcal. Water: 8 glasses (DGI 2024), none in doctor-guided mode.

#### Weight-trend fine-tuning (R2 §1.6)

- Runs only when the person opted in (`weightTrend`), is 18+, not pregnant or breastfeeding, not doctor-guided, and has no custom target.
- Rate = (mean of the last 7 days − mean of days 15–21) ÷ 2 ÷ current weight, in % a week; it needs ≥ 3 weigh-ins in each of the 3 weeks, and weigh-ins on set-aside days don't count. `trendRates` gives this week's, last week's and the week before's.
- Losing > 1 %/week (0.5 % for 65+) on two consecutive checks: **+150 kcal automatically**, for every goal, never above TDEE on a cut. A stalled cut (> −0.25 %/week for 3 checks) **offers** −100, only inside every floor and the 500 / 20 % cap, and never at BMI < 18.5. Muscle: gaining > 0.5 %/week (0.25 % advanced) twice trims 100; < 0.1 %/week for 3 checks offers +100 within a 20 % surplus.
- At most one step every 14 days, each ≤ 150 kcal, ±15 % of TDEE in total (also enforced when the stored steps are applied). Each step is stored with its reason (`adjustments`) and shows in the trace.

#### Safety gates (`dietGate`, R2 §10 order)

The first matching gate names the **mode**: `unwell` (locked or unwell) → `doctor_guided` → `pregnancy` (pregnant or breastfeeding) → `youth` (13–17) → `maintenance` (clearance advised, not given) → `senior` (65+) → `full`. Every applicable restriction still applies (a pregnant 17-year-old gets both). The gate returns what is allowed (calorie target, deficit, surplus, protein target, water, fasting tips, supplements, trend, suggestions; goal weight and projections are always false) and what may be shown (`show.kcal` only in "full" and never for youth or pregnancy; protein as grams, servings or not at all).

Each of the 12 rules has its own test block in `safety.test.ts`. A mutation pass removed each rule in turn (plus the unwell and clearance gates, 16 mutations in all) and the tests failed every time:

1. Floors (`applyFloors`, plus property tests over random adults: never below the sex floor, BMR or 800; a cut never over 500 or 20 %).
2. Underweight: no deficit at BMI < 18.5; never a goal weight.
3. Under 18: no calorie number, no deficit (fat loss maps to general), protein as servings, no supplements, no fasting tips, no trend.
4. Pregnancy and breastfeeding: no calorie or protein target; the ICMR additions as information (+350 kcal and +9.5–22 g; +600/+520 kcal and +16.9/+13.2 g).
5. 65+: a cut only at BMI ≥ 27.5, ≤ 10 % and ≤ 300 kcal; protein 1.2–1.5; surplus ≤ 5 %; the add-food guard at 0.5 %/week.
6. Doctor-guided: no targets, no water target, no fasting tips, no suggestions; only the flag exists (the profile has no field for the answers).
7. Calories are opt-in: default `protein_only`; `no_numbers` hides protein grams too. Display never changes what is computed.
8. No judging: `copyIssues()` catches "over", "cheat", "guilt", "junk", "burn it off", "streak", "goal weight"…; losing > 1 %/week adds food (`addFoodForFastLoss`).
9. Low-intake check-in (`lowIntakeCheckIn`): asks when logged energy is under the floor on ≥ 5 of the last 7 days (set-aside days and days of unknown energy don't count), or on fast loss while cutting, or on loss > 0.5 %/week while not cutting. At most once every 14 days. Teens are checked against the adult floor internally; weight triggers never apply to them or in pregnancy. The help: Tele-MANAS 14416 (and 1-800-891-4416), 112, a one-tap switch to no numbers, no questionnaire.
10. Fasting (`fastingCautions`): pregnant, breastfeeding, under-18, doctor-guided or clearance-advised people get "ask your doctor first"; nirjala, roza, Karva Chauth and Jain upvas get the waterless card; doctor-guided people also get the < 70 / > 300 mg/dL break-the-fast thresholds as information.
11. Supplements (`supplementInfo`): adults only, never in pregnancy, breastfeeding or doctor-guided mode; whey "a convenience", creatine up to **3 g/day** (FSSAI Schedule VI); no brands.
12. No regulated claims: `copyIssues()` catches dietitian/nutritionist titles, cure/treat, disease names, "height badhao" and "X kg in Y days". Safety copy that sends someone to a doctor passes `allowConditions`.

#### Parsing and search (R3 §3.3d)

- **Parse.** Separators: `,` `+` `&` `aur` `and` `with` `ke saath`. Number words ek…das, aadha/half, dedh, dhai, sawa, paune, quarter, full; modifiers "sawa do" 2¼, "paune do" 1¾, "saade teen" 3½; "ek-do" and "do teen" read as ranges (1.5, 2.5); digits, fractions, ½, "200g". A number starts a new item; a unit word sets its unit; a bare number at the end names nothing; a number word at the end is a name ("ek katori dhai" is dahi). Unit words have synonyms and forgive one typo in words of 5+ letters and a plural "s". "do roti" is two rotis.
- **Resolve.** A name with no confident match is split at its longest confident prefix: "rajma chawal" stays the combo when it exists; "dal chawal" becomes two; "dal sabzi" becomes dal plus a "sabzi?" that the sheet asks about.
- **Units to grams.** The food's own portion for the unit, scaled to the person's katori (÷ 200 ml) and roti (÷ 30 g atta); otherwise NIN volumes (katori 200, glass 250, cup 200, tbsp 15, tsp 5 ml; bowl 360 = NIN's big katori [C]) at 1 g/ml; otherwise the default portion, flagged `assumed`.
- **Search.** Each name and alias gets a strict key (ph→f, w→v, z→j, q→k, ck→k, ee→i, oo→u, aa→a, final ay/ey→e, doubled letters collapsed, trailing vowel dropped) and a loose key (aspiration and h dropped, e→i, o→u, y→i). Tiers: exact alias → same strict key → prefix (whole or word) → Damerau (OSA) distance ≤ 1 up to 5 letters, ≤ 2 beyond (a word inside a longer name one step behind) → loose key. Within a tier: vrat foods first on a vrat day, foods that fit the pattern first (others are still found), the person's frequency, distance, shorter name. The distance is early-exit and allocation-free.
- **Speed.** Over 3,089 keys (500 foods × 6 aliases, the size R3 plans for), a keystroke takes **0.44 ms** on the development Mac, so about 2.6 ms at a 6× CPU slowdown, inside R3's 4 ms budget. A unit test measures it every run (and fails over 15 ms, generous for loaded machines). K3 should confirm on a throttled Playwright run once the screen exists.
- **Learning spellings.** When the person picks a food that a query didn't match confidently, `shouldLearn` says so and `learnSpelling` stores `{text, foodRef}` in the diet profile (on the device, newest last, at most 200). Learned spellings become exact aliases in that person's index.

#### Predictions, suggestions, day types

- **Predict.** A meal is the set of foods logged in one slot on one day. Each meal in the same slot in the last 28 days scores 0.9^(days ago), ×1.5 on the same weekday (R3 §3.3a). Top 3, from the most recent portions. Reasons: "Pichhle 4 Mangalwar dopahar mein yahi" (the same weekday every week going back, ≥ 2) or "Pichhle 14 din mein 6 baar, dopahar mein". Fasting days predict only fasting days and vice versa. Ghost and vague logs are left out.
- **Kal jaisa** copies yesterday's slot or day. **Templates** are suggested when a 2+ food meal recurs 3 times in 14 days, unless already saved or waved away.
- **Suggest.** Own foods from the last 30 days first (at their usual portion), then budget staples (dal, dahi, chana, soya, anda, moongphali, doodh, rajma, chole, then paneer, makhana, chicken), filtered by pattern tag and day type, ≥ 3 g protein a portion. Up to 3 options; a lead short of the gap takes the partner that lands closest. Phrased "Ek katori Dahi = ≈ 6 g protein"; servings only for youth. None in doctor-guided, pregnancy or unwell modes, in no-numbers mode, on nirjala, sick, travel, shaadi and untracked days, before 16:00 unless asked; on vrat and roza only when asked, and only vrat foods on vrat. A supplement appears only if the person logged it and the supplement gate allows it.
- **Day types.** normal / vrat / roza / nirjala / sick / travel / shaadi / untracked ("aaj nahi gina"), with an optional neutral tradition (navratri, ekadashi, jain_upvas, karva_chauth, other). Normal is the absence of a row: a day is never inferred from what was eaten. Only normal days count in averages, the low-intake check-in and trend calibration; `averageOf` reports set-aside days by kind so the weekly report can count them neutrally. Roza uses Sehri / Iftar / Raat slots; nirjala never mentions water; travel and shaadi default to vague logging. Presets: Navratri 9 days, Ramadan 30, Paryushan 8 or 10. No streak, no "missed", no make-up logic.

### Storage: Dexie version 3

```ts
db.version(3).stores({
  dietProfile: 'id', // one row, 'me'
  foodLogs: 'id, day, foodRef', // a day's logs; frequency by food
  recipes: 'id',
  customFoods: 'id',
  dayTypes: 'day',
  water: 'day', // glasses per day; no row = 0
})
```

- **Adds tables only.** No upgrader, no gym row changes shape, so ADR-003's old-tab rule (read old shapes) has nothing new to cover. A real v2 database (built by the app's own functions, then copied into the exact v1 + v2 schema, including an old-tab v1-shaped pause row) upgrades with every gym row byte-identical; a v1 database goes straight to v3; an open v2 tab hears `versionchange` and does not block the upgrade (the app's existing `reloadOnUpgrade` then reloads it when no workout or onboarding is running, ADR-016); and an old v2 tab that reopens the upgraded database can still write gym rows. All four are tested (`src/db/diet.test.ts`).
- **Logs snapshot their nutrients**: per 100 g at the tadka level used, the entry's totals, the low/high oil totals, and the source. A data update never rewrites history (tested). A "Sirf protein" log knows protein and marks energy unknown (`proteinOnly`), so a day with one is not counted as low energy. A vague log adds no numbers but counts as logged. A ghost ("Plan karo") is `planned: true` and counts only once confirmed.
- **Templates and learned spellings** live in the diet profile row (small, per person). The diet profile also holds the numbers mode, pattern, activity, breastfeeding, the doctor-guided flag and `screenedAt` (never the answers), katori ml, roti atta, water on, tadka level, trend opt-in and its adjustments, a custom (doctor's) target, the check-in's last ask and a "break lo" pause.
- **Repo** (`src/db/dietRepo.ts`, loaded only with Khana): the diet profile; log / log several in one transaction / edit / delete with undo / a day's logs / logs between days / recent and frequent foods; recipes; custom foods; day types (normal deletes the row; presets in one write); water; learned spellings; and "delete my diet data" (diet tables only). Every write is clamped to the import schema's limits and names are cleaned (ADR-024). "Delete all data" deletes the whole database, so diet goes too (tested).

### Backups

- **Format 3.** Exports always carry `data.diet = { profile, foodLogs, recipes, customFoods, dayTypes, water }`. The import schema validates it in the existing strict style (exact enums, ranges, string caps, unknown keys rejected, a custom target never below 800 kcal) and checks duplicates and that a recipe's food is itself.
- **Old backups import unchanged.** `migrate` takes format 1 → 2 → 3; format 2 → 3 changes only the number, and `diet` is optional. An old backup restores the gym exactly (tested). If it is a backup of this same history (its first finished workout matches the phone's), the diet on the phone is kept: a file made before Khana knows nothing of those meals, and restoring it must not wipe them. Another history's backup replaces everything, diet included (owner decision, v3). A newer app's backup is refused as `future_version` instead of failing on an unknown key.

### Bundle

The diet engine and repo are only reachable from lazy code (backup and import already load lazily from More). The initial download grows only by the v3 schema declaration: **+76 bytes gzip** (158,852 → 158,928 B; the budget reads 155.2 / 160 KB).

**Deliberately not done.**

- No UI, no food data, no copy bank lines (K3, K1, K4).
- No per-food DIAAS multiplier (R2 §2.5): the vegan +0.2 g/kg is the only quality adjustment.
- No micronutrient numbers; no sodium; no water target beyond the optional 8-glass counter.
- No goal weight, projections, "X kg by date", streaks or the 7700 kcal/kg rule anywhere.
- Non-veg opt-out chips (beef, pork, halal, jhatka), Jain strictness toggles (kandmool, sprouts, sunset), "foods okay for my vrat", editable slot times and per-food katori-size memory are left to K3 with the diet profile as their home; the food contract has no tags for the first two.
- No screening questionnaire, no automatic logging, no ML: predictions and suggestions are deterministic.

**Where this differs from R2, and why.**

- **Floors apply to every goal**, not only fat loss: a very small person's maintenance below the sex floor is raised to it. The brief says "targets are never below…" without a goal qualifier.
- **BMR floor** is rounded up to the next 50, so a rounded target can never sit a few kcal under BMR.
- **Teens**: reference weight is the actual weight (adult BMI cut-offs aren't valid for growing bodies, and the brief bans BMI for them); the band is 1.0–1.4 g/kg [C], since R2 gives none.
- **Pregnancy**: no protein target either. R2 §2.2 makes the protein additions information only.
- **Custom targets** are honoured for adults in any mode (they are a doctor's numbers), still ≥ 800 kcal, and ignored for under-18s. Clearing the doctor-guided flag when one is entered is the UI's step (R2 §7.5).
- **The add-food step** (+150 on > 1 %/week loss twice) applies to every goal, not only fat loss, as R2 §7.4 rule 5 states it generally; on a cut it never passes TDEE.
- **The muscle trim** (−100 on fast gain) is automatic; R2 §1.6 leaves "→ −100 kcal" unqualified.
- **Unintended loss** (> 0.5 %/week while not cutting) triggers the check-in on one check, as R2 §7.4 states it; fast loss on a cut needs two.
- **Days of unknown energy** (a protein-only or vague log) don't count toward the low-intake check-in. R2 doesn't say; counting them would trigger on missing data.
- **Suggestions on vrat and roza** appear only when asked (R3 §3.6), using vrat foods, rather than unprompted.
- **Roza slot hours** (Sehri 02:00–11:00, Iftar 11:00–21:00, Raat otherwise) are [C].
- **Cup = 200 ml** (NIN's cup/katori), not a 150 ml chai cup; R3 forbids the 240 ml US cup.
- **"panner"** is one edit from "panir" under R3's own strict-key rules, not identical as R3's example says; it is found at the typo tier either way.
- **A `water` table** was added to the brief's five, so the optional counter needs no Dexie v4 later.
