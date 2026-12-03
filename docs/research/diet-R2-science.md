# R2 — Nutrition science and safety rules for the FitAashiq diet module

Prepared 2026-12-03 for the engineer building `src/core` diet rules. It is written to match `docs/RESEARCH.md §A` and `ADR-010`: every number either cites a source or is marked as our own convention.

**Evidence tags** (same scheme as §A):
- **[E]** a meta-analysis, position stand, national guideline or RCTs.
- **[W]** weak: a single or small study, or indirect data.
- **[C]** an engineering convention chosen by us, anchored to the cited evidence, and safe to tune.
- **[U]** unverified.

**Source tags:**
- **[V]** we read the primary text (abstract or full text).
- **[S]** we saw it only in a secondary source.

**How this was researched.** Three parallel tracks: ICMR-NIN numbers; Indian law and supplements; eating-disorder design and fasting. I verified the energy, protein, hydration and clinical sources myself through Europe PMC abstracts and full texts, and the KDIGO PDF. The session's web-search budget ran out near the end, so a few items stay [S] or [U]. Each one is listed in §12.

**ICMR documents and how they are cited:**
- **[BN]** "A Brief Note on Nutrient Requirements for Indians 2020": https://www.nin.res.in/rdabook/brief_note.pdf
- **[SR]** the "Short Report" RDA/EAR 2020: a copy of the official report, hosted at https://drklbcollege.ac.in/wp-content/uploads/2020/03/DOC-20220614-WA0002_-1.pdf
- **[DGI]** "Dietary Guidelines for Indians 2024": https://www.nin.res.in/dietaryguidelines/pdfjs/locale/DGI_2024.pdf

Page numbers are the printed page numbers.

---

## 0. Decisions at a glance

| Thing | Rule | Basis |
|---|---|---|
| BMR | Mifflin–St Jeor. Sex unspecified → constant −78 (sex = 0.5 in the paper's own combined equation) | [E] Frankenfield 2005; Mifflin 1990 |
| Activity | PAL = base (1.40 sitting / 1.55 on feet / 1.75 physical work) + 0.025 × weekly training hours, capped at 2.0 | [E] ICMR 2020 sedentary PAL 1.40; FAO 2004 (+0.2 PAL for 7 h/week); [C] exact steps |
| Maintenance | TDEE = BMR × PAL, rounded to 50 kcal | [C] |
| Fat loss | Deficit = 10% / 15% / 20% of TDEE for Asian BMI < 23 / 23–27.4 / ≥ 27.5, **never more than 500 kcal/day** | [E] Murphy & Koehler 2022; DGI p.65–66; ISSN 2017 |
| Lean gain | Surplus +10% (beginner/intermediate) or +5% (advanced), capped at +400 kcal | [E] Iraki 2019; [C] cap |
| Strength / general / recomp | Maintenance | [C], from Barakat 2020 and Murphy & Koehler 2022 |
| Calorie floor | Never below 1200 kcal (women) or 1500 kcal (men and unspecified). Never below BMR (this is implied by the PAL ≥ 1.40 and ≤ 20% rules) | [E] Jensen 2013 lower bounds; DGI's absolute minimum of 1000 kcal |
| Weekly rate guards | Losing > 1% of body weight a week → raise intake. Gaining > 0.5%/week (> 0.25% if advanced) → trim | [E] Helms 2014; Iraki 2019 |
| Protein | General 1.2 · strength and muscle 1.6 · recomp and fat loss 1.8 g/kg of reference weight. Vegan +0.2. 65+: at least 1.2, at most 1.5. Teens: 1.2, food only. Hard cap 2.2 g/kg and ≤ 35% of energy | [E] Morton 2018; ISSN 2017; PROT-AGE 2013; ICMR; [C] exact picks |
| Reference weight | W_ref = min(weight, 25 × height²) | [C] |
| Per meal | Daily ÷ 4 eating occasions, shown with "20–40 g a meal" | [E] ISSN 2017; Schoenfeld & Aragon 2018 |
| Carbs and fat | Hidden by default. If shown: fat 25% of energy (≥ 20 g and ≥ 0.5 g/kg), carbs the rest (≥ 130 g) | [E] ICMR 2020 ranges; [C] |
| Fibre | Optional soft line: about 15 g per 1000 kcal | [E] ICMR 2020 (30 g per 2000 kcal) |
| Micronutrients | No mg tracking. Only food-group nudges and diet-pattern notes (iron, B12, vitamin D, calcium, salt) | §4 |
| Water | No required target. Optional counter defaulting to about 8 glasses (≈ 2 L, DGI); hidden for doctor-guided users | [E] Valtin 2002; Yamada 2022; DGI |
| Under 18 | No calorie number, no deficit, no weight goal, no supplements | §7.1 |
| Pregnant or breastfeeding | No deficit and no calorie target. ICMR additions shown as information | §7.2 |
| Medical conditions | "Doctor-guided mode": no targets, logging only | §7.5 |
| What is displayed | Default `protein_only`; calories opt-in; a `no_numbers` mode. No red, no "over", no diet streaks, no goal weight or projections | §7.4 |
| Low intake | A *question*-style check-in, at most once every 14 days, with Tele-MANAS 14416 and 112 | §7.4 |
| Fasting | A user-picked day toggle. Fasting days are excluded from averages and checks; food filters and eating slots adapt; flagged users get "ask your doctor first" | §7.7 |
| Supplements | Adults only: whey is "a convenience", creatine "up to 3 g/day (FSSAI)". Never for teens, pregnancy, breastfeeding or doctor-guided users; never brands | §7.6 |

---

## 1. Energy needs

### 1.1 Which BMR equation

**Pick Mifflin–St Jeor (MSJ)** [E]:

- **Equations** ([Mifflin 1990, *AJCN* 51:241](https://doi.org/10.1093/ajcn/51.2.241)) [V]:
  - Men: `REE = 10·W + 6.25·H − 5·A + 5`
  - Women: `REE = 10·W + 6.25·H − 5·A − 161`
  - W in kg, H in cm, A in years.
- **Derivation sample:** 498 adults aged 19–78, 264 normal-weight and 234 obese, measured by indirect calorimetry. Harris–Benedict over-estimated measured REE by 5%.
- **The combined form:** `9.99·W + 6.25·H − 4.92·A + 166·sex − 161`, with sex = 1 for male and 0 for female [V].
- **Systematic review** ([Frankenfield 2005, *J Am Diet Assoc* 105:775](https://doi.org/10.1016/j.jada.2005.02.005)) [V]:
  - It compared Harris–Benedict, MSJ, Owen and WHO/FAO/UNU.
  - MSJ "was the most reliable, predicting RMR within 10% of measured in more nonobese and obese individuals than any other equation, and it also had the narrowest error range."
  - The caveat: "noteworthy errors and limitations exist when it is applied to individuals and possibly when it is generalized to certain age and ethnic groups".
  - No individual-level validation was found for the WHO/FAO/UNU equation.
- **Fat-free-mass equations** (Cunningham, and MSJ's own 19.7·FFM + 413) need body composition. The app doesn't collect it, and self-estimated body fat is unreliable [C]. Reject them.

**Accuracy for Indian adults.** The evidence points in both directions:

- **ICMR 2020 found that weight-only equations over-estimate Indian BMR.**
  - ICMR uses FAO/WHO/UNU and reduces it, because that equation "can overestimate the BMR by 10–12%" [BN p.2, V].
  - [BN] describes a further 5% reduction. [SR p.3] describes it as about 10% for men and 9% for women [V]. The two wordings disagree.
- **Doubly labelled water** ([Sinha, Kurpad & Kuriyan 2021, *EJCN* 75:845](https://pubmed.ncbi.nlm.nih.gov/33099580/)) [V], in 19 young Indian men:
  - measured BMR was 6.5% below FAO/WHO/UNU;
  - measured TEE was 11.9% below the FAO requirement;
  - measured **PAL was 1.35**, against the guideline's 1.53.
- **Bangalore women** ([Piers & Shetty 1993](https://pubmed.ncbi.nlm.nih.gov/7691593/)) [V]: measured BMR was 9.2% below Schofield.
- **Lean mass explains the gap.** Indians had lower BMR per kg than Australians, but **no difference after adjusting for fat-free mass** ([Soares 1998](https://pubmed.ncbi.nlm.nih.gov/9624224/)) [V].
- **MSJ itself, in Indians.** The only data found show MSJ *under*-estimating:
  - 100 students: measured 1994 vs MSJ 1582 kcal (Soni 2020, *JCDR*). The study has a suspicious SD of ±577 kcal.
  - 30 weightlifters: all 8 equations were 375–636 kcal/day low ([Joseph 2017, *IJEM*](https://pubmed.ncbi.nlm.nih.gov/28670532/)) [W].
  - There is no good MSJ validation in general or obese Indian adults [U].
- **My arithmetic check** (not a published comparison):
  - For ICMR's reference adults, MSJ × 1.40 gives:
    - **2194 kcal** for a 65 kg man (assumed 170 cm, 30 y), against ICMR's sedentary **2110** (+4%);
    - **1691 kcal** for a 55 kg woman (assumed 155 cm, 30 y), against ICMR's **1660** (+2%) [BN p.4, V].
  - So MSJ already sits between raw FAO and ICMR's corrected FAO.

**Rule** [C]:
- Use MSJ with **no ethnic correction factor**. The published corrections are for a different equation (FAO), and small Indian MSJ studies err in the other direction.
- Treat the estimate as ±10%, say so in the "Kyun?" sheet, and let the weight trend calibrate (§1.6).
- MSJ needs height and weight. If either is missing, show protein only.

### 1.2 When sex is unspecified

- Use **constant −78**: `REE = 10·W + 6.25·H − 5·A − 78`. This is Mifflin's combined equation with sex = 0.5 (−161 + 166/2 = −78). It is the exact midpoint of the two published constants, so the "Kyun?" sheet can say so honestly [C, from Mifflin 1990].
- The error against either sex is ±83 kcal, about 5% of BMR.
- **Floors use the higher (male) value** when sex is unspecified (§1.5). The midpoint is fine for the estimate, but a floor must protect the smaller body [C].
- Never ask "why didn't you tell us your sex". Copy stays gender-neutral (§E.4).

### 1.3 Activity factor

**Evidence:**
- **ICMR 2020** uses **PAL 1.40 for sedentary** (down from 1.53 in 2010), and the lower end of FAO's ranges [BN p.2, V].
  - Moderate 1.8 and heavy 2.3 are confirmed only secondarily [S].
- **FAO/WHO/UNU 2004** ([Human Energy Requirements, ch.5](https://www.fao.org/4/y5686e/y5686e07.htm)) [V]:
  - The categories are sedentary/light **1.40–1.69**, active **1.70–1.99**, and vigorous **2.00–2.40** ("PAL values > 2.40 are difficult to maintain").
  - "The daily performance of one hour … of moderate to vigorous exercise" raises PAL **from 1.55 to 1.75**. That is +0.20 for 7 h a week, or **+0.029 per weekly hour**.
- **Resistance training is intermittent.** At about 3.5–6 METs (Compendium of Physical Activities; exact 2024 codes not re-checked [U]), the net cost is (MET − 1) kcal/kg/h.
  - With BMR at about 1 kcal/kg/h, one weekly hour at 5 METs adds 4/168 ≈ **0.024 PAL**.
  - Two independent anchors land on about **0.025 per weekly training hour**.
- **The popular 1.2 / 1.375 / 1.55 / 1.725 / 1.9 multipliers** have no traceable validation [U on origin].
  - Their "sedentary 1.2" is far below FAO's and ICMR's lowest PAL (1.40).
  - Their "1.725 for 6–7 days of exercise" credits gym days with far more energy than lifting burns.
  - Most of the variation between people is everyday movement (NEAT), not the gym session.

**Rule** [C, anchored as above]:

```
PAL_base:  mostly sitting (desk, student, driving) = 1.40     (ICMR 2020 sedentary)
           on my feet a lot (shop, teaching, field) = 1.55     (FAO sedentary example 1.53)
           physical work most of the day            = 1.75     (FAO moderately active 1.76)
weeklyHours = daysPerWeek × sessionMinutes / 60
PAL = min(2.0, PAL_base + 0.025 × weeklyHours)
TDEE = BMR × PAL
```

- **One new onboarding question** ("Gym ke bahar din kaisa jaata hai?") with three chips. The default is *mostly sitting*, which is the conservative choice for a deficit.
- **If the question isn't asked**, fall back to training days only:

| Days | PAL |
|---|---|
| 0–1 | 1.40 |
| 2–3 | 1.45 |
| 4–5 | 1.50 |
| 6–7 | 1.55 |

- Do **not** offer a "heavy" (2.3) tier. It is rare in this audience, and over-estimating means a bigger surplus.

### 1.4 Goal → energy target

**Evidence for fat loss:**
- **ISSN** ([Aragon 2017](https://doi.org/10.1186/s12970-017-0174-y)) [V]: "The higher the baseline body fat level, the more aggressively the caloric deficit may be imposed. Slower rates of weight loss can better preserve lean mass (LM) in leaner subjects."
- **Murphy & Koehler 2022** ([*SJMSS*](https://doi.org/10.1111/sms.14075)) [V]:
  - A deficit **> ~500 kcal/day prevented lean-mass gains**.
  - Strength gains were unaffected.
  - The authors' advice: "avoid energy deficits >500 kcal day⁻¹" when the aim is to keep muscle.
- **Rate of loss:**
  - Helms 2014 ([*JISSN*](https://doi.org/10.1186/1550-2783-11-20)) [V]: lose **0.5–1% of body weight a week** to maximise muscle retention.
  - Garthe 2011 ([*IJSNEM*](https://doi.org/10.1123/ijsnem.21.5.426)) [V]: 0.7%/week gained more lean mass and upper-body strength than 1.4%/week (LBM +2.0% vs +0.8%).
- **ICMR DGI 2024:**
  - "A reduction of half a kilogram body weight per week is considered to be safe" [DGI p.65, V].
  - A deficit of "500–750 Kcal/day" [DGI p.66, V].
  - "it is advisable not to go beyond 40% energy deficit of daily energy needs" [DGI p.66, V].
  - "Weight reduction diets should not be less than 1000 Kcal/day" [DGI p.65, V].
- **AHA/ACC/TOS 2013** ([Jensen, *Circulation* 2014](https://doi.org/10.1161/01.cir.0000437739.71477.ee)) [V]:
  - Targets of "1200 to 1500 kcal/d for women and 1500 to 1800 kcal/d for men", or a 500–750 kcal/day or 30% deficit.
  - A very-low-calorie diet (**< 800 kcal/day**) "only … in a medical care setting".
- **Asian BMI cut-offs:**
  - DGI uses overweight **23–27.5** and obesity **> 27.5** [DGI p.63–64, V], matching the WHO Asian action points ([WHO 2004, *Lancet*](https://doi.org/10.1016/S0140-6736(03)15268-3)) [V].
  - The Indian consensus (Misra 2009, *JAPI*) uses overweight 23–24.9 and obese ≥ 25 [S on exact numbers].
  - We use DGI's cut-offs because they are the national guideline.

**Evidence for lean gain:**
- **Iraki 2019** ([*Sports*](https://doi.org/10.3390/sports7070154)) [V]: "A hyper-energetic diet (~10–20%) should be consumed with a target weight gain of ~0.25–0.5% of bodyweight/week for novice/intermediate bodybuilders. Advanced bodybuilders should be more conservative".
- **Slater 2019** ([*Front Nutr*](https://doi.org/10.3389/fnut.2019.00131)) [V]: the optimal surplus "is unknown". That is a reason to stay at the low end.
- **Recomposition** is most plausible in novices and returning lifters (Barakat 2020, already in §A.9) [W]. So recomp runs at maintenance with high protein.

**Rule** [C]. Round the final kcal to the nearest 50.

| Goal | Target |
|---|---|
| general, strength | TDEE |
| recomp | TDEE |
| muscle | TDEE + min(400, 0.10 × TDEE) for beginner/intermediate; TDEE + min(400, 0.05 × TDEE) for advanced |
| fat_loss | TDEE − min(500, p × TDEE), where p = 0.10 (BMI < 23), 0.15 (23–27.4), 0.20 (≥ 27.5), then apply the floors in §1.5 |

- **Fat loss is not offered at BMI < 18.5.** Show maintenance with a kind line (§11).
- **No target may be set that implies a goal weight below BMI 18.5.** The app never asks for a goal weight; it shows a trend [C].

### 1.5 Floors and caps (non-negotiable)

1. **Absolute floor** [E/C]: target ≥ 1200 kcal (women) or ≥ 1500 kcal (men and unspecified).
   - These are the lower ends of AHA/ACC/TOS's usual targets, and above DGI's absolute minimum of 1000.
   - If the floor ≥ TDEE − 100, the fat-loss deficit is effectively zero. The app then says so kindly and switches the focus to protein and strength (§11).
2. **BMR floor.** Target ≥ BMR. This always holds, because PAL ≥ 1.40 and the deficit ≤ 20% give target ≥ 1.12 × BMR. Keep it as an assertion in tests.
3. **The deficit never exceeds 500 kcal/day or 20%.** That is well inside DGI's 40% ceiling.
4. **Never prescribe < 800 kcal/day** in any mode (Jensen 2013).
5. **Logged-intake guard** (§7.4): a 7-day average of logged intake below the floor triggers a gentle check-in, not a "great job".

### 1.6 Calibrating from the weight trend [C]

Equations are ±10% for individuals (Frankenfield), and **the weight response to a change in intake is slow, with half-times of about a year** ([Hall 2011, *Lancet*](https://doi.org/10.1016/S0140-6736(11)60812-x)) [V]. So:
- never predict "you'll lose X kg by date Y";
- never use the 7700 kcal/kg rule in user-facing numbers.

Use the bodyweight logs the app already has:

- **When it runs.** Only when the user opted in to weight tracking, has at least 3 weigh-ins in each of the last 3 weeks, and is ≥ 18, not pregnant and not in doctor-guided mode.
- **Rate.** `r` = (mean of the last 7 days − mean of days 15–21) ÷ 2 ÷ current weight, in % per week.
- **Fat loss:**
  - If `r < −1.0%/wk` on two consecutive weekly checks → **+150 kcal automatically**, with the line "thoda dheere, muscle bachao". Never above TDEE.
  - If `r > −0.25%/wk` for 3 weeks → *offer* (never auto-apply) −100 kcal. It may not breach the floors or the 20%/500 cap.
- **Muscle:**
  - If `r > 0.5%/wk` (or > 0.25%/wk for advanced) on two checks → −100 kcal.
  - If `r < 0.1%/wk` for 3 weeks → offer +100 kcal. The total surplus stays ≤ 20% of TDEE.
- **Steps and bounds.** Adjustments come in ≤ 150 kcal steps, at most once every 2 weeks, with a cumulative ±15% of TDEE. Each one is stored with its reason so the "Kyun?" sheet can show it.
- **Never celebrate the *speed* of loss.**

### 1.7 Worked examples (computed, for the unit tests)

| Case | BMR | PAL | TDEE | BMI | Target |
|---|---|---|---|---|---|
| Man 25 y, 70 kg, 172 cm, 4 × 60 min, sitting, muscle, beginner | 1655 | 1.50 | 2482 → 2500 | 23.7 | +248 → **2750** |
| Woman 30 y, 62 kg, 158 cm, 3 × 45 min, sitting, fat loss | 1296 | 1.456 | 1888 → 1900 | 24.8 | −15% (283) → **1600** |
| Unspecified 40 y, 80 kg, 175 cm, 5 × 60 min, on feet, general | 1616 | 1.675 | 2706 → **2700** | 26.1 | maintenance |
| Woman 28 y, 47 kg, 152 cm, 3 × 45 min, fat loss | 1119 | 1.456 | 1630 | 20.3 | −10% (163) → **1450** (floor 1200 not binding) |
| Man 68 y, 85 kg, 168 cm, 3 × 45 min, fat loss | 1565 | 1.456 | 2279 | 30.1 | 65+: −10% (228) → **2050** |
| Man 35 y, 95 kg, 170 cm, 4 × 60 min, fat loss | 1842 | 1.50 | 2764 | 32.9 | 20% = 553 → capped at 500 → **2250** |

---

## 2. Protein

### 2.1 Targets by goal (healthy adults 18–64)

**Evidence** [E, all V]:
- **ISSN 2017** ([Jäger, *JISSN*](https://doi.org/10.1186/s12970-017-0177-8)):
  - "1.4–2.0 g protein/kg body weight/day … is sufficient for most exercising individuals".
  - "Higher protein intakes (2.3–3.1 g/kg/d) may be needed to maximize the retention of lean body mass in resistance-trained subjects during hypocaloric periods."
- **ISSN 2017 diets** ([Aragon](https://doi.org/10.1186/s12970-017-0174-y)): "2.3–3.1 g/kg FFM … in lean, resistance-trained subjects under hypocaloric conditions."
- **Morton 2018** ([*BJSM* meta-analysis, 49 RCTs, n = 1863](https://doi.org/10.1136/bjsports-2017-097608)):
  - Gains in fat-free mass plateaued at **1.62 g/kg/day (95% CI 1.03–2.20)**.
  - The authors: "it may be prudent to recommend ~2.2 g protein/kg/d for those seeking to maximise" gains.
  - The benefit of supplementation shrank with age and was larger in trained lifters.
- **ICMR 2020:**
  - Adults: EAR 0.66 and **RDA 0.83 g/kg/day** [BN p.5, V].
  - "For people consuming cereal-based diet with low quality protein, the protein requirements are 1 g/kg per day" [BN p.5, V].
  - DGI quotes Morton: ">~1.6 g/kg/day do not contribute any further" [DGI p.60, V].
- **ACSM / Academy of Nutrition and Dietetics / Dietitians of Canada 2016** ([Thomas, *MSSE*](https://doi.org/10.1249/MSS.0000000000000852)): athletes 1.2–2.0 g/kg [S, from the full text; the abstract is non-numeric].

**Rule** [C, picks inside the evidence]:

| Goal | Target g/kg W_ref | Shown range |
|---|---|---|
| general | 1.2 | 1.0–1.6 |
| strength | 1.6 | 1.4–2.0 |
| muscle | 1.6 | 1.6–2.2 |
| recomp | 1.8 | 1.6–2.2 |
| fat_loss | 1.8 | 1.6–2.2 |

**Why 1.8 for fat loss:** 1.8 g/kg of body weight ≈ 2.3 g/kg FFM at about 22% body fat. That is the low end of ISSN's deficit range, so it traces cleanly.

**Reference weight** `W_ref = min(weight, 25 × (height_m)²)` [C]:
- Protein per kg of actual weight over-shoots in obesity.
- The BMI-25 weight (not the Asian 23) avoids under-feeding muscular users.
- Example: 95 kg at 170 cm → W_ref 72.3 kg → 1.8 × 72.3 = **130 g**, not 171 g.

**Vegan: +0.2 g/kg** (cap 2.2) [C]:
- A 2025 meta-analysis of 30 RCTs found plant protein gave slightly less muscle mass than animal protein (**SMD −0.20, 95% CI −0.37 to −0.03**) ([Reid-McCann, *Nutr Rev* 2025](https://doi.org/10.1093/nutrit/nuae200)) [V].
- But habitual vegans eating 1.6 g/kg (whole foods + soy isolate) gained the same as omnivores over 12 weeks ([Hevia-Larraín 2021, *Sports Med*](https://doi.org/10.1007/s40279-021-01434-9)) [V].
- So the adjustment is a small nudge, not a quality multiplier per food.
- Lacto-vegetarians get no adjustment, because dairy is high quality (§2.5).

**Rounding:** daily target to the nearest 5 g.

### 2.2 Special populations

**Older adults (65+):**
- **PROT-AGE** ([Bauer 2013, *JAMDA*](https://doi.org/10.1016/j.jamda.2013.05.021)) [V]:
  - at least 1.0–1.2 g/kg;
  - "≥ 1.2 g/kg body weight/d … for those who are exercising";
  - 1.2–1.5 with acute or chronic disease;
  - an exception for eGFR < 30 not on dialysis.
- **ESPEN 2014** ([Deutz](https://doi.org/10.1016/j.clnu.2014.04.007)) [V]: 1.0–1.2, or 1.2–1.5 if malnourished or ill.
- ICMR keeps 60+ at the adult RDA [SR p.15, V].
- **Rule** [C]: `max(goal value, 1.2)`, capped at **1.5 g/kg**. Plus the line "agar kidney ki koi dikkat hai, doctor se poochhna". CKD prevalence in India is about 13% ([Talukdar 2025](https://pubmed.ncbi.nlm.nih.gov/39763170/)) [V] and rises with age.

**Teens (13–17):**
- ICMR RDA: boys 13–15 0.89, girls 13–15 0.87, boys 16–18 0.86, girls 16–18 0.83 g/kg [BN p.5, V].
- **Sports Dietitians Australia** ([Desbrow 2014, *IJSNEM*](https://doi.org/10.1123/ijsnem.2014-0031)) [V]:
  - "a regular spread of high quality carbohydrate and protein sources over the day";
  - "nutrient needs should be met by core foods rather than supplements".
- The AAP parent site: "Most young athletes who eat a healthy, well-balanced diet do not need and would not benefit from protein supplements" ([HealthyChildren.org](https://www.healthychildren.org/English/healthy-living/sports/Pages/Performance-Enhancing-Substances.aspx)) [V].
- **Rule** [C]:
  - Show "about 1.2 g/kg, from food". That is the low end of the athlete range and above the ICMR RDA.
  - The target is phrased as servings ("har meal mein ek protein wali cheez"), with grams shown only on tap.
  - No supplement content at all.

**Pregnancy:**
- ICMR: RDA **+9.5 g in the 2nd trimester and +22 g in the 3rd**, on top of the pre-pregnancy RDA [BN p.5, V]. DGI quotes the EAR increments, +8 and +18 g [DGI p.14, V].
- Upper limit: protein < 30% of energy in pregnancy [SR p.17, V].
- IAAO data suggest a higher need: EAR **1.22 g/kg early and 1.52 g/kg late** in gestation ([Stephens 2015, *J Nutr*](https://doi.org/10.3945/jn.114.198622)) [V; one lab, n = 29].
- **Rule:** information only. Show the ICMR additions, with no target and no supplement suggestion; her doctor decides (§7.2).

**Breastfeeding:**
- ICMR RDA **+16.9 g (0–6 months) and +13.2 g (6–12 months)** [BN p.5, V]. [SR] rounds these to +17 and +13.
- **Rule:** information only.

### 2.3 Distribution per meal

- **ISSN:** "0.25 g of a high-quality protein per kg of body weight, or an absolute dose of 20–40 g … evenly distributed, every 3–4 h" [V].
- **Schoenfeld & Aragon 2018** ([*JISSN*](https://doi.org/10.1186/s12970-018-0215-1)) [V]: "0.4 g/kg/meal across a minimum of four meals … to reach a minimum of 1.6 g/kg/day … a maximum of 0.55 g/kg/meal" at 2.2 g/kg/day.
- **Rule** [C]: per meal = daily ÷ 4, rounded to 5 g. The four slots are nashta, lunch, shaam (chai-time) and dinner, which matches the common Indian pattern of breakfast, lunch, evening snack and dinner.
  - Show it as "aim for about X g per meal (20–40 g works)".
  - Missing one meal's share never turns anything red.
  - Ramadan and vrat days switch to 2–3 eating occasions (§7.7).

### 2.4 Upper limit

- **No UL is set for healthy adults.** ICMR's UL is "protein under 40% of energy (under 30% in pregnancy)" [SR p.17, V].
- **Kidney disease is the exception** ([KDIGO 2024 CKD guideline, Rec 3.3.1.1 and PP 3.3.1.1](https://kdigo.org/wp-content/uploads/2024/03/KDIGO-2024-CKD-Guideline.pdf)) [V]:
  - "We suggest maintaining a protein intake of 0.8 g/kg body weight/d in adults with CKD G3–G5 (2C)."
  - "Avoid high protein intake (>1.3 g/kg body weight/d) in adults with CKD at risk of progression."
  - Our default targets (1.6–1.8) would breach that, which is why kidney disease means doctor-guided mode (§7.5).
- **App caps** [C]:
  - the target never exceeds **2.2 g/kg W_ref** (Morton's upper CI);
  - protein kcal never exceeds **35% of the energy target**.
  - The UI never encourages "more is better"; that also follows FSSAI Advertising and Claims reg 4(2), "Claims shall not encourage or condone excess consumption" (§9).

### 2.5 Indian context: intake is low and cereal-heavy

**How much protein Indians eat** [V]:
- "Indian diets derive almost 60% of their protein from cereals with relatively low digestibility and quality". Disadvantaged populations eat about 1 g/kg/day, and lysine is the first limiting amino acid ([Swaminathan, Vaz & Kurpad 2012, *Br J Nutr*](https://doi.org/10.1017/S0007114512002413)).
- **ICMR-NIN "What India Eats"**: urban adults eat 2129 kcal and **72 g** protein, rural 2152 kcal and 67 g. Cereals give 49% (urban) to 69% (rural) of energy; pulses and meat give only 6–9%, against the 14% recommended ([report](https://www.nin.res.in/downloads/What_India_Eats%20Report_13th_April_23.pdf)).
- **MoSPI 2023–24**: about 62–63 g/day ([press note](https://mospi.gov.in/sites/default/files/press_release/press_note_Nutritional%20Intake%20in%20India_02072025.pdf)).
- **The gap:** a 70 kg lifter at 1.6 g/kg needs 112 g, so the typical gap is **40–50 g a day**. That should be framed as "ek-do katori aur", not as failure.

**What ICMR advises on quality** [V]:
- The model diet's cereal : pulse : milk ratio is **3 : 1 : 2.5** [BN p.2].
- DGI: cereal : pulse 3 : 1 by raw weight, plus about 250 ml milk [DGI p.58, 61].
- The 2020 committee **dropped the PDCAAS correction and introduced DIAAS** [SR p.4].
- "Vegetarian foods are 70–85% digestible". A vegan diet for a moderately active man gives more than 80 g of crude protein, which is about 60 g of quality protein [DGI p.59].

**Protein quality by food** (DIAAS; 1.0 or more is excellent, 0.75 or more is high):

| Food | Score | Notes |
|---|---|---|
| Milk, curd, paneer (casein/whey) | 1.0 or more | Casein and egg average over 100 ([Herreman 2020](https://doi.org/10.1002/fsn3.1809)) [V]. Milk protein concentrate about 1.18 and whey isolate about 1.09 in rats ([Rutherfurd 2015](https://doi.org/10.3945/jn.114.195438)) [S on exact values] |
| Egg | over 1.0 | Herreman 2020 [V] |
| Meat, fish | about 1.0 or more | Pork listed as excellent; others [S] |
| Soya | 0.75 or more ("high") | Herreman 2020 [V]. About 0.90 for soy isolate [S] |
| Chickpea (cooked) | DIAAS 0.78, PDCAAS 0.75 | [Nosworthy 2020](https://doi.org/10.1002/fsn3.1597) [V] |
| Lentil (masoor); moong and toor probably similar [U] | about 0.44–0.58 | Processed lentil, faecal-type DIAAS ([Truong 2026 review](https://doi.org/10.1016/j.fochx.2026.104744)) [V] |
| Rice, wheat | about 0.4–0.6 | Lysine-limited [S] |

**Combining works:**
- Cereal + legume complement each other.
- The metabolic availability of lysine in a typical Indian cereal-legume vegetarian meal was **86.6%**, against 91.9% for milk powder ([Bandyopadhyay 2020, *J Nutr*](https://doi.org/10.1093/jn/nxaa235)) [V].
- Heat-damaged milk powder fell to 69.9%.

**Engine rule** [C]:
- **No per-food quality multiplier.** The food database is approximate, and a DIAAS factor per item would be false precision.
- Instead:
  - a vegan gets the +0.2 g/kg nudge (§2.1);
  - the meal coach prefers "dal + roti/chawal" pairs, dairy and soya when suggesting top-ups.

### 2.6 Closing the gap: practical add-ons by pattern

The values are typical raw-food values, rounded **[approx, reconcile with the food database / IFCT 2017 before shipping]**:
- paneer about 18 g / 100 g;
- dry soya chunks about 52 g / 100 g;
- raw dal about 22–24 g / 100 g;
- milk about 3.2 g / 100 ml;
- curd about 3–4 g / 100 g;
- an egg about 6 g;
- raw chicken breast about 22–23 g / 100 g;
- roasted chana about 18–20 g / 100 g;
- peanuts about 25 g / 100 g.

| Pattern | +15–25 g add-ons (choose one or two) |
|---|---|
| Veg (lacto) | 1 extra katori dal (30 g raw, about 7 g); 100 g paneer bhurji/tikka (about 18 g); 200 g curd/raita (about 7 g), or 200 g hung curd (about 15–20 g); 250 ml milk (about 8 g); 30 g roasted chana (about 6 g); 25 g dry soya chunks in a sabzi (about 13 g); sprouts chaat (100 g, about 7 g) |
| Eggetarian | All of the above + 2 eggs (about 12 g) or a 3-egg-white bhurji (about 10 g) |
| Non-veg | All of the above + 100 g chicken or fish (about 18–23 g raw); egg curry |
| Vegan | Soya chunks/tofu (100 g firm tofu about 10–15 g); extra dal or rajma/chole; peanut chutney; besan chilla (40 g besan, about 9 g); soy milk (250 ml, about 7–8 g) |
| Jain | Same as lacto-veg without root vegetables: paneer, curd, milk, dal, chana, moong (whole or dal), soya, makhana (about 9 g / 100 g), peanuts. **Check §8 for sprouts and curd-age customs** |
| Vrat / phalahar | Paneer, curd, milk, makhana, peanuts, rajgira (amaranth, about 13–14 g / 100 g); sabudana is almost pure starch |

**Thali norm:** cereal + dal + sabzi + curd + salad. The plate image comes from DGI's "My Plate": vegetables and fruits about half the plate, then cereals, then pulses/meat, with milk/curd and nuts [DGI p.6–7, V].
- DGI's 2000 kcal vegetarian plate gives about 72 g protein (15% of energy) [V].
- Its non-veg plate gives about 79 g [V].
- So the **default thali already meets the RDA**. The gym top-up is one or two add-ons, not a different diet.

**Supplements in this table:** whey is not listed. It appears only in §7.6, for adults, with ICMR's food-first line.

---

## 3. Carbs, fat and fibre

**Evidence:**
- **ISSN 2017:** "A wide range of dietary approaches (low-fat to low-carbohydrate/ketogenic, and all points between) can be similarly effective for improving body composition" [V]. Once energy and protein are set, the carb/fat split is a preference.
- **ICMR 2020 adult ranges** [SR p.16, V]:
  - carbohydrate 45–65%;
  - fat 15–35%;
  - protein 5–15% (population level);
  - minimum 100–130 g carbohydrate and at least 20 g fat a day.
- **DGI 2024** [V]:
  - cereals ≤ 45% of energy;
  - pulses, eggs and meat 14–15%;
  - total fat ≤ 30%;
  - added sugar < 5% of energy;
  - salt ≤ 5 g a day.
- **Iraki 2019 for lifters** [V]: fat 0.5–1.5 g/kg; carbs ≥ 3–5 g/kg.
- **Fibre:**
  - [SR p.5] says "the level of about 30 g/2000 kcal has been considered as safe intake" [V].
  - Press coverage of the same report says 40 g/2000 kcal [S].
  - DGI's pregnancy section says "around 25 g/1000 Kcal" [V].
  - WHO's 2023 carbohydrate guideline says at least 25 g a day of naturally occurring fibre for adults [S, from memory, not re-fetched].

**Recommendation: show calories and protein only by default** [C]. Reasons:
1. The carb/fat split doesn't change body-composition outcomes when energy and protein are fixed (ISSN).
2. Every extra number is more to "fail" at. This matters for eating-disorder risk (§7.4).
3. The food database is approximate, and more so for fat in home cooking (tadka oil varies twofold or more).

**If the user opens "details"**, show **ranges, not targets**:
- fat = 25% of target kcal, never below 20 g or 0.5 g/kg (show the range 20–30%);
- carbs = the remainder, never shown below 130 g;
- fibre: "about 15 g per 1000 kcal" (ICMR 30 g/2000), as a soft line;
- **no** saturated-fat or sugar numbers. Instead, food-level nudges: "meetha thoda kam", "namkeen/papad/achaar = namak". DGI's sugar figure is given in grams three different ways (20–25, 25–30 and 25 g), so a gram target would not even be consistent [V].

---

## 4. Micronutrients worth surfacing in India

**Prevalence:**
- **Anaemia** (NFHS-5, 2019–21) [V]: women 15–49 **57.0%**, men 15–49 **25.0%**, girls 15–19 **59.1%**, boys 15–19 31.1% ([NFHS-5 compendium p.9](https://dhsprogram.com/pubs/pdf/OF43/NFHS-5_India_and_State_Factsheet_Compendium_Phase-II.pdf)).
- **B12** [V]:
  - Pune adults: 47% with low serum B12 and about 75% with metabolic deficiency ([Refsum 2001](https://pubmed.ncbi.nlm.nih.gov/11470726/)).
  - 67% low in men, with vegetarians at 4.4× the odds (Yajnik 2006).
  - Pooled deficiency about 53% (Venkatesh 2021 meta-analysis).
- **Vitamin D:** 40–99% across Indian studies, most of them 80–90% (Aparna 2018 review) [V].
- **Adolescents (CNNS):** B12 deficiency 30.9%, vitamin D 23.9% [DGI Table I, V].

**ICMR RDAs** [SR p.12–13, V]:

| | Iron | B12 | Vitamin D | Calcium |
|---|---|---|---|---|
| Men | 19 mg | 2.2 µg | 600 IU (800 IU if 60+) | 1000 mg (1200 mg if 60+) |
| Women | 29 mg | 2.2 µg | 600 IU | 1000 mg |

- Salt: ≤ 5 g a day (2 g sodium) [DGI p.73, V]. DGI p.74 also cites 2300 mg sodium, an internal inconsistency [V].

**Which are honest to track from an approximate database?**

| Nutrient | Track a number? | Why | What to show instead |
|---|---|---|---|
| Iron | **No** | Non-haem iron absorption varies widely with vitamin C, tea/coffee, phytates and calcium; the database value isn't what the body gets; anaemia needs a haemoglobin test | Iron-rich food nudges (green leafy vegetables, chana, rajma, bajra/ragi, eggs/meat if eaten), "nimbu/amla with it, chai 1 hour away". Don't promote gur (jaggery) as an iron source: it is mostly sugar [C]. One line: "Thakaan, saans phoolna? Hb test is cheap — doctor se poochho" |
| B12 | **No** (a yes/no is fine) | Present only in animal foods and fortified foods. For a vegan, intake is about zero, so a number adds nothing | **Diet-pattern trigger:** vegan → "B12 sirf animal foods ya fortified cheezon mein hota hai. Doctor se test/supplement ke baare mein poochho." Veg → milk/curd daily helps |
| Vitamin D | **No** | Diet contributes little; skin synthesis dominates | One evergreen card: sunlight plus a test if advised. No dose |
| Calcium | **Servings only** | Mostly dairy; mg from an approximate database is noisy | "Doodh/dahi/paneer: 2–3 servings a day" (DGI My Plate 300 ml milk/curd); ragi and til for dairy-free users |
| Sodium | **No** | Home-cooked salt is unknowable; a database value per recipe is fiction | "5 g namak = about 1 chammach for the whole day" (DGI), and flag packaged items only if the database has a label value |

**Never** suggest doses of iron, B12 or vitamin D. Those are medicines in practice, and iron overdose is dangerous (ICMR UL for iron: 45 mg [SR p.17, V]).

---

## 5. Hydration

**Evidence:**
- **There is no evidence for a fixed universal target.**
  - "No scientific studies were found in support of 8 × 8" ([Valtin 2002, *AJP Regul*](https://doi.org/10.1152/ajpregu.00365.2002)) [V].
  - Isotope data on 5604 people from 23 countries show water turnover varies with body size, activity, pregnancy, climate and the country's development index ([Yamada 2022, *Science*](https://doi.org/10.1126/science.abm8668)) [V].
- **DGI 2024:** "about eight glasses (approximately two litres) of water including beverages per day. During very hot weather and while undertaking vigorous physical activity, this requirement increases" [DGI p.89, V].
- **ICMR 2020:** drinking water for men 32–58 ml/kg and women 27–52 ml/kg, from sedentary to heavy activity [SR p.10–11, V].
- **EFSA 2010:** total water from all sources, food included, of 2.0 L for women and 2.5 L for men, at PAL 1.6 and moderate temperature [S].
- **ACSM 2007** ([Sawka, *MSSE*](https://doi.org/10.1249/mss.0b013e31802ca597)) [V]: prevent ">2% body weight loss from water deficit" during exercise; "customized fluid replacement programs are recommended".
  - Over-drinking risks hyponatraemia (the same position stand) [S on wording].

**Rule** [C]:
- No required water target.
- An optional glass counter with a default of **8 glasses (DGI)**, a "+ garmi/training day" hint, and the guide "pyaas aur halka peela peshaab".
- No streaks and no reminders that nag.
- **Hidden in doctor-guided mode.** Heart failure and advanced kidney disease can need fluid restriction.

---

## 6. Traceability: what "Kyun?" shows for each number

Every displayed number has an ordered reason list, built from the same pure function that computed it (ADR-004 style).

**Example for case B in §1.7:**
1. BMR 1296 kcal = 10 × 62 + 6.25 × 158 − 5 × 30 − 161 (Mifflin–St Jeor, 1990).
2. Activity 1.456 = 1.40 (mostly sitting, ICMR 2020) + 0.025 × 2.25 h of training a week.
3. Maintenance ≈ 1900 kcal = 1296 × 1.456, rounded to 50.
4. Fat-loss cut 15% (BMI 24.8 is in the Asian 23–27.5 band; ISSN: leaner people cut slower) = 283 kcal. This is under the 500 kcal cap (Murphy & Koehler 2022).
5. Target 1600 kcal. It is above your floor of 1200 (AHA/ACC/TOS 2013).
6. Protein 110 g = 1.8 g/kg × 62 kg (ISSN: higher protein while cutting), rounded to 5 g. That is about 30 g per meal over 4 meals.
7. "These are estimates (±10%). After 3 weeks of weigh-ins we'll fine-tune from your trend."

**Rules for the sheet:**
- Each reason cites its source in plain words.
- Each gate that changed the result is listed, e.g. "Under 18, so no calorie target" or "Fast day, so not counted".
- A user-entered custom target shows only "Set by you / your doctor".

---

## 7. Safety

### 7.1 Under-18s (youth mode, 13–17)

**Evidence:**
- **AAP clinical report** ([Golden, Schneider & Wood 2016, *Pediatrics* 138:e20161649](https://doi.org/10.1542/peds.2016-1649)):
  - "The focus should be on a healthy lifestyle rather than on weight" [V].
  - Its five strategies are: don't encourage dieting; avoid weight talk; never tease about weight; promote family meals; promote healthy body image, with eating and exercise for fitness, not weight loss [S, via the Stanford release].
  - It defines dieting as "caloric restriction with the goal of weight loss", a risk factor for **both obesity and eating disorders** [S].
- **Growth needs a lot of energy.** ICMR's adolescent requirements at moderate activity are boys 13–15 **2860 kcal**, girls 2400, boys 16–18 **3320**, girls 2500 [BN p.4, V]. A restricted adult-style target would be badly wrong.
- **REDs:** the IOC's 2023 consensus lists "a negative deviation from an adolescent's growth trajectory" as a *primary* indicator ([Mountjoy 2023, *BJSM*](https://doi.org/10.1136/bjsports-2023-106994)) [V].
- **Platforms restrict weight-loss content to 18+:**
  - Meta ad standards: "must be targeted to people at least 18 years or older" [V].
  - TikTok: the same [V].
  - Beat welcomed the NHS weight-loss app telling under-18s it is "only suitable for adults" [V].
- **Food first:** Sports Dietitians Australia 2014 [V] and the AAP parent site [V].
- **DPDP s.9(2):** no processing "likely to cause any detrimental effect on the well-being of a child" [V]. A diet tracker for minors is squarely in that zone [Lawyer].

**Not allowed for under-18s:**
- calorie targets or calorie totals;
- a deficit or a "fat loss" goal (the goal maps to `general`, with a kind explanation);
- goal weight, BMI display, weight projections or weight-trend calibration;
- "low intake" praise;
- supplement content of any kind, including whey and creatine;
- fasting tips;
- Savage copy (already the rule under ADR-010).

**Allowed:**
- Protein as **servings**: "har meal mein ek protein wali cheez". Grams appear only on tap, at about 1.2 g/kg.
- Regular meals (3 meals + 1–2 snacks); "ghar ka khana", family meals.
- Food-group variety: My Plate's half-plate of vegetables and fruit; milk/curd for calcium.
- Water: the DGI 8 glasses as information.
- Pre- and post-training snack ideas.
- Logging, if they want it, shown **without numbers** by default.
- The §G.5e youth note, extended: "Growing bodies need plenty of food. If you're worried about your weight or eating, talk to a parent, a doctor, or Tele-MANAS (14416)."

### 7.1a Underweight adults

- **BMI < 18.5:**
  - no deficit;
  - goal `fat_loss` maps to maintenance, with the explanation (§11);
  - a "gain" suggestion is shown only if they chose muscle.
- Honary 2019's review of 100 apps found 21 allowed underweight goals, one of them a BMI below 13, and recommends **blocking goals below BMI 18.5 and explaining why** ([*JMIR mHealth*](https://doi.org/10.2196/14239)) [V].

### 7.2 Pregnancy and breastfeeding: no deficits

**Evidence:**
- **ICMR energy additions** [BN p.4, V]:
  - **+350 kcal a day** in the 2nd and 3rd trimesters. Undernourished women get +450 [DGI p.16, V].
  - **+600 kcal a day for 0–6 months** of breastfeeding and **+520 kcal for 7–12 months**.
- **Protein:** as in §2.2.
- **Micronutrients in pregnancy** [SR, V]: iron 27 mg, folate 570 µg, calcium 1000 mg.
- **Weight gain in pregnancy:** "If BMI … is normal (BMI 18.5–23 kg/m²) at the time of conception, one should aim to gain at least 10–12 kg" [DGI, V].
- **Weight loss while breastfeeding:**
  - In overweight women exclusively breastfeeding, a 500 kcal/day deficit plus exercise from 4–14 weeks postpartum (about 0.5 kg/week) did not affect infant growth ([Lovelady 2000, *NEJM*](https://doi.org/10.1056/NEJM200002173420701)) [V].
  - So a supervised, moderate loss is possible. **But it is a clinical decision, not an app default.**

**Rules:**
- **Pregnant (flag already exists):**
  - no calorie target;
  - no deficit, ever;
  - no weight-trend calibration;
  - no "fat loss" copy.
  - Show an information card: "ICMR: from the 2nd trimester about +350 kcal and +9.5 to +22 g protein a day. Your doctor knows your numbers best."
  - Logging stays available, with **protein-only or no-numbers display** (§7.4).
  - No fasting tips; a nirjala or roza question gets "please ask your doctor first" (§7.7).
- **Breastfeeding (new flag):** the same, with "+600 kcal (0–6 months) / +520 kcal (7–12 months)".
  - The existing screen question 9 ("pregnant, or given birth in the last 12 weeks") should add "or breastfeeding".
  - Re-ask at 12 months.
- **Supplements:** never shown for pregnant or breastfeeding users.
  - FSSAI's sports-food labels say "not to be used by pregnant, nursing and lactating women" [V].
  - FSSAI's caffeine entry says "not recommended for pregnant and lactating women" [V].

### 7.3 Seniors (65+)

**Evidence:**
- **ESPEN 2022** ([Volkert, *Clin Nutr*](https://doi.org/10.1016/j.clnu.2022.01.024)) [V]: "Dietary restrictions should generally be avoided, and weight-reducing diets shall only be considered in obese older persons with weight-related health problems and combined with physical exercise."
- **Protein:** PROT-AGE and ESPEN (§2.2).
- **ICMR for the elderly** [SR p.15, V]: a sedentary 65 kg man needs about 1700 kcal and a 55 kg woman about 1500; vitamin D 800 IU, calcium 1200 mg.

**Rules [C, inside ESPEN]:**
- **Fat loss** only when the Asian BMI is ≥ 27.5:
  - deficit ≤ 10% and ≤ 300 kcal;
  - rate guard at 0.5%/week instead of 1%;
  - protein 1.2–1.5 g/kg;
  - the line: "Is umar mein weight ghatana doctor ke saath plan karna best hai".
- **Below BMI 27.5** → maintenance, with the focus on strength and protein.
- **Muscle gain:** surplus ≤ 5%.
- The low-intake check-in (§7.4) also fires on **unintended weight loss**: the trend falls > 0.5%/week while not on fat loss → "Weight bina koshish ke gir raha hai? Doctor ko dikhana."
  - Unplanned weight loss in older adults is a malnutrition screening red flag in ESPEN's framework [S: general ESPEN principle; exact screening tools not re-checked].

### 7.4 Eating-disorder risk: evidence and design rules

**What the evidence says.** Calorie tracking travels with disordered eating in cross-sectional data. Trials in adults show no harm. The risk concentrates in vulnerable people and in weight-loss motivation.

**Cross-sectional associations:**
- **Students:** among 493, calorie-tracker users had more eating concern and dietary restraint, controlling for BMI ([Simpson & Mazzeo 2017, *Eat Behav*](https://doi.org/10.1016/j.eatbeh.2017.02.002)) [V].
- **People diagnosed with an ED** (n = 105): about **75%** used MyFitnessPal, and **73%** of those users felt it contributed to their disorder ([Levinson 2017, *Eat Behav*](https://doi.org/10.1016/j.eatbeh.2017.08.003)) [V].
- **Men:** 122 men; users scored higher on ED symptoms ([Linardon & Messer 2019, *Eat Behav*](https://doi.org/10.1016/j.eatbeh.2019.02.003)) [V].
- **EAT 2010–2018** (n = 1446): diet- and fitness-app users had more disordered weight-control and muscle-building behaviours ([Hahn 2022, *Prev Med*](https://doi.org/10.1016/j.ypmed.2022.106967)) [V].
- **Motivation matters.** Using apps *for weight management* predicted disordered behaviours (β = 0.894, p = .012). Using them for "healthy eating" did not clearly do so (p = .052) ([Hahn 2024, *J Eat Disord*](https://doi.org/10.1186/s40337-024-01069-x)) [V].

**Trials:**
- 250 adults with BMI ≥ 27, randomised for 12 months to MyFitnessPal, daily weighing and other arms, showed **no difference in EDE-Q** ([Jospe 2018, *Obes Sci Pract*](https://doi.org/10.1002/osp4.168)) [V].
- 200 low-risk university women on one month of MyFitnessPal showed no increase in ED risk ([Hahn 2021, *JAND*](https://doi.org/10.1016/j.jand.2021.06.311)) [V].

**Reviews:**
- "Cross-sectional evidence suggests that the use of diet and fitness apps is associated with disordered eating" ([Anderberg 2025, *Body Image*](https://doi.org/10.1016/j.bodyim.2024.101836)) [V].
- "it is currently not possible to conclude if they increase disordered eating" ([Moody 2025, *EERR*](https://doi.org/10.1002/erv.70006)) [V].

**Muscle-gain users are not exempt.** Bodybuilding prep carries "increased risk of developing eating and body image disorders" (Helms 2014) [V]. Unhealthy muscle-building behaviours appear in Hahn 2022 [V].

**Design harms named by people with eating disorders.** Interviews ([Eikey 2021, *BJPsych Open*](https://doi.org/10.1192/bjo.2021.1011)) [V] identified:
- "That red number would scare me";
- green "under budget" rewards that turn eating into "a game to beat the calories";
- streaks;
- weight projections ("If every day were like today, you would weigh…");
- **a "you are likely not eating enough" warning that some read as encouragement**.

**The Tessa chatbot.** NEDA's chatbot gave calorie-deficit and weigh-in advice and was pulled in May 2023 [S]. That is directly relevant to the voice coach.

**Design rules** [C, each tied to the evidence above]:

1. **Numbers are optional, and the default is protein-only.**
   - `numbersMode`:
     - `protein_only` (the default for every new user): only protein grams, or servings for youth;
     - `full`: calories + protein, opt-in with a one-time note;
     - `no_numbers`: log foods, see only food groups and a "plate" picture.
   - It can be switched in one tap from the diet screen.
   - Basis: Eikey 2021 ("quick tracking without numbers"); Honary 2019 (rough-estimate logging).
2. **No red, no "over", no "under budget" praise.**
   - Progress is shown as "logged so far: X" against "about Y"; beyond the target simply shows the number.
   - No colour or copy judges a day as good or bad.
   - Sona gold stays reserved for PRs (ADR-014). **Never** use it for eating less.
   - The protein ring may celebrate *reaching* protein. Nothing celebrates low calories.
3. **No diet streaks, no logging streaks, no "perfect day" badges.**
   - Diet logging never feeds the Rishta meter or the gym streak (ADR-009/027).
   - Missing days are just empty.
4. **No goal weight, no weight projections, no "X kg by date".**
   - The weight trend is opt-in, shown as a smoothed line with no colour.
   - Teens and pregnant users never see it.
5. **Rate and floor guards.** The engine never sets a target that breaks §1.5.
   - Weight loss faster than 1%/week triggers *more food* (§1.6), framed as muscle protection, never as praise.
6. **Low-intake check-in, asked as a question, not a warning.**
   - **Triggers:**
     - logged intake below the floor on ≥ 5 of the last 7 days (fasting days excluded); or
     - the weight trend falling > 1%/week on two checks while on fat loss; or
     - a trend falling > 0.5%/week while *not* on fat loss.
   - **The prompt:** "Kuch din se kam khaana log hua hai — bas log karna reh gaya, ya sach mein kam khaaya ja raha hai?"
     - "Bas log karna reh gaya" → dismiss for 14 days.
     - "Haan, kam ho raha hai" → a warm card:
       - why enough food matters (strength, periods, mood, focus);
       - a one-tap switch to `no_numbers`;
       - "baat karni ho toh" with **Tele-MANAS 14416 / 1-800-891-4416** (free, 24×7, 20 languages);
       - **112** for emergencies;
       - and "doctor se milna".
   - **At most once every 14 days.**
   - **Never phrased as "you're not eating enough!"**, because of Eikey's finding.
   - **For under-18s**, the engine still computes logged kcal *internally*, never shown, against the adult floors, because teens are where this check matters most. The weight-trend triggers never apply to them.
7. **Physical warning signs in copy**, not in a quiz: missed periods, dizziness or fainting, feeling cold all the time, constant thoughts about food. These come from the REDs indicators (Mountjoy 2023) [V]. They appear in the check-in card as reasons to see a doctor.
   - **Do not** use 30 kcal/kg fat-free mass as a hard number. The IOC itself warns "there are risks in setting a definitive clinical threshold of EA" [V], and the app has no fat-free mass anyway.
8. **No SCOFF or other screening questionnaire in the app.**
   - NICE: "Do not use screening tools (for example, SCOFF) as the sole method" [S].
   - 117 of 180 studies misused SCOFF ([Coop 2024](https://doi.org/10.1007/s40519-024-01656-6)) [V].
   - Its licence status is unknown [U].
9. **Reminders:** at most one a day, off by default, and never "you haven't logged" (Eikey; Honary).
   - Offer a "break lo" button that pauses diet logging for 1–4 weeks without losing anything.
10. **Copy rules:**
    - The banned-topic list in §E.5 already bans food guilt, body judgement and weight-loss framing. It applies to every diet line, including the voice coach.
    - **No Savage lines anywhere in the diet module.**
    - No "cheat meal", "guilt-free", "earn your food", "burn it off" or "clean eating".
    - Food is never "junk", "bad" or "sin". Use "kabhi-kabhi wali cheez".
11. **Exercise is never converted into "food earned".** Training kcal raise the *estimate* (PAL), but are never shown as "you can eat X more".
12. **Helplines:**
    - Tele-MANAS 14416 [V] / 1-800-891-4416 [S] is the primary.
    - 112 for emergencies [S].
    - iCall (TISS) 9152987821 [V] is a non-24×7 extra.
    - **Do not list KIRAN** (merged into Tele-MANAS in 2024 [S]).
    - Re-verify every number before each release.

### 7.5 Diabetes, kidney disease and other conditions: when to defer

**Evidence:**
- **Diabetes is common.** ICMR-INDIAB found **11.4% diabetes and 15.3% prediabetes** in 113,043 adults ([Anjana 2023, *Lancet Diabetes Endocrinol*](https://pubmed.ncbi.nlm.nih.gov/37301218/)) [V].
- **CKD prevalence:** about 13% ([Talukdar 2025](https://pubmed.ncbi.nlm.nih.gov/39763170/)) [V].
- **Hypoglycaemia risk.** People on insulin or sulfonylureas who cut carbs, fast or add exercise risk hypoglycaemia. ADA's Standards of Care, Section 5, has nutrition therapy individualised with a registered dietitian ([ADA 2025, S5](https://doi.org/10.2337/dc25-S005)) [S on the exact recommendation numbers; full text not retrieved].
- **Kidney disease:** KDIGO 0.8 g/kg in CKD G3–G5, and avoid > 1.3 g/kg if at risk of progression [V] (§2.4). Our defaults (1.2–1.8) would breach that.
- **Fluids:** heart failure and advanced CKD can need fluid restriction (general clinical knowledge [S]). So no water target in these cases.
- **CDSCO:** disease-management software is a regulated device (§9.5).

**Rule: a one-time diet screen** [C]. Its four yes/no questions are original wording, not a licensed questionnaire:
1. Do you have diabetes, or take medicine or insulin for blood sugar?
2. Has a doctor told you that you have kidney disease, or asked you to limit protein, salt, potassium or water?
3. Do you have a heart, liver or digestive condition (or had stomach surgery) for which a doctor has given you diet advice?
4. Are you on a diet prescribed by a doctor or dietitian, or do you have a food allergy that needs medical care?

**Any yes → `dietDoctorGuided = true`.** Store only this flag, never the answer (ADR-010 style). Then:
- no calorie, protein or water targets;
- no deficit or surplus;
- no fasting tips;
- logging stays available, with an export to "show this to your doctor or dietitian";
- the copy: "Tumhari sehat ke liye numbers doctor ya registered dietitian set karein — hum log karne mein madad karenge."

**Also, the existing health flags:**
- `clearanceAdvised` and not cleared → maintenance only, no deficit or surplus.
- `locked` or `unwell` → no targets.

**Clear the flag** only when the user explicitly says their doctor set numbers, and enters them as a "custom target". A custom target is shown as "your doctor's numbers" and is never adjusted by the engine.

### 7.6 Supplements: whey and creatine

**Evidence:**
- **ICMR-NIN DGI 2024, Guideline 8:** "…avoid protein supplements to build muscle mass".
  - "Consuming high level of protein, especially in the form of protein supplement powders, is therefore not advisable" [DGI p.60, V].
  - "Protein powders are unnecessary for normal healthy life" [DGI p.61, V].
- **ISSN 2017 protein:** whole food first; supplements are "a practical way of ensuring intake of adequate protein quality and quantity" [V].
- **Indian product quality** ([Philips et al. 2024, *Medicine*](https://doi.org/10.1097/MD.0000000000037724)) [V]:
  - **25 of 36 (69.4%)** products had less protein than labelled.
  - Aflatoxins were found in 5 (13.9%); the paper's own discussion says 4.
  - Pesticide residues were found in 3 (8.3%).
- **Creatine, ISSN** ([Kreider 2017, *JISSN*](https://doi.org/10.1186/s12970-017-0173-z)) [V]:
  - 3–5 g/day maintenance;
  - "no compelling evidence that creatine supplementation negatively affects renal function" in healthy people;
  - youth use only under strict conditions (serious supervised training, a good diet, knowledgeable, and not over the dose).
- **Creatine misconceptions** ([Antonio 2021](https://doi.org/10.1186/s12970-021-00412-w)) [V]: no kidney damage in healthy people; "not an anabolic steroid".
- **FSSAI:** creatine at **max 3 g/day, adults only** [V].
- **AAP parent guidance:** "Creatine does not appear to offer any additional benefit in this age group" [V].

**May say (adults only, never pregnant or breastfeeding, never doctor-guided):**
- Whey is just milk protein: "a convenience, not a requirement". Food first, as ICMR says.
- If you buy one, check for an FSSAI licence and lab-tested batches. Indian testing found many under-labelled (cite Philips 2024 in "Kyun?").
- Creatine monohydrate is the best-studied gym supplement. FSSAI allows up to **3 g/day for adults**. If you have kidney disease, ask your doctor first.

**Must not say:**
- any brand names or links (§9.1);
- "you need whey to build muscle" (this breaches the spirit of FSSAI reg 4(3) and contradicts ICMR);
- any dose above 3 g/day of creatine, or loading protocols;
- any supplement mention to under-18s;
- any disease claim;
- anything about fat burners, testosterone boosters, SARMs or steroids, except "Mat lo. Seriously."
- **No supplement "tracking" badges or streaks.**

### 7.7 Fasting: religious and cultural

**What the fasts are:**
- **Hindu vrat** (Navratri 8–9 days; Ekadashi; weekly fasts) [V]:
  - Typical permitted foods are sabudana, singhara, kuttu, sama rice, makhana, potato, sweet potato, milk, curd, paneer, lassi, chaach, nuts and fruit.
  - Grains, pulses, onion, garlic and non-veg are avoided.
  - Fried, high-GI food is the nutrition concern ([Gupta 2017, *IJEM*](https://doi.org/10.4103/2230-8210.196009)).
  - Fasts usually run "from dawn to moon-rise or … star-rise", and Navratri is "more like celebrations" with sweets and fats ([Kalra 2015, *IJEM*](https://doi.org/10.4103/2230-8210.149314)) [V].
  - Ekadashi excludes grains and legumes; *nirjala* Ekadashi is waterless [S].
- **Ramadan (roza)** [V]:
  - **IDF-DAR 2021** ([Hassanein, *DRCP*](https://doi.org/10.1016/j.diabres.2021.109185)) uses high / moderate / low risk categories for people with diabetes.
  - It recommends a pre-Ramadan assessment 6–8 weeks ahead.
  - "All pregnant women have the right not to fast."
  - Pricking the finger for a glucose test does not break the fast.
  - **Break the fast** at glucose < 70 mg/dL or > 300 mg/dL, or with symptoms ([Ibrahim 2020, *BMJ Open DRC*](https://doi.org/10.1136/bmjdrc-2020-001248)) [V].
- **Ramadan and training** [V]:
  - Energy, carbohydrate and water intake fall, but protein and lean mass stay stable ([Trabelsi 2023 meta-analysis, *J Am Nutr Assoc*](https://doi.org/10.1080/07315724.2021.2000902)).
  - Training "close to or after sunset may have advantages"; prioritise sleep ([Maughan 2012, *J Sports Sci*](https://doi.org/10.1080/02640414.2012.696205)).
- **Jain** [V]:
  - Paryushan lasts 8 days (Shwetambar) or 10 days (Digambar).
  - *Ratri bhojan tyag* means no food after sunset, sometimes no water either.
  - Upvas, bela and tela (water-only, 1–3+ days) are "high-risk" for anyone on glucose-lowering drugs ([Julka 2017, *IJEM*](https://doi.org/10.4103/2230-8210.192489)).
  - Water-only fasts of 3–30 days in 110 people raised fasting glucose and cortisol (Sanchetee et al. 2020, *Indian J Endocrinol Metab* 24(2):187–90) [V; DOI not confirmed].
- **Karva Chauth:** sunrise to moonrise, no food or water, about 12–15 h (Kalra 2015) [V].
- **Lent:** reduced meals and no meat on set days [S].
- **Sikhism** does not treat fasting as spiritual merit [S]. So the app must never assume a religion from a fasting toggle.

**Rules [C, synthesis]:**

1. **"Aaj vrat/roza hai" day toggle.** Kinds:
   - `vrat` (phalahar), `nirjala` (no water), `roza`, `jain_upvas` (water only), `ekadashi`, `karva_chauth`, `other`.
   - It is a neutral label the user picks. It is stored per day on the device and **never inferred**.
   - Multi-day presets: Navratri 9 days; Ramadan for the month; Paryushan 8 or 10 days.
2. **On a fasting day:**
   - no "under target" anything;
   - the day is **excluded** from 7-day intake averages, the low-intake check-in and rate calibration;
   - the day is never counted as a "weight-loss win";
   - there is **no "make up for it" logic**, either in compensatory eating suggestions or "eat less tomorrow".
3. **Food search filters follow the fast:**
   - `vrat`: hides grains, pulses, onion and garlic; shows sabudana, kuttu, singhara, rajgira, samak, makhana, potato, dairy and fruit.
   - `ekadashi`: hides grains and legumes.
   - `roza`: eating slots become **Sehri / Iftar / Raat**.
   - **The protein coach adapts:**
     - vrat: dairy, makhana, peanuts, rajgira ("sabudana mostly starch hai — saath mein dahi ya paneer");
     - roza: split protein across 2–3 night-time occasions (daily ÷ 3), water spread through the eating window, and training near or after iftar (Maughan 2012).
4. **Waterless and long fasts** (`nirjala`, `jain_upvas`, `karva_chauth`, and `roza` in heat):
   - show one plain safety card: "Garmi ya heavy training ke din bina paani ka fast mushkil ho sakta hai — chakkar, ulti ya bahut kamzori lage toh fast todna theek hai, aur doctor se baat karna."
   - and suggest light training that day.
   - Never tell anyone *not* to fast. It is their practice.
5. **Pregnant, breastfeeding, under-18, doctor-guided or `clearanceAdvised`** → on any fasting toggle, show: "Fast rakhne se pehle apne doctor se zaroor poochho — kuch logon ke liye fast rakhna safe nahi hota, aur dharm bhi aksar chhoot deta hai."
   - For doctor-guided users, add the IDF/ADA break-the-fast thresholds as information only (< 70 or > 300 mg/dL), **never medication advice**.
   - Basis: IDF-DAR; Ibrahim 2020 ("Children with type 1 diabetes should strongly be advised not to fast"); NHS GG&C, which lists pregnancy and anorexia among exemptions [V].
6. **Copy:** respectful and specific to the practice, never jokey about religion (§E.5 bans identity jokes). No "cheat day" framing of festival food. Festival food is just food.

---

## 8. Indian dietary patterns the module must respect

### 8.1 Diet patterns: user-chosen, never inferred

| Pattern | Excludes | Main protein sources | Notes |
|---|---|---|---|
| `veg` (lacto-vegetarian) | meat, fish, egg | dal, chana, rajma, paneer, curd, milk, soya, peanuts | The most common pattern. Dairy carries quality (§2.5) |
| `egg` (eggetarian) | meat, fish | the above + eggs | |
| `nonveg` | none by default | the above + chicken, fish, mutton, eggs | Separate opt-out chips: "beef nahi", "pork nahi", "sirf halal", "sirf jhatka". These are stored, never inferred, and shown neutrally |
| `jain` | meat, fish, egg, honey; **root and underground vegetables** (potato, onion, garlic as *ananthkay*) [S, V for onion/garlic/potato] | dal, chana, moong, rajma, paneer, curd, milk, soya, peanuts, makhana | Carrot, radish, beetroot, ginger, sweet potato, etc. are commonly excluded too [U: not named in the sources read]. So pre-tick them as "kandmool" with an edit option. Strictness varies: an optional "sunset ke baad nahi" eating window; strict practitioners avoid stored-overnight or fermented food and green leafy vegetables on some days [S]. Make these **user toggles, not defaults**. Sprouts: some avoid them [U], also a toggle |
| `vegan` | all animal foods, including dairy and ghee | soya, tofu, dal, chana, rajma, peanuts, besan, soy milk | +0.2 g/kg protein (§2.1); the B12 note (§4); calcium from ragi, til and fortified soy milk |

**A fasting day** (§7.7) is an overlay on any pattern.

### 8.2 Regional staples the food list must know (illustrative, not exhaustive)

| Region | Staples |
|---|---|
| North | roti/phulka, paratha, dal (arhar, moong, urad, chana), rajma-chawal, chole, kadhi, paneer dishes, curd/lassi/chaas, sarson-makki (seasonal) |
| South | rice, idli, dosa, uttapam, sambar, rasam, curd rice, kootu, poriyal, coconut chutney, ragi mudde/dosa, appam, upma |
| East | rice, maacher jhol (fish curry), dal, posto, mustard oil, luchi, chhena; litti-chokha and sattu (Bihar), dalma (Odisha) |
| West | jowar/bajra bhakri, poha, thepla, dhokla, dal-bhaat, usal/misal, varan-bhaat, kokum-sol kadhi, fish curry (Konkan/Goa) |
| North-East | rice, fish and pork dishes, fermented foods (axone, bamboo shoot), boiled greens, black sesame |
| Everywhere | chai (with milk and sugar: count the milk), namkeen, biscuits, samosa/pakora, mithai: "kabhi-kabhi wali cheezein" |

**Millets** (ragi, jowar, bajra, kodo, foxtail, little millet) may make up **30–40% of cereals by raw weight**, according to DGI [V]. Show them as normal cereals, not as "superfoods".

### 8.3 Norms of the "ghar ka khana" thali

- **Plate shape** (DGI My Plate) [V]:
  - vegetables, fruit and leafy greens are "essentially half the plate";
  - then cereals;
  - then pulses, eggs or meat;
  - then milk/curd, nuts and a little oil.
- **Typical thali protein** [approx, reconcile with the food database]:
  - 2 rotis (60 g atta) ≈ 7 g
  - 1 katori dal (30 g raw) ≈ 7 g
  - sabzi ≈ 2 g
  - 1 katori rice ≈ 3–4 g
  - 100 g curd ≈ 3–4 g
  - **Total: about 22–24 g per thali.** Two thalis plus breakfast and chai land near the population average of 60–70 g (§2.5).
- **Visible fat:** DGI gives 20–50 g a day, and ≤ 27–30 g on a 2000 kcal diet [V].
  - Home tadka varies a lot. The food database should hold "kam tel / normal / zyada tel" variants instead of pretending to know.
- **Logging should be thali-native:**
  - "ek thali: 2 roti, dal, sabzi, chawal, dahi" as a one-tap template;
  - portions in **katori, chammach, roti, glass and piece**, not grams.
  - (This is UX, for R3, but it is a precondition for honest numbers.)
- **Protein top-ups belong inside the thali:** "dal ki ek katori aur", "dahi add karo", "paneer/anda/chicken ki ek serving", "chana chaat shaam ko". The aim is not a separate "diet food".
- **Respect:**
  - Food is never "bad".
  - Ghee and mithai at festivals are fine.
  - No "Indian food is unhealthy" framing.
  - No pushing Western swaps (oats or quinoa over poha or dalia).

---

## 9. Legal and regulatory caution (India)

Nothing here is legal advice. Items marked **[Lawyer]** need one before launch. Sources were read in the primary text unless tagged.

### 9.1 FSSAI

**Health Supplements / Nutraceuticals Regulations:**
- **Which text is in force.** The 2016 rules as amended (in force 6 Sept 2021, compliance from 1 Apr 2022) were read [V]: https://faolex.fao.org/docs/pdf/IND168163.pdf
  - A 2022 replacement draft ([FSSAI draft 24 Jun 2022](https://fssai.gov.in/upload/uploadfiles/files/Draft_Notification_Health_29_06_2022.pdf)) [V] has been run through interim "operationalisation" orders, most recently from 1 Jul 2024 [S].
  - Whether it has been finally gazetted is [U][Lawyer].
- **Who it binds.** It covers those who "manufacture, pack, sell, offer for sale, market or otherwise distribute or import" these foods [V]. **An information-only app is not the target.**
  - FSS Act s.53 penalises anyone who publishes an advertisement that "falsely describes any food" or misleads about it, with a penalty of up to ₹10 lakh [S]. So product talk must stay accurate. [Lawyer]
- **Creatine.**
  - Schedule VI: "Creatine … 3 g / day, Max (for adults only)" [V].
  - It is permitted as a nutraceutical or sports-food ingredient, not as a "health supplement".
  - So **any app mention of creatine must say adults only and give no dose above 3 g/day**. FSSAI's cap is stricter than the 3–5 g in the ISSN literature (§7.6).
  - Caffeine: ≤ 3 mg/kg/day, ≤ 300 mg/day and ≤ 200 mg per dose, "only for adults and not recommended for pregnant and lactating women" [V].
- **Label warnings** health supplements must carry [V]:
  - "NOT FOR MEDICINAL USE";
  - not a substitute for a varied diet;
  - keep out of children's reach;
  - **no claim of "preventing, treating or curing a human disease"**.
- **"Food for sportsperson"** front-of-pack [V]:
  - "FOR SPORTSPERSON ONLY";
  - "Recommended to be used under medical advice by a physician or certified dietician or nutrition professional only";
  - "not to be used by pregnant, nursing and lactating women or by infants, children under 5 years and elderly".

**Advertising and Claims Regulations 2018** ([compendium](https://fssai.gov.in/upload/uploadfiles/files/Compendium_Advertising_Claims_Regulations_16_11_2021.pdf)) [V]:
- **Who it binds.** Food businesses and "marketers", including "e-platforms … promoting their products or influencing consumer behaviour".
  - An app that names no products is arguably outside it.
  - **Brand recommendations or affiliate links bring it in.** [Lawyer]
- **Principles worth adopting anyway:**
  - reg 4(2): no encouraging excess consumption;
  - reg 4(3): never imply "a balanced and varied diet cannot provide appropriate quantities of nutrients";
  - reg 4(10): never undermine healthy lifestyles;
  - reg 10(1): no prevent, treat or cure claims;
  - reg 10(2): no "recommended by … professionals" wording.

### 9.2 Drugs and Magic Remedies (Objectionable Advertisements) Act 1954

- **s.3** bars advertising a "drug" (which includes "any substance intended … for … treatment or prevention of disease") for conditions in the Schedule [S].
- **The Schedule includes:**
  - 9 Diabetes;
  - 26 Heart diseases;
  - 27 High or low blood pressure;
  - **38 Obesity**;
  - 47 Stature of persons (height).
- A 2020 draft amendment would extend it explicitly to internet and website ads and grow the list to 78 conditions [S; status unenacted, U].
- **Rule:** the app never links any food, supplement or plan to curing, treating or preventing obesity, diabetes, blood pressure or heart disease, or to "height badhao". [Lawyer]

### 9.3 Consumer protection and advertising

- **CCPA Guidelines for Prevention of Misleading Advertisements 2022** [S]: they apply to "all advertisements regardless of form, format or medium".
  - Disclaimers cannot cure a misleading claim.
  - Ads aimed at children may not make unsubstantiated health or nutrition claims.
- **ASCI** ([code book](https://www.ascionline.in/wp-content/uploads/guidelines/ASCI_Codes_Guidelines_Book.pdf)) [V] covers the app's **store listing and social posts**:
  - no misleading by exaggeration or omission;
  - no "lose X kg" claim saved by a fine-print calorie disclaimer;
  - no implying an overweight person can't find a job or partner;
  - no fabricated before/after images;
  - health/nutrition influencers must disclose qualifications (2025 addendum).
- **Marketing rule:** no before/after, no "X kg in Y days", no body-shaming.

### 9.4 Dietitian and nutritionist are regulated titles

- **NCAHP Act 2021** ([text](https://PRSINDIA.org/files/bills_acts/acts_parliament/2021/National%20Commission%20for%20Allied%20and%20Healthcare%20Professions%20Act,%202021.pdf)) [V]: the Schedule lists "Nutrition Science Professional", covering "Dietician (including Clinical Dietician…)" and "Nutritionist (including … Sports Nutritionist)".
  - s.15 restricts practice to registered professionals.
  - s.57 fines anyone who "takes or uses the description" while unregistered.
  - Whether the registers are operational yet is [U][Lawyer].
- **Rule:** the app never calls itself, or any feature, a "dietitian", "nutritionist", "AI dietitian" or "nutritionist-approved". It says "general guidance" and "talk to a doctor or a registered dietitian".

### 9.5 Medical-device software (CDSCO)

- **CDSCO's guidance** (Doc CDSCO/MD/GD/MDSW/01/2026, [PDF](https://www.cdsco.gov.in/opencms/export/sites/CDSCO_WEB/Pdf-documents/Guidance-document-on-Medical-Device-Software-under-MDR-2017.pdf)) [V] excludes "software … merely intended for general wellness, promoting a healthy lifestyle … provided it is not intended for any medical purposes".
  - Wellness software "should not be making any reference to diseases or disorders".
  - A "behavior-change and digital therapeutics platform intended to mitigate the progression of chronic diseases (e.g., Type 2 diabetes…)" **is** a regulated device, as is anything calculating insulin doses.
- **Rules:**
  - no diabetes-management or "reverse diabetes" features;
  - no carb-to-insulin calculators;
  - no disease-specific diet plans.
  - That is a second, legal reason for doctor-guided mode (§7.5). [Lawyer]

### 9.6 Data protection (DPDP 2023, Rules 2025)

These points extend §G.4 of the repo research [V for the Act text]:
- **The personal/domestic exclusion.** The Act does not apply to data "processed by an individual for any personal or domestic purpose" (s.3(c)(i)). A local-only diet log fits the same argument as v1.
- **No special category for health.** DPDP has no "sensitive data" category; sensitivity matters only for Significant Data Fiduciary status (s.10).
  - The SPDI Rules 2011 list health conditions and medical records as sensitive, **not religion**, and lapse in May 2027.
- **Children (s.9):** verifiable parental consent, no "detrimental effect on the well-being of a child", and no tracking, behavioural monitoring or targeted ads for under-18s. Rule 10 starts about 13 May 2027 [S].
- **Diet data is unusually revealing.**
  - Vrat days, Ramadan fasting, Jain or halal preferences, and beef or pork choices can reveal **religion and caste**.
  - Health flags reveal pregnancy, diabetes and kidney disease.
- **Rules [C]:**
  1. All diet data stays in IndexedDB on the device, like v1 (ADR-002), and goes into the backup export.
  2. Fasting types are stored as neutral ids (`fast_kind: 'roza' | 'vrat' | …` only if the user picks one). Nothing is ever inferred.
  3. Diet patterns are user-chosen and never guessed from foods.
  4. The minimal-flags principle from ADR-010 applies to the new medical gate (store `dietDoctorGuided: true`, not the condition).
  5. Any future sync or analytics needs the full s.9 child regime, or must exclude under-18s.
  6. The export file warning (§G.5a) is extended to mention diet and fasting data.

---

## 10. Engine parameters (code-ready)

Pure functions in `src/core`, following ADR-004. Every output carries a `reasons[]` list, so "Kyun?" can print each step.

```ts
// ---- inputs (existing Profile + 3 new diet answers) ----
// Profile: age, sex, heightCm, weightKg, experience, goal, daysPerWeek, sessionMinutes, health{pregnant, clearanceAdvised, locked, unwell}
// New (diet onboarding): dayActivity: 'sitting' | 'on_feet' | 'physical'   (default 'sitting')
//                        pattern: 'veg' | 'egg' | 'nonveg' | 'jain' | 'vegan'
//                        dietDoctorGuided: boolean   // §7.5 screen; only this flag is stored
//                        breastfeeding: boolean      // §7.2; add to the pregnancy question
//                        numbersMode: 'full' | 'protein_only' | 'no_numbers'   // §7.4; default 'protein_only'; youth: 'full' unavailable
//                        fastDays: Record<isoDate, FastKind>                    // §7.7; user-picked, never inferred

MSJ_CONST = { male: 5, female: -161, unspecified: -78 }               // Mifflin 1990
PAL_BASE  = { sitting: 1.40, on_feet: 1.55, physical: 1.75 }          // ICMR 2020 / FAO 2004
PAL_PER_WEEKLY_TRAINING_HOUR = 0.025                                  // FAO 2004 (+0.2 per 7 h) ≈ MET calc
PAL_MAX = 2.0
KCAL_ROUND = 50

DEFICIT_PCT_BY_ASIAN_BMI = [[23, 0.10], [27.5, 0.15], [Infinity, 0.20]] // ISSN 2017 + DGI cut-offs
DEFICIT_MAX_KCAL = 500                                                // Murphy & Koehler 2022
SURPLUS_PCT = { beginner: 0.10, intermediate: 0.10, advanced: 0.05 }  // Iraki 2019
SURPLUS_MAX_KCAL = 400                                                // [C]
KCAL_FLOOR = { female: 1200, male: 1500, unspecified: 1500 }          // Jensen 2013 lower bounds
KCAL_NEVER_BELOW = 800                                                // VLCD line, Jensen 2013 (assertion)
NO_DEFICIT_BELOW_BMI = 18.5

PROTEIN_G_PER_KG = { general: 1.2, strength: 1.6, muscle: 1.6, recomp: 1.8, fat_loss: 1.8 } // ISSN, Morton
PROTEIN_VEGAN_BONUS = 0.2                                             // Reid-McCann 2025 [C]
PROTEIN_MAX_G_PER_KG = 2.2                                            // Morton 2018 upper CI
PROTEIN_MAX_ENERGY_SHARE = 0.35                                       // inside ICMR UL (<40%)
PROTEIN_SENIOR = { min: 1.2, max: 1.5 }                               // PROT-AGE 2013
PROTEIN_TEEN = 1.2                                                    // [C] > ICMR RDA, food-first
REF_WEIGHT_BMI = 25                                                   // W_ref = min(W, 25·H²) [C]
MEALS_PER_DAY = 4                                                     // ISSN 2017 / Schoenfeld & Aragon 2018
PROTEIN_ROUND = 5

FAT_SHARE_DEFAULT = 0.25; FAT_MIN_G = 20; FAT_MIN_G_PER_KG = 0.5       // ICMR 2020; Iraki 2019
CARB_MIN_G = 130                                                      // ICMR 2020 (100–130)
FIBRE_G_PER_1000_KCAL = 15                                            // ICMR 2020 (30 g/2000 kcal)
WATER_DEFAULT_GLASSES = 8                                             // DGI 2024 (≈2 L)

RATE_GUARD = { lossFastPctPerWeek: 1.0, gainFastPctPerWeek: { default: 0.5, advanced: 0.25 },
               stepKcal: 150, minDaysBetweenAdjust: 14, maxCumulativePctOfTdee: 0.15 }  // Helms 2014, Iraki 2019 [C]
LOW_INTAKE_CHECKIN = { days: 7, belowFloor: true }                    // §7.4
```

**Decision order:** the first matching gate wins, and each gate is a reason in "Kyun?".
1. `age < 13` → impossible; already blocked by ADR-010.
2. `health.locked || health.unwell` → the diet module shows logging only, with no targets ("pehle theek ho jao").
3. `dietDoctorGuided` → logging only, no targets, no water target, no fasting tips (§7.5).
4. `pregnant || breastfeeding` → no deficit and no calorie target; information panel with the ICMR additions (§7.2).
5. `age < 18` → no calorie number, no deficit or weight goal, protein as servings (§7.1).
6. `clearanceAdvised && !clearedAt` → maintenance only (no deficit or surplus), with the "speak to your doctor" line, mirroring conservative mode.
7. `age ≥ 65` → deficit only if BMI ≥ 27.5, capped at 10% and 300 kcal; rate guard at 0.5%/week; surplus ≤ 5%; protein 1.2–1.5 (§7.3).
8. Otherwise → §1–§2 as written.

Then the floors (§1.5) and the protein caps (§2.4) apply last, and the numbers mode (§7.4) decides what is *displayed*. It never changes what is computed.

---

## 11. Copy (plain, warm, no jokes on safety screens)

These are drafts for the copy owner. They follow §E (gender-neutral grammar, worst-week test) and §G.5 (plain, warm wording on health screens). **No Savage variants.**

**(a) Not medical advice, diet version** (shown in diet onboarding and in More):
> FitAashiq's food numbers are general estimates for healthy adults, not medical or dietetic advice. They can be off by 10% or more for any one person. If you have diabetes, kidney, heart or liver disease, are pregnant or breastfeeding, take regular medicine, or have had an eating disorder, please let a doctor or registered dietitian set your numbers.

**(b) Fat loss chosen at BMI < 18.5:**
> Your weight is already on the lighter side for your height, so we won't set a calorie cut. Let's focus on strength and enough protein instead. If you're worried about your weight or eating, a doctor is a good person to talk to.

**(c) The floor binds** (the deficit is about zero):
> Your estimated needs are already close to the minimum we'd ever suggest, so we won't cut further. Progress will come from training and protein. Slow and steady keeps your muscle.

**(d) Losing faster than 1% a week:**
> Weight is coming down quicker than we'd like. Fast loss tends to take muscle with it, so we've added about 150 kcal. Thoda dheere, par pakka.

**(e) Youth:**
> Growing bodies need plenty of food, so FitAashiq doesn't set calorie targets or weight goals for under-18s. Eat regular meals, with some protein each time. If you're worried about your weight or eating, talk to a parent, a doctor, or Tele-MANAS on 14416 (free, any time).

**(f) Pregnancy and breastfeeding:**
> We don't set calorie cuts during pregnancy or breastfeeding. For reference, ICMR suggests about +350 kcal a day from the second trimester (+600 while breastfeeding in the first six months) and extra protein. Your doctor knows your numbers best.

**(g) Doctor-guided mode:**
> Thanks for telling us. With this condition, your food numbers should come from your doctor or a registered dietitian, so FitAashiq won't set targets. You can still log meals and export them to show at your next visit.

**(h) Low-intake check-in** (a question, not a warning):
> Kuch din se kam khaana log hua hai. Bas log karna reh gaya, ya sach mein kam khaaya ja raha hai?

**(h2) If "sach mein kam"**:
> Thanks for being honest. Eating too little for a while can show up as low energy, dizziness, missed periods, feeling cold, or food on your mind all the time. You can switch off all numbers here with one tap. If you'd like to talk to someone, Tele-MANAS is free and open 24×7 on 14416. In an emergency, call 112.

**(i) Supplements card** (adults only):
> You don't need supplements to build muscle. Food can cover it. If you choose whey, it's just milk protein; look for an FSSAI licence and lab-tested batches. Creatine monohydrate is the best-studied option, and FSSAI allows up to 3 g a day for adults. Kidney problem ho toh pehle doctor se poochho.

**(j) Fasting day, flagged user:**
> Fast rakhne se pehle apne doctor se zaroor poochho. For some people fasting isn't safe right now, and most traditions make room for that.

---

## 12. Open questions, [U] and [Lawyer] items

**[Lawyer]:**
1. Whether the 2022 FSSAI nutraceutical draft is now final, and whether any FSSAI or FSS Act s.53 duty touches an information-only app that names creatine or whey generically.
2. NCAHP Act: are the registers live? Confirm that "general guidance" wording is enough.
3. CDSCO's wellness exclusion applied to calorie and protein targets, and to the doctor-guided logging export.
4. DPDP: whether youth-mode diet logging, held locally only, raises any s.9(2) "well-being" duty. The religion-revealing fasting data is a policy question, though no statute treats religion specially now.
5. The DMR Act Schedule, including "Obesity", applied to store-listing copy.

**Citation check:**
- I resolved every DOI in §1–§2, plus these, against Europe PMC: Kreider 2017, Antonio 2021, Philips 2024, Trabelsi 2023, Maughan 2012, Ibrahim 2020, IDF-DAR 2021, Gupta 2017. All matched.
- One DOI I had written from memory (Sanchetee 2020) did not resolve and was replaced by the plain journal citation.
- The DOIs in §7.1 and §7.4 come from the ED research track, which read each abstract or full text. They were not re-resolved, because the API slowed down.

**[U] / [S] to re-check before shipping:**
- **Fibre:** ICMR 30 vs 40 g/2000 kcal ([SR] says 30; press coverage says 40). We use 15 g/1000 kcal and show it only as a soft line.
- **Sodium:** DGI says 2000 mg in one place and 2300 mg in another. Copy uses "5 g salt", which DGI states plainly.
- **ICMR BMR correction:** "another 5%" in [BN] vs "10% / 9%" in [SR]. It is not used by our engine, because we use MSJ.
- **Activity tiers:** ICMR's moderate and heavy PALs (1.8 / 2.3) are [S]. The 1.55 / 1.75 tiers are anchored to FAO [V].
- **MSJ in Indians:** no good study in general or obese adults [U]. The weight-trend calibration (§1.6) is the mitigation. **Recommend logging calibration deltas locally** to evaluate later. Note this stays on the device, with no analytics.
- **DIAAS values:** exact values for whey, soy and cereals are [S]; the categories are [V].
- **The food protein values in §2.6 and §8.3** are approximate. Reconcile them with the food-database track (IFCT 2017).
- **Helplines:** Tele-MANAS 1-800-891-4416 is [S] (14416 is [V]); 112 is [S]; the Vandrevala number is [S]. Re-verify each before release.
- **AAP 2016:** the five strategies are [S], via a press release. The exact numbered recommendations are not quoted.
- **WHO 2023 fibre** (≥ 25 g/day) is from memory and was not re-fetched.
- **The Compendium of Physical Activities 2024 MET codes** for resistance training were not re-fetched. The 0.025 PAL/hour factor is also independently anchored to FAO 2004 [V].
- **ESPEN 2019 geriatrics specifics** (e.g. "about 500 kcal" restriction) were not retrieved. We used the 2022 practical guideline abstract [V] and set our own stricter cap (≤ 10% and ≤ 300 kcal) [C].

**Product decisions this report hands to the brief owner:**
- Add one onboarding question (daily activity), a breastfeeding flag, the four-question diet screen (§7.5) and `numbersMode` (§7.4). Each needs a settings field that round-trips through backup (V2_BRIEF data rules).
  - The diet module itself needs its own tables (ADR-019 already plans `diet_*`). That conflicts with v2's "no Dexie schema change" rule unless diet ships as v3.
- **Default `numbersMode = 'protein_only'`.** This is the most protective default that still serves a gym audience: protein is the number that matters most to them (§2), and calories stay one tap away.
