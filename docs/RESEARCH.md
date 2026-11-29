# FitAashiq — Research

Seven research tracks ran in parallel on 2026-11-27, each by a separate agent that had to cite sources and mark anything unverified. The full reports follow below, unedited. This header is the short version: what we learned and what changed in the product because of it.

| Track | Full report | What it changed |
|---|---|---|
| (a) Exercise science | [§A](#a-exercise-science-for-the-fitaashiq-plan-engine) | Fractional-set volume counting (Pelland 2026). Weekly set targets by experience × goal. Split matrix. RIR 1–3, double progression, deload = half sets and −10% load. Session time model. **PAR-Q+ cannot be used in an app without written permission**, so we wrote 10 original screening questions. |
| (b) Exercise library | [§B](#b-exercise-library-research-notes-draft-2026-11-27) | 168 exercises mapped to 24 regions with fractional `targets` and joint `stress` flags. `chest_lower` and `brachialis` are counted but get no mandatory slot. Upper/lower abs is not split. Honest gaps for zero-equipment users (a ₹300 band unlocks 7 regions). |
| (c) Competitor UX | [§C](#c-competitor-ux-teardown-what-fitaashiq-must-beat-on-feel) | One tap per set (pre-filled target). Instant autosave. Rest bar with −15/+15/skip and overtime. Swap scope "Sirf aaj / Hamesha". "Kyun?" on every number. Weekly streak that rest days cannot break. Plain-word effort buttons. Thumb-zone layout. |
| (d) Design and motion | [§D](#d-design-direction-motion-and-visual-system) | Ishq `#FF3D6E` (6.14:1 on black) + Sona `#FFB627` (11.97:1) for PRs only. Bricolage Grotesque display + Instrument Serif "love-letter" italic. Spring curves via CSS `linear()`. Heat ramp for the muscle map. Parametric figure rig for demos. Full token set. |
| (e) Copy bank | [§E](#e-copy-bank-voice-tone-and-rules) | 355 Hinglish lines across 34 moments, 91 savage. Gender-neutral grammar techniques. Banned-topic list. Cut the founder's jealousy seed line. No wit on destructive, privacy or medical screens. |
| (f) Stack | [§F](#f-stack--architecture-research) | Offline PWA on the existing Vite 8 + React 19 template (India is ~95% Android). Dexie 4, valibot, vite-plugin-pwa injectManifest with prompt-to-update, hand-written hash router, ESLint 10 + Prettier, Vitest 5 + fast-check + fake-indexeddb, Playwright on system Chrome. Performance budget. |
| (g) Security and privacy | [§G](#g-security--privacy-research-fitaashiq-v1) | Strict `'self'` CSP via a build-only meta tag. Hardened JSON import (size cap, reviver, strict schemas, ranges, one transaction). Minimal health flags. Age 13+ with youth mode. DPDP: main duties commence ~May 2027; local-only v1 keeps the publisher arguably outside "Data Fiduciary" processing, **to be confirmed by a lawyer**. |

Where my own judgement overrode a recommendation, the reason is recorded in [DECISIONS.md](DECISIONS.md).

The draft data files the agents produced (`research/exercises.draft.ts`, `research/copy.draft.ts`) were reviewed and moved into `src/core/data/`; `research/SCHEMA.md` is the contract they were written against.

---

# A. Exercise science for the FitAashiq plan engine

Prepared 2026-11-27 for the engineer building the engine. Region and exercise ids follow `docs/research/SCHEMA.md`.
Tags: **[E]** = backed by a meta-analysis, position stand or RCTs. **[W]** = weak evidence (a single or small study, or EMG/acute data only). **[C]** = an engineering convention I chose with no direct evidence, safe to tune. **[U]** = unverified.

## 0. Decisions at a glance

1. **Count fractional hard sets:** 1 where the exercise is primary, 0.5 where secondary; the schema's 0.25 entries count 0.25 [C]. Fractional counting (indirect = 0.5) predicted hypertrophy better than direct-only or total counting ([Pelland 2026, 67 studies, n=2058](https://doi.org/10.1007/s40279-025-02344-w); the 2024 SportRxiv preprint, published in *Sports Med* 2026;56:481–505).
2. **Weekly sets per muscle:** start 6–12, cap 10–20 by experience and goal, floor 4 (§13.1). **Per session:** at most 10 fractional sets per muscle. Extra same-session sets stop showing a detectable benefit at about 11 fractional sets for hypertrophy and about 2 direct sets for strength ([Remmert 2025 preprint](https://sportrxiv.org/index.php/server/preprint/view/537)).
3. **Frequency** mainly fits volume in for hypertrophy but adds strength. Train each muscle at least 2× a week when days ≥ 2.
4. **Effort and progression:** stop sets at 1–3 reps in reserve (RIR). Use double progression with 2–10% load jumps.
5. **Deloads** reduce training rather than stop it: every 4–7 weeks plus reactive triggers. **Rest:** ≥ 90 s on compounds for hypertrophy, 2–5 min for strength.
6. **Regions:** keep `triceps_long`, `hamstrings_hip`/`hamstrings_knee`, `chest_upper` and `delt_side`. `chest_lower` gets no required target. Upper vs lower abs is a myth.
7. **Screening:** the PAR-Q+ licence forbids putting it in an app without written permission. Use the original questions in §11. Any "yes" → advise medical clearance and switch to conservative mode.

---

## 1. Weekly volume per muscle

- **Dose-response [E]:** each extra weekly set added about 0.37% to the size gain ([Schoenfeld 2017](https://doi.org/10.1080/02640414.2016.1210197)). Size and strength both rise with volume, with diminishing returns that are much stronger for strength. Models were adjusted for training status; no separate curve by experience was reported ([Pelland 2026](https://doi.org/10.1007/s40279-025-02344-w)).
- **Trained lifters:** 12–20 sets/week is a reasonable standard; >20 helped only the triceps ([Baz-Valle 2022](https://doi.org/10.2478/hukin-2022-0017)) [E]. Going from 1 to 3 to 5 sets per exercise raised hypertrophy but not strength ([Schoenfeld 2019](https://doi.org/10.1249/MSS.0000000000001764)). In very strong lifters, 12, 18 and 24 lower-body sets gave the same growth ([Aubé 2022](https://doi.org/10.1519/JSC.0000000000003524)) [W]. ACSM 2026: hypertrophy is enhanced by **≥10 sets/week** ([ACSM 2026](https://doi.org/10.1249/MSS.0000000000003897)).
- **Minimum effective dose [E]:** ≥4 sets/week per muscle at 6–15RM ([Iversen 2021](https://doi.org/10.1007/s40279-021-01490-1)). For strength, 1 set of 6–12 reps near failure, 2–3×/week, still raised 1RM in trained men, though less than more volume would ([Androulakis-Korakakis 2020](https://doi.org/10.1007/s40279-019-01236-0)).
- **Beginners:** untrained people grow more ([Lopez 2021](https://doi.org/10.1249/MSS.0000000000002585)). No evidence shows they *need* less volume; the lower start in §13.1 is for recovery, skill and time [C].

**Hard set definition.** Set count is a valid volume measure for sets taken to or near failure at 6–20+ reps ([Baz-Valle 2021](https://doi.org/10.1519/JSC.0000000000002776)), and growth improves closer to failure ([Robinson 2024](https://doi.org/10.1007/s40279-024-02069-2)). A set counts if logged RIR ≤ 4, or, with no RIR logged, if it reached the bottom of the rep range [C]. Warm-up and calibration sets never count.

**Direct work matters [W].** Squats did not grow the rectus femoris or hamstrings ([Kubo 2019](https://doi.org/10.1007/s00421-019-04181-y)), and hip thrusts and squats grew the hamstrings little ([Plotkin 2023](https://doi.org/10.3389/fphys.2023.1279170)). Curls beat a multi-joint exercise for elbow-flexor growth ([Mannarino 2021](https://doi.org/10.1519/JSC.0000000000003234)).
- At least 50% of each region's target must come from sets where that region's weight is 1 [C].
- Exercise library: squats and hip thrusts should credit hamstrings at most 0.25.

## 2. Frequency and splits

- **Hypertrophy [E]:** with volume equated, frequency makes no meaningful difference ([Schoenfeld 2019](https://doi.org/10.1080/02640414.2018.1555906)); 3 and 6 days/week gave similar results ([Saric 2019](https://doi.org/10.1519/JSC.0000000000002909)).
- **Strength [E]:** rises with frequency, with diminishing returns ([Pelland 2026](https://doi.org/10.1007/s40279-025-02344-w)), largely through the extra volume ([Grgic 2018](https://doi.org/10.1007/s40279-018-0872-x)). ACSM 2026 links strength gains to ≥2 sessions/week.
- **Top-ranked prescriptions [E]:** multi-set 2×/week for hypertrophy, 3×/week for strength ([Currier 2023](https://doi.org/10.1136/bjsports-2023-106807)).
- **Engine rule:** sessions/week for a muscle = max(2, ceil(weekly target ÷ 10)) when days ≥ 2 [C, from Remmert]. Split matrix: §13.3.

**Beginner asking for 5–6 days:** allow it, since frequency is not harmful at equal volume.
- Hold weekly sets at the **beginner cap**, so sessions get shorter.
- Rotate full-body / upper-lower so each muscle gets 2–3×/week. Keep at least 1 rest day.
- Nudge once that 3–4 days give the same results [C]. Never give beginners a high-volume 6-day "bro split".

## 3. Reps, load and effort

- **Load [E]:** hypertrophy is similar from about 30% to more than 80% of 1RM when sets go near failure ([Schoenfeld 2017](https://doi.org/10.1519/JSC.0000000000002200); [Lopez 2021](https://doi.org/10.1249/MSS.0000000000002585); [Schoenfeld 2021](https://doi.org/10.3390/sports9020032)). Max strength needs heavy loads, ≥80% 1RM ([ACSM 2026](https://doi.org/10.1249/MSS.0000000000003897); [Currier 2023](https://doi.org/10.1136/bjsports-2023-106807)).
- **Failure is not required [E]:** failure vs non-failure ES = 0.19 (trivial), and momentary failure was not superior ([Refalo 2023](https://doi.org/10.1007/s40279-022-01784-y)). Strength is flat across RIR, while hypertrophy rises closer to failure ([Robinson 2024](https://doi.org/10.1007/s40279-024-02069-2)). Two within-participant trials found 1–3 RIR matched failure ([Vasconcelos 2026](https://doi.org/10.1519/JSC.0000000000005494); [preacher-curl trial 2026](https://doi.org/10.3390/muscles5030061)).
- **RIR accuracy [E]:** people underpredict reps left by about 0.95. Predictions are better near failure, at ≤12 reps and in later sets, and **training status did not change accuracy** ([Halperin 2022](https://doi.org/10.1007/s40279-021-01559-x)). RIR-based RPE scale: [Zourdos 2016](https://doi.org/10.1519/JSC.0000000000001049), [Helms 2016](https://doi.org/10.1519/SSC.0000000000000218).
  - So: treat reported RIR as about 1 rep conservative, and cap rep ranges near 20.
  - Beginners get +1 RIR on compounds for technique and safety, not because they rate effort worse [C].

**Plain-language effort scale (shown after each set):**

| Button | Meaning shown to the user | RIR stored | ≈RPE |
|---|---|---|---|
| Easy | "Could do 5+ more" | 5 | ≤5 |
| Steady | "3–4 more in the tank" | 3.5 | 6–7 |
| Hard | "2 more, max" | 2 | 8 |
| Very hard | "Maybe 1 more" | 1 | 9 |
| All-out | "Couldn't do another clean rep" | 0 | 10 |

Rep, RIR and rest tables: §13.4. Ramping RIR from about 3 down to about 1 across a mesocycle is a fatigue-management convention; no trial shows it beats a fixed RIR [C].

## 4. Progressive overload

- **Load jumps [E]:** ACSM 2009 recommends **+2–10%** (lower % for small muscles, higher for large) once the lifter does **1–2 reps over target in two consecutive sessions** ([ACSM 2009](https://doi.org/10.1249/MSS.0b013e3181915670)).
- **Reps work as well as load [E]:** progressing reps or load gave similar muscle and strength outcomes over 8 weeks ([Plotkin 2022](https://doi.org/10.7717/peerj.14142)), which supports **double progression**.
- **Bodyweight [W]:** progressive push-up variations raised strength ([Kotarsky 2018](https://doi.org/10.1519/JSC.0000000000002345)). Order: reps to the top of the range → 3-s lowering → the `harder` exercise id, reset to the bottom of its range [C]. A loaded backpack is an alternative.
- **Increments** [C, within the ACSM 2–10%]:

| Equipment | Increment |
|---|---|
| Barbell, lower body | +5 kg for beginners, +2.5 kg otherwise |
| Barbell, upper body | +2.5 kg (or +1.25 kg with micro-plates) |
| Dumbbell | Next pair the user owns. If the jump is more than 10%, first build to the top of the range +2 reps at the old weight |
| Machine or cable | User-set stack step (default 5 kg compound, 2.5 kg isolation) |

- **Hold or reduce [C]:** a set below the bottom of the range → hold the load. Below it in 2 consecutive sessions → −10%. Back after ≥14 days off → −10%; after ≥28 days → −20% and restart the RIR ramp [U, common convention].
- **First-session calibration (no 1RM test).** The NSCA method: pick the reps, then find the heaviest workable load by trial ([NSCA youth 2009](https://doi.org/10.1519/JSC.0b013e31819df407), full text via the [NSCA-Japan translation](https://nsca-japan.or.jp/pdf/database/position-statement/ps_youth.pdf)). Engine "ramp to target" [C]:
  1. Start at the bottom of the rep range with a cautious load (empty bar, lightest DB, low stack setting).
  2. After each set, read the effort button: Easy → +25%; Steady → +10%; Hard or Very hard → this is the working load; All-out or broken form → −10–15%.
  3. Week 1 is a calibration week at RIR 3.
- **e1RM for PRs:** **Epley**, e1RM = w × (1 + r/30) with r = reps + logged RIR, computed **only when r ≤ 10**. Prediction equations should not use more than 10 reps ([Reynolds 2006](https://doi.org/10.1519/R-15304.1)), and accuracy improves below 10 ([Mayhew 2008](https://doi.org/10.1519/JSC.0b013e31817b02ad)). Brzycki ([1993](https://doi.org/10.1080/07303084.1993.10606684)) equals Epley at 10 reps and degrades at higher reps, so it adds nothing. Sets over 10 reps, and all bodyweight work, record **rep PRs** ("12 reps at 20 kg") instead [C].

## 5. Deloads

- **Definition:** coaches' consensus: "a period of reduced training stress…" ([Bell 2023 Delphi](https://doi.org/10.1186/s40798-023-00633-0)).
- **Practice [W]:** in a survey of 246 athletes, deloads lasted **6.4 ± 1.7 days** and came **every 5.6 ± 2.3 weeks**, or when performance stalled or soreness or joint aches built up. Athletes cut reps, sets, load and effort but kept frequency and exercises ([Bell 2024](https://doi.org/10.1186/s40798-024-00691-y)). This is practice data, not efficacy data.
- **Complete rest [W]:** 1 week fully off mid-program left hypertrophy unchanged but **reduced strength** gains ([Coleman 2024](https://doi.org/10.7717/peerj.16777)). So reduce, don't stop. Rule: §13.7.

## 6. Rest intervals and session time

- **Hypertrophy:** a small benefit from resting >60 s, none detectable beyond 90 s ([Singer 2024](https://doi.org/10.3389/fspor.2024.1429789)) [E]. In trained men, 3 min beat 1 min for strength and size ([Schoenfeld 2016](https://doi.org/10.1519/JSC.0000000000001272)) [W].
- **Strength [E]:** trained lifters need >2 min; untrained do fine with 60–120 s ([Grgic 2018](https://doi.org/10.1007/s40279-017-0788-x)). ACSM 2009: 2–3 min on heavy core lifts, 1–2 min on others, 3–5 min for heavy strength work.
- **Saving time:** supersets roughly halve session time at the same volume, and exercise-specific warm-ups are enough ([Iversen 2021](https://doi.org/10.1007/s40279-021-01490-1)). Time model: §13.8.

## 7. Exercise order

Strength gains are largest for exercises done **first**; order did not affect hypertrophy ([Nunes 2021](https://doi.org/10.1080/17461391.2020.1733672); also [ACSM 2026](https://doi.org/10.1249/MSS.0000000000003897)) [E].

Engine order [C, consistent with ACSM 2009]:
1. The goal's main lift.
2. Heavy compounds, highest skill first.
3. Other compounds.
4. Focus-region isolation (it can move earlier for hypertrophy).
5. Other isolation.
6. Core.

Never put core or lower-back work before squats or hinges. When time is short, superset antagonist or non-competing isolation pairs.

## 8. Regional hypertrophy: what is real

| Region distinction | Evidence | Verdict |
|---|---|---|
| `triceps_long`: overhead > pushdown | Overhead extension grew the long head 1.5× more (+28.5% vs +19.6%) and the other heads too ([Maeo 2023](https://doi.org/10.1080/17461391.2022.2100279)) | **Supported.** Require at least 1 overhead pattern per week |
| `hamstrings_knee` (seated vs lying curl) | Seated curls (long muscle length) grew the hamstrings more than prone curls (+14% vs +9%) ([Maeo 2021](https://doi.org/10.1249/MSS.0000000000002523)) | **Supported.** Prefer seated curls |
| `hamstrings_hip` vs `hamstrings_knee` | Hip extension grew the BF long head more. Both hip extension and Nordics grew the semitendinosus ([Bourne 2017](https://doi.org/10.1136/bjsports-2016-096130)). Activation differs by exercise ([Bourne 2017b](https://doi.org/10.1136/bjsports-2015-095739)) | **Supported** (small studies). Keep both |
| Quads: rectus femoris needs knee extension | Squats did not grow the rectus femoris ([Kubo 2019](https://doi.org/10.1007/s00421-019-04181-y)). Leg extension with the hip less flexed grew it more ([2025 RCT](https://doi.org/10.1080/02640414.2024.2444713)) | **Supported.** In full-gym plans, include leg extensions some weeks |
| Glutes / adductors | Squat ≈ hip thrust for glutes; squats grew adductors more ([Plotkin 2023](https://doi.org/10.3389/fphys.2023.1279170)); full > half squat for both ([Kubo 2019](https://doi.org/10.1007/s00421-019-04181-y)) | Credit deep squats to glute_max and adductors |
| Calves: straight vs bent knee | Standing raises grew the gastrocnemius; seated raises barely did, and soleus growth was similar in both ([Kinoshita 2023](https://doi.org/10.3389/fphys.2023.1272106)) | **Supported.** Default to straight-knee raises |
| `chest_upper` (incline) | One RCT (untrained, 1×/week): incline grew the upper pec site more ([Chaves 2020](https://pubmed.ncbi.nlm.nih.gov/32922646/)); acute activation and swelling shift to the clavicular head ([2022](https://doi.org/10.1016/j.jelekin.2022.102722)) | **Weakly supported.** Keep |
| `chest_lower` | No training study found [U] | **Not an independent target.** Weight 0 |
| `delt_side` needs raises | Lateral raises grew the side delt (+3.3–4.6% in 8 weeks) ([Larsen 2025](https://doi.org/10.3389/fphys.2025.1611468)). No RCT shows whether pressing alone is enough [U] | Keep; require raises (mechanistic reasoning) |
| `lats` vs `upper_back` | No hypertrophy RCT found [U] | Keep as an anatomical split, moderate weight |
| Biceps long-length bias | Preacher curls or initial-range partials grew the distal biceps more ([Pedrosa 2023](https://doi.org/10.3390/sports11020039); [Zabaleta-Korta 2023](https://doi.org/10.5114/jhk/163561)) | Prefer curls that are hardest with the elbow straight (preacher curls) |
| Upper vs lower abs | No peer-reviewed hypertrophy evidence. An unpublished thesis found no regional difference ([UFMG 2024](https://repositorio.ufmg.br//bitstreams/ab000156-31a6-433f-8329-250395b2300a/download)). EMG and ultrasound results are mixed ([2023](https://www.ncbi.nlm.nih.gov/pmc/articles/PMC10824285/)) | **Myth.** `abs` stays a single region. `obliques` is a separate muscle, so keep it |
| Lengthened partials | vs full ROM: SMD −0.28 favouring partials, CI crosses 0 ([Wolf 2023](https://doi.org/10.47206/ijsc.v3i1.182)); wins in knee extension ([Pedrosa 2022](https://doi.org/10.1080/17461391.2021.1927199)) and calves ([Kassiano 2023](https://doi.org/10.1519/JSC.0000000000004460)) | Optional technique, not a region. Default: full ROM, stress the stretch |

**Swapping [W]:** planned variation helps regional growth, but too much random rotation may hurt it ([Kassiano 2022](https://doi.org/10.1519/JSC.0000000000004258)). Allow free swaps, but default to keeping a slot's exercise for the whole mesocycle; a swap starts a new progression record for the slot. Region weights: §13.2 [C].

## 9. Goal-specific adjustments

- **Muscle:** default tables.
- **Strength [E]:** main lifts at 3–6 reps, ≥80% 1RM, 2–4 direct sets, 2–3×/week, done first. Strength stops improving from extra same-session sets at about 2 direct sets ([Remmert 2025](https://sportrxiv.org/index.php/server/preprint/view/537)), so add frequency, not sets. Count only *direct* sets toward the main-lift dose ([Pelland 2026](https://doi.org/10.1007/s40279-025-02344-w)). Accessories get low-end hypertrophy volume.
- **Fat loss [E/C]:** an energy deficit impairs lean-mass gains but not strength gains, and about 500 kcal/day of deficit prevented lean-mass gain ([Murphy & Koehler 2022](https://doi.org/10.1111/sms.14075)). Keep loads heavy and RIR unchanged, and train each muscle ≥2×/week ([Helms 2015](https://pubmed.ncbi.nlm.nih.gov/24998610/)). Volume starts at "start" and ramps at most halfway to "max". Never switch to "light weights for toning".
- **Recomp [W]:** most plausible in novices and returning lifters ([Barakat 2020](https://doi.org/10.1519/SSC.0000000000000584)). Treat it like the muscle goal with an intermediate cap.
- **General fitness:** all major muscle groups on ≥2 days/week ([WHO 2020](https://doi.org/10.1136/bjsports-2020-102955)), lower volume, RIR 2–4, 8–15 reps.
- **Sex:** relative hypertrophy is similar in men and women ([Roberts 2020](https://doi.org/10.1519/JSC.0000000000003521)). No sex-specific tables.

## 10. Special populations

**Ages 13–17** ([NSCA youth position, Faigenbaum 2009](https://doi.org/10.1519/JSC.0b013e31819df407), full text via the [NSCA-Japan translation](https://nsca-japan.or.jp/pdf/database/position-statement/ps_youth.pdf)): qualified supervision; 5–10 min dynamic warm-up; 2–3 non-consecutive days/week; start light with technique first; 1–3 sets of 6–15 reps; raise load gradually (5–10%). Its progression table:

| Level | Load | Sets × reps | Rest | Days/week |
|---|---|---|---|---|
| Novice | 50–70% 1RM | 1–2 × 10–15 | 1 min | 2–3 |
| Intermediate | 60–80% 1RM | 2–3 × 8–12 | 1–2 min | 2–3 |
| Advanced | 70–85% 1RM | 3 or more × 6–10 | 2–3 min | 3–4 |

See also [Lloyd 2014](https://doi.org/10.1136/bjsports-2013-092952) and [AAP 2020](https://doi.org/10.1542/peds.2020-1011). Engine rules: §13.9. Product flag: India's DPDP Act may require verifiable parental consent under 18; check with legal [U].

**Ages 50+ and 65+:**
- **ACSM [E]:** ≥2 days/week, 8–10 major-muscle exercises of 8–12 reps, at moderate (5–6/10) to vigorous (7–8/10) effort ([ACSM 2009 older adults](https://doi.org/10.1249/MSS.0b013e3181a0c95c)).
- **NSCA 2019 [W]** ([Fragala 2019](https://doi.org/10.1519/JSC.0000000000003230); numbers via a [secondary summary](https://www.unm.edu/~lkravitz/Article%20folder/NSCApositionstand.html), full text not accessed): 2–3 sessions/week; 2–3 sets per muscle group; 50–70% 1RM suits many and 70–85% some; failure adds nothing; power work at 40–60% 1RM with a fast lifting phase.
- **Meta-analysis [E]:** 2–3 sets of 7–9 reps at 70–79% 1RM, 2×/week gave the best strength results in healthy older adults ([Borde 2015](https://doi.org/10.1007/s40279-015-0385-9)).
- **PAR-Q+:** people over 45 who are not used to vigorous exercise should consult a qualified exercise professional before vigorous training ([PAR-Q+](https://eparmedx.com/)).

**Injury or limitation** [C unless cited]:
- **Exercise filter:** map the injury to a `JointId` and exclude exercises with `stress[j] = 2`. For `stress[j] = 1`: −20% load, RIR ≥ 3, ≥8 reps, controlled tempo; prefer machines or cables.
- **Pain rule:** during activity, pain up to **5/10** is allowed as long as it does **not rise week to week**. Training on under this model worked as well as rest for Achilles tendinopathy ([Silbernagel 2007](https://doi.org/10.1177/0363546506298279); thresholds as reported by [Habets 2018](https://doi.org/10.1007/s40279-017-0833-9)) [E for the tendon, extrapolated here]. In chronic pain, painful exercise was no worse than pain-free exercise ([JOSPT 2025](https://doi.org/10.2519/jospt.2025.13253)).
- **Zones:** 0–2 continue · 3–5 hold progression and −10% or shorter ROM · 6–10 stop and swap to an exercise that does not stress that joint.
- **Refer to a professional** if red pain occurs twice, pain rises week to week, or there is swelling, numbness or tingling, weakness, locking or giving way, pain after impact, or pain at night or rest [C]. Chest pain, fainting or unusual breathlessness → stop and get medical clearance ([Riebe 2015](https://doi.org/10.1249/MSS.0000000000000664)).

**Pregnancy:** without contraindications, women should stay active.
- Guideline: ≥150 min/week of moderate activity over ≥3 days, mixing aerobic and resistance work, plus pelvic-floor training. Avoid lying flat on the back if it causes light-headedness or nausea.
- Absolute contraindications include ruptured membranes, preterm labour, persistent bleeding, placenta praevia after 28 weeks, pre-eclampsia, and uncontrolled hypertension, type 1 diabetes or thyroid disease ([Mottola 2018](https://doi.org/10.1136/bjsports-2018-100056); [guideline PDF](https://www.gov.nl.ca/tcar/files/Canadian-Guideline-for-Physical-Activity-Throughout-Pregnancy.pdf); [ACOG 804](https://www.acog.org/clinical/clinical-guidance/committee-opinion/articles/2020/04/physical-activity-and-exercise-during-pregnancy-and-the-postpartum-period)). The PAR-Q+ says to talk to a practitioner before becoming more active.
- **App [C]:** no automatic plan; show that advice. After the user confirms clearance from her obstetric provider, run **pregnancy-conservative mode**: RIR ≥ 3, no failure, no singles or e1RM tests, a non-supine option for every lying exercise, no fall or impact risk, and a "stop and call your provider" banner (bleeding, fluid loss, contractions, dizziness, chest pain). Re-ask each trimester.

## 11. Health-safety screen

**ACSM 2015** ([Riebe 2015](https://doi.org/10.1249/MSS.0000000000000664)) dropped risk-factor counting. It asks three things: (1) does the person exercise regularly (≥30 min of moderate exercise on ≥3 days/week for the past 3 months); (2) do they have known cardiovascular, metabolic or renal disease, or signs or symptoms of it; (3) what intensity do they intend.
- Any symptoms → clearance before any exercise (current exercisers stop until cleared).
- Known disease, no symptoms: non-exercisers get clearance, then start light to moderate; exercisers may continue at moderate and need clearance before vigorous.
- Neither → no clearance needed; progress gradually.

**PAR-Q+** ([Warburton 2011](https://doi.org/10.1139/h11-044)): 7 general questions. All "no" → cleared, start gradually. Any "yes" → follow-up questions, then the ePARmed-X+ or a qualified professional. Delay if acutely ill or pregnant.

**Licence:** the form says "You must use the entire questionnaire and NO changes are permitted". The terms require **prior written authorisation** to use it in mobile apps or commercial software; free use covers only individual, clinical, educational and non-commercial research ([PAR-Q+ terms](https://eparmedx.com/about/terms-and-conditions/)). FitAashiq therefore must **not** reproduce it. Linking to eparmedx.com is fine.

**Original FitAashiq screening questions (yes / no):**
1. Do you have a heart condition, or high blood pressure that a doctor is treating or keeping an eye on?
2. Have you had chest pain, pressure or tightness recently — for example while walking, climbing stairs, exercising, or even sitting still?
3. In the past year, have you fainted, blacked out, or been so dizzy you nearly fell? (Feeling breathless after hard effort doesn't count.)
4. Do you get unusually breathless with light effort, like one flight of stairs, or wake up at night short of breath?
5. Is a doctor managing any other long-term condition for you, such as diabetes, kidney, lung or liver disease, epilepsy, or cancer treatment?
6. Do you take any daily or regular medicine that a doctor prescribed?
7. Is an injury or ache in your joints, back or muscles bothering you now, or has one bothered you in the past year, that heavier exercise might aggravate?
8. Has a doctor or physio advised you to avoid certain movements, or to exercise only with a professional present?
9. Are you pregnant, or have you given birth in the last 12 weeks?
10. Are you unwell right now (fever, infection), or recovering from surgery?

**Decision rule:**
- **Any yes on Q1–8** → advise medical clearance and build the plan in **conservative mode** (RIR ≥ 3, ≥8 reps, no failure, no e1RM tests or singles, loads ramped over 2 weeks) until the user self-attests clearance.
- **Q2 or Q3 yes** → "Please see a doctor before starting"; the plan stays locked until clearance is attested [C, mirrors the ACSM symptom rule].
- **Q7** → also run the injury flow. **Q9** → pregnancy flow. **Q10** → delay and re-ask in 7 days.
- Re-screen every 12 months or after any health change (PAR-Q+ clearance lasts at most 12 months).

## 12. Warm-ups

High-load dynamic warm-ups improve strength performance ([McCrary 2015](https://doi.org/10.1136/bjsports-2014-094228)). A warm-up did not change performance in sets at 80% 1RM ([Ribeiro 2014](https://doi.org/10.2466/25.29.PMS.119c17z7)), and exercise-specific warm-ups are enough ([Iversen 2021](https://doi.org/10.1007/s40279-021-01490-1)).

**Rule [C]:**
- **General:** 3–5 min of easy cardio or dynamic movement (+2 min at age 50+).
- **Specific:** only before the *first* exercise of each movement pattern in a session:

| Working load | Warm-up sets |
|---|---|
| Heavy compound | 3 sets: about 50% × 8, 70% × 4, 85% × 1–2 |
| Other compound | 2 sets: 50% × 8, 75% × 3 |
| Isolation | 1 set at 50% × 10, or none if the muscle is already warm |
| Bodyweight | 1 set of the `easier` variation |

- Users aged 50+ get +1 warm-up set.

---

## 13. Engine parameters

### 13.1 Weekly fractional hard sets per muscle, S (start / max) [C, anchored to §1]

| Experience → / Goal ↓ | Beginner (<6 mo) | Intermediate (6 mo–2 y) | Advanced (2 y+) |
|---|---|---|---|
| Muscle | 8 / 12 | 10 / 16 | 12 / 20 |
| Strength (accessory muscles; main lifts per §9) | 6 / 10 | 8 / 12 | 10 / 14 |
| Fat loss | 8 / 10 | 10 / 13 | 10 / 15 |
| Recomp | 8 / 12 | 10 / 14 | 12 / 16 |
| General fitness | 6 / 10 | 6 / 10 | 8 / 12 |

- Floor: 4 per muscle. If time or days cannot fit the floor for every muscle, tell the user rather than silently dropping regions.
- Per session: at most 10 fractional sets per muscle and at most 6 direct sets per region.

### 13.2 Region weights wᵣ (region target = S × wᵣ, region cap = S_max × wᵣ) [C]

| Region | wᵣ | | Region | wᵣ |
|---|---|---|---|---|
| chest_upper | 0.4 | | biceps | 0.8 |
| chest_mid | 0.6 | | brachialis | 0.3 |
| chest_lower | 0 (optional) | | forearms | 0.3 |
| delt_front | 0.4 (met by pressing) | | triceps_long | 0.5 |
| delt_side | 0.8 | | triceps_short | 0.5 |
| delt_rear | 0.6 | | quads | 1.0 |
| lats | 1.0 | | hamstrings_hip | 0.5 |
| upper_back | 0.8 | | hamstrings_knee | 0.5 |
| traps | 0.4 | | glute_max | 0.8 |
| lower_back | 0.4 (met by hinges) | | glute_med | 0.3 |
| abs | 0.6 | | adductors | 0.4 |
| obliques | 0.3 | | calves | 0.6 |

At least 50% of each region's target must come from sets where its weight is 1. For regions with a target under 2 sets, at least 1 such set.

### 13.3 Split matrix [C, anchored to §2]

| Days | Beginner | Intermediate | Advanced |
|---|---|---|---|
| 1 | Full body (FB) | FB | FB |
| 2 | FB × 2 | FB × 2 | FB × 2 or Upper/Lower |
| 3 | FB × 3 | FB × 3 | FB × 3 or U/L/FB |
| 4 | U/L × 2 | U/L × 2 | U/L × 2 |
| 5 | FB × 5, short sessions; volume = beginner cap; nudge toward 3–4 | U/L + Push/Pull/Legs | U/L + PPL |
| 6 | FB/U/L rotation; beginner cap; at least 1 rest day | PPL × 2 | PPL × 2 |

- Every muscle is trained at least twice a week when days ≥ 2.
- Ages 13–17: at most 3 days (4 if advanced). Ages 65+: at most 4 days.

### 13.4 Reps · target RIR · rest (minutes) by goal × exercise type [E for ranges, C for exact numbers]

| Goal | Heavy compound | Compound | Isolation | Bodyweight |
|---|---|---|---|---|
| Muscle / recomp / fat loss | 6–10 · 1–3 · 2–3 | 8–12 · 1–2 · 1.5–2.5 | 10–20 · 0–2 · 1–1.5 | 8–20 → harder · 1–2 · 1–2 |
| Strength | 3–6 · 2–3 (1–2 late) · 3–5 | 6–10 · 1–3 · 2–3 | 8–15 · 1–2 · 1–2 | 5–12 (weighted or harder) · 1–3 · 2–3 |
| General fitness | 8–12 · 2–4 · 2 | 8–15 · 2–3 · 1.5 | 10–15 · 1–3 · 1 | 8–20 · 2–3 · 1–1.5 |

- RIR 0 is allowed only on isolation exercises, and only in the last 2 loading weeks.
- Modifiers: beginners +1 RIR on compounds; ages 50+ RIR ≥ 2 on compounds.

### 13.5 Mesocycle structure [C]

| | Beginner | Intermediate | Advanced |
|---|---|---|---|
| Loading weeks + deload | 6 + 1 | 5 + 1 | 4 + 1 |
| Target RIR by loading week | 3, 3, 2, 2, 2, 1 | 3, 2, 2, 1, 1 | 3, 2, 1, 1 |
| Volume by week | Flat at start | start, then +1 set/muscle/week if recovered, up to max | same as intermediate |

"Recovered" = no red pain, no deload trigger, and the muscle is not "still sore" at its next session. The next mesocycle starts at the previous one's week-2 volume.

### 13.6 Progression algorithm

```
on_session_complete(slot):
  ex = slot.exercise; [lo, hi] = slot.repRange; sets = hardWorkingSets(slot)
  needHits = (user.exp == 'beginner') ? 1 : 2      // ACSM: 2 consecutive sessions; 1 for beginners [C]
  allTop   = all(s.reps >= hi for s in sets) and lastSet.rir >= slot.targetRIR - 1
  anyMiss  = any(s.reps < lo for s in sets)
  if allTop:
     slot.topHits += 1
     if slot.topHits >= needHits:
        slot.topHits = 0
        if ex.load == 'weight':
           inc = clamp(slot.load * pct(ex), minStep(ex.equipment), 0.10 * slot.load)
           next = roundToAvailable(slot.load + inc)                       // user's DB/plate/stack list
           if (next - slot.load) / slot.load > 0.10: slot.repCeiling = hi + 2   // overshoot reps before jump
           else: slot.load = next; slot.targetReps = lo
        else if ex.load == 'bodyweight':
           if user.canAddLoad: slot.addedKg += 2.5; slot.targetReps = lo
           elif not slot.slowEccentric: slot.slowEccentric = true; slot.targetReps = lo
           elif ex.harder: slot.exercise = ex.harder; slot.targetReps = lo of the new exercise; slot.slowEccentric = false
           else: slot.repRange.hi += 5 (to 30 max)
        else /* time */: slot.targetSec += 5 (to 60, then use the harder variation)
  else if anyMiss:
     slot.topHits = 0; slot.missStreak += 1
     if slot.missStreak >= 2 or painZone(slot) == 'amber': slot.load = roundDown(slot.load * 0.90); slot.missStreak = 0
  else:
     slot.topHits = 0; hold load; aim +1 rep on the weakest set
  if painZone(slot) == 'red': swap to an alternative with lower joint stress; flag for referral if red twice
  pct(ex) = ex is a lower-body compound ? 0.05 : ex is an upper-body compound ? 0.025 : 0.05 (isolation: next step)
```

### 13.7 Deload rule [C, informed by §5]

- **Scheduled:** the last week of each mesocycle.
- **Reactive:** deload now if any one of these is true:
  - (a) 2 consecutive sessions in which 50% or more of slots miss the bottom of their rep range at an unchanged load;
  - (b) e1RM down 5% or more on 2 or more main lifts over 14 days;
  - (c) amber or red pain at the same joint in 2 consecutive sessions;
  - (d) the user taps "I'm wrecked" twice in 7 days.
- **Prescription:** same exercises and frequency; sets × 0.5 (at least 1 per exercise); load × 0.9; reps at the bottom of the range; RIR ≥ 4; no failure, no PR attempts.
- No full week off unless the user chooses it.

### 13.8 Session time model [C; tempo about 3 s per rep, after ACSM 2009]

```
session_min = general_wu + Σ_patterns specific_wu + Σ_sets set_min + n_exercises × 1.0
general_wu  = 5 (3 if session ≤ 30 min; +2 if age ≥ 50)
specific_wu = heavy compound 3.5 · compound 2 · isolation 1 · bodyweight 1
set_min (work + rest): heavy compound 3.5 (strength 4.5) · compound 2.5 · isolation 1.75 · bodyweight 1.75
superset pair = 0.6 × (set_min A + set_min B)                                     // Iversen: supersets ≈ halve time
```

Working sets that fit, for a typical mix (1/6 heavy compound, 1/3 compound, 1/2 isolation, 3 sets per exercise; about 2.6 min per set including transitions; 6–10 min of warm-up):

| Session length | 30 | 45 | 60 | 75 | 90 |
|---|---|---|---|---|---|
| Straight sets | 9 | 13 | 19 | 24 | 30 |
| Isolation supersetted | 10–11 | 15 | 22 | 28 | 35 |

**Capacity check:** if days × sets per session is less than the sum of region targets, scale targets down toward the floor. Cut small-region isolation first and protect the goal's priority regions. If there is spare capacity, never exceed the caps; finish early instead.

### 13.9 Age and injury adjustments [C unless cited]

| Condition | Adjustment |
|---|---|
| Age 13–17 | Use the NSCA progression table (§10) by experience. Reps ≥ 8 (beginners 10–15). RIR ≥ 2, no failure. No e1RM tests and no heavy singles. Level ≤ 2 exercises unless advanced. Load steps 5–10%. Show a supervision message |
| Age 45+ and inactive | First mesocycle at RIR ≥ 3 |
| Age 50–64 | Normal tables. RIR ≥ 2 on compounds. +2 min warm-up, +1 warm-up set. Use the lower-% increments |
| Age 65+ | At most 4 days (default 2–3). S = beginner values, max 12. Reps 8–15. RIR ≥ 2–3. Rest 1.5–2 min. Prefer level ≤ 2, machines and dumbbells. Optional fast-lifting-phase set on compounds and sit-to-stand / balance work |
| Injury at joint j | Exclude `stress[j] = 2`. For `stress[j] = 1`: load −20%, RIR ≥ 3, reps ≥ 8. Pain zones 0–2 / 3–5 / 6–10 → continue / hold and −10% / stop and swap. Referral flags as in §10 |
| Screen positive | Conservative mode (§11) until clearance is attested |
| Pregnant | No auto plan. After clearance, pregnancy-conservative mode (§10) |


---

# B. Exercise library: research notes (draft, 2026-11-27)

Data: `docs/research/exercises.draft.ts` (168 exercises). It passes `tsc --strict` and a custom validator: ids are unique kebab-case, all enum values are valid, every `easier`/`harder` ref resolves with no cycles, each exercise has **exactly one** region at weight 1, and the string limits hold (cues 3-4 at ≤60 chars, mistakes 2-3 at ≤70). Of the 168, 112 are level 1, 50 level 2 and 6 level 3. 48 exercises are linked in progression chains. There are no Olympic lifts.

---

## 1. Region taxonomy: keep all 24 SCHEMA ids, but make two of them non-mandatory

I kept every id. The evidence supports the splits that drive exercise choice. Two regions should still exist for counting but should not get their own mandatory slot.

| Region(s) | Verdict | Evidence | Suggested UI label |
|---|---|---|---|
| `chest_upper` | **Keep, slot-worthy** | A 30° incline maximised clavicular-pec EMG, and steeper angles shifted work to the front delt (Rodríguez-Ridao 2020). Incline training grew the upper pec more than flat training (Chaves 2020). | "Upper chest" |
| `chest_mid` | Keep | Sternal and costal EMG are highest on a flat bench (Rodríguez-Ridao 2020). | "Chest" |
| `chest_lower` | **Keep the id, no mandatory slot** | Lower-pec EMG was already highest at 0° (flat). The decline advantage comes from one old study, and secondary sources disagree about what it found (Glass & Armstrong 1997, as summarised in Rodríguez-Ridao 2020). Flat pressing gives `chest_lower` 0.5 per set, so weekly coverage builds up without decline work. | "Lower chest (flat presses and dips already train it; extra work optional)" |
| `delt_front/side/rear` | Keep | Each head responds to different raise variants (Coratella 2020). Presses already load the front delt heavily, so it rarely needs a slot of its own. | "Front / Side / Rear shoulder" |
| `triceps_long` vs `triceps_short` | **Keep, strong evidence** | Overhead extensions grew the long head about 1.5x more than neutral-arm extensions, and the lateral and medial heads also grew more (Maeo 2023). | "Triceps: overhead" / "Triceps: pushdowns and presses" |
| `hamstrings_hip` vs `hamstrings_knee` | **Keep, strong evidence** | Seated curls beat prone curls for the biarticular hamstrings (+14% vs +9% whole-muscle volume; Maeo 2021). Hip-extension training grew the biceps femoris long head more, while Nordics favoured the semitendinosus (Bourne 2017). | "Hamstrings: hinge" / "Hamstrings: curl" |
| `biceps` vs `brachialis` | **Keep the id, no mandatory slot** | No study isolates brachialis hypertrophy. A neutral or pronated grip shifts EMG toward the brachioradialis (Marcolin 2018; 2023 handgrip study). Every curl trains the brachialis, so all biceps exercises give it 0.5. | "Arm thickness (hammer curls)" |
| `traps` vs `upper_back` | Keep, with a definition | They overlap at the middle trapezius. **Definition used here:** `traps` = upper trapezius (shrugs, carries) + lower trapezius (Y-raises, scapular pull-ups). `upper_back` = rhomboids, mid-traps, teres and rear cuff (rows). | "Traps" / "Upper back" |
| `abs` | **Do not split into upper/lower** | The evidence is mixed. Sarti 1996 found some differentiation, but only in people performing the exercise correctly. Clark 2003 found no difference. A 2011 JSSM study concluded the rectus acts as a "functional unit". A 2023 ultrasound study found recruitment biased toward the loaded end but present everywhere. That is not enough to justify separate set budgets. | "Abs". The UI can tag *crunch-style* vs *leg-raise-style* for variety only. |
| `glute_med`, `adductors` | Keep | Side-lying abduction is among the highest glute-med activators (DiStefano 2009); the clamshell is weaker for most segments (2019 segment study). Squats grow the adductors about as much as dedicated work: squats beat hip thrusts for adductor growth (Plotkin 2023), and deep squats beat half squats (Kubo 2019). | "Side glutes" / "Inner thighs" |
| `calves` | Keep as one region | Standing raises grew the gastrocnemius far more than seated raises, while soleus growth was similar (Kinoshita 2023). Long-length partials favoured gastrocnemius growth (Kassiano 2023). Cues say "pause in the stretch". | "Calves" |

**Possible v2 split:** rectus femoris vs vasti. Reclined leg extensions favour the rectus femoris (Larsen 2025), and long-length knee extension favours distal quad growth (Pedrosa 2022). It is not needed for v1.

---

## 2. How the `targets` weights were assigned

**Rules**
- **1** goes to the muscle that is the prime mover through most of the range and the likely limiter at failure. There is exactly one per exercise, because it decides which slot the exercise fills.
- **0.5** goes to a strong synergist that the training literature shows growing, or that is loaded hard in a lengthened position. Examples: the triceps on presses, and the glutes and adductors on squats.
- **0.25** goes to a stabiliser or minor contributor.
- EMG was used only to set direction. Normalised amplitude is not hypertrophy, so where training studies exist (Maeo, Bourne, Plotkin, Kubo, Kinoshita, Chaves, Kikuchi) they override EMG.

**Calls that matter**
- **Flat bench** = chest_mid 1, chest_upper/chest_lower/delt_front/triceps_short 0.5, as the brief suggested. Rodríguez-Ridao 2020 supports it (all three pec portions active at 0°), and so does Kikuchi & Nakazato 2017 (pec and triceps thickness rose with bench and push-up training).
- **Push-ups** carry the same weights as the bench press. At matched load they produce similar EMG and similar strength or hypertrophy gains (Calatayud 2015; Kikuchi & Nakazato 2017).
- **Push-up angles** are assigned by the angle between arm and torso, *inferred* from the bench-angle data: feet elevated works like an incline press (chest_upper), hands elevated works like a decline press (chest_lower). No study has measured pec sub-regions during push-up variants. This is flagged as an inference.
- **DB pullover** = chest_mid 1, lats 0.5. Pec activation consistently exceeds lat activation (Marchetti & Uchida 2011). It does **not** count as a home lat option.
- **Squats** = quads 1, glute_max 0.5, adductors 0.5 (Plotkin 2023; Kubo 2019). **Hip thrust** = glute_max 1 with only minor secondaries.
- **Seated vs lying leg curl** both get hamstrings_knee 1. Beginner defaults prefer the seated curl (Maeo 2021).
- **Hip-hinge work** (RDL, good morning, single-leg RDL) = hamstrings_hip 1, glute_max 0.5. **Nordics** = hamstrings_knee 1 only (Bourne 2017).
- **Overhead and skull-crusher extensions** = triceps_long 1. Skull crushers count because the shoulder is flexed, which puts the long head in a partly lengthened position. **Pushdowns, kickbacks, close-grip presses and dips** = triceps_short 1 (Maeo 2023).
- **Chin-up vs pull-up:** the chin-up has higher biceps and pec EMG, while the pull-up has more lower-trap EMG (Youdas 2010). Both are lats 1, biceps 0.5.
- **Lateral lunge and Cossack squat** = adductors 1. This is an *inference* from long-length hip-extension loading (Kubo 2019), not a direct measurement.
- **Hindu push-up (Dand)** = delt_front 1, chest_mid 0.5, triceps_short 0.5. The pike-to-swoop path loads the shoulder in flexion. This is a judgement call with no direct data.
- **Stress flags** follow the brief's examples. For rows, Fenwick 2009 found the bent-over barbell row produced the highest lumbar load and the inverted row the lowest, so the barbell row is lower_back 2 and the inverted row is unflagged.

---

## 3. Coverage matrix (count of exercises with region weight 1)

Columns: **gym** = all exercises. **home_db** = equipment ⊆ {dumbbell, bench}. **home_db+** additionally allows pull-up bar, band and kettlebell. **db_nobench** = equipment ⊆ {dumbbell}. **bw_none** = `[]`. **bw_bar** ⊆ {pullup_bar}. **bw_band** ⊆ {band}. **bw_bar+band** ⊆ {pullup_bar, band}. **bw+chair** ⊆ {bench}.

| region | gym | home_db | home_db+ | db_nobench | bw_none | bw_bar | bw_band | bw_bar+band | bw+chair |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| chest_upper | 6 | 3 | 4 | 0 | 0 | 0 | 1 | 1 | 1 |
| chest_mid | 10 | 7 | 7 | 4 | 3 | 3 | 3 | 3 | 3 |
| chest_lower | 7 | 3 | 4 | 1 | 0 | 0 | 1 | 1 | 1 |
| delt_front | 10 | 6 | 7 | 4 | 3 | 3 | 4 | 4 | 4 |
| delt_side | 6 | 2 | 3 | 2 | 0 | 0 | 1 | 1 | 0 |
| delt_rear | 7 | 3 | 5 | 2 | 1 | 1 | 3 | 3 | 1 |
| lats | 10 | 2 | 8 | 1 | 0 | 4 | 1 | 6 | 0 |
| upper_back | 7 | 3 | 4 | 2 | 1 | 1 | 2 | 2 | 1 |
| traps | 5 | 3 | 4 | 2 | 1 | 2 | 1 | 2 | 1 |
| lower_back | 4 | 2 | 2 | 2 | 2 | 2 | 2 | 2 | 2 |
| biceps | 6 | 2 | 3 | 1 | 0 | 0 | 1 | 1 | 0 |
| brachialis | 5 | 2 | 3 | 2 | 0 | 0 | 1 | 1 | 0 |
| forearms | 4 | 3 | 4 | 1 | 0 | 1 | 0 | 1 | 0 |
| triceps_long | 7 | 4 | 5 | 2 | 1 | 1 | 2 | 2 | 2 |
| triceps_short | 7 | 4 | 4 | 3 | 2 | 2 | 2 | 2 | 3 |
| quads | 15 | 11 | 11 | 8 | 6 | 6 | 6 | 6 | 7 |
| hamstrings_hip | 6 | 3 | 4 | 3 | 1 | 1 | 2 | 2 | 1 |
| hamstrings_knee | 7 | 5 | 5 | 4 | 4 | 4 | 4 | 4 | 4 |
| glute_max | 8 | 4 | 5 | 2 | 2 | 2 | 2 | 2 | 3 |
| glute_med | 5 | 2 | 3 | 2 | 2 | 2 | 3 | 3 | 2 |
| adductors | 6 | 5 | 5 | 3 | 2 | 2 | 2 | 2 | 4 |
| calves | 6 | 4 | 4 | 3 | 2 | 2 | 2 | 2 | 2 |
| abs | 7 | 4 | 6 | 4 | 4 | 6 | 4 | 6 | 4 |
| obliques | 7 | 4 | 5 | 4 | 2 | 2 | 3 | 3 | 2 |

The brief's targets are met: **gym ≥ 4** in every region, **home_db ≥ 2** in every region, and **bodyweight with bar or band ≥ 1** in every region.

### Gaps

1. **No equipment at all (`[]`) leaves 7 regions without a primary option:** chest_upper, chest_lower, delt_side, lats, biceps, brachialis, forearms.
   - A doorway pull-up bar closes lats and forearms.
   - One resistance band closes all seven (band fly ×2, band lateral raise, band pulldown, band curl, band hammer curl).
   - A sturdy chair closes chest upper and lower (decline and incline push-ups).
   - **Recommendation:** after onboarding, show a nudge: "A ₹300–800 band set unlocks 7 more muscle regions."
2. **Bodyweight back without a bar.** The only `[]` pulling exercise is the **doorframe row** (upper_back 1, lats 0.5). I left out door-handle towel rows (the door or handle can open or break) and under-table rows (the table can tip). Neither is safe to recommend by default. Without a bar or band, **no lat option exists**; the engine should say so honestly rather than substitute.
3. **Home dumbbells without a bench:** chest_upper drops to 0 and lats to 1 (the split-stance row). Incline presses and flys also need an **adjustable** bench, and many home benches are flat-only.
4. **Side delts** have no useful unloaded exercise. The UI could suggest filled water bottles or a loaded backpack, logged as `dumbbell`.
5. **Beginner hamstrings_hip at home:** there is no level-1 hinge. The DB RDL is level 2, so the engine must allow level 2 when no level 1 exists.

---

## 4. Injury-safe alternatives

**Stress-2 (avoid if that joint is injured):**
- shoulder: chest-dip, triceps-dip, bench-dip, wide-grip-upright-row
- lower_back: barbell-row, rack-pull, barbell-good-morning, conventional-deadlift
- knee: pistol-squat, sissy-squat

Every region keeps at least one option with no stress-2 flag. The validator also confirmed that every region has at least one option with **no flag on each key joint**.

| Injury | Region at risk | Safer picks in the data |
|---|---|---|
| Shoulder | Chest | `db-floor-press`, `bridged-db-floor-press` (shorter range, unflagged); push-ups (closed chain, wrist flag only) |
| Shoulder | Shoulders | `landmine-press` (unflagged), `band-overhead-press`, `db-front-raise` |
| Shoulder | Triceps, upper chest | `cable-pushdown`, `db-kickback`, `band-overhead-triceps-extension`; `band-low-to-high-fly` is the only unflagged upper-chest option. Every incline press is shoulder 1, meaning caution rather than avoid. |
| Lower back | Lower back | `bird-dog`, the only lower-back primary with no flag (deliberately low load) |
| Lower back | Hamstrings (hinge) | single-leg RDLs (unflagged) |
| Lower back | Rows | `chest-supported-db-row`, `seated-cable-row`, `inverted-row` |
| Lower back | Glutes | hip thrusts and bridges |
| Lower back | Quads | `goblet-squat`, `db-bulgarian-split-squat`, `leg-extension` |
| Knee | Quads | Every quad option except `bodyweight-squat` is knee 1, so knee-injured users should stay on stable, controlled-range options and avoid pistol and sissy squats. |
| Knee | Hamstrings | leg curls are unflagged; Nordics are knee 1 (kneecap pressure, so pad the knees) |
| Knee | Adductors | `machine-hip-adduction`, `side-lying-adduction` |
| Elbow | Triceps | `cable-pushdown`, `db-kickback`, `band-overhead-triceps-extension` |
| Wrist | Push-up family | All push-ups are wrist 1. The UI could suggest gripping dumbbells as push-up handles. `db-floor-press` and machines are wrist-neutral. |

**Recommended engine rule:** for an injured joint, hide stress 2, push stress 1 down the ranking, and show a caution chip on it.

---

## 5. Recommended beginner defaults (first pick per slot)

Level 1 where one exists. The fallback is in brackets.

| Region | Full gym | Home: dumbbells (+bench) | Bodyweight (+bar/band) |
|---|---|---|---|
| chest_upper | `incline-db-press` | `incline-db-press` [no incline: `decline-push-up`] | `band-low-to-high-fly` [chair: `decline-push-up`] |
| chest_mid | `machine-chest-press` | `db-floor-press` [bench: `db-bench-press`] | `push-up` [`incline-push-up` / `wall-push-up`] |
| chest_lower | `high-to-low-cable-fly` | `bridged-db-floor-press` | `band-high-to-low-fly` [chair: `incline-push-up`] |
| delt_front | `machine-shoulder-press` | `seated-db-shoulder-press` | `pike-push-up` [`band-overhead-press`] |
| delt_side | `machine-lateral-raise` | `db-lateral-raise` | `band-lateral-raise` (gap without a band) |
| delt_rear | `reverse-pec-deck` | `chest-supported-rear-delt-raise` [`bent-over-db-rear-delt-fly`] | `band-pull-apart` [`prone-t-raise`] |
| lats | `lat-pulldown` | `one-arm-db-row` | `band-assisted-pull-up` [`pull-up-negative`, `band-lat-pulldown`] |
| upper_back | `seated-cable-row` | `chest-supported-db-row` | `band-row` [`doorframe-row`] |
| traps | `db-shrug` | `db-shrug` | `scapular-pull-up` [`prone-y-raise`] |
| lower_back | `back-extension-45` | `bird-dog` | `bird-dog` |
| biceps | `db-curl` | `db-curl` | `band-curl` |
| brachialis | `hammer-curl` | `hammer-curl` | `band-hammer-curl` |
| forearms | `farmer-carry` | `farmer-carry` | `dead-hang` |
| triceps_long | `overhead-cable-extension` | `overhead-db-extension` | `band-overhead-triceps-extension` [chair: `bench-triceps-extension`] |
| triceps_short | `cable-pushdown` | `db-kickback` | `close-grip-push-up` |
| quads | `leg-press` | `goblet-squat` | `bodyweight-squat` → `split-squat` (also `hindu-squat`) |
| hamstrings_hip | `db-romanian-deadlift` (L2) | `db-romanian-deadlift` (L2) | `band-good-morning` [`single-leg-rdl-bw`] |
| hamstrings_knee | `seated-leg-curl` | `sliding-leg-curl` | `sliding-leg-curl` |
| glute_max | `db-hip-thrust` | `db-hip-thrust` [`glute-bridge`] | `glute-bridge` |
| glute_med | `machine-hip-abduction` | `side-lying-hip-abduction` | `band-lateral-walk` [`side-lying-hip-abduction`] |
| adductors | `machine-hip-adduction` | `copenhagen-plank-short` | `side-lying-adduction` |
| calves | `standing-calf-raise-machine` | `single-leg-db-calf-raise` | `bodyweight-calf-raise` |
| abs | `cable-crunch` | `dead-bug` | `dead-bug` [bar: `hanging-knee-raise`] |
| obliques | `pallof-press` | `side-plank` | `side-plank` |

**Bodyweight ladders**
- **Push-up:** `wall-push-up` → `incline-push-up` → `push-up` → `decline-push-up` → `archer-push-up`
- **Pike to handstand:** `pike-push-up` → `elevated-pike-push-up` → `wall-handstand-push-up`
- **Pull-up:** `scapular-pull-up` → `pull-up-negative` → `band-assisted-pull-up` → `pull-up` → `archer-pull-up`
- **Squat:** `bodyweight-squat` → `split-squat` → `bulgarian-split-squat-bw` → `pistol-squat`
- **Hamstring curl:** `sliding-leg-curl` → single-leg slider → `nordic-curl-negative` → `nordic-curl`
- **Glute bridge:** `glute-bridge` → single-leg bridge → `single-leg-hip-thrust`
- **Copenhagen:** side-lying adduction → short-lever Copenhagen → `copenhagen-plank`
- **Others:** triceps (close-grip → diamond; bench extension → sphinx push-up) and calves (two-leg → single-leg → single-leg with dumbbell).

**Indian classics:** `hindu-push-up` (aliases Dand / Dands / Danda) and `hindu-squat` (Baithak / Bethak; default 20–50 reps, matching how they are traditionally done in high volume). The *pec deck* carries the alias "Butterfly", which is what most Indian gyms call it. I did not model mudgar/gada work because the schema has no equipment id for it.

---

## 6. Recommended schema and engine changes

1. **`load`: rename `'bodyweight'` → `'reps'`, or add `'reps'`.** Band exercises can't be logged in kg. 15 band exercises currently use `'bodyweight'` to mean "reps only".
2. **Equipment substitution.** A kettlebell can stand in for a dumbbell on goblet squat, RDL, rows, presses and carries. Either add an engine map (`kettlebell ⇒ dumbbell` for `unilateral` or goblet-style moves) or add `equipmentAlt?: EquipmentId[][]`.
3. **Bench.** Add `'incline_bench'` (or an onboarding question: "Can your bench incline?"), because incline and decline dumbbell work assumes one. Also let the **bodyweight profile tick "sturdy chair / step / bed" → `bench`**, on by default. It closes the chest-upper and chest-lower gaps and unlocks dips, Bulgarian split squats and Copenhagen planks.
4. **Primary rule.** Formalise "exactly one region = 1". The validator enforces it, and the slot logic depends on it.
5. **Non-mandatory regions.** Mark `chest_lower` and `brachialis` as "counted, no dedicated slot". Their weekly minimum is met through 0.5 secondaries (flat presses for lower chest, every curl for brachialis).
6. **Chains.** The SCHEMA says `easier`/`harder` stay "in the same region", but the requested push-up ladder crosses chest sub-regions, and the pull-up ladder starts with a traps exercise. Change the rule to "same muscle group". The validator enforces group, and warns when a chain crosses regions.
7. **Patterns.** A few exercises had no exact pattern:
   - dead hang uses `pull_vertical`
   - bird dog uses `core_anti_extension`
   - the upright row uses `raise_lateral`
   - Y-raises use `raise_front`
   - incline and decline push-ups use `push_decline` and `push_incline`, by arm geometry

   These are fine for slot logic. The animation layer may want a `hang` key and a separate key for push-up angles.

---

## Sources

- Maeo et al. 2023, overhead vs neutral-arm triceps extension (EJSS): https://pubmed.ncbi.nlm.nih.gov/35819335/
- Maeo et al. 2021, seated vs prone leg curl (MSSE): https://pubmed.ncbi.nlm.nih.gov/33009197/
- Bourne et al. 2017, Nordic vs 45° hip extension, MRI (BJSM): https://pubmed.ncbi.nlm.nih.gov/27660368/
- Zabaleta-Korta et al., regional hypertrophy systematic review (SCJ): https://ekoizpen-zientifikoa.ehu.eus/documentos/622d65b28ab9f76b45130603 ; exercise-selection RCT: https://pubmed.ncbi.nlm.nih.gov/35291926/
- Pedrosa et al. 2022, long-length partial knee extensions (EJSS): https://researchgate.net/publication/351538891
- Larsen et al. 2025, hip angle in leg extension and rectus femoris: https://pubmed.ncbi.nlm.nih.gov/39699974/
- "Which ROMs Lead to Rome?" 2023 systematic review: https://pubmed.ncbi.nlm.nih.gov/36662126/
- Kassiano et al. 2023, calf partials at long lengths (JSCR): https://pubmed.ncbi.nlm.nih.gov/37015016/
- Kinoshita et al. 2023, standing vs seated calf raise (Front Physiol): https://www.frontiersin.org/articles/10.3389/fphys.2023.1272106/full
- Rodríguez-Ridao et al. 2020, five bench angles, EMG (IJERPH; also summarises Glass & Armstrong 1997): https://pmc.ncbi.nlm.nih.gov/articles/PMC7579505
- Chaves et al. 2020, incline vs flat bench, regional pec growth (IJES): https://digitalcommons.wku.edu/ijes/vol13/iss6/12
- Coratella et al. 2020, lateral and front raise variants, EMG (IJERPH): https://pmc.ncbi.nlm.nih.gov/articles/PMC7503819
- Plotkin et al. 2023, hip thrust vs back squat, MRI (Front Physiol): https://pmc.ncbi.nlm.nih.gov/articles/PMC10593473/
- Kubo et al. 2019, squat depth and glute/adductor hypertrophy (EJAP): https://link.springer.com/doi/10.1007/s00421-019-04181-y
- DiStefano et al. 2009, gluteal activation (JOSPT), summary: https://brookbushinstitute.com/articles/gluteal-muscle-activation-during-common-therapeutic-exercises ; glute-med segments 2019: https://pubmed.ncbi.nlm.nih.gov/30747561/
- Youdas et al. 2010, pull-up vs chin-up, EMG (JSCR): https://pubmed.ncbi.nlm.nih.gov/21068680/
- Fenwick et al. 2009, row variants and lumbar load (JSCR): https://pubmed.ncbi.nlm.nih.gov/19197209/
- Marchetti & Uchida 2011, pullover EMG (J Appl Biomech): https://doi.org/10.1123/jab.27.4.380
- Calatayud et al. 2015, bench press vs band push-up (JSCR): https://pubmed.ncbi.nlm.nih.gov/24983847/
- Kikuchi & Nakazato 2017, push-up vs bench hypertrophy (JESF): https://pmc.ncbi.nlm.nih.gov/articles/PMC5812864
- Marcolin et al. 2018, curl variants, EMG (PeerJ): https://peerj.com/articles/5165 ; handgrip and curl synergy 2023: https://pubmed.ncbi.nlm.nih.gov/36976950/
- Wakahara et al. 2012, regional activation and regional triceps growth: https://pubmed.ncbi.nlm.nih.gov/21858666/
- Upper vs lower abs: Sarti 1996 https://pubmed.ncbi.nlm.nih.gov/8976314/ ; Clark 2003 https://pubmed.ncbi.nlm.nih.gov/12930172/ ; JSSM 2011 https://www.jssm.org/jssm-10-322.xml-abst ; ultrasound 2023 https://www.ncbi.nlm.nih.gov/pmc/articles/PMC10824285/


---

# (c) Competitor UX teardown: what FitAashiq must beat on feel

Research date: 2026-11-27. Sources are official help docs, changelogs and store listings first, then review aggregators and credible reviews. Reddit could not be fetched directly (blocked), so Reddit sentiment comes only through quoting sources and is labelled that way. **UNVERIFIED** means no source confirmed it. Prices are USD unless stated. Links are reference-style; the URL list is at the end.

---

## 1. Teardown

### 1a. The big five

| | Hevy | Strong | Fitbod | JEFIT | Apple Fitness / Fitness+ |
|---|---|---|---|---|---|
| **Onboarding** | Trainer asks goal, experience, equipment, days, time and a priority muscle [hv-trainer] | Build your own templates; no plan quiz (UNVERIFIED) | Short quiz: 6 goals, level, equipment, split, duration, supersets on/off [fb-ggr] | Library of plans; Adaptive Plan is Elite only [jf-feat] | Fitness+ "Custom Plans" auto-schedule classes [ap-india] |
| **Plan generation** | Trainer (Pro): research-based program with automatic weight progression [hv-trainer] | None | New workout each day, favouring "fresh" muscles [fb-algo] | Elite: 12-week adaptive plan, adjusted weekly [jf-feat] | Video classes, no load prescription [ap-t3] |
| **Swap** | ⋯ → Replace. Trainer can swap for one session or for all future ones (beta, Jul 2026) [hv-jul26] | Replace from library | Replace, plus "recommend more / less / never" [fb-swap] | Library replace | n/a |
| **Set logging** | PREVIOUS column ("45kg x 9"). Tap it to copy, then tap ✓: about 2 taps to repeat [hv-prev] | Checkbox per set. Custom keypad with RPE key and plate-calc key [st-rpe], [st-plate] | Recommended sets/reps/weight pre-filled, logged per set [fb-ggr] | "lots of unnecessary layers and confusing clicks"; "90% of the time the first set isn't saved" [jf-rev] | Workout app has no per-set reps or weight [ap-tr]. iOS 26.1 added manual workout logging [ap-ios26] |
| **RPE/RIR** | Opt-in RPE 6–10 per set [hv-rpe] | RPE 6–10 in half steps, on the keypad [st-rpe] | One RIR rating per exercise, Easy→Hard [fb-detail] | UNVERIFIED | 1–10 effort after the workout [ap-ws11] |
| **Rest timer** | Starts on ✓. Per exercise, 5 s–5 min, −15/+15 [hv-rest]. Lock-screen Live Activity can complete sets [hv-la] | Starts on ✓, default 2:00, separate warm-up and working values, full-screen mode [st-rest]. Live Activity since 6.5.0 [st-app] | On the exercise screen [fb-detail] | "Intrusive new timer"; audio-cue bugs [jf-rev] | Live Activity with pause/stop (iOS 26) [ap-ios26] |
| **Background alert** | Notifies at 0. Users: "timer doesn't sound if you're not in Hevy"; timer blocks navigation [hv-rev] | Reliability fixed with iOS Time-Sensitive notifications [st-app] | UNVERIFIED | Watch and phone timers disagree [jf-rev] | Watch haptics |
| **Warm-ups** | Percentage calculator with plate and dumbbell rounding; Pro [hv-warm], [hv-free] | Calculator (PRO); warm-ups excluded from charts [st-warm] | Session setting [fb-ggr] | UNVERIFIED | n/a |
| **Supersets** | Yes. "Smart superset scrolling" jumps to the next exercise [hv-set] | Yes [st-app] | Optional [fb-ggr] | Yes [jf-feat] | n/a |
| **Plate calc** | Free [hv-free] | PRO. Per side, opened from the keypad [st-plate] | UNVERIFIED | UNVERIFIED | n/a |
| **PRs** | Live banner on ✓ for e1RM, weight-for-reps, set volume, reps, duration [hv-pr] | PRs, e1RM charts [st-app] | UNVERIFIED | PRs free [jf-feat] | None for strength |
| **History/charts** | Free tier: 3 months of graphs [hv-free] | Volume and 1RM charts [st-app] | Strength score per muscle [fb-algo] | 1RM chart [jf-feat] | Rings, trends |
| **Muscle map** | Weekly sets per muscle on a body chart; free [hv-muscle] | None found | 0–100% recovery per muscle; user can edit it [fb-rec] | Recovery chart and BodyMap [jf-feat] | None |
| **Streaks** | **Weekly** streak; logging a missed week later restores it [hv-streak]. Monthly achievements [hv-jul26] | None found | UNVERIFIED | Community | Rings. Since watchOS 11 you can pause without breaking the streak [ap-ws11] |
| **Offline** | Not documented (UNVERIFIED) | Cloud sync; reports of deleted workouts [st-mpu] | Logs saved on device, synced later [fb-offline] | Unsynced workouts lost after re-login [jf-rev] | Workout Buddy goes silent without phone or network [ap-dcr] |
| **Paywall** | Free logging. Free caps: 4 routines, 7 custom exercises, 3 months of graphs. Pro about $2.99/mo, $23.99/yr, $74.99 lifetime (third-party, 2026) [hv-free] | Free: 3 routines. PRO $4.99/mo or $29.99/yr [st-app] | No free tier. To start the 7-day trial you must pick a plan; $15.99/mo [fb-ggr] | Ads and 2 plans free. Elite $12.99/mo, $69.99/yr [jf-elite] | Fitness+ India ₹149/mo, ₹999/yr [ap-india] |
| **Top complaints** | Paywall caps; the social feed can't be removed [hv-social]; no "Next" key; timer blocks navigation [hv-rev] | Stagnant, 3-routine cap, Watch sync, thin library [st-rev], [st-mpu] | Trial rolled into an annual charge; repetitive or odd workouts; crashes [fb-tp] | Lost sets, "more and more pop up prompts", updates that bring new bugs [jf-rev] | Shallow strength logging, vague loads ("light/medium dumbbells") [ap-t3] |

### 1b. Challengers and standouts

| App | Plan and swap | Logging and effort | Rest timer | Warm-up / plates / PRs | Map / streak | Offline / paywall | Complaints |
|---|---|---|---|---|---|---|---|
| **MacroFactor Workouts** (Jan 2026) | Rule-based program from goal, level and equipment; "smart swaps" [mf-site] | Previous column, ✓ completes, auto-advances to the next exercise. RIR 0–6+ shown circled beside reps [mf-log], [mf-rir] | Auto. Tap for ±10 s, or pick presets [mf-log] | Smart warm-ups on by default [mf-warm]. Only suggests weights your gym's plates can make [mf-equip] | "Levels": tap a muscle to see which lifts fill its weekly sets [mf-apr] | Offline UNVERIFIED. $11.99/mo, $71.99/yr [mf-app] | Jargon; suggests weights the user doesn't own; stuck sessions lost workouts [mf-app]; early "wonky" sets [mf-jan] |
| **Alpha Progression** | Pro generator, needs network. Swap from a list of similar exercises; afterwards asks "today only or going forward?" [al-guide] | Blue recommendation bubble. Picker lists likely values plus a keyboard. Optional half-step RIR. 1 tap if the pre-fill is right, 1–5 taps otherwise [al-guide], [al-hevy] | Auto. Adjusts the current rest only. **Keeps counting past zero.** Live Activity [al-guide] | Pro warm-ups. Plate calc inside the picker shows "next lower achievable weight". Rich PR summary [al-guide] | Weekly target of 1–7 workouts; streak counts weeks that hit it; playful badges [al-guide] | "Almost entirely offline" [al-guide]. Pro $79.99/yr [al-app] | Thin free tier; no Watch app or audio cues [al-fd] |
| **RP Hypertrophy** | 45+ templates or Meso Builder. Adapts weekly from pump, soreness, workload and joint pain [rp-app], [rp-site] | "Tick off the performance the app recommends". Feedback asked after an exercise; soreness at the next session [rp-pc] | **None, on purpose** [rp-norest] | Not found | Muscle priorities (UNVERIFIED detail) | $34.99/mo, $299.99/yr [rp-app] | Price, no timer, rigid mesos, not beginner-friendly [rp-app], [rp-pc] |
| **Boostcamp** | 14k+ programs free. Swap for one workout or all future weeks, keeping the prescription [bc-feat] | Loads as % of your maxes. RPE 6–10 with hints like "Could do 2 more reps" [bc-feat] | Auto, per exercise, Live Activity [bc-feat] | Warm-up templates. Plate calc: 10 free uses, then Pro. Live PR boards [bc-feat] | Pro muscle heatmap [bc-feat] | Offline added Mar 2024 after data-loss reviews. Pro $59.99/yr [bc-app] | Freezes on summary [bc-app]; Android kills it in background (Reddit via mirror) [bc-reddit]; "aggressive donation notifications" [bc-rev] |
| **Liftosaur** (PWA in a native shell) | 61 programs plus the Liftoscript DSL [ls-sensai] | Larger set rows since v121. Tap a crossed-out weight to see why it changed [ls-app], [ls-sensai] | Basic timer free; push and Live Activity are paid [ls-sensai] | Rounds to the equipment you own [ls-sensai] | Weekly sets per muscle [ls-sensai] | IndexedDB-first, no account [ls-off], [ls-gh]. $39.99/yr [ls-app] | "Too complicated" (the developer's own words); lag after a rewrite [ls-sensai] |
| **StrongLifts 5x5** | Fixed program; starting weights from experience [sl-app] | **Tap the red circle to log the target. Each extra tap logs one rep less. Long-press edits** [sl-app] | Counts up. 3 min after a success, 5 after a failure. "Get ready" reminders. Log from the notification [sl-timer], [sl-notif] | Warm-up tab. Tap the weight for plates. ★ marks a PR [sl-app] | Weekly and monthly counts | Subscription; $59.99/yr [sl-store] | Lifetime buyers moved to a subscription [sl-restore] |
| **Gravl** | 29-step onboarding, then an "Analyzing…" loader, then **a paywall before the plan is shown** [gv-sd] | Easy / Ideal / Hard after each exercise. Tap a weight for "why" (v1.51) [gv-sensai] | UNVERIFIED | AI summary flags PRs [gv-sd] | Recovery % per muscle [gv-help]; XP and badges [gv-sd] | 3 free workouts; $14.99/mo [gv-sensai] | Settings hard to find [gv-sd] |
| **Ladder** | Quiz → coach → team → 7-day trial with no card [ld-ggr] | Timed, coach-led video; beeps so you needn't look; log weight and reps [ld-bustle] | Fixed by the class | n/a | Weekly-streak badges, "Cheers" [ld-ggr] | $29.99/mo [ld-ggr] | Pace "if you didn't have your own empty gym"; a streak lost while travelling "bummed me out" [ld-rev] |

---

## 2. Interaction patterns to adopt (specific)

1. **One tap logs the target.** Pre-fill each set row with the engine's target (else last session) in big digits. Tap ✓ to commit it; tap the reps chip again to log one rep fewer (StrongLifts [sl-app]); long-press ✓ or tap a number to open the keypad. This beats Hevy's two taps (copy PREVIOUS, then ✓) [hv-prev].
2. **Rest timer as a bottom bar.** Auto-start on ✓ with a per-exercise default; separate warm-up and working rests [st-rest]; longer rest after a failed set [sl-timer]. Controls **−15 / +15 / Skip** [hv-rest] that change this rest only [al-guide]; **overtime counts up** after zero [al-guide], [sl-timer]; cue at 10 s left [sl-timer], [ld-bustle]. Never block scrolling or navigation [hv-rev].
3. **Custom keypad with a role-changing action key**: Next → "Done set" → "Next exercise" in supersets (Caliber [cal-kb]). Add **Last** (copy last session) [cal-kb], **±** in equipment-sized steps, **RIR** and **plates** keys (Strong puts RPE and plate calc on its keypad [st-rpe], [st-plate]). Caliber built its keypad so an exercise can be logged "without needing to open and close the keyboard" [cal-kb].
4. **Effort in plain words, one per exercise.** After the last set, show three buttons (Gravl Easy/Ideal/Hard [gv-sensai]; Fitbod's per-exercise RIR [fb-detail]) that map to RIR. Per-set RIR is opt-in for advanced users, using MacroFactor's 0–6+ circled style [mf-rir].
5. **Swap with an explicit scope.** "Sirf aaj" (today only) or "Hamesha" (always), keeping the slot's sets and reps (Boostcamp [bc-feat], Alpha [al-guide], Hevy Trainer [hv-jul26]). Add "show this less" and "never" (Fitbod [fb-swap]).
6. **Every suggested number answers "kyun?"** Tap a target weight to see the rule that produced it (Gravl [gv-sensai], Liftosaur [ls-sensai]). FitAashiq's deterministic engine makes this nearly free.
7. **Loads rounded to what the gym actually has.** A gym profile lists plates and dumbbell steps (MacroFactor [mf-equip]). When the next jump is too big, add reps first [al-guide]; if an exact weight isn't possible, show the "next achievable weight" [al-guide].
8. **Live PR banner on ✓.** Detect weight-for-reps, rep, e1RM and volume PRs (Hevy's set [hv-pr]). The end summary then compares this session with the last one [al-guide]. Rep PRs are frequent, which makes them the cheapest motivation available.
9. **Warm-ups generated from the working weight**, plate-rounded, removable with a swipe, and excluded from stats [st-warm], [mf-warm].
10. **Flow aids.** Keep the screen awake [hv-set], auto-scroll through supersets [hv-set], move to the next exercise after the last set [mf-log], and auto-finish a session that has gone stale (StrongLifts: 1 h with no set logged [sl-app]).
11. **Weekly target streak.** The user picks 1–7 sessions a week (Alpha [al-guide]). Logging a missed workout later repairs it (Hevy [hv-streak]), and travel or illness can pause it (Apple [ap-ws11]).

---

## 3. Where each app frustrates users, and how FitAashiq wins

| App | Evidence of frustration | How FitAashiq beats it |
|---|---|---|
| **Hevy** | Free caps (4 routines, 3 months of graphs) [hv-free]; social feed has "no way to remove" it [hv-social]; no Next key; timer blocks navigation and is silent outside the app [hv-rev]; per-hand vs total dumbbell logging still "under active investigation" [hv-jul26] | No caps (all data local), no feed, non-modal timer, keypad Next key, dumbbells labelled **"per haath"** (per hand) from day one |
| **Strong** | Plate and warm-up calculators are PRO [st-plate], [st-warm]; 3-routine cap [st-rev]; no new features "in quite some time (years?)" and random workout deletions [st-mpu]; Watch sync [st-rev] | Free calculators, local-first data with JSON export, visible polish |
| **Fitbod** | No free tier; trial rolled into an annual charge; "repetitive no matter how you change the settings"; "insane reps and weight" [fb-tp]; no way to enter maxes, "still kind of guessing weights" [fb-ggr] | Explainable plan ("Why this plan" plus "kyun?" on every number), optional "I know my numbers" entry, calibration first session |
| **JEFIT** | First set not saved, inputs reset on screen change, "more and more pop up prompts", "intrusive" timer [jf-rev] | Commit every set to IndexedDB on ✓; never a modal between sets |
| **Apple** | No per-set strength logging [ap-tr]; Workout Buddy misquoted a 307-day streak as 16 and is "relentlessly positive" [ap-dcr] | Personality that is specific and true: roast excuses using the user's real data |
| **MacroFactor** | Jargon, weights the user doesn't own, lost sessions [mf-app] | Plain Hinglish, equipment-aware rounding, crash-proof resume |
| **Gravl** | 29-step onboarding with the paywall before the plan is revealed [gv-sd] | Plan in under 60 s, no paywall, no account |
| **RP** | No rest timer, high price, not beginner-friendly [rp-app], [rp-pc] | Keep its best idea (short feedback at the moment it matters), drop the rest |
| **Liftosaur / Boostcamp** | "Too complicated" [ls-sensai]; data loss before offline mode [bc-app] | Progressive disclosure: advanced controls stay hidden until switched on |

---

## 4. One-handed use, thumb zones and number entry

**Evidence**
- In Steven Hoober's observational study (1,333 people), **49%** used one hand [hoober13].
- Users "prefer to touch the center of the screen". Touch is "faster, more confident, and more accurate" there [hoober17].
- Required target size grows from **7 mm at the centre to 9–10 mm at the edges and 12 mm in the corners** [hoober17], [ixdf].
- Holding something in the other hand pushes far-corner error to "over 30 mm" [hoober17]. That describes a lifter holding a dumbbell or towel.

**Layout rules for 6"+ phones**
- **Top third: read-only.** Exercise name, set x/y and the timer readout. Nothing here that must be tapped mid-workout.
- **Middle: the current set row.** Big digits, with tappable chips at least 48 px tall.
- **Bottom third: primary actions.** A full-width "Set done" button about 64 px tall, kept clear of the gesture bar, with the rest bar above it.
- **No corner targets.** Set-row ✓ buttons usually sit at the right edge; instead make the whole right half of the row tappable, and offer a left-hand mirror option.
- **Bottom navigation:** at most 4 items [hoober17], hidden during a workout.
- **Swipe-to-delete:** keep it away from the screen edges, where it collides with Android's back gesture, and always pair it with Undo.

**Number entry verdict**
- For arbitrary numbers the numeric keypad was fastest: 3.08 s at 99.3% accuracy vs 6.02 s for a stepper [jmir15].
- Steppers suit values near a clear default [nng-step]. Pickers carry the highest mental workload (older-adult study, via search summary; UNVERIFIED in full text) [older19].
- Gym values are almost always last session ± one increment. So the order of preference is:
  1. **No entry at all** (one tap accepts the target).
  2. **± step buttons** sized to the equipment (2.5 kg barbell, the gym's dumbbell step, 1 rep).
  3. **The custom in-app keypad** for anything else.
- **Avoid** scroll wheels and the native keyboard (covers half the screen, varies by Indian OEM, may show a comma decimal, costs open/close time; reasoning, device-test it).
- In a PWA, render the keypad as buttons and keep inputs `inputmode="none"` or `readonly` so the OS keyboard never appears.

**PWA realities**
India is about 94% Android [statc], so Android Chrome is the primary target.
- **Background alerts don't work offline.** Notification Triggers (scheduled local notifications) has been ended by Google [ntrig]. A backgrounded PWA therefore cannot reliably alert at 0:00 offline.
- **iOS sound and reloads.** Safari only allows sound from a user gesture [ls-quirks]. iOS also unloads backgrounded PWAs, so keep all state in IndexedDB [ls-quirks].
- **Plan:**
  - Screen Wake Lock during workouts (Android; installed iOS PWAs from 18.4) [wakelock]; timer stored as an end-timestamp, not a ticking counter.
  - Unlock an AudioContext on the "Start workout" tap (device-test); `navigator.vibrate` on Android only, iOS has none [firt].
  - Say it honestly: "Screen on rakho, timer hum sambhaal lenge" ("keep the screen on, we'll handle the timer").

---

## 5. Motivation that retains vs annoys

**Works**
- **Unbroken, repairable streaks.** Across 7 studies, intact streaks raised later engagement and broken ones lowered it. The effect weakened when a streak **could be repaired** and grew when people blamed themselves; "you broke your streak" messaging "typically doesn't work", people "just drop off" (Silverman & Barasch, *JCR* 2023) [jcr23].
- **A lower bar for keeping a streak.** When Duolingo let one lesson keep a streak alive, Day-14 retention rose 3.3% and streak-holders rose 10.5% [duo]. For FitAashiq, a "planned session done this week" streak is the gym equivalent.
- **Pausable goals.** Apple added ring and streak pausing in watchOS 11 because a missed goal used to break the streak "even if you had a good reason" [ap-ws11], [ap-imore]. A Ladder user lost a streak while travelling and it "bummed me out" [ld-rev].
- **Frequent small wins.** Gamification has a small-to-medium effect on physical activity (g = 0.42; 16 studies, 2,407 participants) [mazeas]. Alpha users single out "mini-PR recognition" [al-app]. Rep PRs and weekly-volume "levels" give a win at nearly every session.

**Annoys**
- **Daily streaks that punish rest days.**
- **Irrelevant notifications.** They are the top reason people delete apps; 78% of millennials had deleted an app over them (Leanplum, a vendor survey) [leanplum]. Boostcamp users complain of "aggressive donation notifications" [bc-rev].
- **Pop-ups between sets** [jf-rev].
- **Forced social feeds** [hv-social].
- **Cheer that isn't true** [ap-dcr].

**For FitAashiq:** a weekly streak of planned sessions where rest days are visibly safe ("Rest day hai, breakup nahi": it's a rest day, not a breakup); repair by back-logging; pause for travel or illness; comeback copy instead of loss copy; no push in v1; Savage mode opt-in.

---

## 6. Top 15 UX opportunities for v1 (ranked by impact × effort)

| # | Opportunity | Impact | Effort | Implementation hint |
|---|---|---|---|---|
| 1 | One tap logs the pre-filled target | H | M | SetRow state `planned→done`. ✓ commits the target; tapping the reps chip logs −1; long-press opens the keypad |
| 2 | Crash-proof autosave and resume | H | S | Write to IndexedDB on every ✓ and edit; `navigator.storage.persist()`; resume an open session at boot; auto-close after 60 min idle |
| 3 | Non-blocking rest bar: −15/+15/Skip, overtime, 10 s cue | H | M | Store `restEndsAt` and render with `requestAnimationFrame`; per-exercise and post-failure defaults |
| 4 | Custom keypad with Next/Done, ±step, Last, RIR | H | M | `inputmode="none"` inputs; step size from the gym profile; the action key's label follows the field |
| 5 | Thumb-zone workout layout | H | S | Actions only in the bottom 60%; Done button about 64 px; tap area covers half the row; left-hand mirror toggle |
| 6 | Region swap sheet with "Sirf aaj / Hamesha" | H | M | Alternatives filtered by gym profile, sorted by region fit; sets and reps kept; "kam dikhao / kabhi nahi" (show less / never) |
| 7 | "Kyun?" on every suggested number | H | S | The engine returns `{value, ruleId, inputs}`; tap opens a one-line Hinglish explanation |
| 8 | Equipment-aware rounding, free plate calc and warm-ups | H | M | Gym profile of plates and dumbbell steps; nearest achievable load; warm-ups at 40/60/80% (tunable), excluded from stats |
| 9 | Live PR banner and an end summary vs last time | H | S | Check weight-for-reps, reps, e1RM and volume on ✓; copy bank `new_pr`; summary diff |
| 10 | Weekly-target streak: rest can't break it, repairable, pausable | H | S | `streak = consecutive weeks with done ≥ target`; back-logged sessions count; pause flag |
| 11 | Effort as 3 Hinglish buttons per exercise | M | S | "Aaram se / Sahi tha / Jaan nikal gayi" (easy / just right / brutal) → RIR 3+/1–2/0; per-set RIR opt-in |
| 12 | Plan in under 60 s, no account, no paywall | H | M | At most 6 screens, one tap each; show the plan, then "Why this plan" (Gravl's 29 steps and paywall are the anti-pattern) |
| 13 | Keep-awake plus sound and vibration cues | M | S | Wake Lock on Start; AudioContext unlocked on that tap; `vibrate([200,100,200])` where supported |
| 14 | Muscle map of weekly sets vs target per region | M | M | Fractional sets from `targets`; avoid fake "recovery %" precision; tap a region to see which lifts fed it (MacroFactor "Levels") |
| 15 | Install and "offline ready" UX | M | S | Android `beforeinstallprompt` after the first workout; iOS how-to sheet; a ✓ "Offline ready" badge once the service worker is cached (install friction is "the worst pain point of PWA" [ls-quirks]) |

---

## Sources

[hv-trainer]: https://www.hevyapp.com/announcing-hevy-trainer/
[hv-jul26]: https://www.hevyapp.com/community-updates/july-26/
[hv-prev]: https://www.hevyapp.com/features/track-exercises/
[hv-rpe]: https://www.hevyapp.com/features/how-to-calculate-rpe/
[hv-rest]: https://www.hevyapp.com/features/workout-rest-timer/
[hv-la]: https://www.hevyapp.com/features/live-activity/
[hv-warm]: https://www.hevyapp.com/features/warm-up-set-calculator/
[hv-set]: https://www.hevyapp.com/features/workout-settings/
[hv-pr]: https://www.hevyapp.com/features/live-pr/
[hv-muscle]: https://www.hevyapp.com/features/muscle-group-workout-chart/
[hv-streak]: https://www.hevyapp.com/features/gym-consistency/
[hv-free]: https://aitoolsbakery.com/blog/hevy-review/
[hv-social]: https://help.hevyapp.com/hc/en-us/articles/34461853165079
[hv-rev]: https://justuseapp.com/en/app/1458862350/hevy-gym-trainingstagebuch/reviews
[st-rest]: https://help.strongapp.io/article/231-rest-timer
[st-rpe]: https://help.strongapp.io/article/230-about-rpe
[st-warm]: https://help.strongapp.io/article/171-warm-up-calculator
[st-plate]: https://help.strongapp.io/article/169-plate-calculator
[st-app]: https://apps.apple.com/us/app/strong-workout-tracker-gym-log/id464254577
[st-rev]: https://justuseapp.com/en/app/464254577/strong-workout-tracker-gym-log/reviews
[st-mpu]: https://talk.macpowerusers.com/t/gym-iphone-app-recommendation/32667
[fb-ggr]: https://www.garagegymreviews.com/fitbod-review
[fb-algo]: https://fitbod.me/blog/fitbod-algorithm
[fb-swap]: https://fitbod.me/blog/recommend-more-less-exclude/
[fb-detail]: https://help.fitbod.me/hc/en-us/articles/30721437384215-How-to-Navigate-the-Exercise-Details-Screen
[fb-rec]: https://help.fitbod.me/hc/en-us/articles/360006269014-Muscle-Recovery
[fb-offline]: https://help.fitbod.me/hc/en-us/articles/360006572594-Can-I-use-Fitbod-without-an-internet-connection
[fb-tp]: https://www.trustpilot.com/review/fitbod.me
[jf-feat]: https://www.jefit.com/features
[jf-elite]: https://www.jefit.com/elite
[jf-rev]: https://justuseapp.com/en/app/449810000/jefit-workout-planner-gym-log/reviews
[ap-ws11]: https://www.apple.com/in/newsroom/2024/06/watchos-11-brings-powerful-health-and-fitness-insights/
[ap-imore]: https://www.imore.com/health-fitness/apple-watch/how-to-pause-activity-streaks-in-watchos-11
[ap-ios26]: https://9to5mac.com/2025/12/30/ios-26s-fitness-app-has-three-upgrades-ready-for-new-years-goals/
[ap-dcr]: https://www.dcrainmaker.com/2025/07/apple-watchos-26-workout-beta-real-world.html
[ap-tr]: https://techradar.com/health-fitness/smartwatches/im-sick-of-my-apple-watchs-workout-app-lacking-this-key-fitness-feature-but-a-new-apple-watch-ultra-4-rumor-suggests-it-could-finally-catch-up-with-apps-like-smartgym
[ap-t3]: https://t3.com/reviews/apple-fitness-plus-review
[ap-india]: https://www.fonearena.com/blog/470647/apple-fitness-plus-india-price-launch-date.html
[mf-site]: https://macrofactor.com/workouts/
[mf-log]: https://help.macrofactorapp.com/en/articles/310-how-to-log-a-workout
[mf-rir]: https://help.macrofactorapp.com/en/articles/314-changing-rir-during-an-active-workout
[mf-equip]: https://help.macrofactorapp.com/en/articles/390-how-to-change-equipment-settings-to-simplify-weight-recommendations
[mf-warm]: https://help.macrofactorapp.com/en/articles/311-remove-or-add-smart-warm-ups
[mf-jan]: https://macrofactor.com/mm-jan-2026/
[mf-apr]: https://macrofactor.com/mm-april-2026/
[mf-app]: https://apps.apple.com/us/app/macrofactor-workouts-tracker/id6737156524
[al-guide]: https://alphaprogression.com/en/blog/alpha-progression-guide
[al-app]: https://apps.apple.com/us/app/gym-workout-alpha-progression/id1462277793
[al-fd]: https://fitnessdrum.com/alpha-progression-vs-fitbod-vs-hevy-vs-boostcamp/
[al-hevy]: https://www.hevyapp.com/?p=18340
[rp-app]: https://apps.apple.com/us/app/rp-hypertrophy/id1555614554
[rp-site]: https://rpstrength.com/rphypeapp
[rp-norest]: https://help.rpstrength.com/hc/en-us/articles/30805293312407-Why-is-there-no-rest-timer
[rp-pc]: https://groundhog-indigo-fa2r.squarespace.com/extras/rphypertrophyapp
[bc-feat]: https://www.boostcamp.app/features
[bc-app]: https://apps.apple.com/us/app/boostcamp-gym-workout-fitness/id1529354455
[bc-rev]: https://justuseapp.com/en/app/1529354455/boostcamp-gym-workout-planner/reviews
[bc-reddit]: https://axebps-redlib.hf.space/r/Boostcamp/comments/1iv7tng/app_issues_on_android
[ls-gh]: https://github.com/astashov/liftosaur
[ls-off]: https://liftosaur.com/blog/posts/offline-mode-in-liftosaur
[ls-quirks]: https://www.liftosaur.com/blog/posts/quirks-of-building-a-pwa-app/
[ls-app]: https://apps.apple.com/us/app/liftosaur-scriptable-workouts/id1661880849
[ls-sensai]: https://www.sensai.fit/blog/liftosaur-review
[sl-app]: https://stronglifts.com/app/
[sl-timer]: https://support.stronglifts.com/article/39-timer
[sl-notif]: https://support.stronglifts.com/article/17-notifications
[sl-store]: https://apps.apple.com/us/app/stronglifts-5x5-workout/id488580022
[sl-restore]: https://support.stronglifts.com/article/100-restore-pro-subscription
[gv-sd]: https://screensdesign.com/showcase/personal-trainer-gravl
[gv-sensai]: https://www.sensai.fit/blog/gravl-app-review-2026
[gv-help]: https://help.gravl.ai/en/articles/10226237-gravl-muscle-fatigue-and-recovery
[ld-ggr]: https://www.garagegymreviews.com/ladder-app-review
[ld-bustle]: https://www.bustle.com/wellness/ladder-app-review
[ld-rev]: https://justuseapp.com/en/app/1502936453/ladder-strength-training-plans/reviews
[cal-kb]: https://feedback.caliberstrong.com/announcements/caliber-540-custom-keyboard-automatic-rest-timer-default-exercise-settings-sundaymonday-start-date-g
[hoober13]: https://www.uxmatters.com/mt/archives/2013/02/how-do-users-really-hold-mobile-devices.php
[hoober17]: https://www.uxmatters.com/mt/archives/2017/07/design-for-fingers-touch-and-people-part-3.php
[ixdf]: https://ixdf.org/literature/article/how-to-use-tappability-affordances
[jmir15]: https://humanfactors.jmir.org/2015/2/e15
[older19]: https://link.springer.com/chapter/10.1007/978-3-030-34032-2_32
[nng-step]: https://www.nngroup.com/articles/input-steppers/
[jcr23]: https://www.colorado.edu/business/news/2023/04/20/research-streaks-marketing-tech-barasch
[duo]: https://blog.duolingo.com/improving-the-streak/
[mazeas]: https://www.jmir.org/2022/1/e26779/
[leanplum]: https://www.fastcompany.com/90399157/people-really-really-hate-push-notifications
[ntrig]: https://developer.chrome.com/docs/web-platform/notification-triggers
[firt]: https://firt.dev/notes/pwa-ios/
[wakelock]: https://caniuse.com/mdn-api_wakelock
[statc]: https://gs.statcounter.com/os-market-share/mobile/india

**Source caveats.**
- Third-party or competitor sources: aitoolsbakery, SensAI, justuseapp, the Physique Collective affiliate page, screensdesign, and Hevy's comparison of Alpha.
- Fitbod help pages returned 403, so those facts come from search snippets.
- [older19] is cited from a search summary.
- [bc-reddit] is a Reddit mirror.


---

# D. Design direction: motion and visual system

FitAashiq v1, research track D. Status: recommendation, 2026-11-27.
Method: every contrast ratio here was computed with a WCAG 2.x relative-luminance script. Colour-blindness previews use the Machado 2009 matrices at full severity. Font facts were measured with fontTools on the real `npm pack` tarballs (features, axes, digit advances, woff2 bytes).

---

## 1. Pure-black OLED

| Pitfall | Cause | Fix |
|---|---|---|
| **Black smear** while scrolling | OLEDs "struggle a bit with transitions to and from near-black shades" ([RTINGS](https://www.rtings.com/tv/tests/motion/motion-blur-and-response-time)). It is worst when dark-grey shapes move over pixels that are switched off, and at low brightness ([9to5Google](https://9to5google.com/2017/10/23/pixel-2-xls-poled-black-smear/), [MacRumors](https://forums.macrumors.com/threads/massive-oled-smearing-with-enabled-dark-mode.2186228/)) | `#000` for the static canvas and chrome. Scrolling lists use **hairline dividers, not near-black filled cards**. Any card is at least `#131315` with a 1px hairline. No `#000`→grey gradients in scrolling content. Because everything is tokenised, a "Smooth scroll" setting can lift `--bg` to `#08080A`. |
| **Halation** of white on black, worse with astigmatism ([accessibilitychecker.org](https://www.accessibilitychecker.org/blog/dark-mode-accessibility/)) | 21:1 is more contrast than reading needs | Body text off-white `#EDEAE4` (17.5:1). `#FAF8F4` only for big numerals. Body weight ≥400, size ≥14px, line-height ≥1.45. Thin serifs only at ≥20px. |
| **No shadows** | Nothing is darker than black, so nothing can be cast | Depth comes from **luminance steps** (closer = lighter, as in [Material dark theme](https://m2.material.io/design/color/dark-theme)), **hairlines** (white at 8–14%), a 1px inner top highlight, a 72% black **scrim** instead of blur, and an accent **glow** only on hot elements. |
| Red vibrates on black | Chromostereopsis | Accent text ≥16px/600. Prefer accent fills with black text. |

**Neutral ramp.** Ratios are listed against `#000` / s1 `#0B0B0C` / s2 `#131315` / s3 `#1B1B1E` / s4 `#242428`.

| Token | Hex | Contrast | Use |
|---|---|---|---|
| gray-0 / 50 / 100 / 150 / 200 | `#000000` `#0B0B0C` `#131315` `#1B1B1E` `#242428` | n/a | canvas, surface-1…4 |
| gray-300 | `#34343A` | 1.70 | strong divider, disabled fill |
| gray-500 | `#6A6A72` | 3.92 / 3.46 (s2) / 3.21 (s3) | **input borders** (≥3:1, WCAG 1.4.11), disabled |
| gray-600 | `#8E8E97` | 6.47 / 6.06 / 5.71 / 5.29 / 4.76 | tertiary text (AA everywhere) |
| gray-700 | `#B4B4BB` | 10.19 … 7.50 | secondary text |
| gray-800 | `#D6D4D0` | 14.19 … 10.45 | icons |
| gray-900 | `#EDEAE4` | 17.49 / 16.39 / 15.46 / 14.31 / 12.88 | **primary text** (warm "letter paper") |
| gray-950 | `#FAF8F4` | 19.80 | display numerals |

The 8% white hairline renders as `#141414` on black, and the 14% one as `#242424`. Both are decorative. Real component boundaries use gray-500.

---

## 2. Accent colours

**Primary: Ishq `#FF3D6E`.** A red pushed slightly toward rose, sitting between *sindoor* (vermilion, lifelong commitment) and *gulaal* (Holi pink, abandon). It is the colour of a drawn heart. A plain red reads as "error", and pure `#FF0000` only reaches 5.25:1 on black. The rose shift reads as love and gets 6.14:1.

**Secondary: Sona `#FFB627`.** Marigold gold, as in *genda* garlands, *kesar* and wedding gold. It is **reserved for PRs, milestones and the focus ring**, so gold always means "earned". I chose it over deep saffron (*bhagwa*) to avoid political and religious readings. The story: Ishq (passion) + Sona (devotion's reward).

| Colour | vs #000 | s1 | s2 | s3 | s4 | black text on it | white text on it |
|---|---|---|---|---|---|---|---|
| ishq `#FF3D6E` | **6.14** | 5.76 | 5.43 | 5.03 | 4.52 | **6.14** | 3.42 ✗ |
| ishq-pressed `#E5305F` | 4.92 | n/a | 4.35 | 4.03 | n/a | 4.92 | 4.27 |
| ishq-soft `#FF7A9A` | 8.50 | n/a | 7.51 | 6.96 | n/a | 8.50 | 2.47 |
| sona `#FFB627` | **11.97** | 11.22 | 10.58 | 9.80 | 8.82 | **11.97** | 1.75 ✗ |
| sona-pressed `#E6A01A` | 9.41 | n/a | 8.31 | 7.70 | n/a | 9.41 | 2.23 |

`ishq-deep #9E1F42` (2.73) is decorative only. Off-white text on a 14% ishq tint (`#24090F`) is 15.60:1.

- **Text on accent is always `#000000`.** Ishq text works on every surface (≥4.5). Ishq and sona are only 1.95:1 apart, so they are never adjacent fills that carry different meanings.
- **Colour-blind check.** Under protanopia ishq becomes grey `#72716F` and sona yellow `#D1B900` (2.47:1 apart). Under deuteranopia they become `#A49969` and `#E3CB2F`. They separate by lightness, not reliably by hue. So: **no red-versus-green anywhere** (there is no green at all). Done = ✓ icon + word + fill. Error = ⚠ + text. PR = ★ + "PR". The heat ramp (§7c) is a single hue with monotonic lightness.

---

## 3. Typography

All three faces are **SIL OFL 1.1**. I verified this with `npm view … license`, the `LICENSE` file inside each tarball, and a check that **no face declares a Reserved Font Name**, which makes subsetting and instancing legal without renaming. Hinglish is Latin script, so the Latin subset is enough.

| Role | Face | Package (verified) | tnum | Latin woff2 |
|---|---|---|---|---|
| Display (numbers, headings) | **Bricolage Grotesque**: ink traps and quirky details at large optical size, "a bit crazy" yet premium | `@fontsource-variable/bricolage-grotesque@5.3.0`, family `'Bricolage Grotesque Variable'` | **Yes**. Tabular digit = 0.58em at opsz 96/wght 800 | `opsz.css` (opsz 12–96, wght 200–800) **75.1 KB**. Instance at opsz=96, wght 500–800 **33.1 KB** |
| UI / body | **Geist**: crisp grotesque, large x-height | `@fontsource-variable/geist@5.3.0`, family `'Geist Variable'` | **Yes** (0.60em) | `wght.css` **28.7 KB**. Instance at wght 400–700 **18.2 KB** |
| Love-letter lines | **Instrument Serif Italic** | `@fontsource/instrument-serif@5.3.0`, import `latin-400-italic.css` | No. Never set numbers in it | **21.6 KB** |

Total: **126 KB stock, 73 KB optimised**. Preload Geist only. The other two use `font-display: swap` with a metric-matched fallback (`size-adjust`, `ascent-override`).

**Measured gotchas:**
- The fontsource `wght.css` file for Bricolage is pinned at **opsz 14** (its advances match opsz 14, not 96), so it loses the display character. Use `opsz.css`, or commit a one-off fontTools instance at opsz=96 to `src/assets/fonts/` with `OFL.txt` and an entry in `CREDITS.md`.
- Popular gym faces **lack tnum**: Big Shoulders, Teko, Oswald and Anton have no tnum feature and proportional digits. If one of those is ever chosen, set numbers in Geist `tabular-nums`, or wrap each digit in a fixed-width `inline-block`.

Always apply `font-variant-numeric: tabular-nums lining-nums` to numerals. Fit check: "102.5" at 96px Bricolage ≈ 4×0.58×96 + 0.246×96 = **246px**, which fits a 360px phone's 328px content width. Use `Intl.NumberFormat('en-IN')` for Indian grouping ("1,24,500", verified).

**Mobile scale** (root 16px; about 1.25 ratio for UI and 1.33 for display, on a 4px grid):

| Token | px | Line-height | Tracking | Weight · face | Use |
|---|---|---|---|---|---|
| `--fs-label` | 12 | 16 | +0.06em CAPS | 600 Geist | units, tags |
| `--fs-sm` | 14 | 20 | +0.005em | 400–500 Geist | meta |
| `--fs-md` | 16 | 24 | 0 | 400 Geist | body, inputs (no iOS zoom) |
| `--fs-lg` | 18 | 26 | −0.005em | 500 Geist | exercise names |
| `--fs-xl` | 20 | 28 | −0.01em | 600 Geist | section heads |
| `--fs-d1` | 24 | 28 | −0.01em | 700 Bricolage | card heroes |
| `--fs-d2` | 32 | 36 | −0.015em | 800 Bricolage | screen titles |
| `--fs-d3` | 40 | 44 | −0.02em | 800 Bricolage | onboarding |
| `--fs-d4` | 56 | 1.0 | −0.025em | 800 Bricolage | weight/rep entry |
| `--fs-d5` | 72 | 1.0 | −0.03em | 800 Bricolage | rest timer |
| `--fs-d6` | clamp(72, 24vw, 112) | 0.92 | −0.035em | 800 Bricolage | PR number |
| `--fs-love` | 22 (28 at hero) | 1.25 | 0 | 400i Instrument | love-letter copy |

---

## 4. Space, radius, lines, layers, touch

- **Space (4px base):** 2, 4, 8, 12, 16, 20, 24, 32, 40, 48, 64, 80. Gutter and card padding 16px.
- **Radius (tight, industrial):** 6 chip, 10 input/button, 14 card, 22 sheet, 999 pill.
- **Lines:** 1px hair (8%), soft (14%), strong `#34343A`, input `#6A6A72`. Focus ring is 2px sona with a 2px black offset, so it stays visible on ishq buttons.
- **Z-index:** base 0, raised 10, sticky 100, nav 200, FAB 300, scrim 400, sheet 500, toast 600, celebration 700.
- **Touch:** WCAG 2.2 sets 24px as AA and 44px as AAA ([2.5.8](https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html)). We use **44px minimum, 48px default, 56px for gym actions** (set done, steppers, start), with ≥8px gaps and primary actions in the bottom 40% of the screen. Hands are sweaty and one-handed.

---

## 5. Motion system

| Token | Value | Use |
|---|---|---|
| `--dur-instant` / `quick` / `base` / `moderate` | 90 / 140 / 220 / 320ms | press · toggles and exits · enters · sheets and pages |
| `--dur-spring` / `pop` / `epic` | 480 / 565 / 1800ms | soft spring · pop spring · PR total |
| `--ease-standard` | `cubic-bezier(0.2, 0, 0, 1)` | default |
| `--ease-out` | `cubic-bezier(0.16, 1, 0.3, 1)` | enters |
| `--ease-in` | `cubic-bezier(0.4, 0, 1, 1)` | exits |
| `--ease-in-out` | `cubic-bezier(0.65, 0, 0.35, 1)` | demos |
| `--ease-emphasized` | `cubic-bezier(0.05, 0.7, 0.1, 1)` | sheet rise, plan reveal |
| `--ease-spring-soft` | `linear()`, ζ=0.72, 3.8% overshoot, settles at 480ms | cards, odometer digits |
| `--ease-spring-pop` | `linear()`, ζ=0.55, 12.6% overshoot, settles at 565ms | check, PR number, chips |

I generated both springs from a damped-oscillator equation sampled at 25 points (values in §10). `linear()` is supported in Chrome 113, Firefox 112 and Safari 17.2 (Baseline since December 2023, [web-features](https://web-platform-dx.github.io/web-features-explorer/features/linear-easing/), [Chrome](https://developer.chrome.com/docs/css-ui/css-linear-easing-function)). Declare a bezier fallback first, then override it in `@supports`. **WAAPI throws `TypeError` on an invalid easing**, so JS should read the easing from the token via `getComputedStyle`.

**Choreography principles**
1. **Cause → effect:** motion starts at the finger.
2. **One hero per moment.** Everything else fades or moves ≤8px.
3. **Timing:** feedback <100ms, enters 220–320ms, exits about 30% faster.
4. **Stagger:** 40ms per item, capped at 6 items.
5. **Compositor only:** `transform` and `opacity`. Never animate shadow, filter, backdrop-filter or SVG blur. Fake glows with a gradient layer whose opacity changes.
6. **Interruptible:** a tap skips a celebration (`finish()`), and logging is never blocked.
7. **Brand rhythm "lub-dub":** two pulses 120ms apart (1 → 1.12 → 1 → 1.06 → 1), used for PR, streak and plan ready.
8. **Lite tier:** when `hardwareConcurrency ≤ 4` or `deviceMemory ≤ 2`, halve particles, drop blooms and cap DPR at 1.5.

**Rest-timer ring.** One SVG circle (r=88, stroke 10), drained through `stroke-dashoffset` by one WAAPI animation per rest. Pause uses `pause()`; ±15s uses `updateTiming()` plus a `currentTime` re-sync.
- **The truth is an `endAt` timestamp**, never the animation. Digits re-render each second from `endAt − now`, and everything re-syncs on `visibilitychange`.
- **Last 5s:** digits pulse to 1.04 each second and the stroke crossfades from ishq to sona.
- **At zero:** haptic and chime. Screen readers hear 30s, 10s and "time's up" via `role="status"`, not every tick.
- **Wake lock:** offer Screen Wake Lock during workouts (Chrome Android 84+, iOS Safari 18.4+, [web-features](https://web-platform-dx.github.io/web-features-explorer/features/screen-wake-lock/)). A black UI makes it cheap on OLED.

**Number roll-ups.** For the PR and steppers, an odometer: each digit is a 0–9 column moved with `translateY` on spring-soft and masked with `mask-image`. For totals, a rAF count-up over 800ms. The animating node is `aria-hidden`, and a hidden span carries the final value.

**Page transitions.** Same-document View Transitions work in **Chrome/Android 111+, Safari/iOS 18+ and Firefox 144+** ([web-features](https://web-platform-dx.github.io/web-features-explorer/features/view-transitions/)). Cross-document transitions are Chrome 126+ and Safari 18.2+, with no Firefox ([ref](https://web-platform-dx.github.io/web-features-explorer/features/cross-document-view-transitions/)). This is an SPA, so use the same-document kind. The installed `react@19.3.1` exports `ViewTransition` and `addTransitionType` (checked in `node_modules`; react.dev still labels the docs Canary, [ref](https://react.dev/reference/react/ViewTransition)).
- Forward: 24px slide plus fade, 320ms. Back: the reverse.
- Tabs: 160ms crossfade.
- Card → detail: one shared `view-transition-name`. Name few elements, since each is a separate snapshot layer.
- Unsupported browsers navigate instantly.

**Reduced motion.** Triggered by `prefers-reduced-motion` or an in-app "Motion: Full / Kam drama" setting, which writes `data-motion` on `<html>`.
- **Keep:** fades ≤150ms, colour and fill changes, focus rings, progress, the rest-ring drain (it carries information and is slow and linear), haptics and sound.
- **Remove:** particles, blooms, springs and scale pops (they become fades), slides and morphs (crossfades), odometers (jump to the final value), all loops (static flame), and demo autoplay (show start and end poses plus Play). Any loop longer than 5s gets a pause control anyway (WCAG 2.2.2).

---

## 6. Haptics and sound

| Platform | Vibration API |
|---|---|
| Chrome Android and Chromium browsers (Samsung Internet, Opera) | **Yes.** Needs **sticky user activation** (Chrome 60+) and is blocked in cross-origin iframes ([W3C report](https://w3c.github.io/vibration/reports/implementation.html), [caniuse](https://caniuse.com/mdn-api_navigator_vibrate)). After the first tap, calls from timers work while the page is visible. |
| Firefox Android | Exposed, but disabled (`dom.vibrator.enabled=false`). Desktop removed it in v129. |
| Safari iOS | **Never shipped.** WebKit position: oppose. |

**The iOS switch trick.** `<input type="checkbox" switch>` arrived in Safari 17.4 ([WebKit](https://webkit.org/blog/15054/an-html-switch-control/)). Safari 18's notes say *"Added haptic feedback for `<input type=checkbox switch>` on iOS"* ([Apple](https://developer.apple.com/documentation/safari-release-notes/safari-18-release-notes)). Libraries fired it from script with `label.click()`. WebKit [bug 285120](https://bugs.webkit.org/show_bug.cgi?id=285120), "require user activation", was fixed in January 2025. Third-party sources report that **scripted toggles stopped producing haptics in iOS 26.5, while real taps on a real switch (or a label overlay that forwards a trusted click) still work** ([ios-haptics 3.1.1](https://unpkg.com/ios-haptics@3.1.1/README.md), [3.3.0 now overlays a label](https://unpkg.com/ios-haptics@3.3.0/README.md), [tester](https://rapidtoolset.com/en/tool/ios-haptics-tester)). Apple's notes do not confirm this.

So on iOS the most we get is **one fixed tick on a real tap**: no patterns, and nothing for async events such as timer end. **Make "set done" an actual `<input type="checkbox" switch>`**, restyled and wrapped in a 56px `<label>`. Semantically it *is* a done/undone toggle, and iOS adds the tick for free.

**Android patterns** (ms, ≥12ms because cheap ERM motors are slow; haptics on by default with a toggle):

| Event | Pattern |
|---|---|
| stepper | `10` |
| set done | `18` |
| invalid | `[20,40,20]` |
| PR lub-dub | `[24,90,40]`, then `14` at +1s |
| streak kept | `[15,60,15]` |
| rest over | `[200,100,200,100,350]` |

**Sound.** Yes, but **synthesised with Web Audio** (no files, no licences, about 1 KB), user-controlled and **off by default**. The first rest timer asks "Timer khatam pe ghanti bajaun?". The `AudioContext` is created and resumed inside a tap.
- Rest end: 3×660Hz blips + 990Hz.
- PR: C6–E6–G6 arpeggio.
- Set done: a 30ms tick.
- Peak gain 0.15.

iOS Web Audio defaults to the "ambient" session and **obeys the silent switch** ([WebKit 237322](https://lists.webkit.org/pipermail/webkit-unassigned/2024-September/1186593.html), [MDN](https://developer.mozilla.org/en-US/docs/Web/API/AudioSession/type)). That is polite in a gym, so keep it.

---

## 7. Signature moments

### (a) PR celebration ("Naya PR, naya pyaar")
A non-modal overlay at z 700. A tap skips to the end state, and the rest timer keeps running.

| t (ms) | Event |
|---|---|
| 0 | PR detected on save. Haptic `[24,90,40]` (iOS: the switch tick). The row gets a sona outline. |
| 0–140 | Scrim fades to 72%. |
| 100–300 | "NAYA PR" label (12px caps, sona) rises 12px and fades in. |
| 140–705 | Number (`--fs-d6`) scales 0.6 → 1 on spring-pop. |
| 180–880 | **Bloom:** a sona radial gradient scales 0.2 → 1.6 while opacity goes 0.9 → 0. A single flash, so it stays inside WCAG 2.3.1. |
| 200–1600 | **Canvas burst:** 64 particles (28 in lite tier). Hearts (Path2D) and spark streaks; colours ishq 40%, sona 35%, sona-soft 15%, off-white 10%. Speed 300–900px/s radial, biased upward. Gravity 1400px/s², drag 0.92/frame, spin ±360°/s, life 900–1400ms, fading over the final 30%. Pre-render sprites to an offscreen canvas and `drawImage` them. The loop stops when the last particle dies. |
| 420–1000 | Odometer rolls from the old PR to the new. |
| 1000 | "+2.5 kg" chip pops. Haptic `14`, plus the arpeggio if sound is on. |
| 1200–1420 | Instrument Serif line rises 8px: *"102.5 kg… itna pyaar pehle kabhi nahi diya."* |
| 1800 | "Share" and "Aage badho" become active. |

Reduced motion: a 150ms crossfade to the final frame. Haptic and sound remain.

### (b) Set complete
1. Press: scale 0.94 (90ms).
2. Release: an ishq circle **scales out from the touch point** inside an `overflow:hidden` button (220ms, ease-out, transform only).
3. Check stroke draws at +120ms (180ms) and pops.
4. Row tint goes to 10% and settles at 6%. The set number becomes ✓ plus "Done" for screen readers.
5. Haptic `18`.
6. Header mini-map pulses the affected regions.
7. Rest sheet rises (320ms, emphasized).
8. 5s undo. The next row gets one focus pulse.

### (c) Muscle-map lighting
Weekly load per region = Σ(hard sets × `targets` weight). r = load ÷ the engine's weekly target for that region.

| Step | r | Fill | vs black (vs previous step) |
|---|---|---|---|
| heat-0 | 0 | `#1B1B1E` | 1.22 |
| heat-1 | <0.25 | `#49282F` | 1.63 (1.33) |
| heat-2 | <0.5 | `#74313E` | 2.25 (1.38) |
| heat-3 | <0.75 | `#A2374E` | 3.19 (1.42) |
| heat-4 | <1 | `#D23C5F` | 4.55 (1.43) |
| heat-5 | ≥1 "pura pyaar" | `#FF3D6E` | 6.14 (1.35) |

The steps are interpolated in OKLab, and lightness stays monotonic under protan and deutan simulation.
- Load above the upper bound stays at heat-5 with a "!" badge. A region PR adds a sona ★.
- **On log:** `fill` transitions to the new step (600ms ease-out), and a duplicate 6px stroke fades 0 → 0.8 → 0 over 500ms as a fake glow.
- **Legend:** Untouched / Thoda / Aadha / Kaafi / Almost / Pura pyaar.

### (d) Plan reveal
The engine is instant, so this is ≤2.4s of skippable theatre.
1. 0–900ms: a serif line, "Tumhari mehbooba ka schedule ban raha hai…", with a lub-dub heart.
2. 900ms: day cards rise 16px with a 60ms stagger.
3. 1100–1900ms: each card's mini-map fills.
4. 1300–2100ms: the "Weekly sets 0 → 96" odometer rolls.
5. 2200ms: "Why this plan?" does one lub-dub. Haptic `[15,60,15]`.

### (e) Streak flame-heart ("Dil ki lau")
The streak counts weekly sessions kept, so rest days never break it. The shape is a heart silhouette holding three flame paths that loop `scaleY`/`skewX` at 1.7s, 2.3s and 2.9s, so the loop never visibly repeats.
- **Weeks 1–2:** ishq-deep ember.
- **3–5:** ishq flame.
- **6–11:** adds a sona core.
- **12+:** sona core plus a spark about every 4s.

A missed week dims it to a grey smoking ember ("Bewafai? Chalo, maaf kiya."), never shaming. The comeback re-ignites it with a pop and a bloom. Loops pause off-screen (IntersectionObserver) or when the page is hidden. Under reduced motion the flame is static.

---

## 8. SVG muscle map

**Stylised anatomical, not low-poly.** Smooth Bézier bellies separated by **2–3px negative-space grooves**. On OLED the grooves are true black and read as sculpted depth. Low-poly reads as "gaming", needs a path per facet, and turns to mush at small sizes. The silhouette uses surface-2, with no outlines.

- **Geometry:** front and back views, `viewBox="0 0 200 440"`. Draw **one half** and mirror it with `<use transform="scale(-1,1)">`. Abs and lower back are centred paths.
- **Path count:** about 13 front half-regions (three chest bands, front and side delts, biceps, brachialis, forearm, obliques, quads, adductors, calf sliver, upper trap) and about 15 back (traps, rear and side delts, lats, upper and lower back, both triceps, forearm, glute max and med, hamstring upper (hip) and lower (knee) bands, calves, adductors). Plus 2 silhouettes, about 30 unique paths in total. The hamstring hip/knee split is functional, and the tooltip says so.
- **Budget:** about 30 × 250 B + 1.6 KB silhouettes + markup ≈ **10 KB raw, ~3.5 KB brotli**. SVGO `floatPrecision: 1`, relative commands. Inline it as a React component, with `data-region`/`data-step` mapping to `fill: var(--heat-n)`. Also a 48px mini-map that merges regions into 6 groups.
- **Accessibility:** `role="img"` with `<title>` and `aria-describedby` pointing to a generated summary ("chest 8 of 12 sets…"). A **List** toggle shows the same data as rows. Invisible enlarged hit paths (`stroke-width:16; pointer-events:stroke`) open a detail sheet. Step words and numbers always accompany the colour.

---

## 9. Original exercise demos (about 150 exercises from about 31 patterns)

**One parametric 2D rig, per-pattern keyframes, per-exercise parameters.** Nothing is hand-animated.
- **Rig:** pelvis root, lumbar, thorax, head, and on each side the upper arm, forearm, hand, thigh, shin and foot: 15 SVG `<line stroke-linecap="round">` capsules updated in a single rAF.
- **Pattern data** (`PatternId`): `view` (side by default; front for laterals, abduction/adduction, side bends, shrugs, flys), `props`, two to four key poses as joint angles, and **constraints** such as `fix: ['footL','footR']` (squat) or the hands on the bar (pull-up). Constraints are solved per frame with **analytic two-bone IK**, so feet don't slide and bar paths stay true.
- **Exercise parameters** (~100 B each): implement, incline°, grip, stance, `rom`, `tempo` (default 2-0-1-0).
- **Props:** plate circle, dumbbell capsule, cable hairline to an anchor, band wave, bench and machine rectangles.
- **Style:** pictogram discipline in the spirit of [Otl Aicher](https://en.wikipedia.org/wiki/Otl_Aicher)'s modular 1972 grid (the principle, not his drawings). Circle head, no face, gender-neutral. Strokes in a 200-unit box: torso 22, thigh 14, shin and upper arm 11, forearm 9.
  - **Near limbs** are off-white at 90%. **Far limbs** are gray-600, which gives depth without shadows.
  - **Working segments glow ishq**, mapped from `targets`.
  - A hairline floor, and a tempo bar ("2 sec neeche, 1 sec upar").
- **Runtime:** one demo animates at a time. Thumbnails are static mid-poses. Animation pauses off-screen. Reduced motion shows start and end poses side by side.
- **Tests:** joint limits, fixed points that don't drift, bar-path tolerance.
- **Cost:** about 12 KB of rig JS plus about 3 KB of data.

---

## 10. Tokens (`src/styles/tokens.css`)

```css
:root {
  color-scheme: dark;

  /* Neutrals */
  --gray-0: #000000; --gray-50: #0B0B0C; --gray-100: #131315; --gray-150: #1B1B1E;
  --gray-200: #242428; --gray-300: #34343A; --gray-400: #4C4C54; --gray-500: #6A6A72;
  --gray-600: #8E8E97; --gray-700: #B4B4BB; --gray-800: #D6D4D0; --gray-900: #EDEAE4;
  --gray-950: #FAF8F4;

  /* Accents: Ishq (passion) + Sona (earned) */
  --ishq-300: #FF7A9A; --ishq-500: #FF3D6E; --ishq-600: #E5305F; --ishq-800: #9E1F42;
  --sona-300: #FFD27A; --sona-500: #FFB627; --sona-600: #E6A01A; --sona-800: #8A5A00;

  /* Semantic colour */
  --bg: var(--gray-0);
  --surface-1: var(--gray-50);  --surface-2: var(--gray-100);
  --surface-3: var(--gray-150); --surface-4: var(--gray-200);
  --text-1: var(--gray-900); --text-display: var(--gray-950);
  --text-2: var(--gray-700); --text-3: var(--gray-600); --text-disabled: var(--gray-500);
  --text-on-accent: #000000;
  --accent: var(--ishq-500); --accent-pressed: var(--ishq-600); --accent-soft: var(--ishq-300);
  --accent-tint: rgb(255 61 110 / 0.14); --accent-glow: rgb(255 61 110 / 0.45);
  --gold: var(--sona-500); --gold-pressed: var(--sona-600);
  --gold-tint: rgb(255 182 39 / 0.14); --gold-glow: rgb(255 182 39 / 0.5);
  --focus-ring: var(--sona-500);
  --scrim: rgb(0 0 0 / 0.72);
  --heat-0: #1B1B1E; --heat-1: #49282F; --heat-2: #74313E;
  --heat-3: #A2374E; --heat-4: #D23C5F; --heat-5: #FF3D6E;

  /* Lines & depth */
  --line-hair: rgb(255 255 255 / 0.08);
  --line-soft: rgb(255 255 255 / 0.14);
  --line-strong: var(--gray-300);
  --line-input: var(--gray-500);
  --border-hair: 1px solid var(--line-hair);
  --highlight-top: inset 0 1px 0 rgb(255 255 255 / 0.06);
  --focus-width: 2px; --focus-offset: 2px;

  /* Type */
  --font-display: 'Bricolage Grotesque Variable', 'Bricolage Grotesque', system-ui, sans-serif;
  --font-ui: 'Geist Variable', 'Geist', system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif;
  --font-love: 'Instrument Serif', Georgia, 'Times New Roman', serif;
  --fs-label: 0.75rem;  --lh-label: 1rem;    --ls-label: 0.06em;
  --fs-sm: 0.875rem;    --lh-sm: 1.25rem;    --ls-sm: 0.005em;
  --fs-md: 1rem;        --lh-md: 1.5rem;
  --fs-lg: 1.125rem;    --lh-lg: 1.625rem;   --ls-lg: -0.005em;
  --fs-xl: 1.25rem;     --lh-xl: 1.75rem;    --ls-xl: -0.01em;
  --fs-d1: 1.5rem;      --lh-d1: 1.75rem;    --ls-d1: -0.01em;
  --fs-d2: 2rem;        --lh-d2: 2.25rem;    --ls-d2: -0.015em;
  --fs-d3: 2.5rem;      --lh-d3: 2.75rem;    --ls-d3: -0.02em;
  --fs-d4: 3.5rem;      --lh-d4: 1;          --ls-d4: -0.025em;
  --fs-d5: 4.5rem;      --lh-d5: 1;          --ls-d5: -0.03em;
  --fs-d6: clamp(4.5rem, 24vw, 7rem); --lh-d6: 0.92; --ls-d6: -0.035em;
  --fs-love: 1.375rem;  --lh-love: 1.25;
  --fw-regular: 400; --fw-medium: 500; --fw-semibold: 600; --fw-bold: 700; --fw-black: 800;
  --num: tabular-nums lining-nums; /* font-variant-numeric: var(--num) */

  /* Space (4px base) */
  --space-0-5: 2px; --space-1: 4px; --space-2: 8px; --space-3: 12px; --space-4: 16px;
  --space-5: 20px; --space-6: 24px; --space-8: 32px; --space-10: 40px; --space-12: 48px;
  --space-16: 64px; --space-20: 80px;
  --gutter: var(--space-4);

  /* Radius */
  --radius-xs: 6px; --radius-sm: 10px; --radius-md: 14px; --radius-lg: 22px; --radius-pill: 999px;

  /* Touch */
  --tap-min: 44px; --tap: 48px; --tap-primary: 56px; --tap-gap: 8px;

  /* Motion */
  --dur-instant: 90ms; --dur-quick: 140ms; --dur-base: 220ms; --dur-moderate: 320ms;
  --dur-spring: 480ms; --dur-pop: 565ms; --dur-epic: 1800ms;
  --stagger: 40ms; --stagger-max: 6;
  --ease-standard: cubic-bezier(0.2, 0, 0, 1);
  --ease-out: cubic-bezier(0.16, 1, 0.3, 1);
  --ease-in: cubic-bezier(0.4, 0, 1, 1);
  --ease-in-out: cubic-bezier(0.65, 0, 0.35, 1);
  --ease-emphasized: cubic-bezier(0.05, 0.7, 0.1, 1);
  --ease-spring-soft: cubic-bezier(0.16, 1, 0.3, 1);     /* fallback */
  --ease-spring-pop: cubic-bezier(0.34, 1.56, 0.64, 1);  /* fallback */
  --motion-distance: 1; /* multiply translate distances; 0 under reduced motion */

  /* Z layers */
  --z-base: 0; --z-raised: 10; --z-sticky: 100; --z-nav: 200; --z-fab: 300;
  --z-scrim: 400; --z-sheet: 500; --z-toast: 600; --z-celebration: 700;
}

@supports (transition-timing-function: linear(0, 1)) {
  :root {
    --ease-spring-soft: linear(0, 0.054, 0.181, 0.338, 0.498, 0.644, 0.766, 0.862, 0.933,
      0.982, 1.013, 1.03, 1.037, 1.038, 1.035, 1.029, 1.023, 1.017, 1.012, 1.007, 1.004,
      1.002, 1, 0.999, 1);
    --ease-spring-pop: linear(0, 0.092, 0.301, 0.545, 0.767, 0.939, 1.052, 1.11, 1.126,
      1.114, 1.088, 1.057, 1.029, 1.008, 0.993, 0.986, 0.984, 0.986, 0.989, 0.993, 0.996,
      0.999, 1.001, 1.002, 1);
  }
}

@media (prefers-reduced-motion: reduce) {
  :root:not([data-motion="full"]) {
    --dur-base: 150ms; --dur-moderate: 150ms; --dur-spring: 150ms; --dur-pop: 150ms; --dur-epic: 150ms;
    --ease-spring-soft: linear; --ease-spring-pop: linear; --motion-distance: 0; --stagger: 0ms;
  }
}
:root[data-motion="reduced"] {
  --dur-base: 150ms; --dur-moderate: 150ms; --dur-spring: 150ms; --dur-pop: 150ms; --dur-epic: 150ms;
  --ease-spring-soft: linear; --ease-spring-pop: linear; --motion-distance: 0; --stagger: 0ms;
}

html { background: var(--bg); color: var(--text-1); font-family: var(--font-ui); }
```

---

## 11. Reference products

1. **Nothing OS:** monochrome plus one red and a character face (dot matrix). Over time they pulled the dot font back to accents for legibility ([9to5Google](https://9to5google.com/2022/07/15/nothing-os/), [Android Authority](https://androidauthority.com/nothing-os-3-hands-on-3488739)). *Borrow:* one-accent discipline, and a character face for display only.
2. **Whoop:** a black canvas and one giant numeral per screen ([whoop.com](https://www.whoop.com)). *Borrow:* the numeric hierarchy. *Avoid:* red/yellow/green recovery coding, which fails colour-blind users.
3. **Apple Fitness:** a closing ring as the payoff ([HIG: Activity rings](https://developer.apple.com/design/human-interface-guidelines/activity-rings)). *Borrow:* the ring payoff for the rest timer. *Don't imitate* the three-ring motif.
4. **Teenage Engineering:** industrial grid, tiny caps labels, one hot accent, sound as an instrument ([teenage.engineering](https://teenage.engineering)). *Borrow:* `--fs-label` caps and the synthesised sound palette.
5. **Duolingo:** escalating streak celebrations; "timing is everything" ([blog](https://blog.duolingo.com/streak-milestone-design-animation)). *Borrow:* the milestone ladder and a share card. *Avoid:* guilt mechanics.
6. **Linear:** dark elevation built from surface steps and hairlines, with themes generated from base, accent and contrast ([blog](https://linear.app/now/how-we-redesigned-the-linear-ui)). *Borrow:* the surface ramp and a future high-contrast theme from the same tokens.

**Open risks:**
- Test smear on a low-end Samsung A-series at 20% brightness.
- Confirm the iOS switch tick survives our restyling on iOS 26.x hardware.
- Bricolage is trending. Swapping the display face is a one-token change.


---

# E. Copy bank: voice, tone and rules

Data: `docs/research/copy.draft.ts` has 355 lines across all 34 moments. 91 are savage (25.6%). It validates against `SCHEMA.md` and type-checks under `tsc --strict`.

## 1. Who FitAashiq is

FitAashiq is the **filmi best friend in your love story with iron**. You are the aashiq, the gym is the mehbooba, and the app is cupid, narrator and the friend who sees through every bahaana.

- **Devoted, not desperate.** Consistency is true love, skipping is bewafai, rest is part of the relationship.
- **Always on your side.** Roasts the excuse, never the person. Teases like a friend who would also bring you soup.
- **Dramatic about objects.** The barbell sulks, the squat rack files an FIR, the bench plays sad songs. Nobody real is ever possessive.
- **Spoken Hinglish.** A 22-year-old's WhatsApp voice note, not a translated push notification.

## 2. Playful vs Savage

| | Playful (default) | Savage (opt-in) |
|---|---|---|
| Feel | Warm wink, pun, light filmi | Sharper sarcasm, breakup drama |
| Target | The moment, the love story | The excuse and the habit (reels, snooze, "Monday se") |
| Examples | "Sabar ka phal heavy hota hai." / "Rajai se breakup mushkil hai. Bas ek ghante ka break lo." | "Suitcase uth gaya, dumbbell nahi uthega?" / "Squat rack ne tumhara number 'Bewafa' naam se save kiya hai." |
| Limit | Never sarcastic about effort | Never about body, worth or identity. Never guilts real rest. |

`onboarding_injury`, `deload`, `excuse_sick` and `excuse_injured` are kind by design and have no savage lines. Every other moment has at least one.

## 3. Do / Don't

| Do | Don't |
|---|---|
| Roast the excuse: "Sofa ne phir propose kar diya? Mana karo. 15 min." | Insult the person: aalsi, kamzor, nalla, "pagal hai kya" |
| Give the drama to objects: "Bench ne 'Channa Mereya' repeat pe laga diya hai." | Make anyone possessive or jealous: "jaane nahi dunga", "kisi aur gym ke chakkar mein?" |
| Offer a compromise after the roast: "15 min ki chhoti si date chalegi?" | Push through sickness or pain: "Bukhaar hai toh kya, aao" |
| Use a 2-4 word film or song nod as a pun: "Mere paas PR hai." | Quote whole dialogues or lyrics |
| Stay neutral on body data: "Number sirf data hai, report card nahi." | Celebrate or mourn a weight change |
| Use "tum" with imperatives | Use "bhai/bro/hero" (gendered) or "tu" (rough) |
| Use references that age well: rajai, EMI, relatives, TV-serial leaps | Use three-month memes or name brands and celebrities |

## 4. Gender-neutral Hinglish

Hindi verbs agree with their subject, so no verb in a line may agree with the user.

1. **Object as subject.** "Barbell ne yaad kiya", not "tum yaad aaye".
2. **Imperatives.** "Chalo", "utho", "Jaldi theek ho jao".
3. **Ergative perfective**, where the verb agrees with the object: "Mohabbat nibhayi", "Reels pe workout bahut dekh liya".
4. **Nouns over verbs.** "Thakaan?", not "Thak gaye?". "Aaj bhi haazir?", not "Aaj bhi aaye?".
5. **Other neutral forms:** invariant or English predicates ("Ready ho?", "Set done"), infinitives ("Ab bas nibhana hai"), conditionals with "ho" ("Bimaar ho toh..."), and impersonal phrases ("Ho gaya", "Der aaye durust aaye").

**Traps with "tum":** future (-oge/-ogi), continuous (rahe/rahi ho), habitual (karte/karti ho), sakte/sakti, and past intransitive (aaye/aayi, gaye/gayi, thake/thaki).

**`{g:masc|fem}`** appears in only 3 lines (0.8%), e.g. "Aaj toh {g:chha gaye|chha gayi}!". Every moment still has at least 6 lines a sex-unspecified user can see, and at least 10 in the big moments.

## 5. Banned topics

- **Body and appearance:** weight, size, height, skin, hair or looks, as insults or as compliments ("chicken legs", "summer body", "six-pack").
- **Body-weight judgement:** no good or bad numbers, no weight-loss framing, no food guilt, no promoting fad diets (mocking them is fine).
- **Toxic love:** possessive, controlling, stalker-ish, "last seen" checking, or jealousy guilt-trips.
- **Sexual innuendo:** includes the brief's own "quickie" (sexual in English, replaced with "chhoti si date") and "stamina" (sexual-wellness ad baggage in India).
- **Identity:** religion, caste, region, language, gender, class ("chhapri", "gawar"), age ("uncle/aunty").
- **Mental health:** no jokes, and no "gym is my therapy". "Mann bhaari hai?" gets a gentle walk.
- **Rest:** never discourage it when sick, injured or exhausted.
- **Substances:** no alcohol, smoking or drugs, because the audience starts at 16. Party excuses are about shaadi, sangeet and late nights.
- **Also out:** violence, politics, real people, digs at other brands.

The validator enforces 282 banned words and phrases (whole-word match). Port the list into the repo's tests.

## 6. Review checklist (every new line)

1. **Worst-week test:** would it sting someone who is sick, injured, grieving or struggling with body image?
2. **Target test:** does it hit the excuse, a habit or an object? Never the person.
3. **Gender test:** read it aloud as a woman and as a man. Does any verb change?
4. **Creep test:** would it sound controlling from a real partner?
5. **Snigger test:** how would a 17-year-old's group chat read it? Any double meaning?
6. **Kind moments:** zero sarcasm, and rest and doctors are explicitly endorsed.
7. **Length:** aim for 70 characters or less. The hard cap is 110 after token expansion. One idea, at most two sentences.
8. **Tokens:** used only in allowed moments, and the line still reads fine with "Aashiq" as the name and a 24-character exercise name.
9. **Spoken test:** would a 22-year-old actually say this? No shuddh Hindi, no translated English.
10. **Fresh test:** not a near-repeat of another line in the same moment. Then run the validator.

## 7. Rotation

- **Shuffle-bag per user per moment.** First filter the pool: drop savage lines if savage mode is off, `{g:}` lines if sex is unspecified, and `{exercise}` lines if the name is over 24 characters. Draw without replacement.
- **No repeat within the last `min(8, pool - 2)` shows,** including across reshuffles. Store the last 10 ids per moment.
- **Savage mode on:** keep two bags and pick savage with probability 0.5. A single mixed bag would show only about 25% savage lines.
- **Gating:**
  - `comeback_short` covers 2-6 days away and `comeback_long` covers 7 or more. Never show `{days}` below 2.
  - `{streak}` lines use "Week {streak}" or "{streak}-week", so a streak of 1 still reads correctly.
  - Show a `{name}` line at most once in every 3 shows.
- **Push notifications:**
  - At most one copy push a day, and the same moment at most once in 48 hours.
  - **No savage lines in re-engagement pushes to users away 14 or more days.** Savage stays in-app, where the user opted in.
- **PR overlay:** prefer lines of 45 characters or less.

## 8. UI microcopy (clarity beats wit on buttons)

| Place | Copy |
|---|---|
| Onboarding CTA | **Chalo, shuru karein** (secondary: "Baad mein") |
| Injury question | "Koi dard ya chot?" with **Haan, hai** / **Nahi, sab theek** (avoid "batata/batati hoon", which is gendered) |
| Plan ready | **Pehla workout shuru karo** / "Plan dekho" |
| Start workout | **Workout shuru karo** |
| Log a set | **Set done** |
| Rest timer | **+30 sec** / **Rest skip karo** |
| Finish workout | **Workout poora karo**, then a sheet: "Aaj ki date poori? Saare sets save ho jayenge." with **Haan, finish karo** / **Abhi nahi** |
| Discard workout | "Workout discard karein? Aaj ke sets delete ho jayenge." with **Haan, discard** / **Rehne do** |
| Skip today | **Aaj skip**, then a sheet "Kya hua? Sach-sach batana." with Thakaan hai, Time nahi hai, Mood nahi hai, Kaam / padhai, Body sore hai, Mausam, Party thi, Travel pe, Tabiyat kharab, Chot lagi hai |
| Savage toggle | **Savage mode**, helper: "Bahaanon ki roast thodi tez. Tumhari izzat poori." |
| Empty PRs | "Abhi koi PR nahi. Pehla wala sabse yaadgaar hota hai." |
| Empty body weight | "Weight log karna optional hai. Number tumhara, marzi tumhari." |
| Offline | "Net gaya, pyaar nahi. Sets phone pe save ho rahe hain." (only if true) |
| Errors | "Save nahi hua. Dobara try karo." / "Kuch gadbad ho gayi. Dobara try karo." |
| Notification ask | "Reminders on karein? Spam nahi, sirf yaad dilayenge." |
| Delete account, payments, privacy | Plain, no jokes: "Account delete karein? Yeh wapas nahi hoga." |

**Rule:** no wit on destructive, financial, privacy or medical screens.

## 9. Notes and proposals

- **Deliberately cut:**
  - "quickie" (innuendo).
  - The founder's "kisi aur gym ke chakkar mein?" (jealousy). Ghosting and seen-zone jokes tease the user without anyone being possessive.
  - "Pehla nasha" (a substance word).
  - Hangover jokes.
  - Any leg-day joke about how legs look.
- **Founder seed kept:** "Rest day hai, breakup nahi" (`restday-11`), with a new ending.
- **Watch in testing:** `cbs-11` ("aur ek message tak nahi?") is the most guilt-flavoured savage line. Drop it if it lands as nagging.
- **Rest-timer lines:** none assume the timer has already ended.
- **Proposed schema additions (not applied; the data validates as-is):**
  - `tags?: string[]` (pun, filmi, short), to avoid two jokes from the same family in a row and to pick lines for the PR overlay.
  - `push?: true`, for lines that read well out of context.
- **Validator coverage:** ids, moments (parsed live from `SCHEMA.md`), per-moment counts, savage rules, worst-case length, token placement, `{g:}` share, banned words, emoji, near-duplicates and a gendered-verb heuristic.
  - The heuristic flagged 16 lines. All were reviewed: each verb agrees with a noun (streak, plan, suitcase) or is impersonal.
  - Port the validator into the repo as a unit test when the copy moves to `src/`.


---

# (f) Stack & architecture research

Verified on 2026-11-27 with `npm view` and a real smoke test (scratch copy of this template: Vite 8.4 + React 19.3 + Dexie + vite-plugin-pwa + Vitest 5 + Playwright with the installed Chrome 158). Everything marked **[smoke]** was executed tonight, not inferred.

**Smoke-test results [smoke]:** `tsc -b` OK · `vite build` + vite-plugin-pwa 2.0.0 (both `generateSW` and `injectManifest` with a TypeScript SW) OK · Vitest 5.1.2 + jsdom 31 + fake-indexeddb 6.2.8 + Dexie 4.4.7 + dexie-react-hooks 4.4.0 + RTL 16.3.3 on React 19.3.1 (incl. a Dexie v1 to v2 migration test and a fast-check round-trip property) OK · happy-dom 21 also OK · Playwright 1.65.1 `channel: 'chrome'`, Pixel 7 profile: SW precache, `context.setOffline(true)` + reload served from the SW with IndexedDB data intact, SW `showNotification` OK, throttled cold LCP 1.34 s · ESLint 10.15 + `typescript-eslint` strictTypeChecked + `eslint-plugin-jsx-a11y-x` OK · Node 26 runs a `.ts` budget script directly OK.

**Compatibility problems found**
1. `eslint-plugin-jsx-a11y@6.10.2` (last release Oct 2024) has peer `eslint ^3…^9`. With ESLint 10, `npm install` fails with **ERESOLVE** [smoke]. The ESLint 10 PR [#1081](https://github.com/jsx-eslint/eslint-plugin-jsx-a11y/pull/1081) is still open with no maintainer reply. Use the e18e fork **`eslint-plugin-jsx-a11y-x@0.2.0`** instead (peer `eslint ^9 || ^10`, flat `configs.recommended/strict`, [repo](https://github.com/es-tooling/eslint-plugin-jsx-a11y-x)).
2. **TypeScript 7.0.2 is now `latest`**, but `typescript-eslint@8.74.0` has peer `typescript >=4.8.4 <6.1.0`, so TS 7 fails with ERESOLVE [smoke]. Stay on **TypeScript 6.0.3** (keep the template's `~6.0.3`).
3. With vite-plugin-pwa `registerType: 'prompt'`, the first visit is **not controlled** by the SW (no `clients.claim`). My first E2E run hung waiting for `controllerchange`. Fix: call `clients.claim()` on `activate` in the custom SW, and in E2E wait for `navigator.serviceWorker.ready`, then reload.
4. `npm audit` shows 5 *moderate* advisories, all dev/build-time only: `glob`/`minimatch` via `workbox-build@7.4.1` and via `jsx-a11y-x`. `npm audit --omit=dev` reports **0**.
5. `@fontsource-variable/*` CSS pulls in every subset (Inter has 42 files). The SW glob would precache all of them. Write your own `@font-face` that points at the latin `.woff2` only.

---

## 1. Platform decision

Facts: in India, Android has **94.84%** of mobile OS share and iOS **5.1%** ([StatCounter, Oct 2026](https://gs.statcounter.com/os-market-share/mobile/india)). Chrome has **90.65%** of mobile browser share ([StatCounter](https://gs.statcounter.com/browser-market-share/mobile/india)). Data is cheap (about ₹8/GB, Dec 2025, [Angel One](https://www.angelone.in/news/economy/mobile-data-cost-in-india-falls-97-since-2014-internet-connections-cross-105-9-crore)). What actually hurts is bad signal inside gyms and storage on low-end phones. This Mac has no Android SDK, no `adb`, no Flutter, and only Xcode Command Line Tools.

Web-platform constraints that drive the decision:
- **Vibration**: supported in Chrome Android and Samsung Internet. **Not supported in any iOS Safari version** ([caniuse](https://caniuse.com/vibration)). Needs sticky user activation ([MDN](https://developer.mozilla.org/en-US/docs/Web/API/Navigator/vibrate)).
- **Screen Wake Lock**: Chrome Android, Samsung 14+, iOS Safari 16.4+ ([caniuse](https://caniuse.com/wake-lock)). It works in iOS **home-screen** apps from **18.4** ([WebKit bug 254545](https://bugs.webkit.org/show_bug.cgi?id=254545)). The lock is auto-released when the page is hidden, so re-acquire it on `visibilitychange` ([MDN](https://developer.mozilla.org/en-US/docs/Web/API/Screen_Wake_Lock_API)).
- **Background timers**: in hidden Chrome pages, timers are aligned to 1 s for the first 5 minutes, then checked once a minute ([Chrome](https://developer.chrome.com/blog/timer-throttling-in-chrome-88)). On Android, Chrome **freezes** background renderers after 5 minutes ([blink-dev](https://groups.google.com/a/chromium.org/g/blink-dev/c/NKtuFxLsKgo)). Notification Triggers (scheduled local notifications) has **ended development** ([Chrome](https://developer.chrome.com/docs/web-platform/notification-triggers)). iOS Web Push only works for home-screen apps (16.4+) and needs a push server ([WebKit](https://webkit.org/blog/13878/web-push-for-web-apps-on-ios-and-ipados/)).

| Criterion (1–5) | **PWA (Vite+React)** | Capacitor-wrapped web | Expo / React Native | Flutter |
|---|---|---|---|---|
| India reach / install friction | **5**: a link, <1 MB precache, no store | 3: store install | 3 | 3 |
| Low-end devices | 4 (with budget §8) | 4 | 4 | 4 |
| Offline | 5 (SW + IndexedDB) | 5 | 5 | 5 |
| Haptics | 4 Android / 1 iOS | 5 (`@capacitor/haptics`) | 5 | 5 |
| Rest timer when locked | **3**: time always correct (timestamps); alert is best-effort (see below) | 5: local notifications, exact alarms ([docs](https://capacitorjs.com/docs/apis/local-notifications)) | 5 | 5 |
| Wake lock | 5 | 5 | 5 | 5 |
| Build **and verify tonight** | **5**: Chrome + Playwright, fully automated | 2: shell can't be built (no Android SDK) | 1 | 1 (not installed) |
| Reuse of this template | 5 | 4 | 1 | 1 |
| Later Play Store | 4: TWA via Bubblewrap `@bubblewrap/cli@1.28.0` ([quick start](https://developer.chrome.com/docs/android/trusted-web-activity/quick-start)) | 5 (`@capacitor/android@8.6.3`) | 5 | 5 |

**Recommendation: an installable offline PWA (Vite 8 + React 19).** Put every device API behind `src/platform/*` adapters (haptics, wakeLock, notify, persist, share). Then a later **Capacitor 8** shell can swap in native local notifications and haptics without touching features. A **TWA** (Bubblewrap + `/.well-known/assetlinks.json`) is the cheapest Play listing, but it is still Chrome, with the same timer limits.

**Rest-timer design (honest version):**
- Store `restEndsAt` (epoch ms) on the active session row and always derive remaining time as `endsAt - Date.now()`. Never decrement a counter.
- During a workout, hold a wake lock so the page stays visible. At zero: `navigator.vibrate([200,100,200])`, a short Web Audio beep, and an in-app banner.
- If the page goes hidden and notification permission was granted (ask on the first rest, with a reason), set a `setTimeout` that calls `registration.showNotification('Rest over', { tag: 'rest' })`. This works [smoke]. On Android it usually fires for rests up to about 5 minutes. It does nothing on a locked iPhone.
- A `notificationclick` handler in the SW focuses the app [smoke].
- Test it with Playwright `page.clock.install()/fastForward()` (present in 1.65.1).

## 2. Local storage

| | Dexie 4.4.7 + dexie-react-hooks 4.4.0 | idb 8.0.4 | SQLite-wasm 3.54.1 on OPFS |
|---|---|---|---|
| Size (min+gzip, measured) | **30.8 KB** | 1.3 KB | wasm alone **397 KB** gzip (859 KB raw) |
| Reactive queries | `useLiveQuery` (works across tabs) | hand-rolled | hand-rolled |
| Migrations | `version(n).stores().upgrade()`, transactional | raw `onupgradeneeded` | SQL, hand-rolled |
| Constraints | none | none | worker only; `opfs` VFS needs COOP/COEP, `opfs-sahpool` doesn't ([sqlite.org](https://sqlite.org/wasm/doc/trunk/persistence.md)) |

**Pick Dexie.** It is about a third of the JS budget, but it removes the hardest code to get right tonight: live re-rendering after writes, compound indexes such as `[exerciseId+doneAt]` for PR and history queries, and atomic upgrades. The smoke test proved migrations and `useLiveQuery` re-rendering under React 19 + jsdom + fake-indexeddb. If the budget is ever blown, `idb` is the fallback.

- **Migrations:** "A version with an upgrader attached must never be altered", and a failed upgrade rolls back ([Dexie](https://dexie.org/docs/Tutorial/Design#database-versioning)). Keep every version that has an upgrader forever. Test each one by seeding an older schema under fake-indexeddb and opening the new one, as in the smoke test.
- **Durability:** Chrome 121 made `readwrite` transactions default to `relaxed` ([Chrome](https://developer.chrome.com/blog/indexeddb-durability-mode-now-defaults-to-relaxed/)). That is safe for a reload or tab crash, but an OS crash or dead battery can lose a few seconds. Writes are tiny, so open with `new Dexie('aawara', { chromeTransactionDurability: 'strict' })` (the option exists in Dexie 4.4.7 typings).
- **Eviction:** Chrome grants `navigator.storage.persist()` silently, based on engagement, install/bookmark and notification permission ([web.dev](https://web.dev/articles/persistent-storage)). Safari 17+ grants it heuristically, for example to home-screen web apps, and evicts best-effort origins LRU ([WebKit](https://webkit.org/blog/14403/updates-to-storage-policy/)). Safari's 7-day cap on script-writable storage counts Safari-tab use only. Home-screen apps "have their own counter" ([WebKit](https://webkit.org/blog/10218/full-third-party-cookie-blocking-and-more/)). Plan: call `persist()` after onboarding and again after install or a notification grant, and show the status in Settings.
- **Backups:** export JSON as an envelope `{ app:'fitaashiq', format:1, exportedAt, modules:{ gym:{…} } }` via Blob + `<a download>`, plus `navigator.share({files})` when `canShare` allows it. Show "last backup N days ago" in Settings. Import:
  1. size cap (e.g. 10 MB);
  2. `JSON.parse`;
  3. valibot validation;
  4. `format` migrations as pure functions;
  5. `bulkPut` inside one rw transaction (all or nothing).

## 3. Service worker / PWA

- **vite-plugin-pwa 2.0.0** (2026-10-03) has peer `vite …^7 || ^8` (Vite 8 support arrived in 1.3.0, [releases](https://github.com/vite-pwa/vite-plugin-pwa/releases)) and depends on workbox-build/window 7.4.1. It builds with Vite 8.4 [smoke], so no hand-written fallback is needed. The fallback would be `workbox-build`'s `injectManifest` in a post-build script.
- **Strategy:** use `strategies: 'injectManifest'` with a ~30-line `src/sw.ts`: `precacheAndRoute(self.__WB_MANIFEST)`, `cleanupOutdatedCaches()`, `NavigationRoute(createHandlerBoundToURL('index.html'))`, a `SKIP_WAITING` message, `clients.claim()` on activate, and `notificationclick`. Type-check it with its own `tsconfig.sw.json` (`lib: ["ES2023","WebWorker"]`) [smoke]. No runtime caching, because everything is precached and there are no remote fonts or CDNs.
- **Update flow: `prompt`**, never `autoUpdate`. The plugin warns that autoUpdate means "the user can lose data in any … tab … filling in a form" ([guide](https://vite-pwa-org.netlify.app/guide/auto-update.html)). Use `useRegisterSW()` from `virtual:pwa-register/react` (`needRefresh`, `updateServiceWorker`). Only show the "Update ready" banner when **no workout is active**; otherwise defer it to the workout summary.
- **Installability (Chrome):** HTTPS, `name`/`short_name`, **192 px and 512 px icons**, `start_url`, `display: standalone`, `prefer_related_applications` absent ([web.dev](https://web.dev/articles/install-criteria)). Also add `id`, `scope`, `theme_color/background_color: #000000`, a `purpose: "maskable"` icon, and `lang: "en-IN"`. Generate the PNG icons from one SVG with a small Playwright script (no `sharp` dependency) and commit them.
- **Precache budget:** Workbox reports **raw** bytes (the smoke build reported 335 KiB for a 101.6 KB-gzip bundle). Keep it ≤ 1.5 MB raw. Set `maximumFileSizeToCacheInBytes` to about 400 KB so a stray large asset fails the build.

## 4. Testing stack

| Package | Version | Compatibility verified |
|---|---|---|
| vitest | 5.1.2 | peer `vite ^6.4 \|\| ^7 \|\| ^8`, node `>=26` OK [smoke] |
| jsdom | 31.0.1 | node `^22.22.2 \|\| ^24.15 \|\| >=26` [smoke] |
| happy-dom | 21.0.4 | works [smoke] (381 ms vs 602 ms), but less spec-faithful |
| @testing-library/react | 16.3.3 | peer react `^19`, requires `@testing-library/dom ^10` (10.4.2) [smoke] |
| @testing-library/user-event | 14.6.13 | [smoke] |
| fake-indexeddb | 6.2.8 | `import 'fake-indexeddb/auto'` in setup, with Dexie 4.4.7 [smoke] |
| fast-check | 4.11.0 | `fc.assert` inside Vitest; v4 uses `fc.uniqueArray` (not `array({selector})`) [smoke] |
| @vitest/coverage-v8 | 5.1.2 | exact peer `vitest 5.1.2` [smoke] |
| @playwright/test | 1.65.1 | `channel: 'chrome'` with Chrome 158, no browser download [smoke] |

**Choices:**
- Use **jsdom** for component and integration tests. Put pure engine tests on `// @vitest-environment node` (verified in Vitest 5).
- Skip `@fast-check/vitest` (plain `fast-check` is enough).
- Skip `@testing-library/jest-dom@8.0.0`. It is compatible (peer `vitest >=5 <6`), but optional; RTL queries already throw when an element is missing.
- In `vite.config.ts`, import `defineConfig` from **`vitest/config`** so the `test` key type-checks [smoke].

**E2E** (Playwright projects `Galaxy A55` and a 360×800 Android profile, both `channel: 'chrome'`; `webServer: vite preview --port 4173 --strictPort`):
- **offline**: load, wait for `serviceWorker.ready`, reload, assert `controller`, log a set, `context.setOffline(true)`, reload, assert the app and data are there [smoke].
- **timer**: `page.clock` drives the rest timer.
- **perf**: see §8.
- **screens**: seed with fixed data via the import flow, `page.clock.setSystemTime`, `reducedMotion: 'reduce'`, then write `docs/screens/*.png`.

## 5. Small libraries (measured min+gzip, rolldown minify)

- **Validation: valibot 1.5.0.** A realistic backup schema costs **2.0 KB**, against zod/mini 4.6.7 at 6.8 KB and zod 4.6.7 at 23.9 KB. Hand-written validators for nested, untrusted import JSON are a bug farm. Valibot's `InferOutput` also gives the types. Load it with `import()` in the import flow, so its initial cost is 0.
- **Routing: a hand-written hash router**, about 40 lines on `useSyncExternalStore` + `hashchange` (0.2 KB). Compare wouter 3.13.0 at 3.0 KB and react-router 8.5.3 at **30.5 KB** (and react-router 8 requires node ≥22.22). Hash URLs need no server rewrites and work offline and in a TWA. The typed route table is generated from the module registry (§7), with `React.lazy` per screen.
- **State: Dexie live queries + `useState`/`useReducer` + one settings context.** No zustand (0.4 KB, but a second source of truth). The database *is* the workout state.
- **Fonts:** default to the system stack (Roboto on Android, 0 KB). At most one self-hosted display face, e.g. `@fontsource-variable/inter@5.3.0`, where the latin `wght` file is 48 KB. Reference that single `.woff2` from your own `@font-face`, as noted in problem 5. The copy is Hinglish in Latin script, so no Devanagari subset is needed.
- **Charts: hand-made SVG.** Bodyweight trend line, weekly volume bars and muscle-map fills are a few `<path>`/`<rect>` each. A chart library would cost more than all of them together.
- **Not React → Preact:** it would save about 55 KB, but it risks compat issues with dexie-react-hooks, RTL and react-hooks v7, and the template is React.

## 6. Linting / formatting

**Keep ESLint 10 flat config + add Prettier 3.10.1. Do not switch to Biome 2.6.9.**
- The type-aware rules (`no-floating-promises`, `no-misused-promises`) matter in Dexie-heavy async code. They are stable in typescript-eslint 8.74.0 and caught real issues in the smoke test. In Biome, `noFloatingPromises` is still **nursery** ([Biome](https://biomejs.dev/linter/rules/no-floating-promises/)).
- `eslint-plugin-react-hooks@7.1.1` (ESLint 10 peer OK) brings the React Compiler-derived rules.
- Config: `js.configs.recommended`, `tseslint.configs.strictTypeChecked` with `parserOptions.projectService`, `reactHooks.configs.flat.recommended`, `reactRefresh.configs.vite`, `jsxA11y.configs.strict` from `eslint-plugin-jsx-a11y-x`.
- **No `eslint-config-prettier` needed.** Its CLI reports no conflicting rules for this config, apart from the harmless special rule `no-unexpected-multiline` [smoke]. One dependency fewer.
- Add `no-restricted-imports` for `src/core/**` (no `react`, `dexie`, `@/db`, `@/platform`).
- TS 6.0 already enables `strict` by default (verified: implicit-any and null errors without the flag). Add `noUncheckedIndexedAccess: true`.

## 7. Architecture

```
src/
  app/            main.tsx, App.tsx, router.ts (hash router), UpdateBanner, ErrorBoundary
  core/           FRAMEWORK-FREE TS (no React/DOM/Dexie) – tsconfig.core.json uses lib ["ES2023"], types []
    engine/       types.ts, rules/*.ts, generate.ts, progression.ts, coverage.ts, explain.ts
    data/         regions.ts, exercises.ts, copy.ts   (shapes from docs/research/SCHEMA.md)
    copy/         pickLine(state, moment, ctx) -> {line, nextState}   (pure rotation)
    timer.ts      remaining(endsAt, now), units.ts, dates.ts
  db/             schema.ts (all Dexie versions, one place), repos/*.ts, backup/{export,import,schema}.ts
  platform/       haptics.ts, wakeLock.ts, notify.ts, persist.ts, share.ts   (swap for Capacitor later)
  modules/
    registry.ts   ModuleDef[]
    gym/          index.ts (ModuleDef), screens/*, components/*, hooks/*
    diet/ focus/ tasks/ goals/   index.ts only: { status: 'locked', lockedMoment: 'coming_soon_diet' }
  ui/             tokens.css, Button, Stepper, Sheet, MuscleMap.tsx (SVG), Demo.tsx
  sw.ts
```

**Engine purity is enforced twice.** First, `tsconfig.core.json` (no DOM lib) makes any `window` or `document` reference a compile error. Second, the ESLint restricted imports above. A future React Native app can import `src/core` unchanged.

**Module registry:**
```ts
interface ModuleDef {
  id: 'gym' | 'diet' | 'focus' | 'tasks' | 'goals'
  title: string
  status: 'active' | 'locked'
  routes?: { path: string; screen: () => Promise<{ default: ComponentType }> }[]
  lockedMoment?: Moment
  backup?: { export(db: AppDb): Promise<unknown>; import(tx: Transaction, data: unknown): Promise<void> }
}
```
The home tiles, routes, export/import and "delete my data" all iterate over the registry. Adding diet later means:
1. add `modules/diet/` and a new `db.version(n)` with `diet_*` tables in `db/schema.ts`;
2. flip `status` to `active`.

**Dexie schema v1 (sketch).** Weights are stored canonically in kg, times as epoch ms, ids from `crypto.randomUUID()`.
```ts
db.version(1).stores({
  profile:     'id',                          // single row 'me': age band, experience, days/wk, minutes, equipment[], injuries[], screen answers, consentAt
  settings:    'id',                          // 'me': units, savage, reducedMotion, lastBackupAt, persistAsked
  plans:       'id, status, createdAt',       // engineVersion, inputs, days[{slots[{region, exerciseId}]}], rationale[]
  sessions:    'id, status, startedAt, planId',  // status active|done|abandoned, dayIndex, restEndsAt, draft, lastActivityAt
  sets:        'id, sessionId, [exerciseId+doneAt], doneAt', // slotId, order, kind, reps, kg, seconds, rir
  bodyWeights: 'date',                        // 'YYYY-MM-DD' -> kg
  copyState:   'moment',                      // recentIds ring buffer, lastShownAt
})
```
PRs, streaks and muscle-map volume are **derived** from `sets` (pure functions in `core`) and never stored, so there is nothing to keep in sync.

**Autosave.** There is no Save button.
- Every set tap commits `sets.add` and `sessions.update({lastActivityAt})` in one transaction.
- Partially typed inputs go to `sessions.draft`, debounced by 300 ms, and are flushed on `visibilitychange: hidden` and `pagehide`.
- Starting rest writes `restEndsAt`.
- On launch, `sessions.where('status').equals('active')` triggers a "Resume workout?" prompt. Combined with `strict` durability, a crash, reload or OS kill loses at most the keystrokes from the last 300 ms.

## 8. Performance budget (low-end Android)

Baseline measured [smoke]: React 19.3 + react-dom is **66.1 KB** gzip, Dexie + hooks **30.8 KB**. The smoke app's entry was **98.0 KB** gzip.

| Metric | Budget | Enforced by |
|---|---|---|
| Initial JS (entry + static imports, gzip) | **≤ 160 KB** | `scripts/check-budget.ts` (reads `dist/.vite/manifest.json`; set `build.manifest: true`) |
| Any lazy chunk (gzip) | ≤ 60 KB | same script |
| Initial CSS (gzip) | ≤ 20 KB | same script |
| Fonts | ≤ 2 woff2 files, ≤ 100 KB | same script |
| Precache total (raw, as Workbox counts) | ≤ 1.5 MB | same script + `maximumFileSizeToCacheInBytes` |
| Cold LCP, Galaxy A55 profile, 4× CPU, 1.6 Mbps / 150 ms | ≤ 2.0 s (field target 2.5 s p75, [web.dev](https://web.dev/articles/vitals)) | `e2e/perf.spec.ts` via CDP `Emulation.setCPUThrottlingRate` + `Network.emulateNetworkConditions` (smoke: 1.34 s) |
| Warm (SW) LCP | ≤ 1.0 s | same |
| "Log set" tap, Event Timing duration at 4× CPU | ≤ 100 ms (field INP ≤ 200 ms) | same, `PerformanceObserver({type:'event'})` |
| CLS on key screens | 0 (hard ≤ 0.1) | same |

These numbers are deliberately tighter than the global P75 guidance of ≤ 365 KiB JS ([Russell 2024](https://infrequently.org/2024/01/performance-inequality-gap-2024/)), because the app is used mid-set on cheap phones.

**Budget enforcement:** a ~45-line zero-dependency Node script, prototyped and run under Node 26's native TS support [smoke], instead of `size-limit@14.3.0`.
- The script understands Vite's manifest, so it can tell initial chunks from lazy ones.
- size-limit would add two or more dev dependencies and only sees globs. Its `preset-app` also drives a headless browser for timing, which Playwright already covers.

## 9. Recommended dependencies (versions verified 2026-11-27)

**Runtime (`dependencies`)**

| Package | Version | Why |
|---|---|---|
| react / react-dom | 19.3.1 | template; UI |
| dexie | 4.4.7 | IndexedDB with migrations, compound indexes, transactions |
| dexie-react-hooks | 4.4.0 | `useLiveQuery`: DB-driven UI without a state library (peer `dexie >=4.2 <5`) |
| valibot | 1.5.0 | 2 KB import validation + inferred types (lazy-loaded) |
| workbox-precaching / workbox-routing | 7.4.1 | bundled into the custom `sw.ts` (precache + SPA fallback) |
| *(optional)* @fontsource-variable/inter | 5.3.0 | self-hosted OFL font; latin file only |

**Dev (`devDependencies`)**

| Package | Version | Why |
|---|---|---|
| vite | 8.4.0 | template bundler (Rolldown) |
| @vitejs/plugin-react | 6.3.0 | template; peer `vite ^8` |
| typescript | **~6.0.3** | latest 6.0.x; TS 7 is blocked by typescript-eslint |
| @types/react 19.3.3, @types/react-dom 19.3.0, @types/node 26.6.11 | | types |
| vite-plugin-pwa | 2.0.0 | manifest + injectManifest SW + update prompt; Vite 8 peer OK |
| eslint | 10.16.0 | linter (template `^10.15`) |
| @eslint/js 10.0.1, globals 17.14.0 | | template |
| typescript-eslint | 8.74.0 | type-aware rules (strictTypeChecked) |
| eslint-plugin-react-hooks | 7.1.1 | hooks + compiler rules |
| eslint-plugin-react-refresh | 0.5.8 | template; HMR safety |
| eslint-plugin-jsx-a11y-x | 0.2.0 | a11y lint that works on ESLint 10 |
| prettier | 3.10.1 | formatting |
| vitest | 5.1.2 | unit + integration |
| @vitest/coverage-v8 | 5.1.2 | coverage threshold on `src/core` |
| jsdom | 31.0.1 | DOM for component tests |
| @testing-library/react 16.3.3, @testing-library/dom 10.4.2, @testing-library/user-event 14.6.13 | | user-centred component tests |
| fake-indexeddb | 6.2.8 | real Dexie code paths in Node |
| fast-check | 4.11.0 | property-based engine tests |
| @playwright/test | 1.65.1 | E2E, offline, perf, screenshots on the installed Chrome |

**Remove** `@vitejs/devtools`, `@vitejs/devtools-rolldown`, `@vitejs/devtools-vite` and the `devtools` key in `vite.config.ts`. They are an optional Vite peer, and the build is verified without them. **Do not add:** zod, react-router, wouter, zustand, chart libraries, eslint-config-prettier, jest-dom, size-limit, Biome. npm 11.20 warns that `fsevents`' install script is not in `allowScripts`. That is harmless (optional macOS watcher).

**Scripts**
```json
{
  "dev": "vite",
  "build": "tsc -b && vite build",
  "preview": "vite preview --port 4173 --strictPort",
  "lint": "eslint . --max-warnings 0",
  "format": "prettier --write .",
  "format:check": "prettier --check .",
  "typecheck": "tsc -b",
  "test": "vitest run",
  "test:watch": "vitest",
  "test:coverage": "vitest run --coverage",
  "budget": "node scripts/check-budget.ts",
  "test:e2e": "npm run build && playwright test",
  "screens": "playwright test e2e/screens.spec.ts",
  "audit": "npm audit --omit=dev",
  "check-all": "npm run format:check && npm run lint && npm run typecheck && npm run test:coverage && npm run build && npm run budget && playwright test"
}
```
`tsc -b` references `tsconfig.app.json`, `tsconfig.node.json` (which adds `playwright.config.ts`, `e2e/**`, `scripts/**`), `tsconfig.sw.json` and `tsconfig.core.json`. ESLint's `projectService` needs every linted file to be in one of these, otherwise it reports "not found by the project service" [smoke].


---

# G. Security & privacy research: FitAashiq v1

*Research agent G, 2026-11-27. Not legal advice. **[Lawyer]** marks items that need an Indian data-protection lawyer.*
*Tags: **[V]** = checked today against the linked source. **[L]** = checked locally in this repo or toolchain. **[U]** = not verified.*

**Bottom line.** The biggest risks are:
1. whoever controls deploys, because a bad update can read every user's data;
2. XSS through an imported backup;
3. a shared family phone;
4. users losing their own data.

DPDP is cheap in v1 if nothing leaves the device. It becomes real work once there is sync.

---

## 1. Threat model (STRIDE-lite)

**Assets, most sensitive first:** health-screen answers, injuries, weight/age/sex/height, workout logs, nickname. Two more matter: the **export file**, a copy outside the sandbox (Downloads, WhatsApp, Drive), and the **app code**, because whoever ships to the origin can read everything.

| # | Threat | STRIDE | Likelihood | Mitigations |
|---|---|---|---|---|
| T1 | Compromised hosting, CI or DNS ships a malicious `index.html`/`sw.js` that reads all users' IndexedDB | T, I | Low, total impact | 2FA; CI-only deploys from a protected branch; registrar lock; `npm ci`; kill-switch SW. A CSP can't help because the attacker replaces it. |
| T2 | XSS through an imported or shared backup, the nickname, or copy tokens | T, I, E | Medium | React escaping, no HTML sinks, strict schema, CSP, Trusted Types (planned; not in v1, see DECISIONS ADR-016) |
| T3 | Shared or family phone | I, T | **High in India** | Discreet health display, delete-all |
| T4 | Compromised npm package (runtime, or a build plugin writing into `dist`) | T, I | Medium | §3; no third-party runtime code. `connect-src 'self'` stops fetch exfiltration, not navigation. |
| T5 | Malicious browser extension (mostly desktop; Android availability **[U]**) | I | Low–medium | Nothing in-app (encryption doesn't help); mention in help |
| T6 | Lost, sold or repaired phone | I | Medium | OS lock; "Delete all data before handing over" |
| T7 | Data loss: eviction, clearing data, new phone | D | **High** | `persist()`, backup nudges, honest wording |
| T8 | Same-origin co-tenant (blog or analytics page) | I | Hosting-dependent | Dedicated origin, e.g. `fit.<domain>` |

**Mitigations ranked by value:**
1. Deploy hygiene.
2. Import validation and no HTML sinks.
3. Zero third-party code.
4. CSP.
5. Supply-chain controls.
6. Backup UX.
7. Health-data minimisation.
8. Dedicated origin.
9. Trusted Types.
10. App lock (later).

---

## 2. Controls in the codebase

### 2.1 Content-Security-Policy

**What Vite emits [L].** I built the current template (Vite 8.4, plugin-react 6.3.0) in an isolated copy. The production `index.html` has only an external module `<script src>` and a `<link rel="stylesheet">`, with **no inline script or style**.

Caveats:
- **Dev injects an inline React-refresh preamble.** Add the CSP `<meta>` with a small `transformIndexHtml` plugin using `apply: 'build'`.
- **The modulepreload polyfill uses `fetch()`.** Keep `connect-src 'self'`.
- **Set `build.assetsInlineLimit: 0`** to avoid `data:` URIs.
- **vite-plugin-pwa:** never `injectRegister: 'inline'` ([docs](https://vite-pwa-org.netlify.app/guide/register-service-worker.html)) **[V]**.

**Meta policy.** Place it first in `<head>`, because meta policies don't cover earlier content ([CSP3 §3.3](https://www.w3.org/TR/CSP3/)) **[V]**:

```
default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self'; font-src 'self';
connect-src 'self'; manifest-src 'self'; worker-src 'self'; media-src 'self';
object-src 'none'; base-uri 'none'; form-action 'none';
require-trusted-types-for 'script'; trusted-types default
```

**Header-only.** `frame-ancestors`, `report-uri`, `sandbox` and Report-Only don't work in `<meta>` ([CSP3](https://www.w3.org/TR/CSP3/)) **[V]**. Anti-framing waits for §7.

**Allowlist vs nonces.** An allowlist (`'self'`) is acceptable here instead of a [hash/nonce strict CSP](https://web.dev/articles/strict-csp) because the origin hosts no user-controlled JS or JSONP.

**React `style={{…}}`.** Under `style-src` without `'unsafe-inline'`, markup `style=""`, `setAttribute('style')` and `cssText` are blocked, but CSSOM writes are allowed ([MDN](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Content-Security-Policy/style-src)) **[V]**. React 19 applies styles through `style.setProperty` **[L]**, so there is no need for `'unsafe-inline'`. What breaks: runtime `<style>` injectors (emotion, styled-components, goober/react-hot-toast) and `<style precedence>`. Use CSS or CSS Modules.

### 2.2 Trusted Types: feasible, enforce after testing

Trusted Types is **Baseline 2026** ([MDN](https://developer.mozilla.org/en-US/docs/Web/API/Trusted_Types_API)) **[V]**. Its sinks include `innerHTML`, `eval`, `script.src`, `Worker()` and **`navigator.serviceWorker.register()`** ([MDN](https://developer.mozilla.org/en-US/docs/Web/API/ServiceWorkerContainer/register)) **[V]**.

Workbox passes strings, so it needs a policy. React DOM uses `innerHTML` only for `dangerouslySetInnerHTML` and JSX `<script>` **[L]**, and both are banned. The first module imported by `main.tsx` creates:

```ts
if (window.trustedTypes?.createPolicy) {
  trustedTypes.createPolicy('default', {
    createHTML: () => null,
    createScript: () => null,
    createScriptURL: (u) => {
      const url = new URL(u, location.origin);
      return url.origin === location.origin &&
        (url.pathname === '/sw.js' || /^\/assets\/[\w.-]+\.js$/.test(url.pathname)) ? url.href : null;
    },
  });
}
```

Enforce only after a Playwright/Chromium E2E run shows **zero `securitypolicyviolation` events**. Otherwise omit both TT directives; they are defence in depth.

### 2.3 No HTML sinks

Use core ESLint `no-restricted-syntax`/`no-restricted-properties` (no new dependencies) to ban:
- `dangerouslySetInnerHTML`;
- `innerHTML`/`outerHTML`/`insertAdjacentHTML`, `document.write`;
- `eval`, `new Function`, string timers, `srcdoc`;
- **spreading untrusted objects into props.** `{...data}` can smuggle `dangerouslySetInnerHTML` or `href`.

Never put user strings in `href`/`src`. React 19 neutralises `javascript:` URLs **[L]**, but don't rely on it.

### 2.4 Safe JSON import (the highest-value code control)

1. **Size.** Reject `file.size` > 10 MB before reading (5 heavy years is about 3 MB). Ignore `file.type`.
2. **Reviver** that drops `__proto__`, `constructor` and `prototype`. Verified in V8 **[L]**:
   - `JSON.parse` makes an *own* `__proto__` key;
   - `Object.assign({}, parsed)` then **swaps the prototype**;
   - a naive deep merge **pollutes `Object.prototype`**;
   - spread is safe.
3. **Strict schemas that reject unknown keys.** Zod 4 / Valibot `strictObject` (zero-dependency **[U]**) or hand-written guards. This covers mass assignment, ASVS 5.0 15.3.3 ([V15](https://github.com/OWASP/ASVS/blob/master/5.0/en/0x24-V15-Secure-Coding-and-Architecture.md)) **[V]**. Build **new** objects and never merge into state. Use `Map`/`Object.create(null)` for keyed data ([OWASP CS](https://cheatsheetseries.owasp.org/cheatsheets/Prototype_Pollution_Prevention_Cheat_Sheet.html)) **[V]**.
4. **Envelope:** `{app:"fitaashiq", schemaVersion, exportedAt}`. Migrate known versions; reject future ones.
5. **Numbers:** `Number.isFinite` plus ranges:

   | Field | Range |
   |---|---|
   | age | 13–100 |
   | height | 100–250 cm |
   | weight | 25–300 kg |
   | load | 0–1000 kg |
   | reps | 0–200 |
   | RIR | 0–10 |
   | seconds | 0–7200 |

6. **Strings:** NFC-normalise and trim, then:
   - cap lengths: nickname ≤ 30, notes ≤ 500, ids ≤ 64 matching `^[a-z0-9_-]+$`;
   - strip control and bidi characters (U+202A–202E, U+2066–2069);
   - enums must exactly match `SCHEMA.md`.
7. **Dates:** strict ISO-8601, between 2015-01-01 and now + 1 day.
8. **Arrays:** sessions ≤ 20 000, sets per session ≤ 200, weigh-ins ≤ 20 000.
9. **Replace-all with confirmation.** Auto-backup first, then **one IndexedDB transaction**, failing closed with a generic error (Top 10:2025 [A10](https://owasp.org/Top10/2025/)) **[V]**.
10. **Property-test it** with pollution payloads, `1e309`, 10⁶-element arrays and deep nesting.

### 2.5 Output encoding

- Text nodes only. Copy-bank `{name}` substitution is plain string replacement.
- A test fails if any copy line contains `<`, `>`, `javascript:` or a URL.
- Export filename is fixed (`fitaashiq-backup-YYYY-MM-DD.json`). Use Blob + `<a download>`, then revoke.
- Neutralise leading `= + - @` if CSV export is ever added.

### 2.6 Service worker

- Serve `/sw.js` from the root; scope can't exceed its directory without `Service-Worker-Allowed`. It must be same-origin HTTPS ([MDN](https://developer.mozilla.org/en-US/docs/Web/API/ServiceWorkerContainer/register)) **[V]**.
- Browsers check for updates on navigation (at most daily) and byte-compare the script, bypassing the HTTP cache in Chrome 68+ ([web.dev](https://web.dev/articles/service-worker-lifecycle)) **[V]**.
- Use **prompt-to-update**: `skipWaiting` only on the user's tap, never mid-workout.
- Same-origin GET only.
- Keep a documented **kill switch**: vite-plugin-pwa `selfDestroying`.

### 2.7 Referrer and Permissions policies

`<meta name="referrer" content="no-referrer">` works. Permissions-Policy is header-only ([MDN](https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/Permissions_Policy)) **[V]**, so it goes in §7.

### 2.8 Persistence and eviction

- Call `navigator.storage.persist()` after onboarding and after the first workout.
- Chromium and Safari decide silently (engagement, install or bookmark, notifications). Firefox prompts ([web.dev](https://web.dev/articles/persistent-storage)) **[V]**.
- Non-persistent origins are evicted whole, least recently used first ([MDN](https://developer.mozilla.org/en-US/docs/Web/API/Storage_API/Storage_quotas_and_eviction_criteria)) **[V]**.
- Safari's 7-day wipe spares home-screen apps ([WebKit](https://webkit.org/blog/10218/full-third-party-cookie-blocking-and-more/)) **[V]**.
- **Persistence never survives the user clearing data.** An Android PWA shares Chrome's profile, so clearing Chrome's data wipes it ([web.dev](https://web.dev/articles/webapks)) **[V]**. Whether uninstalling wipes it is **[U]**.
- In-app **delete-all is the only reliable erase**: clear IndexedDB, localStorage and data caches.
- Show "last backup N days ago" and nudge every 30 days.

### 2.9 Encryption at rest (not in v1)

- The OS already encrypts the device.
- A key held on the device doesn't stop T2, T3 or T5, which read data while the app is unlocked.
- A passphrase helps only if typed at every launch, and forgetting it loses the data.
- The real exposure is the export, so add a passphrase-encrypted export (AES-GCM + PBKDF2) in v1.1.
- ASVS 5.0 14.3.3 says browser storage shouldn't hold sensitive data ([V14](https://github.com/OWASP/ASVS/blob/master/5.0/en/0x23-V14-Data-Protection.md)) **[V]**. It assumes a server, so record a **documented deviation**: local-first is the privacy control.

### 2.10 App lock (not in v1)

- A PIN without encryption is cosmetic (devtools bypass it).
- A PIN with encryption brings back the lost-key problem.
- v1 uses **discreet display**: after screening, show "Health check done, doctor check suggested", never the answers, and keep them out of notifications.
- Possible v1.1: an optional "privacy screen" PIN, labelled honestly.

### 2.11 Minimise health data

- Store only engine flags (`needsClearance`, `pregnancy`, `bpMedication`) and `screenedAt`.
- No free-text medical notes.
- Injuries as `JointId[]`.
- Age in years, not date of birth. Sex optional.

---

## 3. Supply chain

**Measured today [L]:**
- `npm audit` (full and `--omit=dev`): **0 vulnerabilities**.
- `npm audit signatures`: **209/209** registry signatures verified, **101** with provenance attestations.
- Lockfile v3: all 236 entries from `registry.npmjs.org` with sha512.
- Runtime dependencies: only react and react-dom.
- No unreviewed install scripts.

**Controls:**
1. Commit the lockfile; always use **`npm ci`** ([OWASP NPM CS](https://cheatsheetseries.owasp.org/cheatsheets/NPM_Security_Cheat_Sheet.html)) **[V]**.
2. Project `.npmrc`, with options confirmed in the installed npm 11.20.0 docs **[L]**:
   ```
   save-exact=true
   strict-allow-scripts=true   # unreviewed install scripts fail the install
   min-release-age=7           # cooldown against fresh malicious versions
   allow-git=none
   allow-remote=none
   ```
   npm 11.20's `allowScripts` (`npm approve-scripts`) is advisory unless `strict-allow-scripts` is set. Use `min-release-age-exclude` for an urgent fix.
3. CI order:
   - `npm ci`
   - `npm audit signatures`
   - `npm audit --omit=dev --audit-level=high` (blocking)
   - `npm audit` (report only)
   - lint, test, build
   - `npm sbom --sbom-format cyclonedx`
4. **Dev-only advisories.** Dev dependencies *build the bundle*, so a **malicious** one is as bad as a runtime one. A **vulnerability** in a dev tool only affects the developer's machine: keep `vite dev` on localhost, fix within 30 days or record why it isn't reachable, and never run `audit fix --force` blindly.
5. **Each new dependency needs a written justification:** maintainers, age, downloads, transitive count, scripts, provenance. Forbidden: style-injecting UI kits, analytics, crash SDKs.
6. 2FA on GitHub, npm and hosting. OIDC instead of long-lived tokens. No secrets in the bundle.

---

## 4. DPDP Act 2023 + Rules 2025

### 4.1 Status on 2026-11-27

- **Rules** G.S.R. 846(E), **Gazette-dated 13 Nov 2025** (PIB says 14 Nov) ([Rules](https://www.meity.gov.in/static/uploads/2025/11/53450e6e5dc0bfa85ebd78686cadad39.pdf); [PIB](https://static.pib.gov.in/WriteReadData/specificdocs/documents/2025/nov/doc20251117695301.pdf)) **[V]**:

  | Phase | What commences | Status |
  |---|---|---|
  | On publication | Rules 1, 2, 17–21 (the Board) | In force |
  | +1 year, about 13 Nov 2026 | Rule 4 (Consent Managers) | **In force now**; irrelevant to us |
  | +18 months, about **13 May 2027** | Rules 3, 5–16, 22–23 and the Act's core duties | Not yet |

- The Jan 2026 proposal to cut the window to 12 months ([Business Standard](https://www.business-standard.com/technology/tech-news/meity-may-cut-compliance-timeline-for-key-dpdp-rules-to-12-months-126012201293_1.html)) had **no notified amendment** as of 24 Nov 2026 ([tracker](https://dpdprules.org/blog/dpdp-18-months-to-12-months-proposal)). Gazette not checked **[U]**.
- S.O. 5458(E) (Oct 2026) only reworded s.9(1) and s.10(2)(c)(ii) ([summary](https://www.consently.in/blog/dpdp-removal-of-difficulties-order-2026)).
- No SDF notification or startup exemption found **[U]**.
- **SPDI Rules 2011 / IT Act s.43A** stay in force until May 2027 ([Khaitan](https://www.khaitanco.com/sites/default/files/2025-11/ERGO%20-%20Digital%20Personal%20%20Data%20Protection%20Rules%20-%2015%20November%202025.pdf)) **[V]**.

### 4.2 Is the publisher a Data Fiduciary in v1? [Lawyer]

- A fiduciary "determines the purpose and means of processing" (s.2(i)).
- The Act excludes data "processed by an individual for any personal or domestic purpose" (s.3(c)(i)) ([Act](https://www.meity.gov.in/static/uploads/2024/06/2bf1f0e9f04e6fb4f8fef35e82c42aa5.pdf)) **[V]**.

The user processes their own data on their own device, and we never collect or access it. That is a strong argument, but not a settled one, since we do design the "means".

**Position:** low exposure, but **design as if DPDP applies**.

We do process real data in two places:
- **hosting access logs** (IP address, user agent);
- **support emails**, which must say "don't attach your export".

Both need notice and safeguards. Rule 8(3)'s one-year minimum log retention affects log settings **[Lawyer]**.

### 4.3 Once a backend exists (v2)

- **Consent (s.6(1)):** "free, specific, informed, unconditional and unambiguous with a clear affirmative action", for necessary data only **[V]**. Separate unticked toggles for sync, backup and analytics; analytics never a condition of use.
- **Notice (s.5, Rule 3):** standalone, plain language, with an **itemised** list of data, the purposes and service, and links to withdraw, exercise rights and complain to the Board **[V]**. Offer it in Hindi too (Eighth Schedule languages).
- **Withdrawal:** as easy as consenting. Then stop and erase, including at processors (s.6(4), s.8(7)). The conflict with Rule 8(3) is **[Lawyer]**.
- **Rights:** access (s.11), correction and erasure (s.12), grievances answered in **≤ 90 days** (Rule 14(3)), a **nominee** (s.14). Publish how to make a request **[V]**.
- **Security (Rule 6):** encryption or masking, access control, logging and monitoring, backups, one-year log retention, processor contracts. Penalty up to **₹250 crore** **[V]**.
- **Breach (Rule 7):** tell **each user without delay** (what happened, impact, mitigation, steps, contact). Tell the **Board without delay**, with full details **within 72 h**. Penalty up to ₹200 crore **[V]**.
- **Children under 18 (s.9, Rule 10):**
  - **verifiable parental consent before processing**, with the parent confirmed as an identifiable adult (e.g. a DigiLocker token);
  - **no tracking, behavioural monitoring or targeted ads** **[V]**.

  The Fourth Schedule exemptions (clinics, health professionals, schools, crèches) don't fit us. Whether syncing workout logs counts as "behavioural monitoring" is **[Lawyer]**.
- **Retention:** erase once the purpose is served. The Third Schedule only covers large e-commerce, gaming and social platforms.
- **SDF (s.10, Rule 13):** no numeric threshold; status by government notification weighing volume and sensitivity. Adds a DPO in India, an annual DPIA and independent audit, algorithmic due diligence, and possible localisation.
- **Cross-border (s.16, Rule 15):** allowed unless the country is restricted. An Indian hosting region is simplest.

**Is health data special?** **No.** DPDP has no "sensitive" category; sensitivity only affects SDF designation and what counts as "reasonable" security. The SPDI Rules 2011 treat health data as sensitive until May 2027, but only for a body corporate that *possesses* it, so they matter only with a server **[U: recalled]**.

### 4.4 Checklists

**v1:**
- [ ] No non-asset network calls.
- [ ] No third parties.
- [ ] §5a notice in onboarding and Settings, covering hosting logs.
- [ ] Export, edit and delete-all.
- [ ] Contact email.
- [ ] Health data minimised.
- [ ] Hosting log retention and region known.

**v2:**
- [ ] Data map.
- [ ] Rule 3 notice in English and Hindi.
- [ ] Granular consent, consent log, withdrawal.
- [ ] Rights, ≤ 90-day grievances, nominee.
- [ ] Rule 6 controls.
- [ ] 72-hour breach runbook.
- [ ] Processor contracts.
- [ ] Retention schedule.
- [ ] Parental consent, or no sync under 18.
- [ ] Hosting region chosen.
- [ ] Lawyer review.

---

## 5. Health and safety wording (plain and warm, no Hinglish jokes)

**(a) Privacy notice:**
> **Your data stays on this phone.** FitAashiq has no accounts and no servers, and we don't track you. Your profile, health answers, workouts and weight are saved only in this browser on this device. We never see them. If you clear this site's data, and on some phones if you uninstall the app, they're deleted for good and we can't recover them. Use **Settings → Export** to keep a backup. Anyone with that file can read it.

**(b) Not medical advice:**
> FitAashiq gives general fitness guidance, not medical advice. It can't diagnose or treat anything, and it doesn't replace a doctor or qualified coach. All exercise carries some risk. Stop immediately and get help if you feel chest pain, severe breathlessness, dizziness or faintness. If you have a health condition or injury, are pregnant, or take regular medicine, check with a doctor before starting or changing training.

**(c) A "yes" on the health screen:**
> Thank you for telling us. Because of your answer, please speak to a doctor before you start, and tell them what training you plan to do. This is a precaution, not a diagnosis. Many people with health conditions train safely with the right advice. Until then, FitAashiq will keep your plan light, with no hard sets. If you have chest pain, fainting or severe breathlessness now, call **112**.

**(d) Reporting an injury:**
> Thanks. We'll steer your plan away from exercises that load this area heavily and mark the ones to take carefully. We can't assess injuries, though. If the pain is sharp, getting worse, keeps you awake, or comes with swelling, numbness or weakness, see a doctor or physiotherapist first. During any exercise, pain means stop: try an easier option or skip it.

**(e) Users aged 13–17:**
> Because you're under 18, a few things work differently. Please let a parent or guardian know you're using FitAashiq. If you can, learn your lifts with a qualified coach or PE teacher watching. Your plan focuses on technique and steady progress, with no max-weight tests and no training to failure. Everything stays on this phone, and FitAashiq doesn't share your data.

---

## 6. Age gating

**Minimum 13. Youth mode for 13–17.**

- **Neutral prompt:** "How old are you?", not "Are you 13+?". Under-13s get a friendly "for ages 13 and up" screen and **nothing is stored**.
- **Youth mode:**
  - at least 2 reps in reserve;
  - no 1RM or AMRAP tests;
  - Savage mode off by default;
  - the §5e note;
  - **no sync, analytics or ads** without a lawyer-cleared verifiable-parental-consent flow.
- **Why:**
  1. DPDP defines a child as under 18 (s.2(f)) **[V]**, and any server-side processing triggers parental consent and the tracking ban. Local-only v1 avoids both.
  2. The AAP supports youth resistance training **with qualified supervision** ([AAP](https://www.aap.org/en/news-room/news-releases/aap/2020/american-academy-of-pediatrics-provides-guidance-on-resistance-training-for-children)) **[V]**, which fits younger children poorly in an unsupervised app.
  3. 13 matches common platform norms.
- **For v2, choose:** sync for 18+ only, or build parental consent.

---

## 7. Headers for future static hosting

GitHub Pages can't set headers **[U]**. Use Cloudflare Pages, Netlify or similar (`_headers`):

```
/*
  Content-Security-Policy: default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self'; font-src 'self'; connect-src 'self'; manifest-src 'self'; worker-src 'self'; media-src 'self'; object-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'; upgrade-insecure-requests; require-trusted-types-for 'script'; trusted-types default
  Strict-Transport-Security: max-age=63072000; includeSubDomains
  X-Content-Type-Options: nosniff
  Referrer-Policy: no-referrer
  Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=(), usb=(), serial=(), hid=(), bluetooth=(), midi=(), display-capture=(), accelerometer=(), gyroscope=(), magnetometer=(), screen-wake-lock=(self), fullscreen=(self)
  Cross-Origin-Opener-Policy: same-origin
  Cross-Origin-Resource-Policy: same-origin
  X-Frame-Options: DENY
/index.html
  Cache-Control: no-cache
/sw.js
  Cache-Control: no-cache
/manifest.webmanifest
  Cache-Control: no-cache
  Content-Type: application/manifest+json
/assets/*
  Cache-Control: public, max-age=31536000, immutable
```

Notes:
- Matches ASVS 5.0 3.4.1, 3.4.3–3.4.6 and 3.4.8 ([V3](https://github.com/OWASP/ASVS/blob/master/5.0/en/0x12-V3-Web-Frontend-Security.md)) **[V]**.
- `X-Frame-Options` is legacy-only.
- No `X-XSS-Protection`.
- HSTS `preload` only once the domain plan is fixed.
- No CSP reporting in v1 (a report endpoint is a server).

---

## 8. Security & privacy acceptance checklist (v1)

**Build and code**
- [ ] Production `index.html` has no inline script, style or `style=""`. The CSP meta is first and build-only.
- [ ] `assetsInlineLimit: 0`; PWA registration not inline; no runtime CSS-in-JS.
- [ ] E2E (Chromium): zero CSP violations, zero cross-origin requests, works offline.
- [ ] Trusted Types enforced, or omitted with the reason in DECISIONS.
- [ ] ESLint bans HTML sinks, `eval`/`Function`/string timers and untrusted prop spreads.
- [ ] No third-party scripts, fonts, CDNs, analytics or crash SDKs.

**Import / export**
- [ ] 10 MB cap before reading; reviver strips pollution keys.
- [ ] Strict schemas: unknown keys rejected, ranges, string caps, bidi stripping, dates, array caps.
- [ ] Replace-all import with confirmation, auto-backup and one transaction. Failure leaves data intact (tested).
- [ ] Pollution/fuzz tests and the copy-bank markup test pass.
- [ ] Fixed export filename; health-information warning on export.

**Storage and service worker**
- [ ] `persist()` requested and shown; backup reminder.
- [ ] Delete-all clears IndexedDB, localStorage and caches (tested).
- [ ] Root-scoped SW, same-origin GET only, prompt-to-update, kill switch documented.

**Privacy and safety**
- [ ] Health stored as minimal flags and not displayed; injuries as `JointId[]`; age in years; sex optional.
- [ ] §5 texts shown at the right moments; a health "yes" makes the plan conservative.
- [ ] Neutral age screen; nothing stored for under-13s; youth defaults.
- [ ] Contact email published; DPDP position recorded in DECISIONS.

**Supply chain**
- [ ] Lockfile, `npm ci`, and `.npmrc` as in §3.
- [ ] `audit signatures` passes; `audit --omit=dev --audit-level=high` is clean; SBOM generated; new dependencies justified.
- [ ] No secrets; 2FA on GitHub and hosting.

**Before any deploy**
- [ ] §7 headers live on a dedicated origin and checked with `curl -I`. Log retention and region match the notice.

**Questions for the lawyer:**
1. Fiduciary status for on-device-only processing.
2. Hosting logs and Rule 8(3).
3. Whether minors' log sync is "behavioural monitoring", and what counts as verifiable parental consent.
4. Consent wording for health-data sync.
5. Whether the disclaimers are adequate under consumer law.


---

