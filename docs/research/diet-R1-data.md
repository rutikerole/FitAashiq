# R1. Food data foundation for the FitAashiq diet module

*Research agent R1, 2026-12-03. Not legal advice. **[Lawyer]** marks items an IP lawyer should confirm before launch.*

**Tags**
- **[V]** checked today against the linked source; quoted text is verbatim.
- **[L]** measured locally from the downloaded files (scripts and files are in the session scratchpad, not the repo).
- **[U]** not verified.
- **[C]** our own judgement or design choice.

**Context.** ADR-019 says diet arrives as `modules/diet/` with new Dexie `diet_*` tables and a backup section, and that no speculative diet code ships. Research §G requires the app to stay local-only: no third-party runtime code, `connect-src 'self'`, and nothing leaves the device. A food database therefore has to be a **static, versioned asset in the bundle**, precached by the service worker. No API and no barcode lookups.

---

## 0. Bottom line

| Source | Verdict | Why, in one line |
|---|---|---|
| **USDA FoodData Central** (SR Legacy, Foundation, FNDDS) | **Use.** Primary ingredient source | Public domain, CC0 1.0 worldwide. Good macro coverage of Indian *raw ingredients*. Weak on Indian *dishes* and some Indian forms (split dals, poha, jaggery, real paneer). |
| USDA FDC **Branded** | **Don't use** | US products, 3 GB, irrelevant for India, and full of trademarks. |
| **IFCT 2017** (NIN/ICMR) | **Don't use** without NIN's written permission | Its notice forbids storing or reproducing it "in any electronic format for creating a product without the prior written permission". |
| **INDB 2024** | **Don't use** | The repo has no licence file. Raw-food values come mainly from IFCT. 866 of its 1,014 recipes come from two copyrighted textbooks. We also found data errors. |
| **Open Food Facts** | **Not in v1.** Later, use with conditions | ODbL share-alike applies to the *extracted database file*, not to our code, so it is workable. But India has only ~12k products with nutrition and the data is crowd-sourced and unverified. |
| **UK CoFID 2021** (McCance & Widdowson) | **Use with conditions.** Secondary source for India-specific gaps | Open Government Licence v3.0 allows commercial use with attribution. It has analysed split dals, chapati flour, paneer, ghee and 250+ South Asian items. Exclude the 18 rows that cite NIN's *Nutritive Value of Indian Foods*. |
| **ICMR-NIN Dietary Guidelines 2024** | **Don't embed.** Cite its *facts* (katori volumes) in our docs | Same restrictive notice as IFCT. A katori of 200 ml is a fact we can adopt as our own standard. |
| **FAO/INFOODS** databases | **Don't use** | "All rights reserved"; non-commercial use only on request. |
| **Indian Packaged Foods dataset 2026** (Mendeley, CC BY 4.0) | **Optional, later.** Use with conditions | 852 products under a clean licence. Quality is unverified and labels go stale. |
| **Australian AFCD** | **Don't use** | Its licence is share-alike-based, and it barely covers Indian foods. |
| USDA **Retention Factors R6** and **Food Yields** | **Use** for method | US government works, listed as CC0. |

**Recommended plan [C].** Build about 300–500 Indian foods and dishes ourselves:
- **Ingredients:** about 150–200 raw rows. Take them from USDA SR Legacy first and CoFID second, with a documented proxy where neither fits. Every row keeps its source ID.
- **Recipes:** written by us in raw grams, with oil/ghee and salt as explicit lines.
- **Cooked yields:** from USDA yield data plus our own kitchen weighings.
- **Household portions:** a 200 ml katori, and chapati sizes defined by flour weight.

Compute per serving from raw weights. Show **energy, protein, carbs, fat and fibre** only, all labelled **"≈ / lagbhag"**, with a range driven by the oil level. This plan is legally clean because every number traces to CC0 or OGL data or to our own work. It is scientifically defensible: for cooked Indian foods, calculation from food tables with moisture correction agrees with lab analysis within about ±5% for macronutrients (§6.2). The real error comes from oil, portion and recipe variation, which is what the "approx" UI must own.

---

## 1. USDA FoodData Central (FDC)

### 1.1 Licence [V]

On the FDC home page (https://fdc.nal.usda.gov/) and the API guide (https://fdc.nal.usda.gov/api-guide/), verbatim:

> "USDA FoodData Central data are in the public domain and they are not copyrighted. They are published under CC0 1.0 Universal (CC0 1.0) No permission is needed for their use, but we request that users list FoodData Central as the source of the data, and when possible, notify us of the product that uses the data so we may better track how FDC is being used in the public domain."

> "The suggested citation is: U.S. Department of Agriculture, Agricultural Research Service, Beltsville Human Nutrition Research Center. FoodData Central. [Internet]. [cited (enter date)]. Available from https://fdc.nal.usda.gov/."

The data.gov catalogue entry (https://catalog.data.gov/dataset/fooddata-central) gives the licence as `https://www.usa.gov/publicdomain/label/1.0/`.

**Why CC0 matters for India.** 17 U.S.C. §105(a) says "Copyright protection under this title is not available for any work of the United States Government" (https://www.law.cornell.edu/uscode/text/17/105) [V]. That statute governs only US copyright. CC0 is a worldwide waiver, so redistribution in India is also covered.

**CC0 limitations** (https://creativecommons.org/publicdomain/zero/1.0/legalcode.en) [V]:

> "No trademark or patent rights held by Affirmer are waived, abandoned, surrendered, licensed or otherwise affected by this document."

So: no USDA logo, and no implied endorsement. The SR Legacy documentation adds that a trade name in a food description "is for ease of identification only and does not imply recommendation, endorsement, or approval by … the U.S. Department of Agriculture" [V].

**Obligations.** None legally. Attribution and notifying USDA are *requests*. We should honour the attribution request anyway (§6.7). Notifying USDA would mean contacting an outside party, so that is the owner's call.

### 1.2 Datasets and downloads [V/L]

From https://fdc.nal.usda.gov/download-datasets/ (the page lists relative hrefs; the base is `https://fdc.nal.usda.gov`). I downloaded the three marked **[L]** and parsed them.

| Data type | What it is (FDC data-documentation page, verbatim) | Release | File (zip size) |
|---|---|---|---|
| **Foundation Foods** [L] | "based on analytically derived values"; updated "April and October of each year" | Oct 2026 (CSV v2; "An issue with the CSV download was corrected on 11/19/2026") | `/fdc-datasets/FoodData_Central_foundation_food_csv_2026-10-29.zip` (4.1 MB); JSON `…foundation_food_json_2026-10-29.zip` (681 KB) |
| **SR Legacy** [L] | "Historic data on food components including nutrients derived from analyses, calculations, and published literature"; "Final release April 2018" | Apr 2018 (frozen) | `/fdc-datasets/FoodData_Central_sr_legacy_food_csv_2018-04.zip` (6.7 MB); JSON (12.3 MB) |
| **FNDDS 2021–2023** [L] | "compiled based on values from FDC data types"; updated "Every two years in concert with WWEIA, NHANES release" | Oct 2024 | JSON `/fdc-datasets/FoodData_Central_survey_food_json_2024-10-31.zip` (3.7 MB); CSV (200 MB) |
| Branded | "based on food label information"; updated "Monthly" | Oct 2026 | JSON 187 MB / CSV 432 MB (3 GB unzipped) |
| Full download | All types | Oct 2026 | `/fdc-datasets/FoodData_Central_csv_2026-10-29.zip` (463 MB) |

Formats are CSV and JSON. The page says the Access format was discontinued in October 2021.

**Sizes measured locally [L]:**
- SR Legacy: **7,793** foods.
- Foundation Foods: **498** `foundation_food` records. The file also holds about 101k sample and sub-sample rows.
- FNDDS: **5,432** survey foods. The FNDDS fact sheet matches: "Primary descriptions for 5,432 foods/beverages" and "Weights (g) for 22,046 portions" [V].

### 1.3 Which nutrients are reliable

**How complete each nutrient is.** Share of foods carrying a value, measured from the downloaded files [L]. FDC nutrient IDs are in brackets.

| Nutrient | SR Legacy (7,793) | Foundation (498) | FNDDS (5,432) |
|---|---|---|---|
| Energy kcal [1008] | 100% | 27% (80% have Atwater-general energy [2047]) | 100% |
| Protein [1003] | 100% | 96% | 100% |
| Carbohydrate, by difference [1005] | 100% | 86% | 100% |
| Fat [1004] | 100% | 93% | 100% |
| Fibre, total dietary [1079] | 92.8% | 55.6% | 100% |
| Sugars, total [2000] | 77.1% | 1% (40% carry 1063 "Sugars, Total") | 100% |
| Sodium [1093] | 98.9% | 86.7% | 100% |
| Calcium [1087] | 98.9% | 94.0% | 100% |
| Iron [1089] | 99.0% | 94.0% | 100% |
| Vitamin B12 [1178] | 91.3% | 19.5% | 100% |
| Vitamin D, D2+D3 µg [1114] | 66.5% | 17.7% | 100% |

**What "complete" means.** FNDDS is 100% complete because it imputes. Its documentation says: "Every FNDDS food code, except for human milk, contains a complete nutrient data set for energy and 64 nutrient/food components", and also that the profiles "are not intended to represent specific products" (2021–2023 FNDDS Doc, https://ars.usda.gov/ARSUserFiles/80400530/pdf/fndds/2021_2023_FNDDS_Doc.pdf) [V].

SR Legacy is explicit that a blank is not a zero: "the lack of a value for a particular nutrient in a given food … does not indicate that the value is zero; it means that no value for that nutrient in that food or food product is available in SR" (SR Legacy Doc, https://www.ars.usda.gov/ARSUserFiles/80400525/Data/SR-Legacy/SR-Legacy_Doc.pdf) [V]. Each value carries a source code: "Type of data (e.g., analytical, calculated, imputed, assumed zero)" [V].

**Reliability verdict for an Indian app [C], with the reasons:**

| Nutrient | For raw ingredients | For Indian dishes we compute | Show in v1? |
|---|---|---|---|
| Energy, protein, carbs, fat | High | Good if the recipe and oil are right (§6.2) | **Yes** |
| Fibre | Good, but whole vs dehusked dal matters (§1.4) | Moderate | **Yes** |
| Sugars | Moderate (77%) | Recipe-driven: jaggery and sugar in dal, chai | Later, as "added sugar" from the recipe line |
| Sodium | High for unsalted ingredients | **Low**, because salt is "to taste". USDA has both "with salt" and "without salt" versions of the same food. | No, or an explicit salt line only |
| Calcium, iron | Good in the data | **Low**: iron cookware, poha, and US *enrichment*. Chiplonkar & Agte found food-table estimates of daily **iron intake at 202%** of the lab value. | No |
| B12 | Good (plant foods really are zero) | Fortification varies in India | No, or a "source / not a source" flag at most |
| Vitamin D | 66.5% present; **US milk is vitamin D fortified** | Unreliable; in India vitamin D comes mostly from sunlight. DGI 2024 advises: "Expose yourself to direct sunlight for at least 15 minutes to get sufficient vitamin D". | No |

**US fortification and enrichment trap [L].** Many USDA rows exist in enriched and unenriched pairs. Iron per 100 g differs as follows:

| Food | Enriched | Unenriched |
|---|---|---|
| Long-grain rice, raw | 4.31 mg (fdc 168877) | 0.8 mg (fdc 169756) |
| All-purpose flour | 4.64 mg (fdc 168894) | 1.17 mg (fdc 169761) |

US milk rows are "with added vitamin D". The default Indian equivalents are unenriched and unfortified, and this affects Indian milk, maida and rice. Packaged Indian milk *may* be fortified under the FSSAI Fortification Regulations, and PDS rice may be fortified with iron, folic acid and B12. Neither is universal [U on current coverage]. **Rule: always pick the "unenriched" and "without added vitamin A and D" rows.**

### 1.4 Coverage of Indian staples [L]

How each staple maps to a USDA row; values per 100 g. "SR" = SR Legacy, "FF" = Foundation, "FN" = FNDDS. The CoFID column is the OGL alternative from §5.1.

| Staple | Best USDA row (fdc_id) | Match | Notes / better alternative |
|---|---|---|---|
| Atta (whole-wheat flour) | SR 168893 "Wheat flour, whole-grain": 340 kcal, P 13.2 g, fibre 10.7 g | Good proxy | US hard wheat. CoFID 11-895 "Flour, chapati, brown" (332 kcal, P 10.3 g, AOAC fibre 7.9 g) is closer to Indian chakki atta. |
| Maida | SR 169761 "Wheat flour, white, all-purpose, unenriched" | Good | Avoid the enriched rows. |
| Rice (white; basmati, sona masoori) | SR 169756 raw / 169757 cooked, long-grain unenriched | Good proxy | **No basmati row** in SR, FF or FN. |
| Brown rice | SR 169703; FF 2512380 | Good | |
| Toor/arhar dal | SR 172436 "Pigeon peas (red gram), mature seeds, raw": fibre 15.0 g | **Partial** | That is the *whole* seed; dal is dehulled and split. CoFID 13-104 "Beans, pigeon peas, dahl, dried, raw" (324 kcal, P 21.8 g) is the right form. |
| Chana dal / desi chana | None | **Gap** | USDA chickpea rows (SR 173756, FF 2644282) are kabuli and whole. CoFID 15-641 "Curry, chick pea dhal" exists as a dish. |
| Kabuli chana (chole) | SR 173756 raw / 173757 boiled; FF 2644282 | Good | |
| Besan | SR 174288 "Chickpea flour (besan)": 387 kcal, P 22.4 g | Good | |
| Moong (whole) | SR 174256 "Mung beans, mature seeds, raw" | Good | Moong dal (split): CoFID 13-098 "Beans, mung, dahl, dried, raw" (291 kcal, P 26.8 g). |
| Masoor dal | SR 174284 "Lentils, pink or red, raw": 358 kcal, P 23.9 g | Good | CoFID 13-657 "Lentils, red, split, dried, raw" (PHE 2017 analysis). |
| Urad (whole) | SR 174259 "Mungo beans, mature seeds, raw" | Partial | Urad dal (split): CoFID 13-058 (chilki) / 13-060 (dhuli). |
| Rajma | SR 175193 (all types) / 173742 (California red) | Good | |
| Moth, cowpea (lobia), adzuki | SR 172425; Cowpeas, catjang; adzuki | Good | |
| **Paneer** | FN 2705740 "Cheese, paneer": 299 kcal, P **15.9** g, **C 22.5 g**, vitamin D 5.3 µg | **Bad** | It is a US recipe calculation from "Milk, whole, 3.25% milkfat, with added vitamin D" (97 g) and "Vinegar, distilled" (3 g) [L], so it keeps the lactose and US fortification. CoFID 12-495 "Cheese, Paneer" (LGC analysis 1999): 328 kcal, **P 26.0 g, F 24.5 g, C 0.9 g**. **Use CoFID or the user's packet label.** |
| Curd / dahi | SR 171284 "Yogurt, plain, whole milk"; FF 2259793 | Good proxy | Indian dahi is often made from toned milk; offer a toned variant built by recipe. |
| Milk | SR 172217 "Milk, whole, 3.25% … without added vitamin A and vitamin D"; SR 171280 "Milk, indian buffalo, fluid" (F 6.89 g) | Good | Toned and double-toned milk need our own rows built to the FSSAI fat standard (§6.4). |
| Ghee | SR 171314 "Butter, Clarified butter (ghee)" (900 kcal); FN 2710168 (876 kcal, 1 tbsp = 14 g) | Good | CoFID 17-640 "Ghee, butter" (Leeds 2007 analysis). |
| Mustard oil | SR 172337 "Oil, mustard": 884 kcal; 1 tbsp = 14 g, 1 tsp = 4.5 g | Good | Also groundnut, sesame, coconut, rice bran and sunflower. Foundation oil rows carry no energy. |
| Soya chunks | FN 2707451 "Textured vegetable protein, dry": 366 kcal, P 51.1 g (built from defatted soy flour); SR 174275 "Soy flour, defatted" (P 51.5 g) | Good proxy | Brand labels are the better source. |
| Poha | None. SR "poha" is a groundcherry (173043). | **Gap** | Use a documented proxy (white rice, raw), and say iron is unreliable. |
| Suji / rava | SR 168933 "Semolina, unenriched"; FF 2003588/9 | Good | |
| Jaggery (gur) | None. Closest is SR 168833 "Sugars, brown" (380 kcal). | **Gap** | Proxy for energy only, or a packet label. |
| Millets | SR millet raw 169702; sorghum flour 168943; FF "Millet, whole grain" 2512379 and sorghum rows | Partial | **No ragi (finger millet).** Amaranth is present. |
| Indian vegetables | Okra, bitter gourd ("Balsam-pear"), mustard greens, drumstick leaves (CoFID), amaranth leaves | Mostly good | CoFID has tinda, karela, ridge, snake and bottle gourd. |
| Indian dishes | FN has 32: dal, chicken curry, biryani ×3, chapati/roti, naan, paratha, puri, idli, dosa, sambar, upma, samosa, pakora, palak paneer, channa saag … | **Weak** | US-style recipes. FN "Dal" = lentils + butter oil + salt [L]. FN chapati = "commercially prepared, frozen" (F 9.2 g). |

**Verdict.** **Use** SR Legacy as the main ingredient source, Foundation Foods where it has the exact item (semolina, millets, chickpeas), and FNDDS only for specific rows such as textured vegetable protein. Do **not** take FNDDS "Indian" dish values as-is.

---

## 2. IFCT 2017 (Indian Food Composition Tables, NIN/ICMR)

**Copyright notice** (verbatim, p. ii of the official PDF, https://nin.res.in/ebooks/IFCT2017.pdf, read today) [V]:

> "Copyright © 2017 by National Institute of Nutrition, Indian Council of Medical Research …"
>
> "The use and dissemination of the data in this book is encouraged. This publication can be reproduced for personal use with full acknowledgment of the source. However, no part of this publication can be stored or reproduced in any electronic format for creating a product without the prior written permission of the National Institute of Nutrition, Hyderabad."

> Disclaimer: "NIN makes no warranty of the data and in no event shall be held liable for any incidental or consequential event arising from the use of the data."

Required citation: "Longvah, T., Ananthan, R., Bhaskarachary, K. and Venkaiah, K. (2017). Indian Food Composition Tables 2017, National Institute of Nutrition, Indian Council of Medical Research, Hyderabad, Telangana, India." [V]

**Content** (Preface) [V]: "nutritional information on 151 discrete food components for 528 key foods"; "Except for eggs, all other food component data are for foods in the raw form"; "No data in this book has been borrowed or derived from other data sources". **No newer official edition** was found as of today [U: absence only].

**Can its values be embedded?** **No.** An offline PWA that ships IFCT values in its bundle is exactly "stored … in any electronic format for creating a product".
- Third-party repackagings do not help. `ifct2017/ifct2017.github.io`, `ifct2017/compositions` and `nodef/ifct2017` are tagged **AGPL-3.0** on GitHub [V], and a code licence from a third party cannot grant rights to NIN's data.
- Indian law protects "tables and compilations including computer databases" as literary works (Copyright Act 1957, s.2(o)). How far individual facts are protected is debated after *Eastern Book Co. v. D.B. Modak* (2008) [U, secondary sources only]. **[Lawyer]**

The conservative reading matches the brief: we are not *clearly* allowed.

**Allowed without permission:** citing IFCT in research docs, and the team reading it privately to sanity-check our own derived values. Be careful to keep "checked" separate from "copied" **[Lawyer]**.

**Route if we ever want it:** written permission from NIN. Contacts printed in the book: nin@ap.nic.in, ifct2017@gmail.com. The DGI 2024 gives nin@nic.in. Do not contact anyone without the owner's go-ahead.

---

## 3. Indian Nutrient Databank (INDB, 2024)

**Where it is [V].**
- Paper: Vijayakumar A, Dubasi HB, Awasthi A, Jaacks LM. "Development of an Indian Food Composition Database." *Curr Dev Nutr.* 2024;8(7):103790. doi:10.1016/j.cdnut.2024.103790 (https://pmc.ncbi.nlm.nih.gov/articles/PMC11277795). A corrigendum was published May 2025 [U: content not read].
- The **article** is CC BY: "This is an open access article under the CC BY license (http://creativecommons.org/licenses/by/4.0/)."
- Data statement: "All analysis codes and files are publicly and freely available on GitHub" at https://github.com/lindsayjaacks/Indian-Nutrient-Databank-INDB- (the trailing hyphen is part of the name).

**Licence of the data: none [V].**
- The GitHub API reports `license: null`, and `/repos/…/license` returns 404. The repo holds `INDB.do`, `INDB.xlsx`, `recipes*.xlsx`, `UK_fct.xlsx`, `US_fct.xlsx`, `USDA_nrf.xlsx`, `Units.xlsx`, `recipe_links.xlsx` and `README.md`, with no LICENSE file.
- The article's CC BY covers the article text, not the repository.
- With no licence, default copyright applies, so there is no grant to redistribute.

**It derives from IFCT [V].** The README says the IFCT files "must be requested from the original source". The paper says 528 raw items came from IFCT 2017 and 369 from IFCT 2004. The remainder came from UK CoFID (144) and USDA (54).

**Its recipes come from copyrighted textbooks [V].** README, verbatim:

> "490 recipes from: Khanna K, Gupta S, Seth R et al. The Art & Science of Cooking. Fifth Edition. New Delhi: Elite Publishing, 2007."
>
> "378 recipes from: Raina U, Kashyap S, Narula V et al. Basic Food Preparation: A Complete Manual. Fourth Edition. New Delhi: Orient BlackSwan, 2011."
>
> "148 recipes from websites."

**Contents [L]** (`INDB.xlsx`):
- 1,014 recipes × 82 columns: 39 nutrients per 100 g and the same 39 per serving, plus food code, name, source and serving unit.
- Sources: `asc_manual` 490, `bfp_manual` 376, `open_source_recipes` 148.
- Serving units: "bowl" 269, blank 97, "plate" 72, "piece" 57, and others. The paper notes serving size is missing for pickles and weaning foods [V].
- Stated limitations [V]: no packaged foods; retention factors applied to only 42.62% of ingredients; it "does not account for yield (weight change during cooking)"; no regional variation.

**Data-quality findings [L].**
- **ASC367 "Flattened rice cutlet"** lists **"Oil, sunflower 480 ml"** as an ingredient: the entire deep-frying medium. The result is **702 kcal/100 g and 2,325 kcal per cutlet**. That is physically implausible, and a textbook oil-absorption error.
- **ASC096 "Chapati/Roti"**: 80 g atta + 4 tbsp water + 1 tsp ghee, makes 4. Result: 202 kcal/100 g, 73 kcal each, computed on the uncooked-mass basis.
- **Takeaway:** a calculated database without yield and oil-absorption rules produces errors. Our pipeline must model both (§6.4).

**Verdict: don't use** the data. It has no licence, its values are IFCT-derived and its recipes are textbook-derived. **Do read** the CC BY paper for method, and do learn from its errors.

---

## 4. Open Food Facts (OFF)

### 4.1 Licence text [V]

From https://world.openfoodfacts.org/data:

> "The Open Food Facts database is available under the Open Database License (ODbL). The individual contents of the database are available under the Database Contents License (DbCL). Products images are available under the Creative Commons Attribution ShareAlike licence (CC-BY-SA)."

> "Attribute: You must attribute any public use of the database, or works produced from the database, in the manner specified in the ODbL (e.g. "Contains data from Open Food Facts, available under the Open Database License"). For any redistribution of the database, or works produced from it, you must make clear to others the license of the database and keep intact any notices on the original database."

> "Share-Alike: If you publicly use any adapted version of this database, or works produced from an adapted database, you must also offer that adapted database under the ODbL and share your modifications back."

> "Prominent UI attribution: Clearly attribute Open Food Facts in your app or website UI (for example, on product pages, search screens, and in the "About" or "Settings" sections) with clickable links back to Open Food Facts and the ODbL license."

> "Contribute back (Share-Alike in practice): … if your app allows users to add new products, update nutrition/ingredients, or submit photos, please send those contributions back to Open Food Facts via our API or SDKs."

Terms of use (https://world.openfoodfacts.org/terms-of-use): Open Food Facts "does not guarantee the accuracy of the information and data present on the site and in the database. It can contain errors and must not be used for medical purposes."

### 4.2 ODbL 1.0 clauses that decide it [V]

Source: https://opendatacommons.org/licenses/odbl/1-0/.

- **What a derivative is.** "'Derivative Database' – … This includes, but is not limited to, Extracting or Re-utilising the whole or a Substantial part of the Contents in a new Database." 'Substantial' means "substantial in terms of quantity or quality or a combination of both". A curated Indian subset embedded in our bundle is a **Derivative Database**.
- **Shipping it counts as conveying.** "'Convey' – … Using the Database … in any way that enables a Person to make or receive copies". Shipping the file inside the PWA is a public conveyance.
- **4.2 Notices.** Include "a copy of this License … or its Uniform Resource Identifier (URI) with the Database or Derivative Database, including both in the Database or Derivative Database and in any relevant documentation"; "Keep intact any copyright or Database Right notices".
- **4.3 Produced Works.** Screens that show OFF values need a notice. Example text: "Contains information from DATABASE NAME, which is made available here under the Open Database License (ODbL)."
- **4.4 Share alike.** "Any Derivative Database that You Publicly Use must be only under the terms of: i. This License …"
- **4.5 Limits.**
  - "You are not required to license Collective Databases under this License if You incorporate this Database or a Derivative Database in the collection, but this License still applies to this Database or a Derivative Database as a part of the Collective Database".
  - "Using this Database … to create a Produced Work does not create a Derivative Database".
- **4.6 Access.** Offer recipients "a copy in a machine readable form of: a. The entire Derivative Database; or b. A file containing all of the alterations … free of charge if distributed over the internet."
- **4.7 Technological measures.** No DRM or restrictive terms unless an unrestricted copy is also offered.

### 4.3 Is it practical for a closed-source app? [C, Lawyer]

**Yes, with discipline.** ODbL governs the *database*, not the app code.

1. Keep OFF rows in a **separate file**, e.g. `off-in-subset.json`, never merged with our own dish table. Otherwise our curated data becomes part of the Derivative Database (4.4d). Keeping it separate puts us in the Collective Database case (4.5a).
2. Publish that file openly under ODbL, with the licence URI inside it.
3. Put the attribution on product screens and the About screen, with links. Note that links leave the app (CSP `connect-src` does not affect navigation).
4. Ship no obfuscation of that file.

User-added foods stay on the device. That is not "public use", so share-alike does not reach them. The "contribute back" request cannot be met offline, but it is a *request* ("In the spirit of …"), not a licence term.

### 4.4 Indian coverage [V via the OFF API, 2026-12-03]

| Query | Products |
|---|---|
| Country = India (`countries_tags_en=india`) | **26,523** |
| …with nutrition facts completed | **11,978** (45%) |
| Brand `amul` | 60 (47 with nutrition) |
| Brand `britannia` | 68 (30 with nutrition) |
| Brand `haldiram-s` | 18 |
| Category protein bars | 62 (56 with nutrition) |
| Category paneer | 57 |

Facet counts on search.openfoodfacts.org rank Britannia (302) and Amul (299) as the top India brands, but tag normalisation differs between the two endpoints. Treat brand counts as **60–300**, crowd-sourced and unverified.

**Verdict: not in v1.** Later, **use with conditions** as an optional "packaged foods" pack: a separate ODbL file, UI attribution, a published copy. For v1, packaged foods should come from the user's own label entry ("Packet se add karo"), which needs no licence at all.

---

## 5. Other sources

### 5.1 UK CoFID 2021 (McCance & Widdowson's Composition of Foods Integrated Dataset). Recommended secondary source

- **Licence [V].** The gov.uk page (https://www.gov.uk/government/publications/composition-of-foods-integrated-dataset-cofid) says: "All content is available under the Open Government Licence v3.0, except where otherwise stated" and "© Crown copyright". The user guide reads "© Crown copyright 2021", published March 2021 by PHE.
- **OGL v3.0** (https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/) [V]:

  > "You are free to: copy, publish, distribute and transmit the Information; adapt the Information; exploit the Information commercially and non-commercially for example, by combining it with other Information, or by including it in your own product or application."
  >
  > "You must … acknowledge the source of the Information in your product or application by including or linking to any attribution statement specified by the Information Provider(s) and, where possible, provide a link to this licence; If the Information Provider does not provide a specific attribution statement, you must use the following: Contains public sector information licensed under the Open Government Licence v3.0."

  Exemptions include "third party rights the Information Provider is not authorised to license". Non-endorsement: no "right to use the Information in a way that suggests any official status".
- **Indian coverage [L].** 2,887 foods. A regex for Indian terms hits **253 rows**, including:
  - split dahls: mung, pigeon pea, urad chilki and dhuli, red lentil;
  - "Flour, chapati, brown/white";
  - "Chapatis, made without fat" (202 kcal, water 45.8 g) and "with fat";
  - "Cheese, Paneer";
  - "Ghee, butter" and vegetable ghee;
  - about 100 homemade curries and dahls in Punjabi, Gujarati and Bengali styles;
  - bhajis, pakoras, khichadi, paratha, lassi, halva, gulab jamun;
  - gourds: karela, tinda, bottle, ridge.

  Sources are UK analyses, e.g. "University of Leeds, Nutritional analysis of commonly consumed South Asian foods in the UK, 2007", "LGC, Nutrient analysis of cheese, 1999", "PHE … 2017".
- **Provenance trap [L].** **18 rows** cite NIN's *Nutritive Value of Indian Foods* (Gopalan et al.) in "Main data references". Examples: amla, asafoetida, curry leaves, hilsa, rohu, katla, pomfret, tamarind leaves, green papaya. **Exclude them** with a build-time filter on that column, so no NIN-derived value enters through CoFID. Some other rows cite USDA SR26 or FAO/US East-Asia tables (e.g. ginger, black pepper, longans); those are fine.
- **Caveat.** CoFID's "homemade" South Asian dishes are UK-diaspora recipes. Use them as *validation anchors* for our own recipes rather than as the dish source.
- **Verdict: use with conditions.** Attribution plus OGL link; exclude NIN-derived rows; no endorsement implied. **[Lawyer]** for a one-line confirmation that the 1991/1992 RSC "Supplement" references do not carry third-party rights the Crown could not license [U].

### 5.2 ICMR-NIN Dietary Guidelines for Indians 2024 (DGI)

- **Notice [V]** (full PDF, via the Wayback snapshot of https://www.nin.res.in/dietaryguidelines/pdfjs/locale/DGI24thJune2024fin.pdf, because the live link returns 404 today):

  > "The use and dissemination of the data in this book is encouraged. This publication can be reproduced for personal use with full acknowledgment of the source citation. However, no part of this publication can be stored or reproduced in any electronic format for creating a product without the prior written permission of the National Institute of Nutrition, Hyderabad."

  The book is priced at ₹300.
- **Useful facts** (Annexure I, p. 111) [V]: "Large Katori C6 - 360ml; Medium Katori C7 - 200ml; Small Katori C8 - 155ml; *Small Katori C9 -115ml; Tablespoon 15g; Teaspoon 5g". Meal plans state "* Measures: 1 cup/Katori =200ml". Water: "about eight glasses (approximately two litres)". Infant plans: "Milk 100ml One small steel glass".
- **Verdict: don't embed** its tables or text. **Do adopt** "katori = 200 ml" as *our own documented standard*, citing DGI in our docs. A volume is a fact, not the publication **[Lawyer, low risk]**.

### 5.3 FAO/INFOODS

- **Databases** (https://www.fao.org/infoods/infoods/tables-and-databases/faoinfoods-databases/en/) [V]: uPulses1.0, PulsesDM1.0, uFiSh1.0, BioFoodComp4.0, AnFooD2.0, Density DB v2, PhyFoodComp, WAFCT. None carries a licence on the listing page.
- **Density DB v2 PDF** (https://www.fao.org/docrep/017/ap815e/ap815e.pdf) [L]: "All rights reserved. FAO encourages reproduction and dissemination of material in this information product. Non-commercial uses will be authorized free of charge, upon request. Reproduction for resale or other commercial purposes … may incur fees."
- **FAO general terms** (https://www.fao.org/contact-us/terms/en/) [V]: content "may be copied, printed and downloaded for private study, research and teaching purposes, and for use in non-commercial products or services". Only the *statistical* databases (e.g. FAOSTAT) default to CC BY 4.0.
- **India page** (https://www.fao.org/infoods/infoods/tables-and-databases/india/en/) [V]: lists only NIN, CFTRI and ICRISAT print works.
- **Verdict: don't use.**

### 5.4 Indian Packaged Foods Nutritional Composition Dataset (2026)

- Mendeley Data, https://data.mendeley.com/datasets/rhswn9z9xr/1, doi:10.17632/rhswn9z9xr.1. **"CC BY 4.0"**, published 23 June 2026. Authors: Duddela Sai Prashanth, Ananya Devadiga, Saathwik Saathwik, Priya R Kamath, Rakshith Bhandary.
- 852 products, "compiled from publicly available product labels and manufacturer information" [V].
- **Verdict: optional, later; use with conditions.**
  - Attribution and a note of changes (CC BY 4.0 requires indicating modifications).
  - Brand names only to identify products (nominative use), no logos.
  - Show the snapshot date, because formulations change.
  - Spot-check about 50 rows against packs [U: quality not assessed].

### 5.5 Australian Food Composition Database (AFCD Release 3)

- FSANZ licence page (https://www.foodstandards.gov.au/science-data/monitoringnutrients/afcd/datauserlicenceagreement): "a licence based on a Creative Commons Attribution-ShareAlike 3.0 Australia licence" [V via search snippet].
- **Verdict: don't use.** Share-alike reaches our derivative, and Indian coverage is minimal.

### 5.6 USDA method resources (public domain)

- **USDA Table of Nutrient Retention Factors, Release 6 (2007).** data.gov lists the licence as "Creative Commons CCZero" [V via search snippet]: https://catalog.data.gov/dataset/usda-table-of-nutrient-retention-factors-release-6-2007. The SR Legacy CSV also ships `retention_factor.csv` [L].
- **USDA Food Yields** (Agriculture Handbook 102, 1975) is a US government work (17 U.S.C. §105).
- **FNDDS method, verbatim [V]:**

  > "Moisture loss is applied at the recipe-level; therefore, the weight for each ingredient is the weight before adjustments for moisture loss."
  >
  > "Any increase or decrease in fat during cooking is incorporated into the ingredients; therefore, recipe calculations do not include any fat change."

  Energy for Foundation-Food ingredients "utilized the Foundation Foods value for Atwater General Factors … of 4, 9, and 4".

### 5.7 Household measures: evidence and proposed app defaults

| Measure | Evidence (source, licence) | App default [C] |
|---|---|---|
| **Katori** | DGI 2024: 115 / 155 / **200** / 360 ml, "1 cup/Katori =200ml" [V, NIN ©, facts only]. NIN/NNMB reference bowls 105 / 140 / 200 ml, as cited in Gupta et al. 2016, *Indian J Community Med* 41(3):228–34, CC BY-NC-SA 3.0 [V]. That study's locally measured bowls were 240 / 320 / 600 ml, showing household variance [V]. Sharma & Chadha 2020 (*Curr Res Nutr Food Sci* 8(1), doi:10.12944/CRNFSJ.8.1.17, **CC BY 4.0**): "Bowl-1: 200ml, Bowl-2: 250 ml" [V] | **Katori = 200 ml.** Choices: chhoti 150 ml, katori 200 ml, bada bowl 350 ml. Always editable. |
| **Chapati / roti** | Sharma & Chadha: "The most commonly consumed size of *chapati* was prepared from 30g of wheat flour"; median portion "two in number and 70g in terms of amount of wheat flour" [V]. FNDDS: "1 large chappatti or roti (8")" = **52 g** cooked (commercial) [L]. CoFID "Chapatis, made without fat": 202 kcal/100 g, water 45.8 g [L] | Define size by **flour weight**: chhoti 20 g, medium **30 g**, badi 40 g atta. Phulka (no fat) vs ghee-wali as an explicit option. |
| **Paratha / puri / naan / idli / dosa / samosa** | FNDDS portions [L]: paratha 70 g; puri ("approx 4-4/5" dia") 36 g; naan "1 piece (1/4 of 10" dia)" 44 g; idli 38 g; dosa small 35 g / large 155 g; samosa small 25 g / regular 100 g | Use as *starting* weights. Our recipes define flour and oil per piece. |
| **Cooked rice per katori** | USDA SR 169757: "1 cup" = 158 g, so 200 ml ≈ **134 g** [L calc]. Sharma & Chadha median serving 140 g (IQR 110–205) in a 250 ml bowl [V] | 1 katori cooked rice ≈ 135 g (≈ 175 kcal). |
| **Dal per katori** | Sharma & Chadha: red gram dal median 242 g, red lentil 196 g [V] | Defined by recipe: raw dal grams + water + tadka per katori. |
| **Glass** | DGI: 8 glasses ≈ 2 L (≈ 250 ml); "small steel glass" = 100 ml milk [V]. Sharma & Chadha "Glass-1: 306ml" [V] | Glass = 250 ml; chhota steel glass = 150 ml (between DGI 100 ml and common tumblers) [C]. |
| **Ladle (kadchi / karchhi)** | **No authoritative standard found.** One commercial blog gives 30–250 ml [U] | **Don't default to a number.** Express dal and sabzi in katoris; offer "kadchi" only after the user calibrates it ("1 kadchi = ___ katori"). Measure 10 common steel ladles before any default [C]. |
| **Tablespoon / teaspoon of ghee or oil** | DGI: tablespoon 15 g, teaspoon 5 g [V]. USDA: mustard oil 1 tbsp = 14 g, 1 tsp = 4.5 g; FNDDS ghee 1 tbsp = 14 g [L] | tsp = 5 ml ≈ 4.5 g fat ≈ **40 kcal**; tbsp = 15 ml ≈ 14 g fat ≈ **125 kcal**. |

---

## 6. Recommended plan and its soundness

### 6.1 Is it legally sound? Yes [C, Lawyer for a final read]

- **Ingredient numbers**: USDA (CC0, worldwide waiver), plus CoFID (OGL v3.0, commercial use allowed with attribution) with the 18 NIN-derived rows filtered out.
- **Recipes**: written by us. Do not transcribe cookbooks, the INDB textbooks or blogs. A bare list of ingredients is not copyrightable in the US (37 CFR 202.1(a) excludes a "mere listing of ingredients or contents"; https://www.law.cornell.edu/cfr/text/37/202.1) [V]. The Indian position is less settled, so **writing our own avoids the question**.
- **Portions and yields**: our own measurements and choices, supported in the docs by facts and citations: DGI volumes, CC BY studies, USDA portion weights. We do not reproduce anyone's tables.
- **Provenance**: every ingredient row stores `source`, `sourceId` (fdc_id or CoFID code), `sourceVersion` and `matchNote`. A test fails if any row lacks provenance, or if a CoFID row's reference matches `/Gopalan|Nutritive value of Indian|National Insti/i`.

### 6.2 Is it scientifically sound? Yes for macronutrients, no for most micronutrients [V]

Chiplonkar & Agte 2007, *Asia Pac J Clin Nutr* 16(2):227–239 (https://apjcn.qdu.edu.cn/16_2_22.pdf) studied 104 cooked foods and 92 composite meals, comparing food-table values (moisture-corrected) with lab analysis. Verbatim:

> "Mean percent difference in energy content between E and M was 3.07 ±0.6%, that for protein was 5.3 ±2.0%, for fat was 2.6 ±1.8% and for carbohydrates was 5.1 ±0.9%."
>
> "Mean percent difference in vitamin contents between E and M ranged from 32 (vitamin C) to 45.5% (β-carotene content)"
>
> "Estimates based on food composition table values with moisture correction show macronutrients for cooked foods to be within ± 5% whereas at daily intake levels the error increased up to 27%."
>
> "The lack of good agreement in the case of several micronutrients indicated that the use of Indian food tables for micronutrient intakes would be inappropriate."

At daily-intake level the calculated/measured ratios were energy 108%, protein 112%, **fat 127%**, iron 202% and zinc 186%.

Chen, Gilbert & Khokhar (*Food Chem* 2009) found the same pattern on South Asian dishes, including puri: macros were closest, while fibre, sodium and vitamins were worse [U: abstract-level only].

**Conclusion [C].** Recipe calculation is the standard, defensible method for dishes. Show macros and fibre; do not show micronutrients for dishes.

### 6.3 Build pipeline [C]

1. **Ingredient table** (about 150–200 rows), generated at build time by a script that reads the pinned FDC and CoFID files. It is not hand-typed.
   - Fields: per-100 g energy, protein, carbs, fat, fibre, sugars, water; provenance; `basis: raw | cooked`.
   - Energy policy: store the source kcal, plus a test that 4P + 4C + 9F stays within about ±10%. (FNDDS precedent: Atwater general factors 4/9/4.)
2. **Recipe table** (300–500 dishes):
   - `ingredients[{id, gramsRaw}]`, with oil/ghee and salt always as explicit lines;
   - `oil: {low, typical, high}` in grams per batch;
   - `cookedYieldG`, with a range;
   - `servings` as household units (`katori`, `piece`, `plate`, `glass`);
   - `regionNote`.
3. **Computation.** Nutrients per serving = Σ(gramsRaw × per-100 g ÷ 100) ÷ servings. Energy and macros are conserved through cooking apart from fat changes, which the oil line models. Per-100 g *cooked* exists only to support "I weighed it" entries: per-serving ÷ (cookedYieldG ÷ servings) × 100.
4. **Yield factors** come from USDA raw/cooked moisture pairs [L], checked by our own kitchen weighings:

   | Food | Yield (raw → cooked) |
   |---|---|
   | Rice, white | 2.80× |
   | Toor (whole) | 2.84× |
   | Chickpeas | 2.32× |
   | Mung | 3.33× |
   | Lentils | 3.02× |
   | Urad | 3.24× |
   | Rajma | 2.67× |
   | Brown rice | 2.97× |

   These are *drained boiled pulses*. Indian dal as served is far wetter (§6.4), so dal yield must come from the recipe's water, not from USDA "cooked".
5. **Validation suite** (Vitest):
   - per-100 g energy ≤ 900;
   - fat ≤ 100 g;
   - macros sum ≤ 100 g;
   - no ingredient line > 100 ml oil per serving (this catches the INDB-style frying error);
   - kcal per katori within a plausible band;
   - 30 anchor dishes within ±15% of a CoFID or USDA analysed analogue;
   - portion medians cross-checked against Sharma & Chadha.
6. **Shipping.** One static JSON per data version, hashed and precached. Estimated size: 500 dishes + 200 ingredients ≈ 150–300 KB raw, well under 100 KB gzipped [U, estimate].
   - User logs and custom foods go in Dexie `diet_*` tables (ADR-019).
   - Store the data version on each log entry so old logs stay explainable after a data update.
   - Validate on import like the existing backup schema (§G 2.4).
7. **Expert pass.** Have a registered dietitian review the 100 most-logged dishes and the portion defaults before launch [C].

### 6.4 Accuracy pitfalls and mitigations

| Pitfall | Evidence | Mitigation [C] |
|---|---|---|
| **Raw vs cooked confusion** (the biggest user error: someone weighs 150 g of *cooked* rice and logs 150 g *raw*, a 2.8× error) | USDA rice 365 vs 130 kcal/100 g [L] | Every gram entry shows **"kaccha (raw)"** or **"paka (cooked)"**, and the default for dishes is cooked. |
| **Dal consistency** | USDA "cooked, boiled" pulses ≈ 2.3–3.3× [L]. Thin home dal is much wetter; Sharma & Chadha median 196–255 g per bowl [V] | Define dal per katori by raw dal grams (e.g. 25–35 g per katori), not by cooked weight. Offer "patli / normal / gaadhi" (thin / normal / thick). |
| **Oil and ghee: the dominant error** | Example [L calc]: 1 katori toor dal from 30 g raw = 103 kcal. Tadka 2 g → **121**; 5 g ghee → **148**; 10 g → **193** (±30%). INDB cutlet with 480 ml frying oil gives 702 kcal/100 g [L]. Deep-fried items: FNDDS puri F 24.9 g vs chapati 9.2 g/100 g [L]. Chiplonkar: fat 127% at intake level [V] | An explicit **tel/ghee level** per dish (kam / normal / zyada), with a range shown. For deep-fried items, model **absorbed** oil per piece, never the frying volume. |
| **Same name, different dish** | FNDDS chapati 299 kcal/100 g (commercial, 9.2 g fat, 35% water) vs CoFID chapati without fat 202 kcal/100 g (45.8% water) [L]: ±50% on a per-100 g basis | Log breads **per piece by flour weight** (robust) rather than per 100 g. Split phulka and ghee-chapati. |
| **Regional variation** | "Dal" means masoor in Bengal and toor in Maharashtra and Gujarat; Gujarati dal has jaggery and sugar; sambar has coconut in places | Region variants only where the macros differ by more than about 15%. Otherwise one dish with a regional note. |
| **Whole vs dehusked pulses** | USDA whole pigeon pea fibre 15.0 g vs dal [L] | Use CoFID split-dahl rows for dals. |
| **US-specific fortification** | Enriched rice iron 4.31 vs 0.8 mg; US milk vitamin D; FNDDS paneer from vitamin-D milk [L] | Unenriched and unfortified rows only; hide micronutrients. |
| **Paneer** | FNDDS paneer P 15.9 g, C 22.5 g vs CoFID P 26.0 g, C 0.9 g [L] | CoFID paneer, plus "packet se" override. Paneer is a key gym protein, so get it right. |
| **Indian milk classes** | FSSAI minimum fat / SNF (Ch. 2.1, Version 3, 07.05.2025): toned 3.0 / 8.5; **double toned 1.3 / 9.0**; skimmed ≤0.5 / 8.7; full cream 6.0 / 9.0; standardised 4.5 / 8.5 (https://fssai.gov.in/upload/uploadfiles/files/Chapter%202_1_Dairy_products_and_analogues.pdf) [V] | Build toned, double-toned and full-cream rows from USDA milk components scaled to the FSSAI fat level. Label them "approx; brand label is better". |
| **Portion size** | Katori 105–600 ml across studies [V] | Katori = 200 ml default, with a one-time "apni katori set karo" (≈ 150 / 200 / 300 ml). |
| **Gaps: poha, jaggery, ragi, basmati** | §1.4 [L] | Documented proxies flagged `proxy: true` in data and UI. Ragi from a CoFID or USDA millet row is a proxy too. |
| **Energy-factor mismatch** | SR uses food-specific Atwater factors; FSSAI labels and FNDDS Foundation inputs use 4/9/4 [V] | Keep source kcal; test against 4/9/4 within ±10%. Differences of about 2–5% are below our "approx" band. |

### 6.5 Communicating "approx" honestly [C]

These follow Research §E: no food guilt, no body or weight-loss framing, no wit on medical or financial screens, clarity on buttons.

- **Visible on every number.** "≈ 150 kcal" or "lagbhag 150 kcal". Never decimals for dishes. Round energy to the nearest 10 kcal and macros to the nearest 1 g; ingredient rows can show 0.5 g below 10 g.
- **A range where the recipe drives it.** "≈ 150 kcal · tel ke hisaab se 120–190", where the range comes from the low and high oil levels. The daily total is shown as "≈ 1,850 kcal". No precise progress-bar edges: no red at +3%, no "over limit".
- **Source badge on each food:**
  - **"Lab data"** for USDA or CoFID raw ingredients;
  - **"Ghar ka andaaza"** for our recipes;
  - **"Packet se"** for user label entries;
  - **"Proxy"** for documented stand-ins.
- **"Kyun approx?" sheet** (plain copy):
  - "Har ghar ki dal alag banti hai: tel, paani, katori ka size. Hum ek standard recipe se hisaab lagate hain, isliye asli number thoda upar-neeche ho sakta hai (lagbhag ±20%)."
  - Actions: **Tel badlo** / **Katori size badlo** / **Grams mein daalo**.
- **Where ±20% comes from [C].**
  - Lab-vs-calculation is ±5% for a *known* recipe.
  - At intake level the error reached 27% (fat).
  - US law tolerates label calories "greater than 20 percent in excess" before misbranding (21 CFR 101.9(g)(5), https://www.law.cornell.edu/cfr/text/21/101.9) [V].
  - So "about ±20%" is an honest, conservative headline.
- **Medical line** (plain, no jokes): "Yeh andaaza hai, medical advice nahi. Diabetes, kidney ya koi aur condition ho toh doctor ya dietitian se poochho."
- **Never** colour foods as good or bad. Never imply precision the data does not have.

### 6.6 Exact attribution text

**In-app "Data sources" screen** (More → About), and a new file `public/licenses/food-data-notices.txt`:

```
Food data in FitAashiq

Ingredient nutrient values
U.S. Department of Agriculture, Agricultural Research Service, Beltsville Human
Nutrition Research Center. FoodData Central: SR Legacy (April 2018), Foundation
Foods (October 2026) and FNDDS 2021-2023 (October 2024). https://fdc.nal.usda.gov/
Public domain, published under CC0 1.0 Universal
(https://creativecommons.org/publicdomain/zero/1.0/).
USDA does not endorse FitAashiq.

Contains public sector information licensed under the Open Government Licence v3.0
(https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/).
Source: McCance and Widdowson's The Composition of Foods Integrated Dataset 2021,
Public Health England.

Dishes, recipes, cooked yields and portion sizes
FitAashiq's own estimates, calculated from the ingredient values above.
All values are approximate.
```

**Only if the Open Food Facts pack ships later.** This text goes on product screens plus About, and the ODbL subset file is published with the licence URI inside it:

```
Contains information from Open Food Facts (https://world.openfoodfacts.org), which is
made available here under the Open Database License (ODbL)
(https://opendatacommons.org/licenses/odbl/1-0/).
```

**Only if the Mendeley packaged-foods subset ships:**

```
Indian Packaged Foods Nutritional Composition Dataset (2026), D. S. Prashanth,
A. Devadiga, S. Saathwik, P. R. Kamath and R. Bhandary. Mendeley Data, V1.
https://doi.org/10.17632/rhswn9z9xr.1. Licensed under CC BY 4.0
(https://creativecommons.org/licenses/by/4.0/). Changes: subset selected, units converted.
```

**Docs only (citations, not licences):** DGI 2024 (ICMR-NIN Expert Committee), Sharma & Chadha 2020, Gupta et al. 2016, Chiplonkar & Agte 2007, USDA Food Yields (AH-102) and Retention Factors R6.

### 6.7 Open items

1. **[Lawyer]** A one-page review of:
   - IFCT/DGI facts vs reproduction (using a 200 ml katori; team-only sanity checks against IFCT);
   - CoFID third-party-rights exemption;
   - ODbL handling, if OFF is ever added.
2. Kitchen weighing session: about 20 staples (chapati 20/30/40 g atta, cooked rice per katori, dal per katori at three consistencies, poha, paratha, puri oil absorption). This replaces [U] defaults with our own measured numbers.
3. Measure about 10 common steel kadchis before offering a ladle default.
4. Dietitian review of the top 100 dishes.
5. Decide whether to notify USDA FDC of the product. Optional; it is the owner's call because it means contacting an outside party.

---

## Sources

**USDA**
- FDC home and licensing: https://fdc.nal.usda.gov/ [V]
- API guide: https://fdc.nal.usda.gov/api-guide/ [V]
- Downloads: https://fdc.nal.usda.gov/download-datasets/ [V]
- Data documentation: https://fdc.nal.usda.gov/data-documentation/ [V]
- data.gov FDC record: https://catalog.data.gov/dataset/fooddata-central [V]
- SR Legacy documentation: https://www.ars.usda.gov/ARSUserFiles/80400525/Data/SR-Legacy/SR-Legacy_Doc.pdf [V]
- FNDDS 2021–2023 documentation: https://ars.usda.gov/ARSUserFiles/80400530/pdf/fndds/2021_2023_FNDDS_Doc.pdf [V]
- FNDDS 2021–2023 fact sheet: https://ars.usda.gov/ARSUserFiles/80400530/pdf/fndds/FNDDS_2021_2023_factsheet.pdf [V]
- Retention Factors R6: https://catalog.data.gov/dataset/usda-table-of-nutrient-retention-factors-release-6-2007 [V via search snippet]
- 17 U.S.C. §105: https://www.law.cornell.edu/uscode/text/17/105 [V]
- CC0 1.0 legal code: https://creativecommons.org/publicdomain/zero/1.0/legalcode.en [V]

**India**
- IFCT 2017: https://nin.res.in/ebooks/IFCT2017.pdf [V]
- DGI 2024 (Wayback): http://web.archive.org/web/20260311091911/https://www.nin.res.in/dietaryguidelines/pdfjs/locale/DGI24thJune2024fin.pdf [V]
- DGI booklet: https://nin.res.in/downloads/DGI_Booklet_English_CMYK.pdf [V]
- FSSAI dairy standards: https://fssai.gov.in/upload/uploadfiles/files/Chapter%202_1_Dairy_products_and_analogues.pdf [V]

**INDB**
- Paper: https://pmc.ncbi.nlm.nih.gov/articles/PMC11277795 [V]
- Repository: https://github.com/lindsayjaacks/Indian-Nutrient-Databank-INDB- [V]
- Repository metadata (no licence): https://api.github.com/repos/lindsayjaacks/Indian-Nutrient-Databank-INDB- [V]

**Open Food Facts**
- Data and licence: https://world.openfoodfacts.org/data [V]
- Terms of use: https://world.openfoodfacts.org/terms-of-use [V]
- ODbL 1.0: https://opendatacommons.org/licenses/odbl/1-0/ [V]
- Counts: https://world.openfoodfacts.org/api/v2/search and https://search.openfoodfacts.org/search (queried 2026-12-03) [V]

**UK**
- CoFID 2021: https://www.gov.uk/government/publications/composition-of-foods-integrated-dataset-cofid [V]
- CoFID Excel: https://assets.publishing.service.gov.uk/media/60538b91e90e07527df82ae4/McCance_Widdowsons_Composition_of_Foods_Integrated_Dataset_2021..xlsx [L]
- OGL v3.0: https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/ [V]

**FAO**
- INFOODS databases: https://www.fao.org/infoods/infoods/tables-and-databases/faoinfoods-databases/en/ [V]
- INFOODS India: https://www.fao.org/infoods/infoods/tables-and-databases/india/en/ [V]
- FAO terms: https://www.fao.org/contact-us/terms/en/ [V]
- Density DB v2: https://www.fao.org/docrep/017/ap815e/ap815e.pdf [L]

**Other datasets**
- Mendeley packaged foods: https://data.mendeley.com/datasets/rhswn9z9xr/1 [V]
- FSANZ AFCD licence: https://www.foodstandards.gov.au/science-data/monitoringnutrients/afcd/datauserlicenceagreement [V via search snippet]

**Portions and accuracy studies**
- Sharma & Chadha 2020: https://www.foodandnutritionjournal.org/?p=10077 [V]
- Gupta et al. 2016: https://pmc.ncbi.nlm.nih.gov/articles/PMC4919938 [V]
- Chiplonkar & Agte 2007: https://apjcn.qdu.edu.cn/16_2_22.pdf [V]
- Chen, Gilbert & Khokhar 2009: https://eprints.whiterose.ac.uk/id/eprint/5414/ [U]
- Daniel et al. 2014 (no utensil volumes): https://www.cambridge.org/core/product/6029D8DE962CC8A2F8D530C165A67A8A [V]

**US regulations**
- 37 CFR 202.1: https://www.law.cornell.edu/cfr/text/37/202.1 [V]
- 21 CFR 101.9: https://www.law.cornell.edu/cfr/text/21/101.9 [V]
