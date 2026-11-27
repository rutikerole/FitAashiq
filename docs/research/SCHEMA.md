# Shared data contracts for research agents (draft)

These are the shapes the app will consume. Research agents producing data files
(exercise library, copy bank) must follow them exactly so the data can be dropped
into the codebase. Agents may propose changes in their markdown report, with a
reason, but the data file must still validate against the shapes below.

```ts
// ---------- Muscle regions ----------
// Group -> regions. ids are stable snake_case.
export type RegionId =
  | 'chest_upper' | 'chest_mid' | 'chest_lower'          // chest
  | 'delt_front' | 'delt_side' | 'delt_rear'             // shoulders
  | 'lats' | 'upper_back' | 'traps' | 'lower_back'       // back
  | 'biceps' | 'brachialis' | 'forearms'                 // arms (front)
  | 'triceps_long' | 'triceps_short'                     // arms (back); short = lateral + medial heads
  | 'quads'                                              // legs
  | 'hamstrings_hip' | 'hamstrings_knee'                 // hip-extension vs knee-flexion work
  | 'glute_max' | 'glute_med' | 'adductors'
  | 'calves'
  | 'abs' | 'obliques';                                  // core

// ---------- Equipment ----------
// An exercise lists ALL items it needs. [] means floor/bodyweight only.
// 'bench' at home may be a sturdy bench, box or chair; 'rack' = squat rack / power cage.
export type EquipmentId =
  | 'barbell' | 'rack' | 'bench' | 'dumbbell' | 'kettlebell'
  | 'cable' | 'machine' | 'pullup_bar' | 'dip_bars' | 'band';

// ---------- Movement patterns (drive demo animations + slot logic) ----------
export type PatternId =
  | 'squat' | 'lunge' | 'hinge' | 'hip_thrust' | 'leg_curl' | 'leg_extension'
  | 'calf_raise' | 'hip_abduction' | 'hip_adduction' | 'back_extension'
  | 'push_horizontal' | 'push_incline' | 'push_decline' | 'push_vertical' | 'fly'
  | 'raise_lateral' | 'raise_front' | 'fly_rear'
  | 'pull_horizontal' | 'pull_vertical' | 'pullover' | 'shrug'
  | 'curl' | 'triceps_overhead' | 'triceps_extension'   // extension = pushdown / skullcrusher / kickback
  | 'wrist_curl'
  | 'core_flexion' | 'core_anti_extension' | 'core_rotation' | 'core_lateral'
  | 'carry';

export type JointId = 'shoulder' | 'elbow' | 'wrist' | 'lower_back' | 'hip' | 'knee' | 'ankle' | 'neck';

export interface ExerciseDef {
  id: string;                    // kebab-case, unique, stable, e.g. 'incline-db-press'
  name: string;                  // standard English gym name
  aliases?: string[];            // other names incl. Indian names (e.g. 'Dand' for Hindu push-up)
  equipment: EquipmentId[];      // ALL required items; [] = none
  pattern: PatternId;
  mechanic: 'compound' | 'isolation';
  // Stimulus per hard working set. 1 = primary target, 0.5 = significant secondary,
  // 0.25 = minor. Only list regions >= 0.25. Exactly the regions this lift actually trains.
  targets: Partial<Record<RegionId, 1 | 0.5 | 0.25>>;
  level: 1 | 2 | 3;              // technical demand: 1 = stable/easy to learn, 3 = high skill
  // Joint stress: 1 = notable load (caution if injured), 2 = high/provocative (avoid if injured)
  stress: Partial<Record<JointId, 1 | 2>>;
  load: 'weight' | 'bodyweight' | 'time';  // what the user logs: kg x reps, reps (+optional added kg), or seconds
  unilateral: boolean;           // performed one side at a time
  repRange: [number, number];    // sensible hypertrophy default, e.g. [6, 10] heavy compound, [10, 20] laterals
  cues: string[];                // 3-4 short imperative form cues, <= 60 chars each, plain English
  mistakes: string[];            // 2-3 common mistakes, <= 70 chars each
  easier?: string;               // id of an easier variation in the same region (progression chain)
  harder?: string;               // id of a harder variation
}

// ---------- Copy bank ----------
export type Moment =
  | 'onboarding_welcome' | 'onboarding_step' | 'onboarding_injury' | 'plan_ready'
  | 'workout_start' | 'rest_timer' | 'set_done' | 'last_set'
  | 'new_pr' | 'workout_done'
  | 'streak_kept' | 'streak_broken' | 'comeback_short' | 'comeback_long'
  | 'rest_day' | 'deload' | 'plan_completed' | 'leg_day'
  | 'empty_history' | 'body_weight_logged'
  | 'coming_soon_diet' | 'coming_soon_focus' | 'coming_soon_tasks' | 'coming_soon_goals'
  | 'excuse_tired' | 'excuse_no_time' | 'excuse_no_mood' | 'excuse_work' | 'excuse_sore'
  | 'excuse_weather' | 'excuse_party' | 'excuse_travel' | 'excuse_sick' | 'excuse_injured';

export interface CopyLine {
  id: string;                    // e.g. 'pr-07'
  m: Moment;
  t: string;                     // the line. Tokens allowed: {name} {days} {streak} {exercise}
                                 // Gender token {g:masc|fem} allowed sparingly; lines using it are
                                 // skipped when the user's sex is unspecified.
  savage?: true;                 // only shown when Savage mode is on
}
```
