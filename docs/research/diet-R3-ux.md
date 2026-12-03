<!-- R3-ux.md · Diet feature: UX research and design for FitAashiq -->

# R3 · "Khana": the diet feature, researched and designed

**Researcher brief:** design what could be the best diet tracker ever for FitAashiq: offline, private, Hinglish, protein-first, never shaming.
**Scope of this report:** user research (with sources), the feature set, the screen flows, wireframes, the wow moments, and what not to build. The nutrition science rules (targets, safe ranges, who sees what) belong to the parallel science researcher; this report designs for "numbers optional, never shaming" and marks each place where the science rules slot in as **[SCIENCE]**.
**Date:** 3 Dec 2026. Nothing in the repo was edited.

## TL;DR

**The bet.** Every tracker people quit has one or more of these problems:
- it is slow;
- it guesses badly at home-cooked food;
- it paywalls the basics;
- it makes people feel guilty.

FitAashiq's diet module, **"Khana"**, answers each one:
- **speed** through one-tap repeat meals and Hinglish typing;
- **Indian truth** through katoris, rotis, thalis, recipes, vrat and a one-time calibration of *your* katori and roti;
- **protein as an "add" goal** in a steel dabba that fills and never turns red;
- **a gym bridge** built on the event the app already owns, the end of a workout.

Everything is offline, drawn in code and free.

**Top 10 features, by value**
1. **One-tap repeat meals.** "Abhi kya khaya?" predictions, "Kal jaisa" and auto-suggested templates. Most meals are repeats; how often people log matters more than how long they spend (§3.3a–c).
2. **Pyaar ka Dabba.** A protein-first meter with a target *band*, three number levels (Bas thali / Sirf protein / Poora hisaab), no red and no "over" (§3.4).
3. **Hinglish search and "bol-chaal" parsing.** "do roti dedh katori dal" becomes three entries. It forgives misspellings, uses a curated alias table, and learns your spellings on the phone (§3.3d).
4. **Household units you can see, calibrated once.** Visual katori, roti, glass, mutthi and plate pickers on NIN's 200 ml katori, plus "Meri katori, meri roti" (§3.3e).
5. **Day types that respect life.** Vrat, roza, nirjala, bimaar, safar, shaadi and "aaj nahi gina". There is no streak, a week can't break, and pausing is a legitimate state (§3.6, §3.9).
6. **Ghar ki Rasoi.** Build "Mummy ki dal" once, with tadka and patli/gaadhi levers, Pateela mode for shared pots, and "lagbhag" honesty (§3.5).
7. **The Thali builder.** Tap your usual items onto a steel thali drawn in code and the katoris fill. "Kal wali thali" makes it two taps (§3.3f).
8. **"Kami kaise poori ho?"** Gap-closing suggestions built only from *your* foods, aware of diet type, vrat and Jain rules, and budget-friendly (§3.4).
9. **The gym bridge.** A post-workout protein row on the Summary, muscle chitthi that thank you for the rajma, and leg-day lines. **No Rishta points from food** (§3.7).
10. **Hafte ka Menu and Rasoi ki Yaadein.** A weekly dhaba-chalkboard report, nameless share cards, and badges for variety and showing up, never for amounts (§3.8).

**The three wildest ideas** (§6)
- **The "Shukriya" card:** tracking turned into a thank-you to whoever cooked, for the family WhatsApp group.
- **"Marammat":** after a workout, each protein log draws a symbolic gold stitch across the muscles you trained.
- **The festival thali that sings:** the thali dresses for Diwali, Navratri, Eid and Holi, and synthesised steel "tings" make a full thali play a chord. A "Shaadi mein hoon" day turns the dabba into a buffet plate with nothing counted.

**Where it lives.** It is opt-in. Once turned on, it adds a centre **Khana** tab, a 72 px Home row, a Summary nudge and a settings section. Turning it off removes all four (§3.10).

**Biggest risks**
- **The food data licence.** IFCT needs NIN's written permission to go into a product, the INDB repository has no licence and over-counts frying oil, and no open Indian dish set with katoris exists (§2.3).
- **A Dexie schema change**, which needs a v3 ADR (§3.12).


---

## 1. What the app is today (style study)

I read `docs/V2_BRIEF.md` and ADR-027 to ADR-031 and looked at the pass-83 screenshots (Home, Summary, story card, Rishta sheet, Yaadein, Progress, the workout logger, More, Welcome). The diet feature has to feel like the same product, so these are the rules I designed to:

- **Black, pink and gold, with gold reserved for "earned".** The everyday card is black glass with a pink breath in one corner (`--card-love`). Gold only marks something earned (`--card-gold`, ADR-031). A diet feature must never spend gold on "ate a lot" or "ate little". Gold is for consistency, variety and a full protein dabba.
- **A love story, told through objects.** The gym is the beloved. A workout is a "date", the history is a "Rishta" with seven levels, muscles write letters ("chitthi"), records are rubber stamps, and volume is measured in Activas and elephants. Food needs an object family of its own, so I propose **steel kitchenware drawn in code**: a **dabba** (tiffin carrier) as the protein meter, a **katori** as the portion picker, and a **thali** as the meal builder. Steel on black, filled with pink "pyaar", with a gold latch when earned, sits naturally next to the liquid heart.
- **Motion like a heartbeat: anticipation, then pop, then settle.** Everyday screens stay calm, and celebrations are loud (bursts, haptic `pr`). Only `transform` and `opacity` animate, every animation has a reduced-motion path, and 60 fps must hold at 6× CPU.
- **Traceable numbers.** "Any number we show must be traceable" (V2_BRIEF). The Rishta sheet shows `414 × 10 = +4,140`, and the records wall shows "93.3 kg e1RM · 70 × 10 se". A diet number must work the same way: "62 g = 2 ande 12.6 + 1 katori dal 7.2 + …", with a "Kaise?" on every total.
- **Hinglish copy that a 14-year-old and their mum can read.** The verbs follow the gender-neutral rules in RESEARCH.md §4 (object as subject, imperatives, nouns over verbs). The banned topics already include "no good or bad numbers, no weight-loss framing, no food guilt, no promoting fad diets" (RESEARCH.md §5). The diet feature inherits that list and extends it (§3.11).
- **Gentle profiles are already a concept.** `gentleFor(profile)` covers pregnancy, conservative mode, under-18, 50+, injuries and unwell. Letters already never send a "we miss you" to these profiles, and the ghost never nudges them. The diet feature reuses the same switch.
- **Cards are drawn locally and nameless.** The story card, the Rishta card and the shaadi card are canvas-drawn at 1080 × 1920, previewed before sharing, and carry no nickname (ADR-029 §4). Any diet card follows the same pipeline (`CardSheet`, `renderCard`).
- **Budget.** Initial JS is 157.8 of 160 KB gzip, so everything for diet must be a lazy chunk. Home's Rishta block is the model: one lazy chunk, a fingerprint cache, and a skeleton at the exact height.
- **Data.** ADR-019 already planned for diet: "add `modules/diet/`, add a new Dexie version with `diet_*` tables, add a backup section and flip `status`." Diet is therefore the first feature that needs a schema change. v2 forbade one, so diet is a v3 piece of work and needs its own ADR. Today More ends with the muted line "AawaraAashiq ke aur apps aa rahe hain: Diet · Focus · Tasks · Goals", and the registry tagline is "Khana bhi pyaar hai".

---

## 2. Research findings (sourced)

**Method.**
- Three parallel research passes, plus my own checks on FSSAI, the Web Speech API and Open Food Facts. Sources were read in full text where possible.
- Tags: **[Abs]** = only the abstract was read; **[snip]** = only a search snippet was seen; **[vendor]** = the source sells a competing product.
- **Reddit refuses automated fetches.**
  - r/IndianFitness quotes come through the PullPush public archive. They are verbatim, but the dates are the archive's.
  - No first-hand r/fitnessindia content could be read: the archive returned nothing under that name, and r/Fitness_India had no tracking threads.
  - **Someone should read those threads by hand before the build.**
- Each review or Reddit post is anecdote. The patterns matter, not any single quote.

### 2.1 What people love and hate about the big trackers

| App | Loved | Hated |
|---|---|---|
| **HealthifyMe** | The Indian database. "This app has a really good database of Indian diet. Hence tracking for Indian food is very easy" (Product Hunt). Snap photo logging is trained on Indian food; the CTO says photo users "do twice the tracks" (Inc42, Apr 2025). | **Coaches as salespeople**: "I don't know who had the big brains to use coaches as sales guys" (Trustpilot 4★, Apr 2025); "kept pushing me to extend the plan" (1★, Oct 2026). Pay-now sales calls and refund disputes (Voxya, Apr 2026). TrustScore 2.4 from 543 reviews. The App Store listing "Contains Advertising". Snap's claimed accuracy is "60–70%" (TechCrunch, Sep 2023), later "75%" with "human reviewers" correcting errors (Business Today, Nov 2023). "Food snap … shows unrelated amounts" (1★, Oct 2025). "Not customized to the north-south thing" (3★). |
| **MyFitnessPal** | A "vast, humongous directory of foods" (Indian App Store, 4.7). | **The barcode paywall**: "Beginning October 1, Barcode Scan will be available only with a Premium subscription" (Droid Life, Aug 2022). Recent reviews: "All the 'free' features have been removed"; "Too many ads and pointless popups" (Trustpilot 1★, Jul 2026). Duplicate entries, a separate search button, cups-only servings, and 1,035 actions to log 127 entries in a rival's test [vendor: MyNetDiary, Jul 2026]. **Guilt by design**: "If everyday were like today, you'd weigh 232 pounds in 5 wks"; "It's always devastating with the numbers turn red" (BuzzFeed, 2015). |
| **Cronometer** | Curated, lab-sourced data. "Not crowd-sourced guesses … Every item submitted … undergoes a verification process" (Cronometer). A free barcode scanner and micronutrients (Fortune, Jun 2026). | Full-screen ads "that prevent you from using the app" (forum 2023–24). Upgrade pop-ups even after paying ("I paid for this app to be ad free, including ads for upgrades"). Weak Indian coverage: "the paneer is not available which is shocking" (forum, 2018). Decimal-only servings [vendor]. |
| **MacroFactor** | **"Adherence neutral" design**: no elements "that would shame people", and an explicit ban on calorie numbers that "turn red if you exceed your calorie target" and on prompts to "compensate" (macrofactor.com/adherence-neutral). Streaks reward "the habit of tracking … over perfection". It is the fastest logger on its own benchmark: 10/6/5/3 actions for search/multi-add/barcode/quick-add, against "about 70% more" on average for rivals (MacroFactor, Oct 2025) [vendor-designed benchmark]. A timeline that "learns your hourly go-to foods", and it remembers your last serving. No ads, ever. | No free version ($71.99/yr). A thin database outside the West: "Countries outside of those may see fewer localized options" (help centre). |
| **Lose It!** | Fast: "strong" on every 2025 speed measure. "Letting me have indulgent days and still stay on track" (5★). | "Very intrusive ads that highjack the screen just as you are trying to enter meal data" (1★, Jul 2025). No checks on user entries. The barcode and label scanner is reportedly moving to Premium [snip, help-centre 403]. |
| **Yazio** | The fasting timer ("changed the game for me"). Some say it has a "good database for Indian foods (even!)" (5★, Jul 2026). | "The YAZIO app doesn't cover the Indian food menu" (Indian App Store, 2021). "Stupid, unskippable animations", and "you want a calorie tracker to be as frictionless as possible" (1★, May 2026). **Streak anxiety**: "my streak keeps getting reset … there's no option to disable streaks" (1★, May 2026). The AI coach is "constantly … criticis[ing]" healthy choices. |
| **FatSecret** | The core app is free. | A dated interface. The least accurate database in one test (±8.4%) [vendor-ish review site]. Photo AI identified 46% of food components against MFP's 97% (Li et al., *Nutrients* 2024). |

**Cross-cutting themes**
1. **Speed is counted in taps, many times a day.** MacroFactor: users "may interact with some of these workflows 15+ times per day". MacroFactor's logger (timeline, hourly go-to foods, remembered servings) is the one users praise for speed: "Logging food is faster and easier so I don't mind doing it."
2. **Crowd-sourced databases fail Indian food first.** MFP duplicates, Lose It's unchecked entries, Cronometer's missing paneer, Yazio's missing Indian menu, MacroFactor's regional gaps.
   - An r/IndianFitness post: "Couldn't find half the dishes my mom makes. **Dal is listed 47 different ways with calories ranging from 80 to 600.** Gave up entirely."
   - Photo AI underestimated culturally diverse dishes "by up to 76%" in energy, missing butter, oil and sauces (Li et al. 2024).
3. **Household units are the gap nobody has closed.**
   - MFP offers "only… cups" for some foods [vendor].
   - HealthifyMe's blog mentions katori and chapati servings, but I only saw that in a snippet; the page returned 403.
   - The open INDB stores portions as "bowl / plate / piece / tall glass", not as katoris calibrated to *your* kitchen.
4. **Core logging keeps moving behind paywalls, and ads land on the logging screen itself** (MFP 2022, Lose It now [snip], Cronometer and Lose It ads). Users read this as betrayal.
5. **India adds a human sales funnel**: coach upsells, pay-now calls and refund disputes (HealthifyMe on Trustpilot and Voxya). No Western app shows this pattern.
6. **Guilt is designed in.** Red numbers, "if every day were like today" projections, streak resets that can't be turned off, critical AI coaches. On r/IndianFitness: "every fitness app I've used made me feel guilty for eating like an Indian. Log a katori of kheer during Diwali → 'over budget.'" (the poster is a founder pitching an app, so this is anecdote). MacroFactor is the one documented exception, and it shows the alternative can be a business.
7. **"Engagement" features slow logging down.** Yazio's animations, Cronometer's pop-ups and Lose It's ads each add taps to a 5-second task. *Lesson for FitAashiq: celebrations must never sit in the logging path.* The dabba fills *behind* the toast, and the thali "fly" is 220 ms and never blocks the next tap.

### 2.2 Why people quit food tracking, and what keeps them going

**How fast they quit**
- Of 189,770 people who tried the food-photo app The Eatery, **only 2.58% became "Actives"** (≥ 10 photos and ≥ 1 week of use), and 17.4% took a single photo (Helander et al. 2014, *JMIR*).
- In ~1.01 M Lose It! users, **mean engagement was 29 days** (Serrano et al. 2017) [Abs].
- In two 6-month trials, fewer than half were still tracking by week 10 (Turner-McGrievy et al. 2019) [Abs].
- The median time before diet logging stopped was **10 weeks**, against 19.5 for passive activity tracking. **Only 39% of those who stopped diet logging came back for even one week** (Carpenter et al. 2022, *JMIR Form Res*).
- Former journalers lasted a median **2–3 months**. Their reasons for stopping were less value over time 37%, too much effort 25%, too time-consuming 16% (Cordeiro et al., CHI 2015, "Rethinking").

**Speed and effort**
- Logging time fell from **23.2 to 14.6 min/day** over 6 months. **How often people opened the journal predicted weight loss, minutes spent did not**: 2.4 vs 1.6 opens/day for ≥ 5% vs < 5% loss (Harvey et al. 2019, *Obesity*). *Design for many short check-ins, not for completeness.*
- A weighed diary with text search plus barcode took a median **35 min/day, about 1.6 min per item** (Klasen et al. 2025, *JMIR Hum Factors*).
- A speech-plus-photo journal with required questions took **~149 s per main meal** (Luo et al., DIS 2021).
- **Ease ratings by meal type** (out of 7): packaged food 6.5 · home-cooked 4.6 · "ethnic" 3.7 · restaurant 3.6 · at a friend's 3.2 · parties 2.9 (Cordeiro, Epstein et al., CHI 2015, "Barriers and negative nudges"). Home-cooked food, family food and parties, which is most Indian eating, are the hardest to log.
- **Negative nudges.** Some people switched *towards* barcoded processed food or *avoided* foods that were hard to log ("I just avoided eating things that were hard to log"). 76 people cited unknown ingredients and 40 cited portions, and recipe builders "took a long time".
- **Untraced:** no peer-reviewed head-to-head timing of text search vs barcode vs photo per entry exists. The "barcode 3–5 s" and "adherence drops 50% over 30 s" figures come from vendor blogs and could not be traced. FitAashiq's < 5 s target is therefore a design target to verify by stopwatch, not a claim from the literature.

**Lapses and partial tracking**
- **Lapses are a stage, not an ending.** The lived-informatics model (Epstein et al., UbiComp 2015) and "Beyond abandonment" (CHI 2016) found six reasons people stop, including the cost of collecting data ("got behind… couldn't find the time to start back up"), discomfort with what the data shows ("I felt guilty every time I tracked…"), and **having learned enough**.
- **Gaps spiral.** "Every time I start I forget one meal… Then I just forget completely" (Cordeiro). Forgetting was the most common reason for missed entries (54%).
- **Simplified tracking keeps people logging with similar results.**
  - A "red-zone foods only" checklist was logged on **97% vs 49%** of days, with the same weight change (−3.3 vs −3.4 kg) (Patel et al. 2022, *JMIR Form Res*) [Abs].
  - Logging only high-calorie foods vs counting all calories gave no significant difference in outcome (Nezami et al. 2022, *Obesity*) [Abs].
- **Partial days carry signal.** "Days with ≥ 2 eating occasions logged" was the adherence definition that best predicted outcomes (Turner-McGrievy 2019) [Abs].
- **Photo-only journals remove judgement but don't add logging days.**
  - Under 30% of days logged in both arms (Dunn et al. 2019) [Abs].
  - With calorie tools, 13–45% had skipped logging "unhealthy" food; with a calorie-free photo journal, none did: "no calorie counts, no judgments, but still makes you aware" (Cordeiro "Rethinking").

**Habit and streaks**
- **Automaticity takes 18–254 days**, and "missing one opportunity… did not materially affect the habit formation process" (Lally et al. 2010) [Abs]. A 2024 review found medians of 59–66 days (Singh et al.). "21 days" has no basis.
- **Event cues build habits; reminders don't.** Reminders kept repetition up but *hindered* habit formation, while cues tied to an existing event increased automaticity (Stawarz, Cox and Blandford, CHI 2015) [Abs]. *FitAashiq already has the perfect event: the end of a workout.*
- **Streaks.**
  - An intact streak raised later engagement, and a broken one lowered it. The drop was worst when people blamed themselves, and smaller when the streak could be "repaired" (Silverman and Barasch 2023, *J Consumer Research*) [Abs].
  - Duolingo's own blog credits Streak Freezes with +0.38% daily active learners [vendor blog].
  - No peer-reviewed measure of "streak anxiety" exists. The Yazio reviews above are the user-side evidence.

**Guilt, shame and harm**
- Of 105 eating-disorder patients, 74% had used MyFitnessPal, and **73% of those said it contributed to their disorder** (Levinson et al. 2017, *Eating Behaviors*). This is correlational.
- Calorie-tracker users show more eating concern and restraint:
  - college students (Simpson and Mazzeo 2017);
  - **men recruited through fitness social media**: ~40% of MFP users felt it contributed to disordered eating (Linardon and Messer 2019);
  - past app users with **muscularity-oriented** disordered eating (Messer et al. 2021).
  The gym audience is not immune.
- In women with eating disorders the themes were fixation on numbers, achievement from being "in the green", and **panic at the red number** ("That red number would scare me…") (Eikey 2021, *BJPsych Open*).
- First-year students who self-monitored heavily were more likely to fast, skip meals and over-exercise (Hahn et al. 2021) [Abs]. A 2025 review found the link consistent but cross-sectional, with adolescents under-studied (Anderberg et al.) [Abs].
- **Counter-regulation (the "what-the-hell" pattern).** Restrained eaters who merely *believed* they had overeaten ate more afterwards (Polivy, Herman and Deo 2010, *Appetite*) [Abs]. One field study found no such effect (Tomiyama et al. 2009) [Abs], so treat "over budget" messages as a risk, not a certainty.
- **Guilt doesn't help and self-compassion does.**
  - Associating cake with guilt predicted *worse* weight maintenance and lower perceived control (Kuijer and Boyce 2014) [Abs].
  - A self-compassion prompt after a "slip" reduced distress and later eating in restrictive eaters (Adams and Leary 2007) [Abs].
  - Self-compassion after failure raised motivation to improve (Breines and Chen 2012) [Abs].

**Protein and how goals are framed**
- Asked what healthy eating means, 33% said **more protein**; only 9% mentioned calories (Cordeiro "Rethinking").
- **Approach ("add") goals beat avoidance goals.**
  - Children's "eat more healthy food" beat "cut energy-dense food" (Epstein et al. 2008) [Abs].
  - New-year resolutions: 58.9% vs 47.1% success at one year (Oscarsson et al. 2020) [Abs].
  - Avoidance goals without if-then plans did worst (Sullivan and Rothman 2008) [Abs].
- **Lifters' protein plateaus.** No further gain in fat-free mass above ~1.62 g/kg/day (Morton et al. 2018, *BJSM* meta-analysis). ICMR-NIN's 2024 guidelines say the same (> ~1.6 g/kg adds nothing) and that "protein powders are unnecessary for normal healthy life". **[SCIENCE]** owns the band; the UX consequence is a band that *closes*, not "more is better".
- **Teens and protein supplements.**
  - Adolescent protein-powder use predicted starting steroids or other muscle-building substances in early adulthood (aRR 2.09 males, 4.81 females; Nagata et al. 2022) [Abs].
  - Every muscle-building supplement was associated with more muscle-dysmorphia symptoms (Ganson et al. 2025) [Abs].
  - *UX consequence:* never suggest whey or supplements to under-18s, even if they log them.
- **No trial has tested protein-only self-monitoring**, so the protein-first design rests on approach-goal evidence and simplified-tracking evidence, not on a direct test. That is worth saying plainly. Macro tracking can itself become a fixation ("now when I look at food, I see like that's protein, that's fat…", Eikey 2021), which is why "Bas thali" exists.

### 2.3 Indian-specific needs

**Protein is the real gap, and it's cereal-shaped**
- MoSPI HCES 2022-23 (the government's household consumption survey) gives per-capita protein of 61.9 g/day rural and 63.2 g urban. **Cereals supply 46.9% (rural) and 38.8% (urban) of it; pulses only 8.8–9.6%.**
- ICMR-NIN DGI 2024: cereals give 50–70% of energy, while pulses, meat, poultry and fish together give 6–9%, against the 14% recommended.
- Indian diets take "almost 60% of their protein from cereals with relatively low digestibility and quality" (Swaminathan, Vaz and Kurpad 2012, *Br J Nutr*).
- On r/IndianFitness: "thought i was eating healthy for 6 months. turns out i was eating 40g protein a day 💀" on "dal chawal, sabzi, curd".
- The often-quoted **"73% of Indian diets are protein deficient"** comes from a 2017 IMRB market survey, an urban sample without a clear definition [snip]. *Never put it in app copy.*
- **ICMR-NIN RDA: 0.83 g/kg/day** (54 g for 65 kg) (DGI 2024) [SCIENCE].

**Veg / egg / Jain**
- NFHS-5 (adults 15–49): 29.4% of women and 16.6% of men never eat fish, chicken or meat. 28.0% and 15.4% never eat eggs. 45–58% eat eggs weekly, and about half eat pulses daily.
- Pew 2021: 39% of adults call themselves vegetarian, and **42% of non-vegetarians abstain from meat on certain days**. **67% of Jains** and 21% of Hindus avoid root vegetables.
- "Eggetarian" is a natural self-label on r/IndianFitness.
- A Jain lifter: "my options are more limited, so dairy-based protein (mainly whey) seems like the best practical choice".
- FSSAI's 2020 labelling regulations define the veg mark (a green filled circle in a green square) and the non-veg mark (a brown filled triangle in a brown square), with egg-only foods declared separately alongside the non-veg mark.

**Fasting is normal, and it removes the usual protein**
- Pew: **79% of Hindus, 84% of Jains and 85% of Muslims** say they fast.
- **Navratri.** Observers avoid meat, eggs, onion, garlic, wheat and rice flour, and "All lentils and beans". They eat kuttu, singhara, rajgira, samak, sabudana, makhana, dairy and potatoes, and "tea and coffee rules depend on your family's traditions" (Medanta; Wikipedia).
- **Ekadashi.** Twice a month, with tiers: water-only (nirjala), milk, phalahari or one meal.
- **Karva Chauth.** No food or water from sunrise to moonrise, with a pre-dawn sargi.
- **Ramzan.** "One proper meal at iftaar and skip dinner" (r/IndianFitness).
- **Lifters who fast:** "struggling to achieve daily protein intake. Dairy products + whey protein have been my saviour"; "I keep a strict 9-day fast during both Durga Pujas."
- **Design consequence:** on a vrat day, the dal, egg and meat that make up the person's usual protein are gone, so suggestions (if wanted at all) must switch to dairy, makhana, nuts and the person's own vrat foods, and the target must step aside.
- **Precedent.** MyNetDiary lets a fasting day be marked complete, and it "counts toward your streak". People in MFP log a fake "successful fast" food to protect a streak [snip], a sign the streak was the wrong mechanic.

**Home cooking: household units and accuracy**
- **NIN's household measures (DGI 2024, Annexure I).** Katoris of **115, 155, 200 and 360 ml**; the sample menus use "1 cup/Katori = 200 ml"; tablespoon 15 g, teaspoon 5 g. A small steel glass is ~100 ml and a water glass ~250 ml, *implied* by NIN's wording.
- The INDB's own "cup" is a 240 ml US cup and conflicts with NIN's 200 ml.
- NIN raw-portion anchors (2011): 30 g raw cereal = 3 g protein; 30 g raw pulse = 6 g; one 50 g egg = 7 g.
- **Variation is between households, not within one.** In the Pune Maternal Nutrition Study, roti weight varied CV 3% *within* a household and CV 22% *between* households, and helpers weighed each household's own rotis (Rao et al. 2009, *Public Health Nutr*). In Haryana, household bowls were **56–67% larger** than the reference sizes used in national surveys (Gupta et al. 2016, *IJCM*). *→ The one-time "Meri katori, meri roti" calibration (§3.3e).*
- **Table values drift at the day level.** Recipe calculations were within ±5% per cooked dish but up to 27% off for the whole day, with **fat worst at 127% of the lab value** (Chiplonkar and Agte 2007, APJCN). *→ Oil and ghee as an explicit "tadka" lever (§3.5), and "lagbhag" labels.*
- **Real coping tactics** (r/IndianFitness): "For oil, I weigh the container before & after cooking and log the difference." · "Weigh the raw dal. Nutritionist here." · "ive been eating in a mess 😅" *→ Pateela mode and the "tel ka dabba" option (§3.5).*
- **Leftovers and mixed plates** are where apps break: "work fine until the meal includes dal, rice, sabzi, roti, salad, ghee, and portions you did not completely finish".

**Eating out, canteen and street food**
- Street snacks average ~29 g fat per 100 g in Delhi and Haryana samples (Gupta et al. 2016, *JNEB*). In another 75-sample study, saturated fat dominated two-thirds of them (Joshee et al. 2019, *PLoS One*).
- There is no lab data for pav bhaji, chole bhature or momos.
- Hostel and mess food: "one small katori of dal, sabzi… Their sabzi has more oil than the middle east."
- *→ "Bahar ka" versions, half/full plate units and a canteen-thali preset (§3.6), all labelled lagbhag.*

**Family meals**
- Shared-plate eating makes "accurate estimation of the number of spoonfuls or handfuls of each dish consumed" the core difficulty. Recommended methods weigh the staple or photograph the shared plate (Burrows et al. 2019, *Nutrients*).
- An older Indian method computes the share of the cooked family pot from the raw ingredients, but notes "food distribution within the family is not known" (Indian Pediatrics 1994) [snip].
- *→ The thali logs only what is on your plate (§3.3f), and Pateela mode covers the share of a pot (§3.5).*

**Hinglish search**
- "There are no standard ways of spelling a word in a non-native script". *pahala* appears as pahalaa, pehla, pahila, pehlaa, pehala… Joint modelling of native and romanised terms improved retrieval by 12–29% (Gupta et al., SIGIR 2014, Microsoft Research India).
- Google's **Dakshina** dataset gives attested romanisations for 12 South Asian languages (Hindi: 25,000 training types) (Roark et al., LREC 2020).
- **Plain Soundex is weak.** A custom Soundex matched only 34% of Hindi pairs, against 68% for Q-gram and 76% for Indic-Phonetic (cited in IndicSOUNDEX, Amazon 2021). *→ Rule-based normalisation plus bounded edit distance plus a curated alias table, not Soundex (§3.3d).*
- Indian quick-commerce search learns variants from users rewriting their queries ("paal", "kothimbir", "banan chips"), with a reported +7.5% conversions (Zepto, via Analytics India Magazine, Oct 2025). *→ FitAashiq can do the same locally: when a person searches "panner", gets nothing, then picks "Paneer", remember that alias on the phone.*
- **INDB already contains the variants.** 378 of its 1,014 dish names carry a Hindi alias, and spelling pairs are present: parantha/paratha, pakora/pakoda, suji/rava, omelette/omlet, chilla/cheela, khichri/khichdi/khitchdi, ghiya/lauki, biryani/biriyani. These are a seed for the alias table.

**The data source and its licence: the build's biggest risk**
- **IFCT 2017 (ICMR-NIN).**
  - It covers 528 key foods, **raw only** (except eggs).
  - The licence (p. iii) says: "no part of this publication can be stored or reproduced in any electronic format for creating a product without the prior written permission of the National Institute of Nutrition." **Shipping IFCT values needs NIN's written permission.**
  - GitHub repackagings (AGPL) cannot relicense NIN's data.
- **INDB (2024).**
  - It has 1,095 raw foods and 1,014 recipes, with per-serving units (bowl 269, plate 72, piece 57, tall glass 21…).
  - The *paper* is CC BY 4.0, but the **repository declares no licence**, and its raw layer comes "mainly" from IFCT (the README says the IFCT tables "must be requested from the original source").
  - **Data defect:** deep-fried recipes count all the frying oil as eaten. The samosa recipe lists "480 ml sunflower oil", giving **814 kcal per samosa**, and bhatura comes out at 1,155 kcal each. Fried items need an absorbed-oil correction before use.
  - Only 42.6% of ingredients had a nutrient-retention factor.
- **Kaggle "Indian Food 101"** has 255 dishes with no nutrients ("© Original Authors").
- **No openly licensed dataset of Indian dishes with katori or roti portions was found.**
- **Consequence:** the food list must be **licensed (NIN and/or the INDB authors) or authored in-house** from permitted sources, with every row citing its source in "Kaise?". This is a legal and data-curation task in its own right, and it decides the schedule.

### 2.4 What the research changes in the design (traceability)

| Finding | Design response |
|---|---|
| Opening often matters more than minutes spent; simplified tracking keeps people logging (§2.2) | One-tap predictions, protein-only as the default, "one entry = a logged day" (§3.3, §3.9) |
| Home, ethnic, party and friend's-house food are the hardest to log (§2.2) | The thali, recipes, Pateela, "Yaad nahi, bas likh do", "Bahar ka" (§3.3–§3.6) |
| Roti and katori sizes vary between homes, not within one (§2.3) | "Meri katori, meri roti" calibration (§3.3e) |
| Fat is the largest error in Indian recipe maths (§2.3) | The tadka lever, explicit ghee and oil, "lagbhag" (§3.5) |
| Red numbers, "over budget" and broken streaks drive shame and quitting (§2.1, §2.2) | No red, no over, no diet streak; weekly counts that can't break (§3.9) |
| Event cues beat reminders (§2.2) | The post-workout Summary nudge; no notifications by default (§3.7) |
| Approach goals beat avoidance goals (§2.2) | A protein dabba that fills; no calorie budget hero (§3.4) |
| Protein gains plateau ~1.6 g/kg; supplements are risky for teens (§2.2) | A band that *closes*; whey never suggested to under-18s [SCIENCE] (§3.4, §3.11) |
| Fasting is near-universal and removes dal, eggs and meat (§2.3) | Vrat, roza and nirjala day types, the diya state, vrat-aware suggestions (§3.6) |
| Paywalls, ads and sales funnels are the top hates (§2.1) | No paywall, no ads, no coach, no upsell (§3.1) |
| No open, shippable Indian dish data with household units (§2.3) | Licence or author the list; this is the build's critical path (§8) |


---

## 3. The feature set

### 3.0 The idea in one paragraph

**"Muscles ka rasta pet se hokar jaata hai."** This is the old line "the way to the heart is through the stomach", turned towards the gym. In FitAashiq the gym is the beloved, and food is how you look after the relationship. The diet module is called **Khana**. Its hero is not a calorie budget but a **Pyaar ka Dabba**, a steel tiffin that fills with protein. Logging is built around how Indians actually eat: in katoris and rotis, from one home kitchen, mostly the same twenty dishes. So the app learns your twenty dishes and you log a usual meal with **one tap**. Numbers are optional at every level. Nothing turns red, nothing is "over", and a vrat is a vrat, not a failure.

### 3.1 Design principles (each traced to the research in §2)

1. **Speed is the product.** The usual meal takes one tap, the usual thali under 5 s, and a new food at most 15 s, and only once. *(Logging burden is the top reason people quit, §2.2.)*
2. **An "add" goal, not a "restrict" goal.** Protein fills up; nothing counts down. *(Approach goals; the what-the-hell effect; the shame dynamics in §2.1 and §2.2.)*
3. **Partial is complete.** One entry makes a logged day, a protein-only log is a full use of the app, and an untracked day is allowed. *(Lapse research; partial tracking still helps, §2.2.)*
4. **Household units first, grams on request.** *(The katori and roti complaints in §2.1; Indian dietary-assessment practice, §2.3.)*
5. **Your kitchen, not the internet's.** A curated Indian base list plus *your* recipes, with no user-generated public database. *(The junk-entry complaints about MyFitnessPal and HealthifyMe in §2.1.)*
6. **Numbers are optional, never forced.** There are three levels of number, and a gentle profile defaults low. **[SCIENCE]** decides which levels each profile may see.
7. **Honest and traceable.** Every total has a "Kaise?", and home-cooked values say "lagbhag". *(House rule; the large variation in Indian home cooking, §2.3.)*
8. **Culture-aware by default.** Veg, egg, Jain, vrat, roza, festivals, dhaba half-plates and family thalis are built into the data, not treated as edge cases. *(§2.3.)*
9. **No paywall, no ads, no nagging, no notifications by default.** *(The top hates in §2.1.)*

### 3.2 Setup: opt-in, four questions, about 30 seconds

Diet is **off until chosen**. The muted "Diet" word in More's footer line becomes a live link: **"Khana · naya"**. A tap opens a short intro (a dabba drawn in code fills once) and four questions on the onboarding screen's components (option cards with a check ring, the pink-to-gold progress bar):

1. **"Kya khate ho?"** Veg · Egg bhi · Non-veg bhi · Jain · Vegan. This sets the suggestion filters and which badges appear. Search still finds everything; it only ranks.
2. **"Numbers kitne chahiye?"** The three levels:
   - **Bas thali** (no numbers): the dabba fills by *protein portions* ("protein-wali katori"). No grams or calories appear anywhere.
   - **Sirf protein** (the default): protein grams only.
   - **Poora hisaab**: protein, carbs, fat and kcal, with protein still the hero.
   **[SCIENCE]** decides which levels a profile may choose. The default for a gentle profile is "Bas thali" or "Sirf protein".
3. **"Protein ka target?"** The options are **"App se banwao"** (a band derived from body weight and goal, with "Kyun?"), **"Apna number"** or **"Koi target nahi"** (the dabba then shows only the day's protein, with no "full" state). **[SCIENCE]** supplies the band.
4. **"Vrat ya roza rakhte ho?"** (optional, multi-select): Navratri · Ekadashi · Karva Chauth · Shravan somvar · Roza · Jain upvas · Koi aur · Nahi. This only decides which day types the "Aaj ka din" sheet offers first.

Then the **"Pehla niwala"** (first bite) moment: the dabba's lid opens and steam curls rise, and the first food logged lands in it.

One more option sits on question 2, quiet and never pre-selected: **"Numbers se mujhe pareshani hoti hai"**. It sets "Bas thali", hides the number levels behind a confirm-twice switch in settings, and adds a "Madad" row to settings (**[SCIENCE]** owns its content, for example a helpline).

### 3.3 Ultra-fast logging: target under 5 s for a typical meal

Seven mechanisms, in the order the person meets them. They stack: the more someone logs, the faster logging gets, and that is the main retention loop.

#### (a) "Abhi kya khaya?", the prediction card (1 tap, about 1.5 s)
- When Khana opens, and on the Home row, the app shows the **most likely meal for this time slot**, for example "Dopahar · Rajma chawal + dahi? **[Haan ✓]**".
- **How it is picked (deterministic, explainable, no ML).** A "meal" is the set of entries logged in one slot on one day. Each past meal in the same slot over the last 28 days scores 0.9^(days ago), with ×1.5 if it was the same weekday (Sunday chole bhature exists). The top meal is shown, and two more sit under "Kuch aur".
- The reason is shown in small type: "Pichhle 14 din mein 6 baar, dopahar ko". This is the house rule of traceability applied to a guess.
- One tap logs it, haptic `tap` fires, the dabba rises, and the toast says "Likh diya · Undo". It never logs anything by itself.
- The slots come from the time of day: Nashta 05–11, Dopahar 11–16, Shaam 16–19:30, Raat 19:30–05. The times can be edited. A roza day swaps the slots for **Sehri** and **Iftar**.

#### (b) "Kal jaisa" (same as yesterday): 1 tap per slot, or "Poora din kal jaisa"
- This sits on every empty slot row. It copies yesterday's slot, with each portion still editable afterwards.
- "Poora din kal jaisa" appears only on an empty day.

#### (c) Meal templates ("Mera nashta", "Office tiffin", "Post-gym")
- Templates are **auto-suggested, never set up by hand first**. When the same meal recurs 3 times in 14 days, a quiet line offers: "Yeh combo 3 baar khaya. Naam de dein? [Poha + chai]".
- After that, a template is one chip in search and in the thali shelf.
- *Why:* MacroFactor and Lose It users praise saved meals; the research in §2.1 found that people dislike setup more than they dislike repetition.

#### (d) Hinglish search that forgives everything, plus "bol-chaal" parsing
- **Type the way you talk.** "do roti dedh katori dal sabzi" becomes three chips: **Roti ×2**, **Dal · 1½ katori** and **Sabzi?**. The last one asks which sabzi, offering your last three first. Enter logs all of them.
- **The parser is deterministic and offline.**
  - It knows number words: ek/1, do/2, teen/3, char/chaar/4, paanch/5, aadha/aadhi/half/½, dedh/1.5, dhai/dhaai/2.5, and "ek-do", which reads as 1.5.
  - It knows unit words: katori/bowl, roti/chapati/phulka, piece/pc/tukda, glass/gilaas, cup/kap, chammach/spoon/tbsp/tsp, mutthi/handful, plate, half plate/full plate, slice, scoop and packet.
  - It splits on "aur", "+", ",", "with" and "ke saath".
- **The matching pipeline.** Each food name and alias is pre-computed at build time into two keys:
  1. a **strict key**: lowercase, diacritics stripped, `ph→f`, `w→v`, `z→j`, `q→k`, `ck→k`, `ee→i`, `oo→u`, `aa→a`, double consonants collapsed and the trailing vowel dropped. So "paneer", "panir" and "panner" all become `panir`, and "anda", "ande" and "anday" all become `and`;
  2. a **loose key**, which also drops aspiration (`kh→k`, `gh→g`, `chh/ch→c`, `th→t`, `dh→d`, `bh→b`, `sh→s`). So "chhole", "chole" and "cholay" become `col`, and "dahi" and "dhai" become `dai`/`dahi`.
  The query goes through the same pipeline. Matches are ranked in this order:
  1. an exact alias;
  2. a prefix of the strict key;
  3. a bounded Damerau–Levenshtein distance on the strict key (≤ 1 up to 5 letters, ≤ 2 beyond);
  4. the loose key.
  The final order adds a boost for **your own frequency** and your diet type, so a Jain user typing "al" gets "Arbi" or "Lauki" rather than "Aloo".
- **A curated alias table, from English to Hindi to regional names, is the most valuable asset in the module.** Examples:
  - anda = egg = ande = omelette = **amlet** = bhurji (as a dish);
  - chawal = rice = chaval = **bhaat** = saadam = annam;
  - dahi = curd = yogurt = **doi** = thayir = mosaru;
  - dal = daal = **pappu** = paruppu = varan = **toor/arhar/moong/masoor/chana dal**;
  - roti = chapati = **chapathi** = phulka = **rotli** = poli;
  - chhaas = mattha = **majjige** = buttermilk;
  - rajma chawal as a dish, and also split into its two parts.
  The table is a reviewed list (§3.12), not crowd-sourced.
- **Combined dishes.** "rajma chawal" matches the combo dish if one exists. Otherwise it offers "Rajma + Chawal, dono?" as two chips.
- **Speed.** Roughly 3,000 alias keys are scanned per keystroke with an early-exit edit distance. The target is ≤ 4 ms at 6× CPU, with no debounce, so results appear as fast as the person types (§3.12).
- **It learns your spellings, on the phone.** When a search finds nothing ("panner") and the person then picks "Paneer" from the fallback list, the app stores "panner → Paneer" in their own aliases. This is the quick-commerce trick (§2.3), done locally.
- **Empty search shows your favourites, not the world.** With no query the list shows "Tumhare favourites" (frequency × recency, filtered by slot), and each row's (+) logs the usual portion in one tap.

#### (e) Visual portion pickers: units you can see
After a food is chosen, the portion step is **one gesture on a drawing** rather than a number field:
- **Katori.** A steel katori drawn in code. Dragging up, or tapping, steps through ¼ · ½ · ¾ · 1 · 1½ · 2 · 3, and the liquid level (in the dish's own colour: dal yellow, rajma deep maroon, dahi white, sabzi green) rises by `translateY` inside the clipped bowl. This is the LiquidHeart technique.
  - "Chhoti / normal / badi katori" chips scale the bowl. Your choice is remembered per food.
- **Roti stack.** Each tap drops one roti onto a stack, and a long press removes one. A ½ chip covers the half-roti people really eat. "Phulka / tawa roti / paratha" is a size chip, since a paratha is not a phulka.
- **Glass and cup.** The level fills, with ½, 1 and 1½ marks.
- **Piece counter.** For eggs, idli, samosa, paneer cubes and biscuits: tappable dots.
- **Mutthi (handful).** For chana, peanuts and makhana: a cupped hand drawn as a line icon, from 1 to 3.
- **Plate.** "Half plate / full plate" for dhaba and restaurant food, which is how Indian menus are actually sold.
- **Grams and ml** are always one chip away ("Grams mein"), for anyone with a kitchen scale or a packet label.
- Every unit maps to grams **per food** (one katori of dal and one katori of sabzi weigh different amounts). The "Kaise?" shows the mapping: "1 katori dal = 200 ml (NIN standard katori) ≈ 200 g · lagbhag".
- **Katori sizes come from NIN, not guesswork.** ICMR-NIN's *Dietary Guidelines for Indians 2024* (Annexure I) lists household katoris of **115, 155, 200 and 360 ml**, and its sample menus use "1 cup/Katori = 200 ml". So the chips are **chhoti 155 · normal 200 · badi 360 ml**, with 115 ml one tap further away. INDB's "cup" is a 240 ml US cup and must not be mixed in (§2.3).
- **"Meri katori, meri roti": a one-time calibration.** In the Pune Maternal Nutrition Study, roti weight varied only 3 % *within* a household but 22 % *between* households (Rao et al. 2009). In Haryana, household bowls were 56–67 % larger than the reference sizes used in national surveys (Gupta et al. 2016). So one setup step, which can be skipped and run later, asks:
  - "Ghar ki katori kaisi hai?": tap the drawn katori whose rim matches yours (115 / 155 / 200 / 360);
  - "Roti kitni badi?": phulka · normal · badi, or "kitchen scale hai? ek roti tolo" for grams.
  Every later log uses *your* sizes. This is the single cheapest accuracy gain available.

#### (f) The Thali builder: a meal you assemble like a real thali
- **"Thali lagao"** opens a full-screen, code-drawn **steel thali** seen from above. It has a rim with a specular highlight, four katori wells and a centre for roti and rice.
- Below it is a **shelf of your usual thali items**, which are your own most frequent dal, sabzi, roti, rice, dahi, salad, achaar and papad. Tapping an item makes it **fly onto the thali**: a katori fills with its colour, rotis drop onto the centre stack, and rice mounds up.
- A tap on a katori in the thali cycles ½ → 1 → 1½ → 2. A long press removes it.
- **"Kal wali thali"** pre-fills yesterday's lunch or dinner thali in one tap.
- **"Hissa: Mera"** (my share) is for family-style meals served from common pots. The thali only ever records what is on *your* plate, so the family question never comes up. That is the honest answer to "one thali shared".
- A big dish shared from one pot (biryani handi, a pizza, a cake) goes through **"Pateela"** in the recipe flow instead: "Poore mein 8 katori bani, maine 2 li" (§3.5).
- The footer reads **"Thali lag gayi · 21 g · Ho gaya"**. Each item becomes its own entry, so later edits and the "Kaise?" stay per item.
- **Speed.** "Kal wali thali" plus Ho gaya is 2 taps. A usual thali from the shelf is about 5 taps and 4–5 s.

#### (g) The escape hatches that stop people from quitting
- **"Sirf protein likho"**: a number pad that takes grams of protein only (a whey scoop, a protein bar). It takes 3 s.
- **"Packet se"**: type a name and the protein per serving from the label, once. It becomes your own food forever. There is no barcode and no cloud.
- **"Yaad nahi, bas likh do"** (a vague log): "Bahar khaya · halka / normal / bhaari". It adds no numbers, but the day counts as logged and the meal shows as a dotted tier in the dabba: "Kuch toh mila". Shaadi buffets, office parties and travel days stop being reasons to quit.
- **Backfill without guilt.** Any past day can be opened from the week strip, and the same fast paths work there. The only prompt is a single, dismissible line on the next open: "Kal ka likhna ho toh yahan. Ya chhodo, koi baat nahi."
- **The PWA app shortcut.** Long-pressing the home-screen icon offers **"Khana likho"** (the manifest's `shortcuts`), which opens the log sheet directly. This is offline and costs nothing.

**Speed budget** (design targets, to be checked with a stopwatch on a ₹10k Android phone in usability testing, never with analytics):

| Situation | Path | Taps | Target |
|---|---|---|---|
| A usual meal (most meals) | Prediction → Haan | 1 | ~1.5 s |
| The same slot as yesterday | Kal jaisa | 1 | ~2 s |
| A usual thali with one change | Thali → Kal wali → tap a katori → Ho gaya | 4 | ~4 s |
| A new combination of known foods | Type "2 roti dal" → Enter | ~12 keys + 1 | ~6 s |
| Just a protein number | Sirf protein → 24 → Done | 4 | ~3 s |
| A brand-new packaged food | Packet se (once) | ~20 keys | ~15 s, then 1 tap forever |
| A meal you can't describe | Yaad nahi → bhaari | 2 | ~2 s |

### 3.4 The protein-first core: "Pyaar ka Dabba"

#### The meter
- **The object.** A code-drawn **three-tier steel tiffin (dabba)** with a gold latch. Pink "pyaar" fills it from the bottom tier upwards. Each tier is a third of the target band.
- **Why a dabba.** It is the most Indian food object there is: mummy's tiffin and the Mumbai dabbawalas. It is distinct from the Rishta heart but in the same visual family (liquid fill, clipped, wave, transform-only). A stack of tiers also hints gently at *spreading protein through the day* without a rule.
- **The label** follows the number level:
  - *Sirf protein:* **"62 g · 90–110 g"** with "Aadha dabba bhara".
  - *Bas thali:* no grams. The tiers fill by **protein portions** ("3 protein katori") against a portion target **[SCIENCE]**, and the label reads "Teen protein katori · ek aur ho jaye?".
  - *Koi target nahi:* the dabba shows the day's grams or portions and never reaches "full". It simply holds what was eaten.
- **The target is a band, not a line** **[SCIENCE]**. A band ("90–110 g ke beech kahin bhi badhiya") removes the perfectionism of a single number. The dabba closes at the bottom of the band.
- **When the band is reached**, the lid swings down, the gold latch clicks shut, a few steam hearts rise, haptic `success` fires, and the line reads "Dabba full. Muscles ne thank-you bola." This happens once a day; reduced motion gets a fade.
- **Past the band, nothing changes colour and nothing warns.** The number keeps counting quietly, and the line says "Dabba bhar gaya. Ab jo khao, khushi se." Any upper safety limit for protein is **[SCIENCE]**'s call, and it would show as a calm "Kyun?" note, never in red.
- **"Kaise?"** opens the sum: each entry's grams, the per-unit value, and its source (§3.12), the Rishta-sheet pattern applied to food.

#### Gap-closing suggestions: "Kami kaise poori ho?"
- **When they appear.** After about 16:00, when the dabba is below the band, the screen shows a card with 2–3 *combinations* that would close the gap, **built only from foods the person has eaten in the last 30 days**, for example:
  > **18 g baaki.** Ek katori dahi (+6) + ek mutthi bhuna chana (+7) · ya · Paneer bhurji ½ katori (+9) + 1 glass doodh (+8)
- **Filters** (all deterministic). Fasting matters most: a vrat removes dal, eggs and meat, the usual protein (§2.3), so the vrat set leans on dairy, makhana, nuts and rajgira.
  - the diet type (veg, egg, Jain: no root vegetables, onion or garlic);
  - today's day type (on a Navratri vrat only vrat-friendly foods, such as makhana, paneer, dahi, rajgira and singhara, and only those *you* marked as okay for your vrat);
  - the time slot (shaam gets snacks; raat gets meal items);
  - the portion sizes you usually eat.
- **Ranking.** Protein per usual portion, then how often you eat the food (familiar beats optimal), then a **"sasta protein" tag** (chana, soya chunks, eggs, peanuts, dal, curd), because cost matters and is never shamed.
- **Whey and supplements only appear if you have logged them yourself.** The app never recommends a supplement.
- **One tap logs a suggestion *when eaten*.** "Plan karo" pins it to the slot as a ghost entry (dotted) that does not count until confirmed. This is the gym's ghost idea applied to food.
- **No suggestions** on a fasting day, a "aaj nahi gina" day, a sick day, or in a "Koi target nahi" setup. Gentle profiles see them at most once a day **[SCIENCE]**.

### 3.5 Recipes: "Ghar ki Rasoi" ("Mummy ki dal", built once and logged forever)

The flow is **"Nayi recipe"**:
1. **Name:** "Mummy ki dal". The cook is a separate optional field, **"Kisne banaya?"**: Mummy · Papa · Nani · Dadi · Didi · Bhaiya · Cook · Main khud · (custom). Cooking is never assumed to be one person's job; this passes the gender test in RESEARCH.md §6.
2. **"Kya daala?"**: raw ingredients from the database in household units (1 katori toor dal kachchi, 2 chammach ghee, 1 tamatar, 1 pyaaz). Search works exactly as in §3.3(d).
3. **Tadka level:** **kam · normal · zyada**, one chip that scales the oil or ghee line. This is the biggest accuracy lever for Indian home cooking (§2.3) and asks for no grams.
4. **"Kitna bana?"** A code-drawn **pateela** (cooking pot). Dragging the liquid level sets the cooked yield in katoris. A smart default comes from the main ingredient ("1 katori kachchi dal ≈ 3–4 katori pakki"), and a **consistency chip, patli / normal / gaadhi**, adjusts it, because thin and thick dal differ most in protein per katori.
5. **The result card:** "1 katori = **9 g protein** · lagbhag", with a "Kaise?" showing the arithmetic: "36 g protein (dal 22 + …) ÷ 4 katori".
6. Save. From then on the recipe is one chip in search, on the thali shelf and in predictions.

**Zero-effort variants.** Most people won't build a recipe on day 1. Every common home dish ships with **"ghar jaisa" presets**: dal (patli/gaadhi), sabzi (sookhi/rasewali), and "tadka kam/normal/zyada". Choosing a preset is one chip, and "Apni recipe banao" is offered only after the person has logged the dish five times.

**Pateela mode** (batch and family cooking): a recipe can be logged as a share of a pot: "Aaj ka pateela: 8 katori. Maine li: 2." This handles meal-prep lifters and the family biryani handi with the same mechanism.

**"Tel ka dabba"** (optional, for the precise): weigh the oil or ghee container before and after cooking, and the recipe takes that exact fat. This is a tactic real r/IndianFitness users already use. Fat is the largest error in Indian recipe maths (§2.3), so this is the one place a kitchen scale earns its keep.

**Recipe card (shareable).** A 1080 × 1350 card on the story-card pipeline: the dish name in Instrument Serif, "Kisne banaya", the ingredients, and "1 katori = 9 g protein". It is made for the family WhatsApp group, and the cook's name appears only if the person typed one.

### 3.6 Indian life, handled natively

- **Veg / egg / Jain / vegan.** Every food row carries tags. The marks every Indian already reads on packets sit beside foods, drawn in code:
  - the FSSAI **green filled circle in a green-outlined square** (veg);
  - the **brown filled triangle in a brown-outlined square** (non-veg), per the FSS (Labelling and Display) Regulations 2020, reg. 5(4). The regulations also ask egg-only foods to be declared separately alongside the non-veg mark, so egg dishes get the triangle plus a small "egg" word, which egg-eating vegetarians need.
  The marks also differ by **shape**, not only by colour, which meets the app's "not by hue alone" rule (ADR-031). Jain filtering removes root vegetables, onion and garlic from suggestions. Search still finds everything, ranked lower and marked.
- **"Aaj ka din" (day types).** These come from one sheet, reached from the day header:
  - **Normal.**
  - **Vrat / upvas** (with the tradition). The dabba becomes a calm **diya** with no target and no suggestions unless asked. Logging is optional, and vrat-friendly foods rank first. One line: "Vrat ka din. Aaj ginti nahi, bas shraddha."
  - **Roza.** The slots become Sehri and Iftar, there are no daytime prompts, and the post-workout nudge is off.
  - **Nirjala** (Karva Chauth, some Ekadashi). No mention of water at all.
  - **Bimaar (sick).** No targets. "Aaram pehle."
  - **Safar (travel)** and **Shaadi / party.** Vague logging by default, no target.
  - **"Aaj nahi gina."** An intentional untracked day.
  None of these is ever "missed". In the week strip and the weekly report they appear as **soft patterns** (a striped day, like paused weeks in the Ishq Calendar, ADR-030), are counted neutrally ("1 vrat, izzat se") and are never celebrated as achievements.
- **Fasting is respected, never gamified.** There is no fasting timer, no "16 h complete!" and no fasting badge (§7).
- **Eating out.** A **"Bahar"** toggle on the log sheet swaps home versions for restaurant ones (dal makhani at a dhaba has far more butter than dal at home). Units become **half plate / full plate**, plus street-food plates ("pani puri · 6 pc", "pav bhaji · 1 plate = 2 pav + bhaji", "momos · 1 plate = 6 pc"). There is a **canteen thali** preset ("2 roti, dal, sabzi, chawal") and an **office tiffin** template.
- **"Mummy ka khana" accuracy.** Recipes, tadka levels, consistency chips and "lagbhag" labels together give honest accuracy without grams. The app never claims precision it doesn't have: home-food totals show "≈" in the "Kaise?" sheet.
- **Festivals.** A small offline table of festival dates (2026–2030) dresses the thali and the dabba: diyas on the thali rim in Diwali week, the colour of the day on the rim in Navratri, a crescent over the Iftar slot in Ramzan, colour specks in Holi week. These are purely decorative, drawn in code and `aria-hidden`.

### 3.7 Connection to the gym side

| Link | Mechanic | Guard rails |
|---|---|---|
| **Post-workout nudge** | On the Summary ("Date poori hui"), *below* the buttons so the reveal is untouched, one quiet row: "Date ke baad dinner date? Dabba 40% · **[2 ande + doodh ✓]**". It offers the person's usual post-gym meal from the prediction engine, logged in one tap. | Only when diet is on. Words, not grams, in Bas thali. Off on roza days, vrat days and "aaj nahi gina". Never a notification. |
| **Leg-day carbs** | On a lower or legs day (`DayKind`), the Home Khana row line rotates to a leg-day line ("Leg day hai. Chawal ko bhi date pe le chalo.") and *carb-rich own foods rank first* in suggestions before the workout. | Copy and ordering only. **No carb target**, no grams. **[SCIENCE]** confirms the framing. |
| **Rishta points** | **Recommendation: diet adds no Rishta points.** | The Rishta is the gym relationship and is fully traceable. Rewarding food amounts with relationship points invites ED-risk behaviour, teen pressure and fake logging, and would make a skipped day of logging cost the gym relationship. Diet gets its own badges instead (§3.8), and no diet streak can break. |
| **Muscle chitthi** | A new letter variant, "khana shukriya": "Pyaare G, kal ke squats ke baad rajma aur dahi ne marammat kar di. Shukriya. — Tumhari Quads". | Only praise, and never "you didn't feed us". It names foods, never grams, and keeps the one-letter-a-week rule (ADR-027). It only appears when at least 3 days were logged that week and the group was trained. |
| **Summary and story card** | The workout story card stays about the workout. No food on it by default, since food logs are more private than lifts. The diet module has its own cards (weekly menu, recipe, shukriya). | The cards are nameless (ADR-029 §4). |
| **Muscle map** | (Wild idea 2, §6) After a workout, the Khana screen's mini muscle map shows the trained regions, and logged protein "stitches" them gold. | Clearly symbolic, never a recovery claim. Off under reduced motion. |
| **Plan "Kyun?"** | The protein band's "Kyun?" uses the Why screen's chapter style. | **[SCIENCE]** content. |

### 3.8 Delight

- **Micro-moments**, all transform/opacity with reduced-motion fallbacks:
  - the katori level rising with a slow wave;
  - rotis dropping onto the stack with a soft bounce;
  - steam curls (three SVG paths, opacity plus translateY) over a freshly logged hot dish;
  - the thali shelf item flying to its well (a FLIP transform);
  - the dabba latch clicking.
  - An optional **synthesised steel "ting"** (WebAudio, like `sound.ts`) when an item lands, pitched by the katori's fill. It follows the existing Sound setting and is off by default.
- **"Pehla niwala"**: the first log ever. The lid lifts, steam rises, and the line reads "Pehla niwala likha gaya. Rasoi ka rishta shuru."
- **"Rasoi ki Yaadein"**: a badge shelf inside Yaadein, with its own gold edge (a katori rim). Badges reward **variety and showing up, never amounts eaten or not eaten**:
  - *Pehla Niwala*: the first log.
  - *Ghar ki Rasoi*: the first recipe saved.
  - *Rasoi Ustaad*: 5 recipes.
  - **Dal-Roti Champion**: 50 meals with dal and roti.
  - *Anda Aashiq*: 100 eggs (egg-eaters only).
  - *Paneer Premi*: 25 paneer meals.
  - *Chane ka Chaska*: 25 chana or sprouts meals.
  - *Saat Rang ki Dal*: 7 different dals or legumes in 30 days.
  - *Sabzi Mandi*: 15 different sabzis in 30 days.
  - *Tiffin Taiyaar*: 10 meals from a template.
  - *Hafte Bhar Saath*: logged on 7 different days (not necessarily in a row).
  - *Pehla Full Dabba*: the first day the band was reached. This one is hidden for "Numbers se pareshani" and **[SCIENCE]**-gated.
  - **Never:** a fasting badge, a "stayed under" badge, a weight badge or a streak badge.
- **Protein in familiar things.** This follows the volume-equivalents pattern (ADR-029 §3), sourced and labelled approx: "Is mahine ka protein ≈ **390 ande** jitna". The unit is chosen to suit the diet type: ande for egg-eaters, **katori dal** or **paneer ke packet** for vegetarians. It appears only in number modes.
- **"Hafte ka Menu" (the weekly khana report).** It arrives on Monday as a card on the Khana screen, styled like a **dhaba chalkboard menu** in chalk white, pink and gold on black:
  - "Is hafte ka hero: **Anda** (18)";
  - "Sabse zyada pyaar: Mummy ki dal ×9";
  - "Naya try kiya: Soya chunks";
  - a seven-day row of mini dabbas, filled or not, with **no red and no gaps called out**;
  - "Likha: 6 din (1 vrat, izzat se)";
  - "Dabba full: 4 din" (number modes only).
  - **It never mentions** calories, the lowest day, a missed day or an average shortfall.
  - It can be shared as a nameless 1080 × 1920 card.
- **The shareable cards**: the Hafte ka Menu card, the recipe card, and the **Shukriya card** (Wild idea 1). Each is previewed before sharing, carries no name, is drawn on the existing pipeline, and has nothing a stranger could shame.

### 3.9 Retention without guilt

- **Words, colours and states.**
  - The vocabulary is "bhara" (filled), "baaki" (still to come) and "lagbhag". Never "over", "exceeded", "remaining calories", "deficit" or "cheat".
  - There is **no red** anywhere in Khana (pink is the action colour, gold is earned, grey is neutral).
  - There is no "complete your day" state.
- **Partial days count.** One entry makes a logged day. A protein-only log is a full use of the app.
- **No diet streak.** The weekly report counts "days logged this week", which resets every Monday and can never "break". The research on streak anxiety and lapse-driven abandonment (§2.2) is why.
- **Coming back after a gap.**
  - A gap is a non-event: no backlog, no catch-up screen, no "you haven't logged in 9 days".
  - The first screen back is today, with the prediction card. The line reads "Wapsi mubarak. Pichle din ka hisaab nahi, aaj ka pyaar."
- **No notifications by default.** The app has no server and needs none. An optional on-device reminder (one per day, at a chosen time) may be added later, off by default.
- **The app gets faster the more it is used.** Predictions, templates, recipes and favourites compound, so stopping costs the person their speed, not their pride. That is the honest retention loop.
- **"Thoda break" (pause).** People stop when they have "learned enough", and diet logging rarely restarts on its own (§2.2). So stopping is a legitimate state. "Thoda break lo" hides the Home row and the Summary nudge, keeps every recipe and template, and the Khana tab shows one line: "Jab mann ho, wapas. Sab yahin hai." An optional **"check-in hafta"** turns logging back on for one week a month, for people who only want an occasional look.
- **Anchored to an event, not a clock.** The main cue is the end of a workout, the Summary nudge (§3.7). Habits form from cues tied to existing events, and reminders hinder habit formation (Stawarz et al. 2015). The person can add their own anchor ("chai ke baad", "lunch ke baad"), and the prediction card is ready when they open the app.
- **Hiding numbers is always one switch away.** "Numbers chhupao" sits in the Khana header menu.

### 3.10 Where diet lives in the app: options weighed

| Option | For | Against |
|---|---|---|
| **A. A 5th tab "Khana"** | Daily logging deserves one tap from anywhere. Discoverable. Diet gets its own screen for its own report. | Five tabs at 360 px means 72 px each (still ≥ 44 px targets). It shifts Progress and More one place right. Users who never want diet would see a tab they don't use. |
| **B. A Home card only** | No navigation change. "Aaj" is literally "today". | Home is eager and already holds the today card, Rishta, the letter and the week. The real screens (log, thali, recipes, report) need routes anyway. |
| **C. A More tile only** (today's placeholder) | No change. | Two taps plus a scroll for something done 3–5 times a day. It would die. |
| **D. Inside Progress** | "Progress" covers food too. | Progress is reflective and gym-pure (the Ishq Calendar, records). Logging is an action, not a review. |
| **E. Hybrid, opt-in (recommended)** | Off by default, so nothing changes for anyone who doesn't want it. Once turned on: **a 5th tab "Khana" in the centre** (Aaj · Plan · **Khana** · Progress · More), **a 72 px Home row** ("Aaj ka dabba"), **the Summary nudge**, and **the settings section in More**. Turning it off removes all four. | It costs one more tab for people who opt in, and a little tab-bar code in the eager bundle. |

**Recommendation: E.**
- **Why the centre.** The middle slot sits under the thumb on a one-handed phone and is where the most frequent *action* belongs.
- **What the tab bar needs.** It becomes `N`-aware: the pill is `100 / N %` wide, and `translateX(at × 100%)` still works.
- **The Home row** goes after the letter row and before "This week". It is a **lazy chunk** on the `RishtaHome` pattern with a skeleton at its exact height, so Home's eager bytes barely move.
- **A fallback** if five tabs feel crowded in testing: Plan (visited about weekly) could fold into the Aaj card's "Plan dekho" link. That is a separate decision.

### 3.11 Safety UX (designed for "numbers optional, never shaming")

**[SCIENCE]** owns the thresholds; this is the UX that carries them.

- **Three number levels** (§3.2), chosen per person, with profile-based defaults and limits.
  - `gentleFor` profiles (pregnancy, under 18, 50+, conservative, unwell) default to the lowest level **[SCIENCE]**.
  - **[SCIENCE]** decides whether *Poora hisaab* (kcal) is offered to under-18s and during pregnancy at all. The UX simply hides the option, with no explanation that could read as a judgement.
- **"Numbers se mujhe pareshani hoti hai"**, a self-identified ED-risk switch:
  - it turns on Bas thali;
  - it hides "Pehla Full Dabba" and every gram everywhere (the Summary nudge too);
  - it adds a "Madad" row to settings (**[SCIENCE]** owns the content);
  - turning numbers back on needs a two-step confirm with a kind line. It is not blocked, because autonomy matters, but it is never one accidental tap.
- **No body weight on any Khana screen.** No BMI, no "goal weight", no before and after. Body weight stays where it is (Progress, and Home only if logged).
- **No food is good or bad.** There are no grades, no traffic lights, no "junk" or "healthy" tags. Ghee, rice and mithai are food. The only tags are factual (veg, Jain, vrat-ok, sasta protein).
- **Copy rules (an extension of RESEARCH.md §5).**
  - Banned in Khana copy: cheat, guilt, junk, sin, burn it off, earn it, "kam khao", detox, clean eating, "bad", "pet", "mota", "fat" (about the body), "over", "exceeded", "deficit", "kitni calories jalayi".
  - Lines may talk about muscles, food and kitchens, never about the eater's body.
  - The worst-week test applies twice: would this sting someone who is fasting for faith, or someone in ED recovery?
- **Pregnancy.** No targets from the app (**[SCIENCE]**), no fasting prompts, and a "doctor/dietitian ki salah pehle" line on the target screen.
- **Teens.** No kcal level (**[SCIENCE]**), no weekly numbers in the shared card, and a lower suggestion frequency. **Whey, protein bars and supplements are never suggested to under-18s, even if logged** (adolescent protein-powder use predicted later use of muscle-building substances, Nagata et al. 2022). No body-composition or "bulk/cut" language.
- **Why are they tracking?** Tracking for weight or shape is the pattern linked to disordered eating (§2.2). So setup's protein question never mentions weight loss, and the app's only stated purpose is "muscles ko khana".

### 3.12 Data, offline database, performance and traceability

- **Storage (needs its own ADR).** This is a new Dexie version with `diet_entries` (`id, day, [day+slot], createdAt`), `diet_recipes`, `diet_myfoods`, `diet_templates` and `diet_days`. New settings fields cover the diet mode, diet type, target mode, slots and traditions. Every table gets a backup and import section (ADR-019, `importSchema.ts`), and "Delete all data" clears them too.
- **History never changes under the user.** Each entry **snapshots** the per-unit nutrients and the database version it was logged with, as `SessionItem` snapshots the target. A database update improves future logs but never rewrites last month.
- **The built-in food list** is a static, versioned module (`foods.vN`) in a **lazy chunk**, loaded on the first open of the log sheet:
  - **Size.** About 800–1,200 Indian foods and dishes with aliases, per-100 g protein, carbs, fat, kcal and fibre, per-food unit grams, and tags, for roughly **40–80 KB gzip**. The search keys are precomputed at build time.
  - **Sources.** IFCT 2017 needs NIN's written permission to go into a product, the INDB repository has no licence and is built on IFCT, and no open Indian dish set with household units exists (§2.3). So the list is either **licensed** (NIN, and/or the INDB authors) or **authored in-house** from permitted sources, and every row cites its source in "Kaise?".
  - **Fried foods need an absorbed-oil correction.** INDB counts all of the frying oil as eaten (an 814 kcal samosa). Use absorbed-oil fractions, and have a dietitian review the top 200 rows.
  - **Units follow NIN.** A katori is 200 ml (115 / 155 / 360 as options), a tablespoon 15 g, a teaspoon 5 g. Never the 240 ml US cup.
  - **What goes in.** It is curated and reviewed, with no public user submissions (the junk-database lesson from §2.1). The person's own foods and recipes live only in their own Dexie.
- **Performance on a ₹10k phone.**
  - **Search:** ≤ 4 ms per keystroke at 6× CPU over about 3,000 keys, using a linear scan with early-exit edit distance and no index structure to build at runtime.
  - **The Khana screen** reads only today's entries plus a 28-day slot summary for predictions, cached under a fingerprint like the Rishta's.
  - **Animations:** katori and dabba fills translate a clipped liquid layer, and the thali "fly" is a FLIP transform. 60 fps at 6× CPU is the bar, as ADR-027.
  - **Bundle:** the Khana screen chunk, the foods chunk, a Home-row chunk and a Summary-nudge chunk (loaded only when diet is on). Initial JS grows only by the tab entry and the module flag.
  - **Precache:** the service worker precaches every chunk today, so the foods chunk would download for everyone. Either accept the ~60 KB one-off, or cache it at runtime on the first diet open. That is a decision for the ADR.
- **Traceability.**
  - Every total has a "Kaise?": entries × per-unit values, the unit's gram mapping and the source.
  - Predictions say why ("6 baar in 14 din").
  - Suggestions say why ("tumne pichhle mahine 9 baar khaya · 6 g/katori").
  - The protein band says why (**[SCIENCE]**).
- **Tests to plan (when it is built):**
  - a **misspelling corpus** of about 300 real Hinglish queries (amlet, panner, chapathi, dhai, chole/chhole, rajmah, idly, sambhar…), with ≥ 95 % top-3 hits;
  - parser fixtures ("dedh katori dal", "ek-do roti");
  - deterministic predictions;
  - immutable entry snapshots;
  - the banned-word copy test extended to Khana moments;
  - a test that no Khana screen uses an error or red colour token;
  - an e2e check that no network is used;
  - a keystroke performance spec.

---

## 4. Screen-by-screen flows (described in words)

**F1 · Turning it on (More → Khana intro → 4 questions → Khana tab)**
1. The person taps "Khana · naya" in More's footer line, and the intro sheet rises. A dabba drawn in code fills once with pink and the latch clicks. The text reads "Muscles ka rasta pet se hokar jaata hai. Protein pehle, numbers aapki marzi se. Sab kuch isi phone pe." The buttons are **"Chalo, shuru karein"** and "Abhi nahi".
2. Four questions follow, with the onboarding look and the pink-to-gold bar (§3.2). Each has a sensible default, so "Aage" four times works.
3. The tab bar's pill slides to a new centre tab, **Khana**, which enters on the pass-80 CSS entrance. The Khana screen opens on the "Pehla niwala" state: an empty dabba with its lid open, and one big button, "Pehla niwala likho".

**F2 · A usual lunch (Home or Khana → 1 tap)**
1. At 13:40 the person opens the app. Home's Khana row (below the letter) shows a mini dabba and "Dopahar · Rajma chawal + dahi?" with **[Haan]**.
2. One tap: haptic `tap` fires, the mini dabba rises from 14 g to 35 g over 600 ms, and the toast reads "Likh diya · Undo". Done in about 1.5 s.
3. Tapping the row anywhere else opens Khana with the lunch slot expanded.

**F3 · A new meal by typing (Khana → "Kya khaya?" → type → Enter)**
1. "+ Kya khaya?" opens the log sheet. The slot is pre-set from the clock and can be changed with a chip. The search field is focused and the keyboard is up.
2. The person types "do roti dedh katori dal sabj". Chips form live: **Roti ×2** · **Dal · 1½ katori** · **Sabzi?**. Under "Sabzi?" sit the person's last three sabzis (Bhindi, Aloo gobhi, Mix veg).
3. Tapping "Bhindi" resolves the chip. The footer button reads "3 cheezein likho · 17 g", and Enter or a tap logs all three. Each becomes an entry, and the sheet closes onto Khana with the slot expanded and the dabba rising.
4. A tap on any chip before logging opens its **portion picker** (the katori or roti stack) inline.

**F4 · Thali (Khana → "Thali lagao")**
1. The thali screen pushes in from the right. The empty steel thali sits under the shelf of usual items.
2. **"Kal wali thali"** pre-fills yesterday's thali for this slot. Or the person taps shelf items: Dal flies into a well and fills to 1 katori, Roti drops onto the stack (tapped three times for 3), and Chawal mounds.
3. A tap on the dal katori cycles it to 1½. A long press removes an item.
4. The footer counts up live: "Thali lag gayi · 21 g". **Ho gaya** fires haptic `success`, a curl of steam rises, and the screen pops back to Khana with the entries added.

**F5 · Closing the gap in the evening (Khana)**
1. At 18:30 the dabba shows 62 g against a 90–110 g band. Under it sits the **"Kami kaise poori ho?"** card, with two combinations built from the person's own foods.
2. The person taps "Dahi + bhuna chana", and it is logged as two entries. Or they tap "Plan karo", which pins a dotted ghost entry to Raat that counts only when confirmed.
3. If the band is reached, the dabba closing ceremony plays (§3.4).

**F6 · A recipe (Khana → Rasoi → Nayi recipe)**
1. The recipe screen asks for a name and, optionally, "Kisne banaya?". Ingredients are added with the same search and portion pickers, but in "kachcha" (raw) units.
2. Then the tadka chip and the **pateela** yield picker, with the patli/gaadhi chip.
3. The result card shows "1 katori = 9 g · lagbhag", with "Kaise?".
4. **Save** makes the recipe a chip everywhere. The second button, "Recipe card banao", previews the shareable card.

**F7 · A vrat day (day header → "Aaj ka din")**
1. A tap on the day header ("Guruvar · Normal ▾") opens the sheet: Normal · Vrat · Roza · Bimaar · Safar · Shaadi/party · Aaj nahi gina. The person's own traditions from setup are listed first.
2. Picking "Vrat · Navratri" turns the dabba into a calm diya (a small flame, still under reduced motion), hides the target and suggestions, and puts vrat-friendly foods first in search. The line reads "Vrat ka din. Aaj ginti nahi, bas shraddha."
3. Logging works as usual if the person wants it. Foods can be marked "mere vrat mein chalta hai", and that is remembered.

**F8 · The weekly report (Monday, Khana)**
1. On the first Khana open of a week, a chalkboard "Hafte ka Menu" card sits at the top: last week's hero food, most-loved dish, a new food, a row of seven mini dabbas, days logged with vrat days counted neutrally, and the full-dabba count in number modes.
2. "Share karo" opens the CardSheet with a 1080 × 1920 preview and a nameless card. "Shukriya card" offers the cook-gratitude card if any recipe with a "Kisne banaya" was logged that week.
3. It is dismissed with "Dil se shukriya", stored per device as `fa:khana-report-<Monday>`, following ADR-027's key pattern.

**F9 · After a workout (Summary)**
1. The reveal plays exactly as today. Below "Shukriya. Ghar chalo." sits one quiet row: a mini dabba, "Date ke baad dinner date? Dabba 40%", and the person's usual post-gym item with a ✓.
2. One tap logs it. The row then reads "Likh diya. Muscles khush."

**F10 · Settings (More → Khana section)**
- Numbers level · Protein target (Auto with "Kyun?" / Apna / Koi nahi) · Diet type · Vrat/roza traditions · Meal times · Sound "ting" · Turn Khana off (hides the tab, the row and the nudge, and keeps the data) · Delete Khana data (with confirmation).

---

## 5. Wireframes (ASCII, 390 px phone)

Legend: `[ ]` button · `( )` chip · `▓▒░` fills · `♡` love-line mark · `›` push.

### 5.1 Khana: "Aaj ka dabba" (the tab's main screen)

```
┌──────────────────────────────────────────┐
│ GURUVAR, 3 DEC          ( Normal ▾ ) (⋯) │
│ Khana                                    │
│ ♡ Muscles ka rasta pet se hokar          │
│   jaata hai.                             │
│ ┌──────────────────────────────────────┐ │
│ │   ┌──┴──┐     PROTEIN KA PYAAR       │ │
│ │   │░░░░░│     62 g                   │ │
│ │   ├─────┤     band 90–110 g          │ │
│ │   │▓▓▓▓▓│     Aadha dabba bhara.     │ │
│ │   ├─────┤                            │ │
│ │   │▓▓▓▓▓│     Kaise? ›               │ │
│ │   └─────┘                            │ │
│ │  M  T  W  T  F  S  S   ◉ ◉ ◉ ◐ · · · │ │
│ └──────────────────────────────────────┘ │
│ ┌──────────────────────────────────────┐ │
│ │ ABHI · DOPAHAR                       │ │
│ │ Rajma chawal + dahi        [ Haan ✓ ]│ │
│ │ Pichhle 14 din mein 6 baar           │ │
│ │ Kuch aur ›                           │ │
│ └──────────────────────────────────────┘ │
│ [ +  Kya khaya? ]      [ ◎ Thali lagao ] │
│                                          │
│ NASHTA · 8:40                     14 g › │
│   Poha · 1 plate                  3 g    │
│   Ande · 2                       12 g    │
│ DOPAHAR                                  │
│   ( Kal jaisa )  ( + likho )             │
│ SHAAM                                    │
│   ( + likho )                            │
│ RAAT                                     │
│   ( + likho )                            │
│ ┌ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ┐ │
│   KAMI KAISE POORI HO?  (after 16:00)    │
│   Dahi 1 katori +6 · Chana 1 mutthi +7   │
│ └ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ┘ │
├──────────────────────────────────────────┤
│  ♡ Aaj   ≡ Plan  [◎ Khana]  ılı Prog  ⊞  │
└──────────────────────────────────────────┘
```
*Notes.* The dabba is about 112 px tall. The week strip shows days as mini dabbas (◉ full, ◐ part, · not logged, with a striped glyph for vrat or untracked days), all in pink and grey, never red. In Bas thali mode "62 g" becomes "3 protein katori" and the per-row grams disappear. The gap card is a dashed "note" card (ADR-031's non-achievement style), and it is absent before 16:00, on fasting days, and with no target.

### 5.2 "Kya khaya?": the log sheet with Hinglish parsing and a portion picker

```
┌──────────────────────────────────────────┐
│                 ▔▔▔▔                     │
│ Kya khaya?                 ( Dopahar ▾ ) │
│ ┌──────────────────────────────────────┐ │
│ │ ⌕ do roti dedh katori dal sabj▍      │ │
│ └──────────────────────────────────────┘ │
│ SAMAJH GAYA                              │
│ ( Roti ×2 ) ( Dal · 1½ katori ) ( Sabzi?)│
│   Sabzi kaunsi?                          │
│   ( Bhindi ) ( Aloo gobhi ) ( Mix veg )  │
│ ──────────────────────────────────────── │
│ ┌──────────── Dal · portion ───────────┐ │
│ │        ╭──────────────╮              │ │
│ │        │~~~~~~~~~~~~~~│  1½ katori   │ │
│ │        │▓▓▓▓▓▓▓▓▓▓▓▓▓▓│  ≈ 300 ml    │ │
│ │         ╲▓▓▓▓▓▓▓▓▓▓▓▓╱               │ │
│ │          ╰──────────╯                │ │
│ │ ( ¼ )( ½ )( 1 )(•1½)( 2 )( 3 )       │ │
│ │ ( 155 ) (•200 ml) ( 360 ) · meri katori │
│ │ ( Ghar ka •)( Bahar ka )  Grams mein›│ │
│ └──────────────────────────────────────┘ │
│ TUMHARE FAVOURITES · DOPAHAR             │
│  Mummy ki dal     1 katori    9 g   (+)  │
│  Roti             1           3 g   (+)  │
│  Dahi             1 katori    6 g   (+)  │
│ ──────────────────────────────────────── │
│ ( Sirf protein ) ( Packet se )           │
│ ( Yaad nahi, bas likh do )               │
│ [      3 cheezein likho · 17 g        ]  │
└──────────────────────────────────────────┘
```
*Notes.* The parser chips appear as the person types, and the picker opens for whichever chip is tapped. Chip and favourite rows are ≥ 44 px tall. Enter on a hardware keyboard logs (the keypad's ADR-028 §8 rule). With an empty query the sheet opens straight on Favourites.

### 5.3 Thali lagao: the thali builder

```
┌──────────────────────────────────────────┐
│ ‹  Thali lagao                 Dopahar ▾ │
│                                          │
│            .-~~~~~~~~~~~~~~-.            │
│        .-'  ╭───╮    ╭───╮   '-.         │
│       /     │▓▓▓│    │▒▒▒│      \        │
│      |  dal ╰───╯    ╰───╯ sabzi |       │
│      |        ◯◯◯  roti ×3       |       │
│      |  ╭───╮   ⌒⌒⌒ chawal ╭───╮ |       │
│       \ │░░░│               │   │/       │
│        '╰───╯-. dahi    .-╰───╯'         │
│             '-.________.-'               │
│                                          │
│  dal 1½ · sabzi 1 · dahi 1 · roti 3      │
│  chawal 1 katori        (tap katori: ½→2)│
│                                          │
│ TUMHARI THALI KE USUAL                   │
│ ( Mummy ki dal ) ( Roti ) ( Chawal )     │
│ ( Bhindi ) ( Dahi ) ( Salad ) ( Achaar ) │
│ ( Papad ) ( + aur )                      │
│                                          │
│ ( ↺ Kal wali thali )   ( Hissa: Mera ▾ ) │
│ [   Thali lag gayi · 21 g · Ho gaya   ]  │
└──────────────────────────────────────────┘
```
*Notes.* The thali is about 300 px across and is drawn in SVG: a steel radial gradient, a rim highlight and four wells. Each item lands with a FLIP flight of 220 ms on the pop spring, and the wells fill by `translateY` of a clipped liquid. The live text line under the thali is the accessible equivalent, and the art is `aria-hidden`. Under reduced motion items appear in place. "Hissa" also offers "Pateela se" for shared pots.

### 5.4 Ghar ki Rasoi: the recipe builder

```
┌──────────────────────────────────────────┐
│ ‹  Nayi recipe                           │
│ Naam     [ Mummy ki dal              ]   │
│ Kisne banaya? ( Mummy•)( Papa )( Main )… │
│                                          │
│ KYA DAALA? (kachcha)                     │
│  Toor dal          1 katori      22 g ›  │
│  Ghee              2 chammach     0 g ›  │
│  Tamatar           1              1 g ›  │
│  Pyaaz             1              1 g ›  │
│  ( + aur daalo )                         │
│                                          │
│ TADKA      ( kam ) (•normal) ( zyada )   │
│ DAL KAISI  ( patli ) (•normal) ( gaadhi )│
│                                          │
│ KITNA BANA?                              │
│        ╭────────────────────╮            │
│       ═╡~~~~~~~~~~~~~~~~~~~~╞═  ← drag   │
│        │▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓│  4 katori  │
│        ╰────────────────────╯            │
│              pateela                     │
│ ┌──────────────────────────────────────┐ │
│ │ 1 katori = 9 g protein   · lagbhag   │ │
│ │ Kaise? 24 g ÷ 4 katori… (+ details)  │ │
│ └──────────────────────────────────────┘ │
│ [           Recipe save karo          ]  │
│ [        Recipe card banao (share)     ] │
└──────────────────────────────────────────┘
```
*Notes.* In Bas thali mode the per-ingredient grams and the result's grams are hidden; the result reads "1 katori = 1 protein katori". The yield default comes from the main ingredient's cooked-to-raw ratio, and the patli/gaadhi chip moves it. The numbers in this wireframe are illustrative, not data.

### 5.5 Hafte ka Menu: the weekly report and its share card

```
┌──────────────────────────────────────────┐
│  ♥ FitAashiq              by AawaraAashiq│
│ ╔══════════════════════════════════════╗ │
│ ║          HAFTE KA MENU               ║ │
│ ║          24 – 30 Nov                 ║ │
│ ║ ──────────────────────────────────── ║ │
│ ║  ★ Is hafte ka hero ........ Anda 18 ║ │
│ ║  ♡ Sabse zyada pyaar . Mummy ki dal 9║ │
│ ║  ✦ Naya try kiya ....... Soya chunks ║ │
│ ║ ──────────────────────────────────── ║ │
│ ║   ◉   ◉   ◐   ▨   ◉   ◉   ◐          ║ │
│ ║   M   T   W   T   F   S   S          ║ │
│ ║   Likha: 6 din · 1 vrat, izzat se    ║ │
│ ║   Dabba full: 4 din                  ║ │
│ ║   Protein ≈ 96 ande jitna (approx)   ║ │
│ ║ ──────────────────────────────────── ║ │
│ ║   "Ghar ka khana, gym ka pyaar."     ║ │
│ ╚══════════════════════════════════════╝ │
│ [            Share karo               ]  │
│ [  Shukriya card · Mummy ki rasoi     ]  │
│ ( Dil se shukriya )                      │
└──────────────────────────────────────────┘
```
*Notes.* The look is a chalkboard menu: chalk-white type, a dotted leader between label and value (the dhaba menu idiom), gold only on the hero star, and the love line in Instrument Serif. In Bas thali mode the "Dabba full" and "ande" lines are left out. On the card the safe area and the drop-detail-first rules follow ADR-029 §4. The card never shows the lowest day, a missed day or any kcal.

### 5.6 Two small inserts

**The Home row** (72 px, lazy, after the letter row):
```
┌──────────────────────────────────────────┐
│ [▓▒] Dopahar · Rajma chawal + dahi?  [Haan]│
│      Dabba 35 g · Khana ›                │
└──────────────────────────────────────────┘
```
**The Summary nudge** (below "Shukriya. Ghar chalo.", never in the reveal):
```
┌──────────────────────────────────────────┐
│ [▓░] Date ke baad dinner date?           │
│      Dabba 40% · ( 2 ande + doodh ✓ )    │
└──────────────────────────────────────────┘
```

---

## 6. The "wow" moments

1. **The thali fills.** Tap "Dal", and a steel katori fills with golden dal while three rotis drop onto the stack and steam curls up. It is the most "Indian" thing a fitness app has drawn, and it is screenshot material on its own.
2. **One tap and lunch is done.** "Rajma chawal + dahi? Haan." The person feels the app knows them. Every competitor makes them search.
3. **"do roti dedh katori dal" just works.** Hinglish, number words and misspellings ("amlet", "panner", "chapathi") all land on the right food, with nothing sent to a server.
4. **The dabba latch.** The band is reached, the lid swings shut, the gold latch clicks, steam hearts rise and the haptic fires. It is the food twin of the Rishta level-up, in miniature.
5. **Mummy ki dal gets a card.** "1 katori = 9 g protein. Kisne banaya: Mummy." It goes to the family WhatsApp group, and the cook feels thanked rather than audited.
6. **The vrat day turns into a diya.** The app goes quiet and respectful, with no target and no nudges. People notice an app that understands Navratri.
7. **Hafte ka Menu.** On Monday, a dhaba chalkboard: "Is hafte ka hero: Anda (18)". It is funny, flattering and never judgemental.

**The three wildest ideas:**

- **Wild 1 · "Shukriya card": tracking as gratitude for the cook.** Once a week, if recipes with a "Kisne banaya" were logged, the app offers a card *addressed to the cook*:
  > "Is hafte Mummy ki rasoi se 14 khane. Sabse hit: Rajma (3 baar). Har katori mein pyaar · aur 9 g protein. Shukriya, Mummy."
  
  It turns diet tracking, usually a private and anxious act, into a public thank-you in the family group. It is deeply on-brand (aashiq = devotion) and gives the cook a reason to want you to keep logging. It is nameless for the eater, and the cook's label is only what the person typed.

- **Wild 2 · "Marammat": the muscle map stitches itself gold.** After a workout, the Khana screen shows the Summary's muscle map in miniature, with the trained regions still pink-hot. Each protein entry over the next 24 h draws a thin **gold stitch** across those regions, until they are "sewn up": "Marammat chal rahi hai". It is the most direct bridge between the gym and the kitchen the app could draw.
  - **Honesty guard:** it is labelled symbolic ("pyaar ki silai, science ka scan nahi"). It is never shown as incomplete or failed, and it simply fades at 24 h. It is off for "Numbers se pareshani" and under reduced motion (a static gold outline instead).

- **Wild 3 · The festival thali that sings.** The thali and the dabba **dress for the calendar**, from an offline table of festival dates: diyas around the rim in Diwali week, the day's colour on the rim through the nine days of Navratri, a crescent over Iftar in Ramzan, gulal specks in Holi week. Each item lands with a **synthesised steel "ting"** whose pitch follows the katori's fill, so a full thali plays a tiny chord. The sound is opt-in and follows the Sound setting.
  - Add the **"Shaadi mein hoon" day**: the dabba becomes a wedding buffet plate, nothing is counted, and the line is "Aaj sirf khao aur naacho. Ginti kal se."

---

## 7. What to deliberately NOT build, and why

| Don't build | Why |
|---|---|
| **Photo food recognition / AI estimates** | It breaks offline-only and on-phone data. On-device models are megabytes, beyond the bundle and a ₹10k phone. Accuracy on Indian mixed dishes (dal vs sambar vs rasam, the oil in a sabzi) is poor, and a confident wrong number is worse than "lagbhag" (§2.1). |
| **Cloud barcode lookup**, or an offline barcode database | Cloud lookup is forbidden. An offline database of Indian packaged foods is unmaintainable and carries licence risk. Open Food Facts, the obvious source, is ODbL: it asks for attribution "on each page or screen" that shows its data and for modified or mixed data to be shared back (OFF wiki). Camera barcode support (`BarcodeDetector`) is patchy across browsers. **"Packet se"** (type the label once) covers it in 15 s. |
| **Voice logging with the browser's speech recognition** | MDN: "On some browsers, like Chrome, using Speech Recognition … involves a server-based recognition engine. Your audio is sent to a web service." On-device recognition (`processLocally`) is experimental and needs a model download. Today, then, audio would leave the phone, which breaks ADR-028's rule of on-device voices only. **Revisit** once `processLocally` is broadly available on Android Chrome. The typed Hinglish parser accepts the same sentences meanwhile. |
| **A calorie budget as the hero, "remaining calories", deficits, red or over states** | These are the core of the shame dynamics and the "what-the-hell" quitting pattern (§2.1, §2.2). Protein (an add goal) is the hero, and kcal is opt-in where **[SCIENCE]** allows it. |
| **Fasting timers, IF streaks, "16:8 complete!"** | Fasting here is mostly faith and culture, not a biohack, and gamifying restriction is an eating-disorder risk. Fasting is a respected day type, never a score. |
| **Good/bad food grades, traffic lights, "healthy" scores, a "junk" label** | They moralise food. Indian staples (ghee, rice, mithai) would be stigmatised in a way that clashes with family and culture, and it breaks the "no food guilt" rule (RESEARCH.md §5). |
| **A diet streak, or Rishta points for protein** | Streak anxiety and the lapse→quit pattern (§2.2). Tying the gym relationship to eating amounts risks teens and people at ED risk, and invites fake logs. Badges reward variety and showing up instead. |
| **Social feeds, leaderboards, "compare with friends"** | Comparison of food intake is a shame engine. It also needs a server. Sharing stays as local, previewed, nameless cards. |
| **Body weight, BMI or "goal weight" on diet screens** | It couples food with body judgement. Weight stays where it is today, optional, on Progress. |
| **Diet charts, meal plans, "lose 5 kg in 30 days"** | They are prescriptive nutrition that needs a professional. They carry liability for teens and pregnancy, and they are HealthifyMe's paid-coach territory (§2.1). Suggestions only ever use *your own* foods to close a protein gap. |
| **A user-generated public food database** | It needs a network, and it is the root of the junk-entry complaints about MyFitnessPal and HealthifyMe (§2.1). Each person's own foods stay local, and the base list is curated. |
| **Restaurant chain menus (brand by brand)** | Brand data needs licensing and upkeep, and real brands are out of the copy rules. Generic dishes ("aloo tikki burger", "margherita · 2 slice", "half plate") cover the need. |
| **An 80-nutrient micronutrient dashboard (Cronometer-style)** | Home-cooked Indian values can't support that precision, and it is false accuracy plus bundle weight. Protein first, optional macros and fibre, and nothing more until the data can stand behind it. |
| **Push reminders to log, "you haven't logged today"** | Nagging is a top hate (§2.1). There is no server, and the default is no notifications. At most, later, one optional on-device reminder, off by default. |
| **Supplement recommendations or upsells, a paywall, ads** | Trust is the product. Whey appears only if the person logs it, and nothing is sold. |
| **A water tracker (for now)** | Low value, and it nags. Nirjala fasts make a default water prompt actively wrong. |

---

## 8. Open questions and hand-offs

1. **[SCIENCE] owns:** the protein band per profile; the portion target for Bas thali; which number levels each profile may see (under-18s, pregnancy, 50+, ED-risk); any upper protein limit and its wording; the leg-day carb framing; the content of the "Madad" row.
2. **The data source and its licence** for the bundled food list. This is the critical path: write to ICMR-NIN for IFCT permission and to the INDB authors (Anuvaad / University of Edinburgh) about a licence, or budget for an in-house curated list of ~800 rows plus a dietitian review (§2.3).
3. **The schema change** needs a v3 ADR, a new Dexie version, backup and import sections, and a note on the "no schema change" rule of v2.
4. **Precache or runtime cache** for the foods chunk (about 60 KB).
5. **Whether five tabs** test well at 360 px. The fallback is folding Plan into the Aaj card (§3.10).
6. **The FSSAI marks**: the shapes and colours are checked (§3.6), but have the exact proportions read from the gazette text before drawing them.
7. **A usability check of the speed targets** with a stopwatch on a real ₹10k phone, with 5–8 users and no analytics. These are the numbers the design stands or falls on.

---

## 9. Sources

Access dates are 3 Dec 2026, through the research passes. [Abs] = abstract only · [snip] = search snippet only · [vendor] = the source sells a competing product.

**Apps, reviews, press**
- HealthifyMe on Product Hunt: https://www.producthunt.com/products/healthifyme
- TechCrunch, HealthifyMe Snap for Indian food (21 Sep 2023): https://techcrunch.com/2023/09/21/khosla-backed-healthifyme-introduces-ai-powered-image-recognition-for-indian-food/
- Business Today, Snap accuracy (8 Nov 2023): https://businesstoday.in/technology/news/story/shazam-for-food-healthifymes-snap-ai-tool-makes-tracking-calories-fun-and-easy-404784-2023-11-08
- Inc42, HealthifyMe photo tracking (9 Apr 2025): https://inc42.com/?p=509087
- Trustpilot, HealthifyMe: https://www.trustpilot.com/review/www.healthifyme.com?page=2 · https://www.trustpilot.com/review/www.healthifyme.com?page=3 · https://www.trustpilot.com/review/www.healthifyme.com?page=5 · https://www.trustpilot.com/review/www.healthifyme.com?stars=1
- Voxya complaint, HealthifyMe: https://voxya.com/consumer-complaints/dissatisfaction-of-the-representatives-behavior-/265043
- App Store India, HealthifyMe: https://apps.apple.com/in/app/id943712366 · MyFitnessPal: https://apps.apple.com/in/app/myfitnesspal/id341232718 · Yazio: https://apps.apple.com/IN/app/id946099227
- HealthifyMe blog on portion sizes [snip, 403]: https://www.healthifyme.com/blog/easy-ways-to-measure-portion-sizes/
- Droid Life, MFP barcode paywall (24 Aug 2022): https://www.droid-life.com/2022/08/24/myfitnesspal-puts-barcode-scanner-behind-premium-paywall/ · alternatives: https://www.droid-life.com/2022/08/24/ditching-myfitnesspal-heres-a-few-alternatives-with-free-barcode-scanners/
- Slashdot on The Verge's coverage [snip]: https://news.slashdot.org/story/22/08/25/1955238/myfitnesspal-paywalls-barcode-scanner-that-made-counting-calories-easy
- Trustpilot, MyFitnessPal: https://www.trustpilot.com/review/www.myfitnesspal.com?stars=1
- MyNetDiary speed test [vendor] (17 Jul 2026): https://www.mynetdiary.com/which-calorie-tracker-app-is-the-fastest.html
- BuzzFeed, "Hold on, I just need to log this" (2015): https://www.buzzfeed.com/catesevilla/hold-on-i-just-need-to-log-this
- VICE on fitness apps and eating disorders (2018): https://www.vice.com/en/article/a-twisted-comparison-game-how-fitness-apps-exacerbate-eating-disorders/
- Cronometer, accurate databases: https://cronometer.com/features/accurate-databases.html · Fortune review: https://fortune.com/article/cronometer-review/
- Cronometer forums: https://forums.cronometer.com/discussion/comment/19563 · https://forums.cronometer.com/discussion/comment/8747 · https://forums.cronometer.com/discussion/1000/not-many-dairy-brands-available-from-indian-market
- MacroFactor, adherence neutral: https://macrofactor.com/adherence-neutral/ · dashboard: https://macrofactor.com/dashboard-revamp/ · new food logger: https://macrofactor.com/new-food-logger/ · speed index 2025 [vendor]: https://macrofactor.com/fastest-food-logger-2025/ · speed index 2022 [vendor]: https://macrofactor.com/fastest-food-logger/ · pricing and ads: https://macrofactor.com/macrofactor/ · regional coverage: https://help.macrofactorapp.com/en/articles/25-how-robust-is-the-database-coverage-in-my-region · App Store: https://apps.apple.com/us/app/macrofactor-macro-tracker/id1553503471
- Trustpilot, Lose It!: https://www.trustpilot.com/review/loseit.com?page=3 · Lose It! help centre, Scan It [snip, 403]: https://loseit.zendesk.com/hc/en-us/articles/47773984823700-Unlocking-the-Barcode-Scanner-Scan-It
- Trustpilot, Yazio: https://ca.trustpilot.com/review/yazio.com?page=10 · https://www.trustpilot.com/review/yazio.com?page=7 · Fortune, fasting apps: https://fortune.com/article/best-intermittent-fasting-apps
- FatSecret review: https://calorie-trackers.com/reviews/fatsecret/
- Li et al. 2024, AI photo accuracy across apps, *Nutrients*: https://pmc.ncbi.nlm.nih.gov/articles/PMC11314244/
- Zepto spell-checker, Analytics India Magazine (Oct 2025): https://analyticsindiamag.com/ai-features/zeptos-spellchecker-fixes-errors-with-a-little-help-from-llms/
- MyNetDiary, fasting days and streaks: https://mynetdiary.com/help/reference/how-do-day-streaks-and-streak-freezes-work-on-ios
- Duolingo blog [vendor]: https://blog.duolingo.com/how-duolingo-streak-builds-habit · https://blog.duolingo.com/improving-the-streak

**Reddit (r/IndianFitness, read through the PullPush archive)**
- "Dal is listed 47 different ways…": https://www.reddit.com/r/indianfitness/comments/1uquxyt/
- Leftovers and mixed plates: https://www.reddit.com/r/indianfitness/comments/1ulrs7i/
- "eating 40g protein a day": https://www.reddit.com/r/indianfitness/comments/1ulaair/
- "feel guilty for eating like an Indian" (founder post): https://www.reddit.com/r/indianfitness/comments/1u0akjn/
- Apps people use: https://www.reddit.com/r/indianfitness/comments/1tl9ybm/
- Jain protein: https://www.reddit.com/r/indianfitness/comments/1t2siag/ · eggetarian: https://www.reddit.com/r/indianfitness/comments/1t6gni9/
- Fasting lifters: https://www.reddit.com/r/indianfitness/comments/1jrablp/ · https://www.reddit.com/r/indianfitness/comments/1rn898t/ · Ramzan: https://www.reddit.com/r/indianfitness/comments/1r81fe6/
- Mess food: https://www.reddit.com/r/indianfitness/comments/1m2b7dx/

**Research on quitting, logging, habit and harm**
- Helander et al. 2014, *JMIR*: https://doi.org/10.2196/jmir.3084
- Serrano et al. 2017, *Transl Behav Med* [Abs]: https://doi.org/10.1007/s13142-017-0508-y
- Harvey et al. 2019, *Obesity*: https://doi.org/10.1002/oby.22382
- Turner-McGrievy et al. 2019, *J Acad Nutr Diet* [Abs]: https://doi.org/10.1016/j.jand.2019.03.012
- Carpenter, Eastman and Ross 2022, *JMIR Form Res*: https://doi.org/10.2196/33603
- Burke et al. 2012 [Abs]: https://doi.org/10.1016/j.amepre.2012.03.016 · Burke, Wang and Sevick 2011 [Abs]: https://doi.org/10.1016/j.jada.2010.10.008
- Cordeiro et al. 2015, CHI, "Rethinking the mobile food journal": https://doi.org/10.1145/2702123.2702154
- Cordeiro, Epstein et al. 2015, CHI, "Barriers and negative nudges": https://doi.org/10.1145/2702123.2702155
- Klasen et al. 2025, *JMIR Hum Factors*: https://doi.org/10.2196/62776
- Luo et al. 2021, DIS, FoodScrap: https://doi.org/10.1145/3461778.3462074
- Epstein et al. 2015, UbiComp, lived informatics [Abs]: https://doi.org/10.1145/2750858.2804250
- Epstein et al. 2016, CHI, "Beyond abandonment to next steps": https://doi.org/10.1145/2858036.2858045
- Epstein et al. 2016, UbiComp, "Reconsidering the device in the drawer" [Abs]: https://doi.org/10.1145/2971648.2971656
- Epstein et al. 2016, CHI, Crumbs [Abs]: https://doi.org/10.1145/2858036.2858044
- Patel et al. 2022, *JMIR Form Res* [Abs]: https://doi.org/10.2196/42191 · Patel et al. 2019, *JMIR mHealth* [Abs]: https://doi.org/10.2196/12209
- Nezami et al. 2022, *Obesity* [Abs]: https://doi.org/10.1002/oby.23377
- Dunn et al. 2019, *J Acad Nutr Diet* [Abs]: https://doi.org/10.1016/j.jand.2019.03.013
- Lally et al. 2010, *Eur J Soc Psychol* [Abs]: https://doi.org/10.1002/ejsp.674 · Singh et al. 2024, *Healthcare* [Abs]: https://doi.org/10.3390/healthcare12232488
- Stawarz, Cox and Blandford 2015, CHI [Abs]: https://doi.org/10.1145/2702123.2702230
- Silverman and Barasch 2023, *J Consumer Research* [Abs]: https://doi.org/10.1093/jcr/ucac029 · Sharif and Shu 2017, *JMR* [Abs]: https://doi.org/10.1509/jmr.15.0231
- Levinson, Fewell and Brosof 2017, *Eating Behaviors*: https://doi.org/10.1016/j.eatbeh.2017.08.003
- Simpson and Mazzeo 2017 [Abs]: https://doi.org/10.1016/j.eatbeh.2017.02.002 · Linardon and Messer 2019 [Abs]: https://doi.org/10.1016/j.eatbeh.2019.02.003 · Messer et al. 2021 [Abs]: https://doi.org/10.1016/j.eatbeh.2021.101568 · Plateau et al. 2018 [Abs]: https://doi.org/10.1002/eat.22966
- Eikey 2021, *BJPsych Open*: https://doi.org/10.1192/bjo.2021.1011
- Hahn et al. 2021 [Abs]: https://doi.org/10.1016/j.eatbeh.2021.101520 · Anderberg et al. 2025, *Body Image* [Abs]: https://doi.org/10.1016/j.bodyim.2024.101836 · Jebeile et al. 2019 [Abs]: https://doi.org/10.1111/obr.12866
- Herman and Mack 1975 [Abs]: https://doi.org/10.1111/j.1467-6494.1975.tb00727.x · Polivy, Herman and Deo 2010 [Abs]: https://doi.org/10.1016/j.appet.2010.07.015 · Tomiyama et al. 2009 [Abs]: https://doi.org/10.1111/j.1467-9280.2009.02436.x
- Kuijer and Boyce 2014 [Abs]: https://doi.org/10.1016/j.appet.2013.11.013 · Adams and Leary 2007 [Abs]: https://doi.org/10.1521/jscp.2007.26.10.1120 · Breines and Chen 2012 [Abs]: https://doi.org/10.1177/0146167212445599
- Epstein, Paluch et al. 2008 [Abs]: https://doi.org/10.1038/oby.2007.61 · Oscarsson et al. 2020 [Abs]: https://doi.org/10.1371/journal.pone.0234097 · Sullivan and Rothman 2008 [Abs]: https://doi.org/10.1037/0278-6133.27.4.438
- Morton et al. 2018, *BJSM* [Abs]: https://doi.org/10.1136/bjsports-2017-097608
- Nagata et al. 2022 [Abs]: https://doi.org/10.1016/j.pmedr.2022.101778 · Ganson et al. 2025 [Abs]: https://doi.org/10.1371/journal.pmen.0000217

**India: data, nutrition, culture**
- IFCT 2017 (ICMR-NIN), licence on p. iii: https://nin.res.in/ebooks/IFCT2017.pdf · repackagings: https://github.com/ifct2017/ifct2017.github.io · https://github.com/nodef/ifct2017
- INDB paper (CC BY 4.0): https://pmc.ncbi.nlm.nih.gov/articles/PMC11277795 · repository (no licence): https://github.com/lindsayjaacks/Indian-Nutrient-Databank-INDB-
- Kaggle, Indian Food 101: https://www.kaggle.com/datasets/nehaprabhavalkar/indian-food-101
- ICMR-NIN Dietary Guidelines for Indians 2024: https://www.nin.res.in/dietaryguidelines/pdfjs/locale/DGI_2024.pdf
- NIN Dietary Guidelines 2011: https://nin.res.in/downloads/DietaryGuidelinesforNINwebsite.pdf · My Plate for the Day: https://www.nin.res.in/brief/Policy%20Brief%20My%20Plate%20J18%2024.pdf
- MoSPI, Nutritional Intake in India (HCES 2022-23): https://mospi.gov.in/sites/default/files/press_release/press_note_Nutritional%20Intake%20in%20India_02072025.pdf
- Swaminathan, Vaz and Kurpad 2012, *Br J Nutr*: https://www.cambridge.org/core/journals/british-journal-of-nutrition/article/protein-intakes-in-india/E4D9E34413FA06FF57844888FC6084C3
- IMRB "73%" survey coverage [snip]: https://business-standard.com/article/pti-stories/73-indian-diets-protein-deficient-study-117072701307_1.html
- NFHS-5 India Report: https://www.dhsprogram.com/pubs/pdf/FR375/FR375.pdf
- Pew 2021, Religion and food: https://www.pewresearch.org/religion/2021/06/29/religion-and-food/
- Medanta, Navratri fasting: https://www.medanta.org/patient-education-blog/what-to-eat-and-avoid-for-healthy-fasting-during-navratri
- Chiplonkar and Agte 2007, APJCN: https://apjcn.qdu.edu.cn/16_2_22.pdf
- Rao et al. 2009, *Public Health Nutr*: https://www.cambridge.org/core/journals/public-health-nutrition/article/communityspecific-modifications-are-essential-for-objective-assessment-of-maternal-dietary-intake-pune-maternal-nutrition-study/50CE3DEEC197762C5DB835F328684D49
- Gupta et al. 2016, *IJCM* (household bowls): https://pmc.ncbi.nlm.nih.gov/articles/PMC4919938
- Delhi photo portion tool [snip]: https://content.iospress.com/articles/mediterranean-journal-of-nutrition-and-metabolism/mnm230039
- Gupta et al. 2016, *JNEB* (street snacks): https://pmc.ncbi.nlm.nih.gov/articles/PMC4826272 · Joshee et al. 2019, *PLoS One*: https://pmc.ncbi.nlm.nih.gov/articles/PMC6894861
- Burrows et al. 2019, *Nutrients* (shared plates): https://www.mdpi.com/2072-6643/11/4/789 · Indian Pediatrics 1994 [snip]: https://indianpediatrics.net/apr1994/477.pdf
- Gupta et al. 2014, SIGIR (mixed-script retrieval): https://microsoft.com/en-us/research/wp-content/uploads/2016/02/SIGIR_2014_MSIR.pdf
- Roark et al. 2020, Dakshina: https://arxiv.org/abs/2007.01176
- IndicSOUNDEX (Amazon, 2021): https://cdn.amazon.science/86/4e/ebc49f01492d89307dbb45d0faf2/indicsoundex-algorithm-for-text-matching.pdf
- FSSAI Labelling and Display Regulations FAQ: https://fssai.gov.in/upload/uploadfiles/files/FAQ_Labelling_Display_23_06_2022.pdf · compendium: https://www.fssai.gov.in/upload/uploadfiles/files/Compendium_Labelling_Display_04_01_2022.pdf

**Platform**
- MDN, SpeechRecognition (server-based on Chrome): https://developer.mozilla.org/docs/Web/API/SpeechRecognition · `processLocally`: https://developer.mozilla.org/docs/Web/API/SpeechRecognition/processLocally
- Open Food Facts ODbL: https://wiki.openfoodfacts.org/ODBL_License · https://openfoodfacts.github.io/openfoodfacts-server/api/tutorials/license-be-on-the-legal-side

**Repo (read, not edited):** `docs/V2_BRIEF.md`; `docs/DECISIONS.md` ADR-019, ADR-027 to ADR-031; `docs/RESEARCH.md` §4–6 and the module sketch; `src/modules/registry.ts`; `src/ui/components/TabBar.tsx`; `src/ui/tokens.css`; `src/app/useCopy.ts` (`gentleFor`); `src/core/data/copy.ts`; `src/db/db.ts`; `src/core/types.ts`; the pass-83 `vis-*` screenshots.

