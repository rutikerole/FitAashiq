# FitAashiq v3 — "Khana" (diet) brief

> **"Muscles ka rasta pet se hokar jaata hai."**

The owner asked for "the best diet feature ever". This brief turns three research reports into decisions. Read the reports too; they are the evidence behind every rule here:

- `R1-data.md` — food data and licensing.
- `R2-science.md` — energy, protein and the safety rules.
- `R3-ux.md` — what people love and hate, the feature set, flows and wireframes.

They are in `docs/research/` (`diet-R1-data.md`, `diet-R2-science.md`, `diet-R3-ux.md`).

Everything in `docs/V2_BRIEF.md` still binds:

- offline, private, no network at runtime;
- code-drawn media only;
- reduced motion, contrast, 44 px targets, the strict CSP;
- deterministic and explainable;
- tests that fail without the fix;
- no stubs or TODOs.

**This brief changes one v2 rule: Khana adds Dexie version 3** (planned in ADR-019), with migrations and backups done properly.

## Product decisions (settled)

1. **Opt-in.** Khana is off until the person turns it on, from More or from a Home invite. Turned on, it adds a **centre "Khana" tab**, a 72 px Home row, a Summary row after workouts, and a Khana section in More. Turned off, all four disappear. The data stays until it is deleted.
2. **Protein first.** The hero is **"Pyaar ka Dabba"**, a steel tiffin drawn in code that fills with protein. It shows a **target band**, never "more is better".
   - Number levels: **none** / **protein only** (the default) / **full** (calories, protein, carbs, fat, fibre).
   - Calories are opt-in. Nothing ever turns red, and nothing is ever "over".
3. **Logging speed beats precision.** How often people log predicts success; how long each entry takes does not (R3).
   - The day screen opens on **predicted meals from the person's own history**, e.g. "Rajma chawal + dahi? Haan". Each prediction explains itself.
   - "Kal jaisa" (same as yesterday).
   - Meal templates.
   - **Hinglish search and parse**: "do roti dedh katori dal" becomes three entries. Misspellings are forgiven ("amlet", "panner"). The alias table is curated, and the app learns the person's own spellings on the device.
4. **Household units, calibrated once.**
   - Visual pickers for katori, roti, glass, piece, handful and spoon.
   - Standards: katori 200 ml (ICMR-NIN); roti by atta weight 20/30/40 g; glass 250 ml.
   - A one-time **"Meri katori, meri roti"** step sets the person's own sizes.
   - Grams are always available, marked **kaccha** (raw) or **paka** (cooked).
5. **Honest numbers.**
   - Every value shows "≈". Energy is rounded to 10 kcal and protein to 1 g.
   - Dishes with oil show an **oil range** ("≈150 kcal · tel ke hisaab se 120–190"), and the person can set their own tadka level.
   - Each food carries its source: **Lab data** (USDA or CoFID), **Ghar ka andaaza** (our recipe), **Packet se** (the user's label entry) or **Proxy**.
   - A **"Kyun approx?"** sheet explains the method.
   - No micronutrient milligrams. Calcium counts as dairy servings.
6. **Ghar ki Rasoi (recipes).** "Mummy ki dal" is built once from ingredients, with a tadka level and thin/thick consistency. After that it is logged by the katori. A shared-pot mode means the whole pot was made and you ate a katori.
7. **The thali builder.** Tap usual items onto a steel thali drawn in code, and the katoris fill. Repeating yesterday's thali takes two taps.
8. **Day types.**
   - Normal, **vrat**, **roza** (Sehri and Iftar slots), **nirjala**, sick, travel, **shaadi mein hoon**, **aaj nahi gina**.
   - Never "missed", never inferred, left out of averages, and no "make up for it" logic. There is **no diet streak**.
9. **Gap-closing suggestions.**
   - Built only from the person's own foods first, then from staples that fit their pattern: veg / egg / non-veg / vegan / Jain / vrat.
   - Budget-friendly (dal-roti, dahi, chana, soya, paneer, eggs).
   - "Ek katori dahi = ≈ 6 g protein."
10. **The gym bridge.**
    - A post-workout row on the Summary.
    - Muscle letters that sometimes thank you for the rajma.
    - Leg-day lines.
    - **Food earns no Rishta points.** Diet must not gamify eating.
11. **Delight that never judges.**
    - **"Hafte ka Menu"**, a dhaba-chalkboard weekly report.
    - Nameless share cards, plus the **"Shukriya" card**, a thank-you to whoever cooked, made for the family WhatsApp group.
    - **Marammat**: after a workout, each protein log stitches a gold thread across the trained muscles. It is symbolic and says so.
    - **Festival thali**: the thali dresses for Diwali, Navratri, Eid and Holi. A synthesised steel "ting" sounds when items land, if sound is on.
    - Badges reward variety and showing up, never amounts eaten.
12. **Not built** (R3 §"do not build"):
    - photo AI or cloud barcode;
    - voice input (Chrome's speech recognition uploads audio);
    - calorie budgets as the hero;
    - fasting timers;
    - good/bad food grades;
    - diet streaks;
    - social feeds;
    - meal plans;
    - any supplement content for under-18s.

## Science and safety (from R2; the numbers are final unless R2 says re-verify)

**Energy**

- BMR uses Mifflin–St Jeor:
  - men: `10W + 6.25H − 5A + 5`;
  - women: `… − 161`;
  - unspecified: `… − 78`.
- PAL is `base + 0.025 × weekly training hours`, with a base of 1.40 / 1.55 / 1.75 (sitting / on feet / physical work), capped at 2.0. This needs a new **daily activity** question in Khana setup.
- Maintenance is `BMR × PAL`, rounded to 50.
- **Fat loss:**
  - The cut depends on Asian-cutoff BMI: −10% below 23, −15% for 23–27.4, −20% at 27.5 and above.
  - The cut is never more than 500 kcal.
- **Gain:** +10% (+5% for advanced lifters), capped at +400.
- Everything else is maintenance.
- **Trend adjustment:** after 3 weeks of opt-in weigh-ins, at most ±150 kcal every 2 weeks and at most ±15% in total.

**Protein** is in g/kg of reference weight, `min(weight, 25 × height²)`, rounded to 5 g:

- general 1.2;
- strength or muscle 1.6;
- recomp or fat loss 1.8;
- vegan +0.2;
- 65+ 1.2–1.5;
- teens 1.2, from food only.

It is capped at 2.2 g/kg and 35% of energy. Per meal: the total over 4 meals, phrased as "20–40 g a meal".

**Carbs, fat and fibre** are hidden unless the person chooses "full". Then: fat 25% of energy (at least 20 g), carbs the rest (at least 130 g), fibre 15 g per 1000 kcal.

**Water** is an optional counter, 8 glasses by default. It is hidden in doctor-guided mode.

**Non-negotiable safety rules** (R2 §12; each gets a test):

1. **Floors.** Targets are never below 1200 kcal (women) or 1500 kcal (men and unspecified), never below BMR, and never below 800 in any mode.
2. **Underweight.** No deficit at BMI < 18.5. No goal weight below that, ever.
3. **Under 18.** No calorie numbers, no deficit, no weight goal or BMI, no projections, no supplement content. Protein is shown as servings.
4. **Pregnancy and breastfeeding** (a new flag). No deficit and no calorie target; ICMR's extra energy is shown as information only.
5. **65+.** A cut only if BMI ≥ 27.5, at most 10% and 300 kcal; protein 1.2–1.5.
6. **Doctor-guided mode.** A 4-question diet screen covers diabetes or glucose medicine, kidney disease, other doctor-advised diets, and allergies. Any yes means no targets and no fasting tips. Only the flag is stored, never the answers, as in v1.
7. **Calories are opt-in.** Protein only is the default; a no-numbers mode is offered.
8. **No judging.** No red, no "over", no praise for eating less, no diet streak, no goal weight, no projections. Losing more than 1% of body weight a week makes the app suggest more food.
9. **Low-intake check-in.** It is a question, not a warning, at most every 14 days. If the person confirms, offer a one-tap no-numbers switch, **Tele-MANAS 14416**, and **112**. No screening questionnaires.
10. **Fasting days are the person's choice.** Pregnant users, under-18s, doctor-guided users and anyone with clearance advised get "ask your doctor before fasting".
11. **Supplements, adults only.** Whey is "a convenience". Creatine is "up to 3 g a day" (the FSSAI adult cap). No brands. No disease claims.
12. **No regulated claims.** Never "dietitian" or "nutritionist". No treatment claims (obesity, diabetes, BP, heart disease, height). No before/after images and no "X kg in Y days".

## Food data (from R1; legally clean)

- **Ingredients (about 150–200):** USDA FoodData Central first (SR Legacy, Foundation, FNDDS). It is CC0; FoodData Central is credited. Always use the **unenriched** and **no added vitamin D** rows.
- **Indian gaps:** UK **CoFID 2021** (OGL v3.0, with attribution) fills split dals, chapati flour, analysed paneer (26 g protein / 100 g) and ghee. **Exclude** CoFID rows that cite NIN.
- **Never used:** IFCT 2017, INDB 2024, FAO/INFOODS. Open Food Facts is not used in v3.
- **Dishes (target ≥ 250 for v3, aiming at 400):** recipes **written by us**, never copied from cookbooks, INDB or blogs.
  - Raw ingredient weights.
  - Oil or ghee as its own line, at low / normal / high.
  - Salt as its own line.
  - Cooked yield from USDA's raw/cooked water data (rice ×2.80, chickpeas ×2.32, moong ×3.33…).
  - Portions in household units.
  - A short comment on how the recipe was formed.
- **Pipeline:** `scripts/food/` is a **developer-run** build script. It reads the downloaded USDA and CoFID files from a scratch folder; their raw data is never committed. It writes generated JSON into `src/modules/diet/data/`, and records each source id in the JSON.
- **Notices:** `public/licenses/food-data-notices.txt` uses R1's exact attribution text. The notices test is extended, and the in-app "Data sources" screen links it.
- **Size:** the food data is a **lazy chunk**, loaded only inside Khana. Initial JS has about 5 KB of headroom, and Khana must cost initial JS almost nothing.

## Shared contracts (K1 and K2 build against these; change them only by agreement in the ADR)

```ts
// src/core/diet/types.ts
export interface Nutrients {
  kcal: number
  protein: number
  carbs: number
  fat: number
  fibre: number
} // per 100 g AS EATEN
export type FoodSource = 'usda' | 'cofid' | 'ghar' | 'packet' | 'proxy'
export type DietTag = 'veg' | 'egg' | 'nonveg' | 'vegan' | 'jain' | 'vrat'
export type PortionUnit =
  | 'katori'
  | 'roti'
  | 'piece'
  | 'glass'
  | 'cup'
  | 'tbsp'
  | 'tsp'
  | 'handful'
  | 'plate'
  | 'slice'
  | 'scoop'
  | 'bowl'
  | 'g'
  | 'ml'
export interface Portion {
  unit: PortionUnit
  grams: number
  label: string
} // label in Hinglish, e.g. "1 katori (200 ml)"
export interface FoodItem {
  id: string // stable slug, e.g. 'dal-toor-tadka'
  name: string // display, e.g. 'Toor dal (tadka)'
  aliases: string[] // search: Hinglish, Hindi in Latin script, common misspellings
  kind: 'ingredient' | 'dish'
  state: 'raw' | 'cooked'
  tags: DietTag[] // diet patterns it fits (a food is 'jain' only if it has no root veg, onion or garlic)
  per100: Nutrients // at the 'normal' oil level for dishes
  oil?: { low: Nutrients; high: Nutrients } // per 100 g at the low and high tadka levels
  portions: Portion[] // first = default
  source: FoodSource
  refs: string[] // FDC ids / CoFID codes / our recipe id
}
```

- **Logs snapshot their nutrients** at log time (the grams and the Nutrients used), so a later data update never rewrites history.
- **Dexie v3 tables** (K2 owns the exact schema):
  - `dietProfile` — one row: enabled, numbers mode, pattern, activity, breastfeeding, doctor-guided flag, screenedAt, katori ml, roti atta g, water on.
  - `foodLogs` — id, day, slot, food ref, qty, unit, grams, snapshot, at.
  - `recipes` — the user's own.
  - `customFoods` — "Packet se".
  - `dayTypes` — keyed by day.
- Backups get a `diet` section. **Old backups (no diet section) import unchanged.** Import replaces diet data the same way it replaces gym data, and a migration test covers v2 → v3 with real v2 data.

## Workstreams and file ownership

**Phase A — now, in parallel (pure, no UI):**

- **K1 Data.** Owns:
  - `scripts/food/*`;
  - `src/modules/diet/data/*`;
  - `src/core/diet/compose.ts` (recipe → per-100 g and oil range: yields, raw/cooked);
  - `public/licenses/food-data-notices.txt`;
  - the notices test changes;
  - their tests.

  Delivers the ingredients, at least 250 dishes, the alias table and the portions.

- **K2 Engine and storage.** Owns:
  - `src/core/diet/{targets,safety,parse,search,predict,suggest,daytypes}.ts` and their tests;
  - `src/db/*` changes (Dexie v3, the diet repo functions, the backup and import diet section, migration tests);
  - `src/core/diet/types.ts`, created exactly as above.
  - It uses a small hand-written fixture food list; K1's data plugs in later.
- **W6 "Saal bhar ka ishq".** A Wrapped-style 6-card year in review: swipe, export each card through the card pipeline, entered from Progress and Yaadein.
- **W7 Purana Tu vs Naya Tu duel card.** The same workout a year ago vs today, from ExerciseDetail and Summary.

**Phase B — after A merges:**

- **K3 Khana UI:**
  - setup;
  - day screen and Dabba;
  - log sheet with search, parse and pickers;
  - thali builder;
  - recipe builder;
  - day types;
  - weekly report and cards;
  - the "Kyun approx?" and data-sources screens.
- **K4 Integration:**
  - the opt-in tab;
  - the Home row;
  - the Summary row;
  - letters;
  - More settings;
  - flipping the registry;
  - Marammat;
  - the festival thali.

Then verification passes until two are consecutively clean, then ship v3.

**ADRs:** K1 = ADR-032 (food data), K2 = ADR-033 (diet engine and storage), W6 = ADR-034, W7 = ADR-035, K3/K4 = ADR-036. Phase A agents put pending ADRs in `docs/adr-pending/` (the integrator merges them). Do not edit `OVERNIGHT_LOG.md`.

## For the owner, not blocking the build

- A lawyer's read of R2 §12 (five questions) and R1's three points before the **public** diet launch.
- A kitchen weighing session for about 20 staples, about 10 common ladles, and a dietitian review of the top 100 dishes, to tighten accuracy.
