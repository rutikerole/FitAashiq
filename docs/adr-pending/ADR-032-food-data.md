## ADR-032 — Khana's food data: sources, licences, method and honesty

**Status:** accepted (pending the integrator's merge into `docs/DECISIONS.md`). **Workstream:** K1 "Khana data", v3.

### Context

Khana needs Indian foods with protein, energy, carbs, fat and fibre, in household units, offline, with every number traceable (V2_BRIEF). R1 (`docs/research/diet-R1-data.md`) found no openly licensed Indian dish dataset: IFCT 2017 and the ICMR-NIN guidelines forbid electronic reuse without written permission, INDB 2024 has no licence, is built on IFCT and copies textbook recipes, and FAO/INFOODS is non-commercial. So the data is **built by us** from public-domain and open-licence ingredient tables plus **recipes we wrote ourselves**.

### Decision

**1. Sources (all downloaded 2026-12-03, ≈08:18–08:21 UTC, into the session scratchpad; never committed).**

| Dataset                                    | Exact URL                                                                                                                                                            | Licence                                                                                                                               | Used for                                                                                                                  |
| ------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| USDA FDC SR Legacy, April 2018 (CSV)       | `https://fdc.nal.usda.gov/fdc-datasets/FoodData_Central_sr_legacy_food_csv_2018-04.zip` (sha256 `b8081729…`)                                                         | CC0 1.0 (verified on fdc.nal.usda.gov today: "published under CC0 1.0 Universal")                                                     | Most ingredients, their household measures, and every yield pair                                                          |
| USDA FDC Foundation Foods, Oct 2026 (JSON) | `https://fdc.nal.usda.gov/fdc-datasets/FoodData_Central_foundation_food_json_2026-10-29.zip` (sha256 `dd414cc9…`)                                                    | CC0 1.0                                                                                                                               | Egg (whole, white, yolk), Greek yogurt                                                                                    |
| USDA FDC FNDDS 2021–2023, Oct 2024 (JSON)  | `https://fdc.nal.usda.gov/fdc-datasets/FoodData_Central_survey_food_json_2024-10-31.zip` (sha256 `dfb06ae7…`)                                                        | CC0 1.0                                                                                                                               | Textured vegetable protein (soya chunks) only                                                                             |
| UK CoFID 2021 (McCance & Widdowson)        | `https://assets.publishing.service.gov.uk/media/60538b91e90e07527df82ae4/McCance_Widdowsons_Composition_of_Foods_Integrated_Dataset_2021..xlsx` (sha256 `436e9445…`) | OGL v3.0 (verified on gov.uk today: "All content is available under the Open Government Licence v3.0, except where otherwise stated") | Split dals (toor, moong, urad, chana), chapati flour, paneer, ghee, vanaspati, fenugreek leaves, tinda, Bombay mix, papad |

The Foundation **CSV** zip of 2026-10-29 (also downloaded) lacks `food.csv` and `food_nutrient.csv`, so the build reads the Foundation **JSON** of the same release. **Never used:** IFCT 2017, INDB 2024, FAO/INFOODS, Open Food Facts, ICMR-NIN tables. ICMR-NIN's DGI 2024 is cited only for the _fact_ that a katori is 200 ml (R1 §5.2).

**2. Pipeline (`scripts/food/`, developer-run).** `node scripts/food/build.ts <scratch folder>` reads the zips and the xlsx in place (a 100-line ZIP/XLSX reader on Node's zlib, so no new dependency), and writes into `src/modules/diet/data/`:

- `ingredients.json`: 178 `FoodItem`s from `scripts/food/ingredients.ts`. Each spec names its row (`sr:` / `ff:` / `fn:` / `cofid:`) **and the source's exact description**; the build fails if the description differs, so an id cannot drift to another food. Values are taken as published (kcal, protein, fat, fibre); USDA "carbohydrate by difference" has fibre removed so `carbs` is available carbohydrate everywhere (CoFID already publishes it that way). Household measures come from USDA's own portion table where it has one (a katori is 200 ml × the food's g/ml from its "1 cup").
- `provenance.json`: per ingredient, the source row, its description, which energy value was used, water, CoFID's "Main data references", any imputation and any proxy reason. Not shipped to the phone.
- `yields.json`: the raw/cooked pair behind each yield factor and its solids-balance value.
- `foods.json`: ingredients + 5 composed staples (toned/double-toned/full-cream milk, khoya, ghar ka dahi) + 315 dishes, as `FoodItem[]`. **This is the file the app lazy-loads.**

`node scripts/food/build.ts --dishes` recomposes `foods.json` from the committed `ingredients.json` after a recipe edit, without the source files. Output is formatted with the repo's Prettier config.

**3. Recipes (`src/modules/diet/data/recipes-*.ts`, shorthand in `recipe-kit.ts`).** All 320 are **our own**, written for this app: raw grams for one batch, the oil/ghee line at kam/normal/zyada, salt, water and steam loss, household portions, and a one-line note on how each was formed. None was transcribed from a cookbook, INDB or a blog. Coverage: North, South, East and West; breakfasts, dals, sabzis, rice, rotis and breads, paneer, egg, chicken, mutton and fish, dairy and drinks, snacks and street food, sweets, vrat foods, Jain variants, protein staples and common thali combos.

**4. `src/core/diet/compose.ts` (pure, tested).** Recipe → cooked weight → per-100 g at normal oil, plus `oil.low` / `oil.high`; household portions; diet tags; `calibrate()` for "Meri katori, meri roti"; `nutrientsFor()` for log snapshots. The method is FNDDS's: energy and macros are conserved through cooking, only water changes, and fat changes are only ever the explicit oil line.

- Cooked weight = Σ(raw g × line yield) + water, × (1 − steam loss), + fat + salt; or a measured batch weight where calculation can't work (boondi ladoo, jalebi). Changing the oil level changes the weight by exactly the oil.
- **Yield factors** (`YIELD`): every one is a solids balance on a USDA or CoFID raw → cooked pair, `(100 − water raw) ÷ (100 − water cooked)`. The build fails if a constant drifts more than 1% from its data, and a test re-checks `yields.json`. Rice ×2.80 (SR 169756 → 169757), brown rice ×2.97, kabuli chana ×2.32, rajma ×2.67, moong ×3.33, lentils ×3.02, urad ×3.24, lobia ×2.94, moth ×2.94, soybean ×2.44 (stands in for soaked soya chunks), pasta/sevai ×2.38, oats ×5.44, daliya ×4.09, millet ×3.19, potato ×0.90, chicken breast ×0.75, chicken ×0.74, goat ×0.76, egg ×0.94, roti ×1.64 (CoFID chapati flour 11-895 → chapati without fat 11-459).
- **Our estimates** (`ESTIMATE`), used only where no pair exists, each named and documented, and a test refuses any other factor: tandoor roti ×1.5, grated paratha filling ×0.85, squeezed mooli ×0.75, boiled squeezed gourd ×0.9, dahi marinade ×0.5, grilled lean fish ×0.8. Steam-loss fractions in recipes are also our estimates.
- **Household units**: katori 200 ml (DGI 2024 fact), chhoti 155 / badi 360 ml; glass 250 ml; chai cup 150 ml; bowl 350 ml; tbsp 15 / tsp 5 ml; roti by atta 20 / 30 / 40 g (Sharma & Chadha 2020: 30 g is the common chapati). Katori densities for dishes are ours: thin dal and curries ≈1.0, gravy sabzi ≈0.9, dry sabzi ≈0.65, cooked rice 0.67 (USDA: 1 cup = 158 g).

**5. Shared contract.** `src/core/diet/types.ts` is exactly the brief's. Two readings the UI and engine need:

- `tags` are the diet patterns a food **fits**: a dal fits `veg`, `egg` and `nonveg` (anyone can eat it), plus `vegan` / `jain` / `vrat` when every ingredient does. So filtering by pattern is `tags.includes(pattern)`, and the FSSAI mark is: `veg` in tags → green; else `egg` → egg; else brown. Ingredient classes: plant (all patterns), root vegetable/onion/garlic/ginger (not Jain), mushroom (not Jain), dairy (not vegan), honey (not vegan, not Jain), egg, meat. A dish's tags are the intersection of its ingredients' (`dishTags`), so Jain and vrat are computed, never typed by hand; a test walks every Jain dish down to its raw ingredients. Vrat follows common North Indian practice (no grains, pulses, onion or garlic; sendha namak for salt; haldi, hing and mustard seed left out).
- `carbs` is available carbohydrate (fibre separate), so energy ≈ 4P + 4C + 9F + 2·fibre.

**6. Honesty rules in the data.**

- Every ingredient keeps its source ids in `refs` (`fdc:<id>` / `cofid:<code>`, plus the donor row of any imputed fibre). Dishes cite `ghar:<recipe id>`.
- `source` is `usda`, `cofid`, `ghar` or `proxy`. 13 ingredients are documented stand-ins, each with a written reason: poha ← parboiled rice, murmura ← raw rice, ragi and samak ← millet, corn flakes ← degermed cornmeal, kala chana ← USDA chickpea, whey ← a generic whey row, pomfret ← pompano, basa ← channel catfish, makhana ← dried lotus seed, jaggery ← brown sugar, papad ← takeaway papadum, garam masala ← curry powder. The milk blends and the dishes built on a proxy are marked proxy too (28 foods in all). Rohu/katla use USDA carp, an analysed carp row, so they are not proxies.
- Energy is stored **as the source publishes it**. Tolerance, tested on every food and both oil levels: within **±15%** of 4P + 4C + 9F + 2·fibre, or **±10 kcal per 100 g** for low-energy foods. The gap is real: USDA uses food-specific Atwater factors and CoFID UK factors (carbohydrate as monosaccharide equivalent, no fibre energy); spices and watery vegetables differ most (coriander seed −14%, lemon −8 kcal).
- No negative values; macros fit in 100 g (this caught two recipes that steamed off more water than they had); portions on every food.

**7. Size.** `foods.json` is 225 KB minified, **≈37 KB gzip**, as one lazy chunk (the lazy budget is 60 KB). Nothing in it is imported by the initial bundle.

**8. The raw rule (cook-first foods).** A raw grain, flour, dal, pulse, raw meat or raw fish is eaten only after cooking, which can triple its weight. So a cook-first ingredient (`cook` in `scripts/food/ingredients.ts`, 44 of them):

- defaults to a small **raw weight in grams**, labelled kaccha: 30 g for dals, pulses and most flours (30 g atta is one roti), 40–50 g for rice, poha, millets, oats, daliya and sevai, 25 g for soya chunks, 100 g for meat and fish;
- keeps a katori or spoon only where people really measure it raw (flours, rice, poha, dals for a recipe), relabelled "1 katori kaccha / sukha (200 ml)"; pieces and handfuls are dropped;
- has kaccha/kacchi in its **name** ("Toor dal (kacchi, sukhi)", "Chawal (kaccha, sukha)");
- never carries the everyday word for the cooked food as an alias. "dal", "chawal", "rice", "rajma", "chana", "chicken", "fish" and the dal names lead to the cooked dishes ("dal-tadka", "chawal-paka", "rajma-curry", "chole", "chicken-curry"); the raw items keep "toor dal kacchi", "raw toor dal", "sukhi toor dal" and similar. "aata"/"atta" resolve to nothing raw (the raw item answers to "atta kaccha", "sukha aata", "chakki atta").

The build refuses a cook-first spec whose name or gram label lacks kaccha or which keeps a piece portion. Tests check that every food a recipe boils to more than its raw weight, and every raw meat, is cook-first; that each default is grams and under 200 kcal; that every name and label says kaccha; that the everyday words resolve only to cooked foods; and that no cook-first alias is shared with another food. The `FoodItem` contract is unchanged (no `rank` field). Not cook-first, by judgement: foods eaten as they are (fruit, milk, dahi, paneer, nuts, sprouts, salad vegetables), raw vegetables (pieces and katoris of the raw vegetable; cooking moves their weight by 10–30%, not 3×), eggs (an egg weighs about the same raw or boiled) and the dry instant-noodle pack (logged per packet, whose energy does not change with the water).

### Pitfalls handled (R1 §6.4)

- **Raw vs cooked**: every food is `raw` or `cooked`; rice, dals and meats exist in both forms with their yield.
- **Oil, the biggest error**: an explicit fat line with a kam/normal/zyada range on 222 foods. Deep-fried food carries oil **absorbed** (≈12–20% of the fried weight), never the kadhai: a samosa is ≈280 kcal, not INDB's 800. A test caps the absorbed-oil line.
- **Dal consistency**: dals are defined by raw dal per katori (≈30 g), with the recipe's own water, not USDA's drained-boil yield.
- **Same name, different dish**: breads are per piece by atta weight; phulka (202 kcal/100 g, matches CoFID's analysed chapati) is separate from ghee roti and paratha.
- **Whole vs split pulses**: CoFID split dals, not USDA whole seeds. CoFID gives no fibre for split toor, moong, urad and chana; USDA split red lentil fibre (a dehulled dal, AOAC) is imputed, recorded in `refs` and provenance, and also removed from USDA carbohydrate when the row is USDA.
- **US fortification**: unenriched and "without added vitamin A and D" rows only (tested on every description). Micronutrients are not carried at all.
- **Paneer**: CoFID's analysed paneer (P 26 g, C 0.9 g), not FNDDS's lactose-keeping calculation.
- **Indian milks**: toned (3.0%), double-toned (1.5%) and full-cream (6.0%) built from USDA milk to the FSSAI fat minimums, marked proxy ("brand label is better").
- **NIN provenance through CoFID**: the build refuses any CoFID row whose references match NIN / Gopalan / "Nutritive Value of Indian" / ICMR / IFCT; a test re-checks provenance and that no generated file names IFCT or INDB.

### Accuracy statement

For a _known_ recipe, calculation from food tables agrees with lab analysis within about ±5% for macronutrients (Chiplonkar & Agte 2007). Our numbers are for _a standard_ home recipe, so a given plate can differ by about **±20%**, mostly from oil, portion size and recipe variation. That is what the app's "≈", the oil range and the "Kyun approx?" sheet must say. Whey is a generic proxy scoop (a 30 g scoop shows ≈23 g protein; labels run 20–27 g).

### What remains for the owner

1. **Kitchen weighing session** (R1 §6.7): about 20 staples (roti at 20/30/40 g atta, cooked rice and dal per katori at three consistencies, poha, paratha, puri and samosa oil absorption) and about 10 steel kadchis. It replaces every `ESTIMATE`, the steam-loss fractions and the katori densities with measured numbers.
2. **Dietitian review** of the top 100 dishes and the portion defaults before the public diet launch.
3. **Lawyer**: R1's three points (IFCT/DGI facts vs reproduction, CoFID's third-party-rights exemption, ODbL if Open Food Facts is ever added).
4. `docs/CREDITS.md` should gain a line pointing at `public/licenses/food-data-notices.txt` (not K1's file), and the in-app "Data sources" screen (K3) links that file.
5. Optional: notifying USDA FDC that the app uses its data is a request, not a requirement, and means contacting an outside party.

### Consequences

- The food list can grow by adding a recipe and running `--dishes`; the staleness test fails until `foods.json` is regenerated.
- Ingredient values change only by re-running the build against newly downloaded sources, and the description check makes any re-keyed row fail loudly.
- Logs snapshot their nutrients (brief), so a later data update never rewrites history.
