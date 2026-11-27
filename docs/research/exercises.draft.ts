// FitAashiq exercise library (DRAFT, research output, 2026-11-27)
// Types below are pasted verbatim from docs/research/SCHEMA.md (exercise-related
// part only; the copy-bank types are not needed here). Rationale, sources and the
// coverage matrix live in docs/research/b-exercise-library.md.
//
// Conventions used in this file:
// - Exactly one region per exercise is weighted 1 (its slot region).
// - Band exercises use load 'bodyweight' (= log reps only) because band tension
//   is not kg; see the report for a proposed 'reps' rename.
// - 'bench' = sturdy bench, box, chair or bed edge; incline/decline variants need
//   an adjustable bench (flagged in the report).
// - Cues and mistakes are original wording, not copied from any database.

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

export const EXERCISES: ExerciseDef[] = [
  // =====================================================================
  // CHEST - UPPER (clavicular head)
  // =====================================================================
  {
    id: 'incline-barbell-press', name: 'Incline Barbell Bench Press', aliases: ['Incline Bench'],
    equipment: ['barbell', 'bench', 'rack'], pattern: 'push_incline', mechanic: 'compound',
    targets: { chest_upper: 1, chest_mid: 0.5, delt_front: 0.5, triceps_short: 0.5 },
    level: 2, stress: { shoulder: 1 }, load: 'weight', unilateral: false, repRange: [6, 10],
    cues: ['Set the bench to about 30 degrees', 'Pin shoulder blades back and down', 'Lower the bar to your upper chest', 'Press up and slightly back over the shoulders'],
    mistakes: ['Bench set too steep, turning it into a shoulder press', 'Bouncing the bar off the chest', 'Flaring elbows straight out to 90 degrees'],
  },
  {
    id: 'incline-db-press', name: 'Incline Dumbbell Press', aliases: ['Incline DB Press'],
    equipment: ['dumbbell', 'bench'], pattern: 'push_incline', mechanic: 'compound',
    targets: { chest_upper: 1, chest_mid: 0.5, delt_front: 0.5, triceps_short: 0.5 },
    level: 2, stress: { shoulder: 1 }, load: 'weight', unilateral: false, repRange: [8, 12],
    cues: ['Set the bench to about 30 degrees', 'Lower until the dumbbells reach chest level', 'Keep forearms vertical under the weights', 'Press up and slightly in, without clanking'],
    mistakes: ['Cutting depth short at the bottom', 'Arching hard so it becomes a flat press'],
  },
  {
    id: 'low-to-high-cable-fly', name: 'Low-to-High Cable Fly',
    equipment: ['cable'], pattern: 'fly', mechanic: 'isolation',
    targets: { chest_upper: 1, delt_front: 0.5 },
    level: 1, stress: { shoulder: 1 }, load: 'weight', unilateral: false, repRange: [10, 15],
    cues: ['Set both pulleys at the lowest position', 'Keep a soft, fixed bend in the elbows', 'Sweep hands up and together to chin height', 'Squeeze, then control the return'],
    mistakes: ['Bending elbows so it turns into a press', 'Shrugging the shoulders as the hands rise'],
  },
  {
    id: 'incline-db-fly', name: 'Incline Dumbbell Fly',
    equipment: ['dumbbell', 'bench'], pattern: 'fly', mechanic: 'isolation',
    targets: { chest_upper: 1, chest_mid: 0.5, delt_front: 0.25 },
    level: 1, stress: { shoulder: 1 }, load: 'weight', unilateral: false, repRange: [10, 15],
    cues: ['Set the bench to about 30 degrees', 'Open wide with a slight elbow bend', 'Stop at a deep but comfortable chest stretch', 'Sweep up as if hugging a big tree'],
    mistakes: ['Going so heavy the fly becomes a press', 'Dropping the elbows far below the bench'],
  },
  {
    id: 'decline-push-up', name: 'Decline Push-up', aliases: ['Feet-Elevated Push-up'],
    equipment: ['bench'], pattern: 'push_incline', mechanic: 'compound',
    targets: { chest_upper: 1, chest_mid: 0.5, delt_front: 0.5, triceps_short: 0.5 },
    level: 2, stress: { wrist: 1, shoulder: 1 }, load: 'bodyweight', unilateral: false, repRange: [6, 15],
    cues: ['Feet on a bench, box or sturdy chair', 'Hands slightly wider than shoulders', 'Keep one straight line from heels to head', 'Lower until your chest nears the floor'],
    mistakes: ['Hips sagging under the extra load', 'Feet so high it becomes a pike push-up'],
    easier: 'push-up', harder: 'archer-push-up',
  },
  {
    id: 'band-low-to-high-fly', name: 'Band Low-to-High Fly',
    equipment: ['band'], pattern: 'fly', mechanic: 'isolation',
    targets: { chest_upper: 1, delt_front: 0.5 },
    level: 1, stress: {}, load: 'bodyweight', unilateral: false, repRange: [12, 20],
    cues: ['Anchor the band low behind you', 'Step forward until the band is tight', 'Sweep hands up and together to chin height', 'Return slowly, keeping tension at the bottom'],
    mistakes: ['Starting with a slack band', 'Leaning the torso back to cheat the rep'],
  },

  // =====================================================================
  // CHEST - MID (sternal head)
  // =====================================================================
  {
    id: 'barbell-bench-press', name: 'Barbell Bench Press', aliases: ['Flat Bench Press', 'Bench Press'],
    equipment: ['barbell', 'bench', 'rack'], pattern: 'push_horizontal', mechanic: 'compound',
    targets: { chest_mid: 1, chest_upper: 0.5, chest_lower: 0.5, delt_front: 0.5, triceps_short: 0.5 },
    level: 2, stress: { shoulder: 1 }, load: 'weight', unilateral: false, repRange: [6, 10],
    cues: ['Eyes under the bar, feet planted', 'Squeeze shoulder blades together', 'Touch the lower chest, elbows 45-60 degrees out', 'Press in a slight arc back over the shoulders'],
    mistakes: ['Lifting the hips off the bench', 'Bouncing the bar off the sternum', 'Wrists bent far back under the load'],
  },
  {
    id: 'db-bench-press', name: 'Dumbbell Bench Press', aliases: ['Flat DB Press'],
    equipment: ['dumbbell', 'bench'], pattern: 'push_horizontal', mechanic: 'compound',
    targets: { chest_mid: 1, chest_upper: 0.5, chest_lower: 0.5, delt_front: 0.5, triceps_short: 0.5 },
    level: 2, stress: { shoulder: 1 }, load: 'weight', unilateral: false, repRange: [8, 12],
    cues: ['Kick the dumbbells up from your thighs', 'Lower to chest level, elbows about 45 degrees', 'Keep wrists stacked over elbows', 'Press up and slightly together'],
    mistakes: ['Dropping the weights fast and losing control', 'Elbows flared straight out to the sides'],
  },
  {
    id: 'machine-chest-press', name: 'Machine Chest Press',
    equipment: ['machine'], pattern: 'push_horizontal', mechanic: 'compound',
    targets: { chest_mid: 1, chest_upper: 0.5, chest_lower: 0.5, delt_front: 0.5, triceps_short: 0.5 },
    level: 1, stress: { shoulder: 1 }, load: 'weight', unilateral: false, repRange: [8, 12],
    cues: ['Set the seat so handles line up with mid-chest', 'Keep back and shoulder blades on the pad', 'Press out without slamming into lockout', 'Control the return to a full stretch'],
    mistakes: ['Seat too high or low, loading the shoulders', 'Shoulders rolling forward off the pad'],
  },
  {
    id: 'pec-deck-fly', name: 'Pec Deck Fly', aliases: ['Butterfly', 'Machine Fly'],
    equipment: ['machine'], pattern: 'fly', mechanic: 'isolation',
    targets: { chest_mid: 1, chest_upper: 0.25, chest_lower: 0.25, delt_front: 0.25 },
    level: 1, stress: { shoulder: 1 }, load: 'weight', unilateral: false, repRange: [10, 15],
    cues: ['Set the handles level with your mid-chest', 'Keep a slight elbow bend throughout', 'Bring hands together and squeeze 1 second', 'Let the arms open slowly to a deep stretch'],
    mistakes: ['Letting the stack slam between reps', 'Start position so far back it strains the shoulder'],
  },
  {
    id: 'db-fly', name: 'Dumbbell Fly', aliases: ['Flat DB Fly'],
    equipment: ['dumbbell', 'bench'], pattern: 'fly', mechanic: 'isolation',
    targets: { chest_mid: 1, chest_upper: 0.25, chest_lower: 0.25, delt_front: 0.25 },
    level: 1, stress: { shoulder: 1 }, load: 'weight', unilateral: false, repRange: [10, 15],
    cues: ['Palms face each other, elbows slightly bent', 'Lower in a wide arc to chest level', 'Feel the stretch, then sweep back up', 'Stop just before the dumbbells touch'],
    mistakes: ['Locking the elbows straight under load', 'Lowering far below chest level'],
  },
  {
    id: 'db-floor-press', name: 'Dumbbell Floor Press',
    equipment: ['dumbbell'], pattern: 'push_horizontal', mechanic: 'compound',
    targets: { chest_mid: 1, delt_front: 0.5, triceps_short: 0.5 },
    level: 1, stress: {}, load: 'weight', unilateral: false, repRange: [8, 12],
    cues: ['Lie on the floor, knees bent, feet flat', 'Lower until upper arms rest on the floor', 'Pause briefly, then press', 'Keep elbows about 45 degrees from your body'],
    mistakes: ['Slamming the elbows into the floor', 'Flaring the elbows straight out'],
  },
  {
    id: 'push-up', name: 'Push-up', aliases: ['Press-up'],
    equipment: [], pattern: 'push_horizontal', mechanic: 'compound',
    targets: { chest_mid: 1, chest_upper: 0.25, chest_lower: 0.25, delt_front: 0.5, triceps_short: 0.5, abs: 0.25 },
    level: 1, stress: { wrist: 1 }, load: 'bodyweight', unilateral: false, repRange: [8, 20],
    cues: ['Hands just wider than shoulders', 'Brace abs and squeeze glutes', 'Lower until chest is a fist above the floor', 'Push the floor away to straight arms'],
    mistakes: ['Hips sagging or piking up', 'Only doing the top half of the rep', 'Elbows flared out to 90 degrees'],
    easier: 'incline-push-up', harder: 'decline-push-up',
  },
  {
    id: 'wall-push-up', name: 'Wall Push-up',
    equipment: [], pattern: 'push_horizontal', mechanic: 'compound',
    targets: { chest_mid: 1, delt_front: 0.5, triceps_short: 0.5 },
    level: 1, stress: {}, load: 'bodyweight', unilateral: false, repRange: [12, 25],
    cues: ['Stand about an arm length from a wall', 'Hands at chest height, shoulder-width', 'Keep the body straight as you lean in', 'Step further back to make it harder'],
    mistakes: ['Bending at the hips instead of staying straight', 'Standing so close there is no real range'],
    harder: 'incline-push-up',
  },
  {
    id: 'archer-push-up', name: 'Archer Push-up',
    equipment: [], pattern: 'push_horizontal', mechanic: 'compound',
    targets: { chest_mid: 1, delt_front: 0.5, triceps_short: 0.5 },
    level: 3, stress: { wrist: 1, shoulder: 1 }, load: 'bodyweight', unilateral: true, repRange: [4, 10],
    cues: ['Set hands very wide, fingers turned out', 'Shift your weight over one arm as you lower', 'Keep the other arm nearly straight', 'Alternate sides each rep or each set'],
    mistakes: ['Twisting the hips to escape the hard side', 'Bending the straight arm to share the load'],
    easier: 'decline-push-up',
  },
  {
    id: 'db-pullover', name: 'Dumbbell Pullover',
    equipment: ['dumbbell', 'bench'], pattern: 'pullover', mechanic: 'isolation',
    targets: { chest_mid: 1, lats: 0.5, chest_lower: 0.25, triceps_long: 0.25 },
    level: 1, stress: { shoulder: 1 }, load: 'weight', unilateral: false, repRange: [10, 15],
    cues: ['Cup one dumbbell with both palms', 'Keep a slight, fixed bend in the elbows', 'Lower behind your head to a comfortable stretch', 'Pull back over your chest, ribs down'],
    mistakes: ['Flaring the ribs and arching to fake range', 'Bending elbows so it becomes a triceps move'],
  },

  // =====================================================================
  // CHEST - LOWER (costal / abdominal fibres)
  // =====================================================================
  {
    id: 'chest-dip', name: 'Chest Dip', aliases: ['Dips', 'Parallel Bar Dip'],
    equipment: ['dip_bars'], pattern: 'push_decline', mechanic: 'compound',
    targets: { chest_lower: 1, chest_mid: 0.5, delt_front: 0.5, triceps_short: 0.5 },
    level: 2, stress: { shoulder: 2, elbow: 1 }, load: 'bodyweight', unilateral: false, repRange: [6, 12],
    cues: ['Lean the torso slightly forward', 'Lower until shoulders are just below elbows', 'Keep shoulders down, away from the ears', 'Press up without snapping the elbows'],
    mistakes: ['Sinking too deep with rounded shoulders', 'Swinging the legs to bounce out of the bottom'],
    easier: 'incline-push-up',
  },
  {
    id: 'decline-barbell-press', name: 'Decline Barbell Bench Press', aliases: ['Decline Bench'],
    equipment: ['barbell', 'bench', 'rack'], pattern: 'push_decline', mechanic: 'compound',
    targets: { chest_lower: 1, chest_mid: 0.5, triceps_short: 0.5, delt_front: 0.25 },
    level: 2, stress: { shoulder: 1 }, load: 'weight', unilateral: false, repRange: [6, 10],
    cues: ['Lock legs under the pads before unracking', 'Have a spotter hand off the bar', 'Lower to the bottom of your chest', 'Press straight up over the shoulders'],
    mistakes: ['Unracking alone from an awkward angle', 'Letting the bar drift toward the neck'],
  },
  {
    id: 'decline-db-press', name: 'Decline Dumbbell Press',
    equipment: ['dumbbell', 'bench'], pattern: 'push_decline', mechanic: 'compound',
    targets: { chest_lower: 1, chest_mid: 0.5, triceps_short: 0.5, delt_front: 0.25 },
    level: 2, stress: { shoulder: 1 }, load: 'weight', unilateral: false, repRange: [8, 12],
    cues: ['Use a gentle 15-30 degree decline, feet hooked', 'Lower the dumbbells to lower-chest level', 'Keep elbows about 45 degrees from the torso', 'Press up and slightly together'],
    mistakes: ['Decline so steep it cuts the range', 'Losing control while getting into position'],
  },
  {
    id: 'high-to-low-cable-fly', name: 'High-to-Low Cable Fly', aliases: ['Cable Crossover'],
    equipment: ['cable'], pattern: 'fly', mechanic: 'isolation',
    targets: { chest_lower: 1, chest_mid: 0.5 },
    level: 1, stress: { shoulder: 1 }, load: 'weight', unilateral: false, repRange: [10, 15],
    cues: ['Set both pulleys above head height', 'Step forward into a slight lean', 'Sweep the hands down toward your hips', 'Keep a soft elbow bend; squeeze at the bottom'],
    mistakes: ['Pressing the handles instead of sweeping', 'Rocking the torso to move the weight'],
  },
  {
    id: 'bridged-db-floor-press', name: 'Bridged Dumbbell Floor Press', aliases: ['Glute-Bridge Floor Press'],
    equipment: ['dumbbell'], pattern: 'push_decline', mechanic: 'compound',
    targets: { chest_lower: 1, chest_mid: 0.5, triceps_short: 0.5, glute_max: 0.25 },
    level: 1, stress: {}, load: 'weight', unilateral: false, repRange: [8, 12],
    cues: ['Lie on the floor and lift your hips into a bridge', 'Hold the bridge for the whole set', 'Lower until upper arms touch the floor', 'Press up over your lower chest'],
    mistakes: ['Letting the hips sag mid-set', 'Slamming the elbows into the floor'],
  },
  {
    id: 'incline-push-up', name: 'Incline Push-up', aliases: ['Hands-Elevated Push-up'],
    equipment: ['bench'], pattern: 'push_decline', mechanic: 'compound',
    targets: { chest_lower: 1, chest_mid: 0.5, triceps_short: 0.5, delt_front: 0.25 },
    level: 1, stress: { wrist: 1 }, load: 'bodyweight', unilateral: false, repRange: [10, 20],
    cues: ['Hands on a bench, box or sturdy table edge', 'Body straight from heels to head', 'Lower your lower chest to the edge', 'Use a lower surface as you get stronger'],
    mistakes: ['Using a surface that can slide or tip', 'Poking the head forward to fake depth'],
    easier: 'wall-push-up', harder: 'push-up',
  },
  {
    id: 'band-high-to-low-fly', name: 'Band High-to-Low Fly',
    equipment: ['band'], pattern: 'fly', mechanic: 'isolation',
    targets: { chest_lower: 1, chest_mid: 0.5 },
    level: 1, stress: {}, load: 'bodyweight', unilateral: false, repRange: [12, 20],
    cues: ['Anchor the band high in a closed door', 'Step forward until the band is taut', 'Sweep hands down and together at hip height', 'Let the band pull you back up slowly'],
    mistakes: ['Not checking that the door anchor is secure', 'Bending the elbows into a press'],
  },

  // =====================================================================
  // SHOULDERS - FRONT DELT
  // =====================================================================
  {
    id: 'barbell-overhead-press', name: 'Barbell Overhead Press', aliases: ['Military Press', 'OHP'],
    equipment: ['barbell', 'rack'], pattern: 'push_vertical', mechanic: 'compound',
    targets: { delt_front: 1, delt_side: 0.5, triceps_short: 0.5, chest_upper: 0.25, abs: 0.25 },
    level: 2, stress: { shoulder: 1, lower_back: 1 }, load: 'weight', unilateral: false, repRange: [6, 10],
    cues: ['Grip just outside the shoulders', 'Squeeze glutes and brace abs', 'Press up; move your head back, then through', 'Finish with the bar over mid-foot'],
    mistakes: ['Leaning back into a standing incline press', 'Pressing the bar out in front of the face'],
  },
  {
    id: 'seated-db-shoulder-press', name: 'Seated Dumbbell Shoulder Press', aliases: ['DB Shoulder Press'],
    equipment: ['dumbbell', 'bench'], pattern: 'push_vertical', mechanic: 'compound',
    targets: { delt_front: 1, delt_side: 0.5, triceps_short: 0.5 },
    level: 2, stress: { shoulder: 1 }, load: 'weight', unilateral: false, repRange: [8, 12],
    cues: ['Set the bench upright or one notch back', 'Start with the dumbbells at ear level', 'Press up without banging them together', 'Lower until elbows are just below shoulders'],
    mistakes: ['Arching the back off the backrest', 'Half reps that stop at forehead height'],
  },
  {
    id: 'machine-shoulder-press', name: 'Machine Shoulder Press',
    equipment: ['machine'], pattern: 'push_vertical', mechanic: 'compound',
    targets: { delt_front: 1, delt_side: 0.5, triceps_short: 0.5 },
    level: 1, stress: { shoulder: 1 }, load: 'weight', unilateral: false, repRange: [8, 12],
    cues: ['Set the seat so handles start at shoulder height', 'Keep your back flat against the pad', 'Press up smoothly, no hard lockout', 'Lower under control to the start'],
    mistakes: ['Seat too high, cutting the range short', 'Shrugging the shoulders as you press'],
  },
  {
    id: 'db-front-raise', name: 'Dumbbell Front Raise',
    equipment: ['dumbbell'], pattern: 'raise_front', mechanic: 'isolation',
    targets: { delt_front: 1, chest_upper: 0.25 },
    level: 1, stress: {}, load: 'weight', unilateral: false, repRange: [10, 15],
    cues: ['Stand tall with a slight bend in the elbows', 'Raise to shoulder height, thumbs up', 'Lower over 2-3 seconds', 'Alternate arms or lift both together'],
    mistakes: ['Swinging the torso to lift the weight', 'Raising well above head height'],
  },
  {
    id: 'landmine-press', name: 'Half-Kneeling Landmine Press',
    equipment: ['barbell'], pattern: 'push_vertical', mechanic: 'compound',
    targets: { delt_front: 1, chest_upper: 0.5, triceps_short: 0.5, obliques: 0.25 },
    level: 2, stress: {}, load: 'weight', unilateral: true, repRange: [8, 12],
    cues: ['Wedge one end of the bar in a corner or landmine', 'Kneel with the pressing-side knee down', 'Press up and forward along the bar path', 'Keep ribs down and glutes tight'],
    mistakes: ['Leaning sideways to finish the press', 'Letting the elbow flare far out'],
  },
  {
    id: 'pike-push-up', name: 'Pike Push-up',
    equipment: [], pattern: 'push_vertical', mechanic: 'compound',
    targets: { delt_front: 1, triceps_short: 0.5, delt_side: 0.25, chest_upper: 0.25 },
    level: 2, stress: { shoulder: 1, wrist: 1 }, load: 'bodyweight', unilateral: false, repRange: [6, 15],
    cues: ['Hips high, body in an upside-down V', 'Hands shoulder-width, eyes toward your feet', 'Lower the top of your head toward the floor', 'Press back up, pushing hips to the sky'],
    mistakes: ['Hips dropping into a normal push-up', 'Elbows flaring straight out'],
    harder: 'elevated-pike-push-up',
  },
  {
    id: 'elevated-pike-push-up', name: 'Feet-Elevated Pike Push-up',
    equipment: ['bench'], pattern: 'push_vertical', mechanic: 'compound',
    targets: { delt_front: 1, triceps_short: 0.5, delt_side: 0.25 },
    level: 2, stress: { shoulder: 1, wrist: 1 }, load: 'bodyweight', unilateral: false, repRange: [5, 12],
    cues: ['Feet on a box or bench, hips stacked high', 'Walk hands in until the torso is near vertical', 'Lower your head just in front of your hands', 'Press up to straight arms'],
    mistakes: ['Hands too far away, losing the vertical angle', 'Dropping fast onto the head'],
    easier: 'pike-push-up', harder: 'wall-handstand-push-up',
  },
  {
    id: 'wall-handstand-push-up', name: 'Wall Handstand Push-up', aliases: ['HSPU'],
    equipment: [], pattern: 'push_vertical', mechanic: 'compound',
    targets: { delt_front: 1, delt_side: 0.5, triceps_short: 0.5, traps: 0.25 },
    level: 3, stress: { shoulder: 1, wrist: 1, neck: 1 }, load: 'bodyweight', unilateral: false, repRange: [3, 8],
    cues: ['Kick up facing away from the wall', 'Put a folded mat under your head', 'Lower with control to a light head touch', 'Press up with core and glutes tight'],
    mistakes: ['Crashing onto the head on the way down', 'Arching hard off the wall'],
    easier: 'elevated-pike-push-up',
  },
  {
    id: 'band-overhead-press', name: 'Band Overhead Press',
    equipment: ['band'], pattern: 'push_vertical', mechanic: 'compound',
    targets: { delt_front: 1, triceps_short: 0.5, delt_side: 0.25 },
    level: 1, stress: {}, load: 'bodyweight', unilateral: false, repRange: [12, 20],
    cues: ['Stand on the band, hands at your shoulders', 'Brace abs and squeeze glutes', 'Press straight up to full extension', 'Lower slowly back to the shoulders'],
    mistakes: ['Using a band too light to get near failure', 'Leaning back to finish reps'],
  },
  {
    id: 'hindu-push-up', name: 'Hindu Push-up', aliases: ['Dand', 'Dands', 'Danda'],
    equipment: [], pattern: 'push_horizontal', mechanic: 'compound',
    targets: { delt_front: 1, chest_mid: 0.5, triceps_short: 0.5, lower_back: 0.25 },
    level: 2, stress: { wrist: 1, shoulder: 1, lower_back: 1 }, load: 'bodyweight', unilateral: false, repRange: [10, 25],
    cues: ['Start in a pike: hips high, hands wide', 'Swoop your chest low and forward past the hands', 'Finish arms straight, chest up, hips low', 'Push the hips back up to the pike'],
    mistakes: ['Dumping into the lower back at the top', 'Rushing so the swoop has no control'],
  },

  // =====================================================================
  // SHOULDERS - SIDE DELT
  // =====================================================================
  {
    id: 'db-lateral-raise', name: 'Dumbbell Lateral Raise', aliases: ['Side Raise', 'Side Lateral'],
    equipment: ['dumbbell'], pattern: 'raise_lateral', mechanic: 'isolation',
    targets: { delt_side: 1, delt_front: 0.25, traps: 0.25 },
    level: 1, stress: {}, load: 'weight', unilateral: false, repRange: [12, 20],
    cues: ['Lean slightly forward, elbows soft', 'Lead with the elbows out to the sides', 'Raise to shoulder height, not higher', 'Lower over 2-3 seconds'],
    mistakes: ['Swinging and shrugging the weight up', 'Going too heavy to reach shoulder height'],
  },
  {
    id: 'cable-lateral-raise', name: 'Cable Lateral Raise',
    equipment: ['cable'], pattern: 'raise_lateral', mechanic: 'isolation',
    targets: { delt_side: 1, traps: 0.25 },
    level: 1, stress: {}, load: 'weight', unilateral: true, repRange: [12, 20],
    cues: ['Set the pulley low, stand side-on', 'Hold the handle in the far hand', 'Raise the arm out to shoulder height', 'Let it return slowly across the body'],
    mistakes: ['Leaning away so the torso does the work', 'Bending the elbow more as you lift'],
  },
  {
    id: 'machine-lateral-raise', name: 'Machine Lateral Raise',
    equipment: ['machine'], pattern: 'raise_lateral', mechanic: 'isolation',
    targets: { delt_side: 1 },
    level: 1, stress: {}, load: 'weight', unilateral: false, repRange: [12, 20],
    cues: ['Line up your shoulders with the machine pivot', 'Push through the pads with your elbows', 'Pause at shoulder height', 'Lower slowly to the start'],
    mistakes: ['Seat height off, so pads ride up the arms', 'Shrugging to finish the rep'],
  },
  {
    id: 'lean-away-lateral-raise', name: 'Lean-Away Dumbbell Lateral Raise',
    equipment: ['dumbbell'], pattern: 'raise_lateral', mechanic: 'isolation',
    targets: { delt_side: 1 },
    level: 1, stress: {}, load: 'weight', unilateral: true, repRange: [10, 15],
    cues: ['Hold a pole or doorframe and lean away', 'Start with the dumbbell in front of your thigh', 'Raise it out to shoulder height', 'Keep the lean fixed for the whole set'],
    mistakes: ['Holding a door that can swing open', 'Pulling with the anchor arm to swing up'],
  },
  {
    id: 'wide-grip-upright-row', name: 'Wide-Grip Upright Row',
    equipment: ['barbell'], pattern: 'raise_lateral', mechanic: 'compound',
    targets: { delt_side: 1, traps: 0.5, delt_front: 0.25, biceps: 0.25 },
    level: 2, stress: { shoulder: 2, wrist: 1 }, load: 'weight', unilateral: false, repRange: [10, 15],
    cues: ['Grip clearly wider than the shoulders', 'Pull the elbows up and out', 'Stop when elbows reach shoulder height', 'Lower under control'],
    mistakes: ['Narrow grip that pinches the shoulder', 'Pulling the elbows far above the shoulders'],
  },
  {
    id: 'band-lateral-raise', name: 'Band Lateral Raise',
    equipment: ['band'], pattern: 'raise_lateral', mechanic: 'isolation',
    targets: { delt_side: 1 },
    level: 1, stress: {}, load: 'bodyweight', unilateral: false, repRange: [15, 25],
    cues: ['Stand on the band, one end in each hand', 'Lead with the elbows out to the sides', 'Pause briefly at shoulder height', 'Lower slowly against the band'],
    mistakes: ['Band too light to be challenging', 'Shrugging the band up with the traps'],
  },

  // =====================================================================
  // SHOULDERS - REAR DELT
  // =====================================================================
  {
    id: 'reverse-pec-deck', name: 'Reverse Pec Deck', aliases: ['Rear Delt Machine', 'Reverse Fly Machine'],
    equipment: ['machine'], pattern: 'fly_rear', mechanic: 'isolation',
    targets: { delt_rear: 1, upper_back: 0.5 },
    level: 1, stress: {}, load: 'weight', unilateral: false, repRange: [12, 20],
    cues: ['Face the pad, handles at shoulder height', 'Sweep the arms back in a wide arc', 'Stop when arms line up with your body', 'Keep the chest on the pad'],
    mistakes: ['Pinching shoulder blades so traps take over', 'Using momentum to fling the handles'],
  },
  {
    id: 'face-pull', name: 'Cable Face Pull',
    equipment: ['cable'], pattern: 'pull_horizontal', mechanic: 'compound',
    targets: { delt_rear: 1, upper_back: 0.5, traps: 0.25 },
    level: 1, stress: {}, load: 'weight', unilateral: false, repRange: [12, 20],
    cues: ['Set the rope between chest and face height', 'Pull toward your eyes, splitting the rope', 'Finish with hands beside ears, elbows high', 'Return slowly with the arms long'],
    mistakes: ['Leaning back and rowing with the body', 'Pulling to the chest instead of the face'],
  },
  {
    id: 'bent-over-db-rear-delt-fly', name: 'Bent-Over Dumbbell Rear Delt Fly', aliases: ['Reverse Fly'],
    equipment: ['dumbbell'], pattern: 'fly_rear', mechanic: 'isolation',
    targets: { delt_rear: 1, upper_back: 0.5 },
    level: 1, stress: { lower_back: 1 }, load: 'weight', unilateral: false, repRange: [12, 20],
    cues: ['Hinge until the torso is near parallel', 'Soft elbows, palms facing each other', 'Sweep the arms out wide, not back', 'Lower slowly while holding the hinge'],
    mistakes: ['Standing up as the set gets hard', 'Using heavy weights and swinging'],
  },
  {
    id: 'chest-supported-rear-delt-raise', name: 'Chest-Supported Rear Delt Raise',
    equipment: ['dumbbell', 'bench'], pattern: 'fly_rear', mechanic: 'isolation',
    targets: { delt_rear: 1, upper_back: 0.5 },
    level: 1, stress: {}, load: 'weight', unilateral: false, repRange: [12, 20],
    cues: ['Lie chest-down on an incline bench', 'Let the arms hang straight down', 'Raise the arms out wide to shoulder level', 'Pause, then lower slowly'],
    mistakes: ['Lifting the chest off the bench', 'Squeezing shoulder blades instead of moving arms'],
  },
  {
    id: 'band-pull-apart', name: 'Band Pull-Apart',
    equipment: ['band'], pattern: 'fly_rear', mechanic: 'isolation',
    targets: { delt_rear: 1, upper_back: 0.5 },
    level: 1, stress: {}, load: 'bodyweight', unilateral: false, repRange: [15, 25],
    cues: ['Hold the band at shoulder height, arms straight', 'Pull the band apart until it touches your chest', 'Keep the shoulders down', 'Return slowly; do not let it snap back'],
    mistakes: ['Bending the elbows to make it easier', 'Arching the lower back'],
  },
  {
    id: 'band-face-pull', name: 'Band Face Pull',
    equipment: ['band'], pattern: 'pull_horizontal', mechanic: 'compound',
    targets: { delt_rear: 1, upper_back: 0.5, traps: 0.25 },
    level: 1, stress: {}, load: 'bodyweight', unilateral: false, repRange: [15, 25],
    cues: ['Anchor the band at face height', 'Pull toward your forehead, elbows high', 'Rotate the hands back at the finish', 'Return slowly with the arms long'],
    mistakes: ['Elbows dropping into a low row', 'Door anchor not secure'],
  },
  {
    id: 'prone-t-raise', name: 'Prone T Raise', aliases: ['Floor T'],
    equipment: [], pattern: 'fly_rear', mechanic: 'isolation',
    targets: { delt_rear: 1, upper_back: 0.5 },
    level: 1, stress: {}, load: 'bodyweight', unilateral: false, repRange: [12, 20],
    cues: ['Lie face down, arms out in a T', 'Thumbs up, forehead on a folded towel', 'Lift the arms using the backs of the shoulders', 'Hold 2 seconds, lower slowly'],
    mistakes: ['Lifting the chest instead of the arms', 'Shrugging toward the ears'],
  },

  // =====================================================================
  // BACK - LATS
  // =====================================================================
  {
    id: 'pull-up', name: 'Pull-up', aliases: ['Pullup', 'Overhand Pull-up'],
    equipment: ['pullup_bar'], pattern: 'pull_vertical', mechanic: 'compound',
    targets: { lats: 1, upper_back: 0.5, biceps: 0.5, brachialis: 0.25, delt_rear: 0.25, forearms: 0.25 },
    level: 2, stress: { shoulder: 1, elbow: 1 }, load: 'bodyweight', unilateral: false, repRange: [5, 10],
    cues: ['Overhand grip just wider than shoulders', 'Start from a dead hang, shoulders set', 'Drive the elbows down toward your ribs', 'Chin over the bar, then lower fully'],
    mistakes: ['Kipping or swinging the legs', 'Half reps that never reach straight arms'],
    easier: 'band-assisted-pull-up', harder: 'archer-pull-up',
  },
  {
    id: 'chin-up', name: 'Chin-up', aliases: ['Underhand Pull-up'],
    equipment: ['pullup_bar'], pattern: 'pull_vertical', mechanic: 'compound',
    targets: { lats: 1, biceps: 0.5, upper_back: 0.5, brachialis: 0.25 },
    level: 2, stress: { elbow: 1, shoulder: 1 }, load: 'bodyweight', unilateral: false, repRange: [5, 10],
    cues: ['Underhand grip, about shoulder-width', 'Pull your chest toward the bar', 'Keep the legs still and core tight', 'Lower to straight arms every rep'],
    mistakes: ['Craning the neck to get the chin over', 'Dropping fast instead of lowering'],
    easier: 'pull-up-negative',
  },
  {
    id: 'pull-up-negative', name: 'Negative Pull-up', aliases: ['Eccentric Pull-up'],
    equipment: ['pullup_bar'], pattern: 'pull_vertical', mechanic: 'compound',
    targets: { lats: 1, upper_back: 0.5, biceps: 0.5 },
    level: 1, stress: { shoulder: 1, elbow: 1 }, load: 'bodyweight', unilateral: false, repRange: [3, 6],
    cues: ['Jump or step up so your chin is over the bar', 'Lower yourself over 4-5 seconds', 'Keep the shoulders down as you descend', 'Reset at the top for every rep'],
    mistakes: ['Dropping through the last half of the rep', 'Doing so many reps that form breaks'],
    easier: 'scapular-pull-up', harder: 'band-assisted-pull-up',
  },
  {
    id: 'band-assisted-pull-up', name: 'Band-Assisted Pull-up',
    equipment: ['pullup_bar', 'band'], pattern: 'pull_vertical', mechanic: 'compound',
    targets: { lats: 1, upper_back: 0.5, biceps: 0.5 },
    level: 1, stress: { shoulder: 1 }, load: 'bodyweight', unilateral: false, repRange: [5, 12],
    cues: ['Loop the band over the bar, foot or knee in it', 'Use the lightest band that allows 5 reps', 'Pull the elbows down toward your ribs', 'Control the band on the way down'],
    mistakes: ['Band slipping off the foot mid-rep', 'Letting the band bounce you out of the bottom'],
    easier: 'pull-up-negative', harder: 'pull-up',
  },
  {
    id: 'archer-pull-up', name: 'Archer Pull-up',
    equipment: ['pullup_bar'], pattern: 'pull_vertical', mechanic: 'compound',
    targets: { lats: 1, biceps: 0.5, upper_back: 0.5 },
    level: 3, stress: { shoulder: 1, elbow: 1 }, load: 'bodyweight', unilateral: true, repRange: [3, 8],
    cues: ['Take a wide overhand grip', 'Pull toward one hand as the other arm straightens', 'Lower with control to the centre', 'Alternate sides each rep'],
    mistakes: ['Bending the helper arm too much', 'Swinging to get over the bar'],
    easier: 'pull-up',
  },
  {
    id: 'lat-pulldown', name: 'Lat Pulldown', aliases: ['Pulldown'],
    equipment: ['cable'], pattern: 'pull_vertical', mechanic: 'compound',
    targets: { lats: 1, upper_back: 0.5, biceps: 0.5, delt_rear: 0.25 },
    level: 1, stress: {}, load: 'weight', unilateral: false, repRange: [8, 12],
    cues: ['Lock your thighs under the pad', 'Grip just outside the shoulders', 'Pull the bar to your upper chest', 'Let the arms fully straighten at the top'],
    mistakes: ['Leaning far back so it becomes a row', 'Pulling the bar behind the neck'],
  },
  {
    id: 'straight-arm-pulldown', name: 'Straight-Arm Cable Pulldown', aliases: ['Cable Pullover'],
    equipment: ['cable'], pattern: 'pullover', mechanic: 'isolation',
    targets: { lats: 1, triceps_long: 0.25 },
    level: 1, stress: {}, load: 'weight', unilateral: false, repRange: [10, 15],
    cues: ['Hinge slightly forward, arms long', 'Sweep the bar down to your thighs', 'Keep the elbows soft but fixed', 'Let the lats stretch at the top'],
    mistakes: ['Bending the elbows into a pushdown', 'Rounding the back to move the bar'],
  },
  {
    id: 'one-arm-db-row', name: 'One-Arm Dumbbell Row', aliases: ['Single-Arm DB Row'],
    equipment: ['dumbbell', 'bench'], pattern: 'pull_horizontal', mechanic: 'compound',
    targets: { lats: 1, upper_back: 0.5, biceps: 0.5, delt_rear: 0.25 },
    level: 1, stress: {}, load: 'weight', unilateral: true, repRange: [8, 12],
    cues: ['Knee and hand on a bench, back flat', 'Let the dumbbell hang to a full stretch', 'Pull the elbow back toward your hip', 'Lower slowly without twisting'],
    mistakes: ['Rotating the torso to heave the weight', 'Shrugging the dumbbell up to the shoulder'],
  },
  {
    id: 'split-stance-db-row', name: 'Split-Stance One-Arm Dumbbell Row',
    equipment: ['dumbbell'], pattern: 'pull_horizontal', mechanic: 'compound',
    targets: { lats: 1, upper_back: 0.5, biceps: 0.5, delt_rear: 0.25 },
    level: 2, stress: { lower_back: 1 }, load: 'weight', unilateral: true, repRange: [8, 12],
    cues: ['Stagger your feet, free hand on the front knee', 'Hinge until the torso is about 45 degrees', 'Drive the elbow toward your back pocket', 'Pause, then lower to a full stretch'],
    mistakes: ['Rounding the lower back', 'Standing a little taller every rep'],
  },
  {
    id: 'band-lat-pulldown', name: 'Band Lat Pulldown',
    equipment: ['band'], pattern: 'pull_vertical', mechanic: 'compound',
    targets: { lats: 1, biceps: 0.5, upper_back: 0.25 },
    level: 1, stress: {}, load: 'bodyweight', unilateral: false, repRange: [12, 20],
    cues: ['Anchor the band high on a door or bar', 'Kneel so the arms start straight overhead', 'Pull the elbows down to your sides', 'Return slowly to a full stretch'],
    mistakes: ['Kneeling so close the band goes slack', 'Leaning back so it becomes a row'],
  },

  // =====================================================================
  // BACK - UPPER BACK (rhomboids, mid-traps, teres)
  // =====================================================================
  {
    id: 'barbell-row', name: 'Barbell Bent-Over Row', aliases: ['Bent-Over Row', 'BB Row'],
    equipment: ['barbell'], pattern: 'pull_horizontal', mechanic: 'compound',
    targets: { upper_back: 1, lats: 0.5, delt_rear: 0.5, biceps: 0.5, lower_back: 0.5, forearms: 0.25 },
    level: 2, stress: { lower_back: 2 }, load: 'weight', unilateral: false, repRange: [6, 10],
    cues: ['Hinge to about 45 degrees, bar below shoulders', 'Brace hard and keep a flat back', 'Row the bar to your lower ribs', 'Lower to straight arms without standing up'],
    mistakes: ['Torso rising higher every rep', 'Jerking the bar up with the hips'],
  },
  {
    id: 'seated-cable-row', name: 'Seated Cable Row', aliases: ['Low Row', 'Cable Row'],
    equipment: ['cable'], pattern: 'pull_horizontal', mechanic: 'compound',
    targets: { upper_back: 1, lats: 0.5, biceps: 0.5, delt_rear: 0.25 },
    level: 1, stress: {}, load: 'weight', unilateral: false, repRange: [8, 12],
    cues: ['Sit tall with the knees slightly bent', 'Reach forward to stretch the upper back', 'Pull the handle to your belly button', 'Squeeze shoulder blades, then return slowly'],
    mistakes: ['Rocking the torso back and forth', 'Shrugging the shoulders up to the ears'],
  },
  {
    id: 'chest-supported-db-row', name: 'Chest-Supported Dumbbell Row', aliases: ['Incline DB Row'],
    equipment: ['dumbbell', 'bench'], pattern: 'pull_horizontal', mechanic: 'compound',
    targets: { upper_back: 1, lats: 0.5, delt_rear: 0.5, biceps: 0.25 },
    level: 1, stress: {}, load: 'weight', unilateral: false, repRange: [8, 12],
    cues: ['Lie chest-down on a 30-45 degree incline', 'Let the dumbbells hang straight down', 'Row the elbows back and slightly out', 'Pause, then lower to a full stretch'],
    mistakes: ['Lifting the chest off the pad', 'Cutting the stretch short at the bottom'],
  },
  {
    id: 'inverted-row', name: 'Inverted Row', aliases: ['Australian Pull-up', 'Body Row'],
    equipment: ['barbell', 'rack'], pattern: 'pull_horizontal', mechanic: 'compound',
    targets: { upper_back: 1, lats: 0.5, delt_rear: 0.5, biceps: 0.5 },
    level: 1, stress: {}, load: 'bodyweight', unilateral: false, repRange: [8, 15],
    cues: ['Set a bar at about waist height in a rack', 'Hang underneath with a straight body', 'Pull your chest to the bar', 'Lower to straight arms with control'],
    mistakes: ['Hips sagging toward the floor', 'Reaching with the chin instead of the chest'],
    easier: 'doorframe-row',
  },
  {
    id: 'db-bent-over-row', name: 'Dumbbell Bent-Over Row', aliases: ['Two-Arm DB Row'],
    equipment: ['dumbbell'], pattern: 'pull_horizontal', mechanic: 'compound',
    targets: { upper_back: 1, lats: 0.5, delt_rear: 0.5, biceps: 0.25, lower_back: 0.25 },
    level: 2, stress: { lower_back: 1 }, load: 'weight', unilateral: false, repRange: [8, 12],
    cues: ['Hinge to about 45 degrees, knees soft', 'Row both dumbbells to your lower ribs', 'Squeeze the shoulder blades at the top', 'Keep the back flat throughout'],
    mistakes: ['Rounding the back as you tire', 'Using the hips to swing the weights'],
  },
  {
    id: 'doorframe-row', name: 'Doorframe Row',
    equipment: [], pattern: 'pull_horizontal', mechanic: 'compound',
    targets: { upper_back: 1, lats: 0.5, biceps: 0.5, delt_rear: 0.25 },
    level: 1, stress: {}, load: 'bodyweight', unilateral: true, repRange: [10, 20],
    cues: ['Grip a solid doorframe edge, never the door', 'Feet close to the frame, lean back', 'Pull your chest toward your hand', 'Walk the feet closer to make it harder'],
    mistakes: ['Using a door or handle that can open or break', 'Twisting instead of pulling straight'],
    harder: 'inverted-row',
  },
  {
    id: 'band-row', name: 'Band Seated Row',
    equipment: ['band'], pattern: 'pull_horizontal', mechanic: 'compound',
    targets: { upper_back: 1, lats: 0.5, biceps: 0.25, delt_rear: 0.25 },
    level: 1, stress: {}, load: 'bodyweight', unilateral: false, repRange: [12, 20],
    cues: ['Sit with legs out, band looped round your feet', 'Sit tall with the arms long', 'Row the handles to your belly button', 'Squeeze 1 second, return slowly'],
    mistakes: ['Leaning back instead of rowing', 'Band too light for real effort'],
  },

  // =====================================================================
  // BACK - TRAPS (upper and lower trapezius)
  // =====================================================================
  {
    id: 'barbell-shrug', name: 'Barbell Shrug',
    equipment: ['barbell'], pattern: 'shrug', mechanic: 'isolation',
    targets: { traps: 1, forearms: 0.25 },
    level: 1, stress: {}, load: 'weight', unilateral: false, repRange: [8, 15],
    cues: ['Hold the bar at your thighs, arms straight', 'Lift the shoulders straight up to the ears', 'Pause 1 second at the top', 'Lower fully to stretch the traps'],
    mistakes: ['Rolling the shoulders in circles', 'Bending the elbows to pull the bar'],
  },
  {
    id: 'db-shrug', name: 'Dumbbell Shrug',
    equipment: ['dumbbell'], pattern: 'shrug', mechanic: 'isolation',
    targets: { traps: 1, forearms: 0.25 },
    level: 1, stress: {}, load: 'weight', unilateral: false, repRange: [10, 15],
    cues: ['Dumbbells at your sides, arms long', 'Shrug straight up toward your ears', 'Hold the top for a second', 'Lower all the way down'],
    mistakes: ['Tiny bouncing reps with a heavy weight', 'Pushing the head forward'],
  },
  {
    id: 'incline-db-y-raise', name: 'Incline Dumbbell Y Raise',
    equipment: ['dumbbell', 'bench'], pattern: 'raise_front', mechanic: 'isolation',
    targets: { traps: 1, delt_side: 0.5, delt_rear: 0.25 },
    level: 1, stress: {}, load: 'weight', unilateral: false, repRange: [10, 15],
    cues: ['Lie chest-down on a 30-45 degree incline', 'Thumbs up, arms in a Y shape', 'Raise the arms to ear level', 'Lower slowly, chest stays on the pad'],
    mistakes: ['Using weights so heavy you shrug', 'Arching the lower back to lift'],
  },
  {
    id: 'prone-y-raise', name: 'Prone Y Raise', aliases: ['Floor Y'],
    equipment: [], pattern: 'raise_front', mechanic: 'isolation',
    targets: { traps: 1, delt_rear: 0.25, delt_side: 0.25 },
    level: 1, stress: {}, load: 'bodyweight', unilateral: false, repRange: [10, 20],
    cues: ['Lie face down, arms overhead in a Y', 'Thumbs pointing to the ceiling', 'Lift the arms by drawing shoulder blades down', 'Hold 2 seconds, lower slowly'],
    mistakes: ['Lifting the head and chest instead', 'Shrugging the shoulders toward the ears'],
  },
  {
    id: 'scapular-pull-up', name: 'Scapular Pull-up', aliases: ['Scap Pull-up'],
    equipment: ['pullup_bar'], pattern: 'pull_vertical', mechanic: 'isolation',
    targets: { traps: 1, lats: 0.5 },
    level: 1, stress: { shoulder: 1 }, load: 'bodyweight', unilateral: false, repRange: [8, 15],
    cues: ['Hang from the bar with straight arms', 'Pull the shoulders down away from the ears', 'Rise a few centimetres, elbows stay straight', 'Relax back into a full hang'],
    mistakes: ['Bending the elbows into a mini pull-up', 'Swinging the legs'],
    harder: 'pull-up-negative',
  },

  // =====================================================================
  // BACK - LOWER BACK (spinal erectors)
  // =====================================================================
  {
    id: 'back-extension-45', name: '45-Degree Back Extension', aliases: ['Hyperextension', 'Roman Chair'],
    equipment: ['machine'], pattern: 'back_extension', mechanic: 'compound',
    targets: { lower_back: 1, glute_max: 0.5, hamstrings_hip: 0.5 },
    level: 1, stress: { lower_back: 1 }, load: 'bodyweight', unilateral: false, repRange: [10, 15],
    cues: ['Set the pad just below your hip bones', 'Lower by bending at the hips', 'Rise until the body forms a straight line', 'Hug a plate to the chest to add load'],
    mistakes: ['Overarching past straight at the top', 'Swinging up with momentum'],
  },
  {
    id: 'rack-pull', name: 'Rack Pull',
    equipment: ['barbell', 'rack'], pattern: 'hinge', mechanic: 'compound',
    targets: { lower_back: 1, glute_max: 0.5, traps: 0.5, upper_back: 0.5, forearms: 0.5 },
    level: 2, stress: { lower_back: 2 }, load: 'weight', unilateral: false, repRange: [5, 8],
    cues: ['Set the bar on pins just below the knees', 'Hinge, brace and grip tight', 'Push the hips forward to stand tall', 'Lower with a flat back to the pins'],
    mistakes: ['Rounding the back to break the bar off the pins', 'Leaning far back at lockout'],
  },
  {
    id: 'superman', name: 'Superman', aliases: ['Floor Back Extension'],
    equipment: [], pattern: 'back_extension', mechanic: 'isolation',
    targets: { lower_back: 1, glute_max: 0.25 },
    level: 1, stress: { lower_back: 1 }, load: 'bodyweight', unilateral: false, repRange: [10, 20],
    cues: ['Lie face down, arms overhead', 'Lift arms, chest and legs together', 'Hold 2-3 seconds at the top', 'Lower slowly and repeat'],
    mistakes: ['Cranking the neck back', 'Jerking up instead of lifting smoothly'],
  },
  {
    id: 'bird-dog', name: 'Bird Dog',
    equipment: [], pattern: 'core_anti_extension', mechanic: 'isolation',
    targets: { lower_back: 1, glute_max: 0.25, abs: 0.25 },
    level: 1, stress: {}, load: 'bodyweight', unilateral: true, repRange: [8, 12],
    cues: ['Start on hands and knees, back flat', 'Reach one arm and the opposite leg long', 'Hold 5-10 seconds without tilting the hips', 'Switch sides with control'],
    mistakes: ['Lifting the leg too high and arching', 'Rushing reps without the hold'],
  },

  // =====================================================================
  // ARMS - BICEPS
  // =====================================================================
  {
    id: 'barbell-curl', name: 'Barbell Curl', aliases: ['EZ-Bar Curl'],
    equipment: ['barbell'], pattern: 'curl', mechanic: 'isolation',
    targets: { biceps: 1, brachialis: 0.5, forearms: 0.25 },
    level: 1, stress: { wrist: 1 }, load: 'weight', unilateral: false, repRange: [8, 12],
    cues: ['Grip shoulder-width, elbows at your sides', 'Curl without letting elbows drift forward', 'Squeeze hard at the top', 'Lower all the way down slowly'],
    mistakes: ['Swinging the hips to start the curl', 'Stopping short of straight arms'],
  },
  {
    id: 'db-curl', name: 'Dumbbell Curl', aliases: ['DB Biceps Curl'],
    equipment: ['dumbbell'], pattern: 'curl', mechanic: 'isolation',
    targets: { biceps: 1, brachialis: 0.5, forearms: 0.25 },
    level: 1, stress: {}, load: 'weight', unilateral: false, repRange: [8, 15],
    cues: ['Palms forward, elbows pinned to your sides', 'Curl up, turning the pinkies slightly up', 'Pause and squeeze at the top', 'Lower over 2-3 seconds'],
    mistakes: ['Leaning back to swing the weight', 'Half reps near the top only'],
  },
  {
    id: 'incline-db-curl', name: 'Incline Dumbbell Curl',
    equipment: ['dumbbell', 'bench'], pattern: 'curl', mechanic: 'isolation',
    targets: { biceps: 1, brachialis: 0.5 },
    level: 1, stress: { shoulder: 1 }, load: 'weight', unilateral: false, repRange: [8, 15],
    cues: ['Set the bench to 45-60 degrees', 'Let the arms hang straight behind your torso', 'Curl without moving the upper arm', 'Lower to a full stretch'],
    mistakes: ['Elbows swinging forward as you curl', 'Bench so low it strains the shoulder'],
  },
  {
    id: 'preacher-curl', name: 'Preacher Curl', aliases: ['Scott Curl'],
    equipment: ['machine'], pattern: 'curl', mechanic: 'isolation',
    targets: { biceps: 1, brachialis: 0.5 },
    level: 1, stress: { elbow: 1 }, load: 'weight', unilateral: false, repRange: [8, 12],
    cues: ['Armpits snug against the top of the pad', 'Curl until the forearms are near vertical', 'Lower slowly to almost straight', 'Keep the wrists neutral'],
    mistakes: ['Dropping fast into a locked elbow', 'Lifting the hips off the seat to cheat'],
  },
  {
    id: 'bayesian-cable-curl', name: 'Bayesian Cable Curl', aliases: ['Behind-the-Body Cable Curl'],
    equipment: ['cable'], pattern: 'curl', mechanic: 'isolation',
    targets: { biceps: 1, brachialis: 0.5 },
    level: 1, stress: { shoulder: 1 }, load: 'weight', unilateral: true, repRange: [10, 15],
    cues: ['Face away from a low pulley, handle behind you', 'Step forward so the arm trails behind', 'Curl without letting the elbow drift', 'Lower to a full stretch'],
    mistakes: ['Elbow swinging forward to shorten the range', 'Standing so close there is no stretch'],
  },
  {
    id: 'band-curl', name: 'Band Curl',
    equipment: ['band'], pattern: 'curl', mechanic: 'isolation',
    targets: { biceps: 1, brachialis: 0.5 },
    level: 1, stress: {}, load: 'bodyweight', unilateral: false, repRange: [12, 20],
    cues: ['Stand on the band, palms forward', 'Elbows pinned to your sides', 'Curl to a full squeeze at the top', 'Lower slowly against the band'],
    mistakes: ['Band too light to get near failure', 'Elbows sliding forward'],
  },

  // =====================================================================
  // ARMS - BRACHIALIS (neutral / pronated elbow flexion)
  // =====================================================================
  {
    id: 'hammer-curl', name: 'Hammer Curl',
    equipment: ['dumbbell'], pattern: 'curl', mechanic: 'isolation',
    targets: { brachialis: 1, biceps: 0.5, forearms: 0.5 },
    level: 1, stress: {}, load: 'weight', unilateral: false, repRange: [8, 15],
    cues: ['Palms face each other throughout', 'Elbows stay at your sides', 'Curl up to shoulder level', 'Lower slowly to straight arms'],
    mistakes: ['Swinging the body to lift', 'Turning it into a front raise'],
  },
  {
    id: 'rope-hammer-curl', name: 'Cable Rope Hammer Curl',
    equipment: ['cable'], pattern: 'curl', mechanic: 'isolation',
    targets: { brachialis: 1, biceps: 0.5, forearms: 0.5 },
    level: 1, stress: {}, load: 'weight', unilateral: false, repRange: [10, 15],
    cues: ['Low pulley, rope held with a neutral grip', 'Elbows fixed at your sides', 'Curl the rope toward your shoulders', 'Lower fully under control'],
    mistakes: ['Leaning back to pull the stack', 'Shoulders rolling forward'],
  },
  {
    id: 'reverse-barbell-curl', name: 'Reverse-Grip Curl', aliases: ['Reverse Curl'],
    equipment: ['barbell'], pattern: 'curl', mechanic: 'isolation',
    targets: { brachialis: 1, forearms: 0.5, biceps: 0.25 },
    level: 1, stress: { wrist: 1 }, load: 'weight', unilateral: false, repRange: [10, 15],
    cues: ['Overhand grip, shoulder-width', 'Keep the wrists straight, knuckles up', 'Curl with the elbows pinned', 'Lower slowly to full extension'],
    mistakes: ['Wrists bending back under the load', 'Going too heavy and swinging'],
  },
  {
    id: 'zottman-curl', name: 'Zottman Curl',
    equipment: ['dumbbell'], pattern: 'curl', mechanic: 'isolation',
    targets: { brachialis: 1, biceps: 0.5, forearms: 0.5 },
    level: 1, stress: {}, load: 'weight', unilateral: false, repRange: [8, 12],
    cues: ['Curl up with the palms facing up', 'Turn the palms down at the top', 'Lower slowly with the palms down', 'Turn them back up at the bottom'],
    mistakes: ['Rushing the slow lowering phase', 'Rotating halfway instead of at the top'],
  },
  {
    id: 'band-hammer-curl', name: 'Band Hammer Curl',
    equipment: ['band'], pattern: 'curl', mechanic: 'isolation',
    targets: { brachialis: 1, biceps: 0.5, forearms: 0.5 },
    level: 1, stress: {}, load: 'bodyweight', unilateral: false, repRange: [12, 20],
    cues: ['Stand on the band, palms facing in', 'Elbows locked to your sides', 'Curl up to shoulder height', 'Control the band back down'],
    mistakes: ['Too little band tension at the bottom', 'Letting the elbows travel forward'],
  },

  // =====================================================================
  // ARMS - FOREARMS (wrist flexors/extensors, grip)
  // =====================================================================
  {
    id: 'db-wrist-curl', name: 'Dumbbell Wrist Curl',
    equipment: ['dumbbell', 'bench'], pattern: 'wrist_curl', mechanic: 'isolation',
    targets: { forearms: 1 },
    level: 1, stress: { wrist: 1 }, load: 'weight', unilateral: false, repRange: [12, 20],
    cues: ['Forearms on a bench, palms up', 'Let the dumbbells roll to your fingertips', 'Curl the wrists up as high as possible', 'Move only at the wrist'],
    mistakes: ['Lifting the forearms off the bench', 'Bouncing through tiny reps'],
  },
  {
    id: 'db-reverse-wrist-curl', name: 'Dumbbell Reverse Wrist Curl',
    equipment: ['dumbbell', 'bench'], pattern: 'wrist_curl', mechanic: 'isolation',
    targets: { forearms: 1 },
    level: 1, stress: { wrist: 1 }, load: 'weight', unilateral: false, repRange: [12, 20],
    cues: ['Forearms on a bench, palms down', 'Lift the backs of the hands up', 'Pause, then lower slowly', 'Use a light weight'],
    mistakes: ['Going heavy and jerking', 'Letting the elbows lift off'],
  },
  {
    id: 'dead-hang', name: 'Dead Hang', aliases: ['Bar Hang'],
    equipment: ['pullup_bar'], pattern: 'pull_vertical', mechanic: 'isolation',
    targets: { forearms: 1, lats: 0.25 },
    level: 1, stress: { shoulder: 1 }, load: 'time', unilateral: false, repRange: [20, 60],
    cues: ['Overhand grip, shoulder-width', 'Hang with straight arms, feet off the floor', 'Keep the shoulders gently engaged', 'Breathe steadily; add time each week'],
    mistakes: ['Sagging fully into a sore shoulder', 'Swinging around on the bar'],
  },
  {
    id: 'farmer-carry', name: 'Farmer Carry', aliases: ['Farmer Walk'],
    equipment: ['dumbbell'], pattern: 'carry', mechanic: 'compound',
    targets: { forearms: 1, traps: 0.5, obliques: 0.25, glute_med: 0.25 },
    level: 1, stress: {}, load: 'time', unilateral: false, repRange: [30, 60],
    cues: ['Heavy dumbbells or kettlebells at your sides', 'Stand tall, shoulders back', 'Walk with short, steady steps', 'Grip hard; set down before the grip fails'],
    mistakes: ['Leaning forward or to one side', 'Dropping the weights carelessly'],
  },

  // =====================================================================
  // ARMS - TRICEPS LONG HEAD (shoulder flexed / overhead)
  // =====================================================================
  {
    id: 'overhead-cable-extension', name: 'Overhead Cable Triceps Extension',
    equipment: ['cable'], pattern: 'triceps_overhead', mechanic: 'isolation',
    targets: { triceps_long: 1, triceps_short: 0.5 },
    level: 1, stress: { elbow: 1, shoulder: 1 }, load: 'weight', unilateral: false, repRange: [10, 15],
    cues: ['Face away from the pulley, rope behind head', 'Elbows point forward, close to your head', 'Extend the arms fully overhead', 'Lower into a deep stretch behind the head'],
    mistakes: ['Elbows flaring wide apart', 'Arching the lower back'],
  },
  {
    id: 'overhead-db-extension', name: 'Overhead Dumbbell Triceps Extension', aliases: ['French Press', 'Overhead Triceps Extension'],
    equipment: ['dumbbell'], pattern: 'triceps_overhead', mechanic: 'isolation',
    targets: { triceps_long: 1, triceps_short: 0.5 },
    level: 1, stress: { elbow: 1, shoulder: 1 }, load: 'weight', unilateral: false, repRange: [10, 15],
    cues: ['Hold one dumbbell overhead with both hands', 'Keep the elbows pointing up, near your head', 'Lower behind the head to a deep stretch', 'Extend to straight arms'],
    mistakes: ['Elbows drifting wide', 'Arching the back to push it up'],
  },
  {
    id: 'ez-skull-crusher', name: 'EZ-Bar Skull Crusher', aliases: ['Lying Triceps Extension'],
    equipment: ['barbell', 'bench'], pattern: 'triceps_extension', mechanic: 'isolation',
    targets: { triceps_long: 1, triceps_short: 0.5 },
    level: 2, stress: { elbow: 1 }, load: 'weight', unilateral: false, repRange: [8, 12],
    cues: ['Lie on a bench, bar over your forehead', 'Angle the upper arms slightly back', 'Bend the elbows to lower the bar behind the head', 'Extend without moving the upper arms'],
    mistakes: ['Elbows flaring out', 'Turning it into a close-grip press'],
  },
  {
    id: 'db-skull-crusher', name: 'Dumbbell Skull Crusher', aliases: ['DB Lying Triceps Extension'],
    equipment: ['dumbbell', 'bench'], pattern: 'triceps_extension', mechanic: 'isolation',
    targets: { triceps_long: 1, triceps_short: 0.5 },
    level: 1, stress: { elbow: 1 }, load: 'weight', unilateral: false, repRange: [10, 15],
    cues: ['Lie back, dumbbells above shoulders, palms in', 'Lower beside your head by bending the elbows', 'Keep the upper arms still and slightly back', 'Extend fully and repeat'],
    mistakes: ['Letting the upper arms swing', 'Lowering too fast near the head'],
  },
  {
    id: 'sphinx-push-up', name: 'Sphinx Push-up', aliases: ['Floor Triceps Extension'],
    equipment: [], pattern: 'triceps_extension', mechanic: 'isolation',
    targets: { triceps_long: 1, triceps_short: 0.5 },
    level: 2, stress: { elbow: 1, wrist: 1 }, load: 'bodyweight', unilateral: false, repRange: [6, 15],
    cues: ['Start in a forearm plank, hands flat', 'Press through the palms to straighten the arms', 'Keep the body straight, hips level', 'Lower back onto the forearms with control'],
    mistakes: ['Piking the hips up to help', 'Slamming the elbows into the floor'],
    easier: 'bench-triceps-extension',
  },
  {
    id: 'bench-triceps-extension', name: 'Bodyweight Triceps Extension', aliases: ['Bench Skull Crusher'],
    equipment: ['bench'], pattern: 'triceps_extension', mechanic: 'isolation',
    targets: { triceps_long: 1, triceps_short: 0.5, abs: 0.25 },
    level: 2, stress: { elbow: 1 }, load: 'bodyweight', unilateral: false, repRange: [8, 15],
    cues: ['Hands on a bench or sturdy table edge', 'Body straight, feet stepped back', 'Bend the elbows to drop the head under the edge', 'Push back to straight arms'],
    mistakes: ['Using a surface that can slide', 'Bending at the hips instead of the elbows'],
    harder: 'sphinx-push-up',
  },
  {
    id: 'band-overhead-triceps-extension', name: 'Band Overhead Triceps Extension',
    equipment: ['band'], pattern: 'triceps_overhead', mechanic: 'isolation',
    targets: { triceps_long: 1, triceps_short: 0.5 },
    level: 1, stress: {}, load: 'bodyweight', unilateral: false, repRange: [12, 20],
    cues: ['Stand on the band in a split stance', 'Hold the band behind your head, elbows up', 'Extend the arms overhead', 'Lower slowly into the stretch'],
    mistakes: ['Elbows flaring out', 'Band too light for real effort'],
  },

  // =====================================================================
  // ARMS - TRICEPS SHORT HEADS (lateral + medial)
  // =====================================================================
  {
    id: 'cable-pushdown', name: 'Cable Triceps Pushdown', aliases: ['Rope Pushdown', 'Triceps Pushdown'],
    equipment: ['cable'], pattern: 'triceps_extension', mechanic: 'isolation',
    targets: { triceps_short: 1, triceps_long: 0.5 },
    level: 1, stress: {}, load: 'weight', unilateral: false, repRange: [10, 15],
    cues: ['High pulley, elbows pinned to your sides', 'Push down until the arms are straight', 'Squeeze for 1 second at the bottom', 'Let the forearms rise to just above parallel'],
    mistakes: ['Leaning over to push with body weight', 'Elbows drifting forward and back'],
  },
  {
    id: 'close-grip-bench-press', name: 'Close-Grip Bench Press', aliases: ['CGBP'],
    equipment: ['barbell', 'bench', 'rack'], pattern: 'push_horizontal', mechanic: 'compound',
    targets: { triceps_short: 1, chest_mid: 0.5, delt_front: 0.5, triceps_long: 0.25 },
    level: 2, stress: { wrist: 1, elbow: 1, shoulder: 1 }, load: 'weight', unilateral: false, repRange: [6, 10],
    cues: ['Grip about shoulder-width', 'Tuck the elbows close to your sides', 'Lower the bar to your lower chest', 'Press up to full lockout'],
    mistakes: ['Grip so narrow the wrists bend', 'Flaring the elbows like a normal bench'],
  },
  {
    id: 'triceps-dip', name: 'Triceps Dip', aliases: ['Upright Dip'],
    equipment: ['dip_bars'], pattern: 'push_decline', mechanic: 'compound',
    targets: { triceps_short: 1, chest_lower: 0.5, delt_front: 0.5, triceps_long: 0.25 },
    level: 2, stress: { shoulder: 2, elbow: 1 }, load: 'bodyweight', unilateral: false, repRange: [6, 12],
    cues: ['Keep the torso upright', 'Lower until the elbows reach about 90 degrees', 'Keep the elbows tucked back', 'Press to straight arms'],
    mistakes: ['Sinking deep with the shoulders rolling forward', 'Leaning forward into a chest dip'],
    easier: 'bench-dip',
  },
  {
    id: 'db-kickback', name: 'Dumbbell Triceps Kickback',
    equipment: ['dumbbell'], pattern: 'triceps_extension', mechanic: 'isolation',
    targets: { triceps_short: 1, triceps_long: 0.25 },
    level: 1, stress: {}, load: 'weight', unilateral: true, repRange: [12, 20],
    cues: ['Hinge forward, upper arm parallel to the floor', 'Keep the upper arm fixed by your side', 'Extend until the arm is straight', 'Squeeze, then lower slowly'],
    mistakes: ['Upper arm dropping as you tire', 'Swinging the weight'],
  },
  {
    id: 'diamond-push-up', name: 'Diamond Push-up',
    equipment: [], pattern: 'push_horizontal', mechanic: 'compound',
    targets: { triceps_short: 1, chest_mid: 0.5, delt_front: 0.5 },
    level: 2, stress: { wrist: 1, elbow: 1 }, load: 'bodyweight', unilateral: false, repRange: [6, 15],
    cues: ['Hands together under the chest in a diamond', 'Elbows track back along your sides', 'Lower your chest to your hands', 'Keep the body straight throughout'],
    mistakes: ['Elbows flaring wide', 'Hips sagging'],
    easier: 'close-grip-push-up',
  },
  {
    id: 'close-grip-push-up', name: 'Close-Grip Push-up',
    equipment: [], pattern: 'push_horizontal', mechanic: 'compound',
    targets: { triceps_short: 1, chest_mid: 0.5, delt_front: 0.5 },
    level: 1, stress: { wrist: 1 }, load: 'bodyweight', unilateral: false, repRange: [8, 15],
    cues: ['Hands shoulder-width or slightly narrower', 'Elbows brush your ribs on the way down', 'Lower until the chest nears the floor', 'Lock the arms out at the top'],
    mistakes: ['Elbows drifting wide', 'Shortening the range at the bottom'],
    harder: 'diamond-push-up',
  },
  {
    id: 'bench-dip', name: 'Bench Dip', aliases: ['Chair Dip'],
    equipment: ['bench'], pattern: 'push_decline', mechanic: 'compound',
    targets: { triceps_short: 1, delt_front: 0.5, chest_lower: 0.25 },
    level: 1, stress: { shoulder: 2, wrist: 1 }, load: 'bodyweight', unilateral: false, repRange: [10, 20],
    cues: ['Hands on a bench edge, fingers forward', 'Keep the hips close to the bench', 'Lower until elbows reach 90 degrees, no deeper', 'Press back to straight arms'],
    mistakes: ['Dropping too deep and straining the shoulders', 'Using a chair that can slide'],
    harder: 'triceps-dip',
  },

  // =====================================================================
  // LEGS - QUADS
  // =====================================================================
  {
    id: 'barbell-back-squat', name: 'Barbell Back Squat', aliases: ['Squat', 'Back Squat'],
    equipment: ['barbell', 'rack'], pattern: 'squat', mechanic: 'compound',
    targets: { quads: 1, glute_max: 0.5, adductors: 0.5, lower_back: 0.25 },
    level: 2, stress: { knee: 1, lower_back: 1, hip: 1 }, load: 'weight', unilateral: false, repRange: [6, 10],
    cues: ['Bar on the upper back, feet shoulder-width', 'Brace your core before every rep', 'Sit down between the heels, knees out', 'Drive up with the chest proud'],
    mistakes: ['Knees caving inward', 'Heels lifting off the floor', 'Cutting depth well above parallel'],
  },
  {
    id: 'front-squat', name: 'Barbell Front Squat',
    equipment: ['barbell', 'rack'], pattern: 'squat', mechanic: 'compound',
    targets: { quads: 1, glute_max: 0.5, adductors: 0.5, upper_back: 0.25 },
    level: 3, stress: { knee: 1, wrist: 1, lower_back: 1 }, load: 'weight', unilateral: false, repRange: [6, 10],
    cues: ['Bar on the front delts, elbows high', 'Squat straight down, torso upright', 'Let the knees travel forward over the toes', 'Drive the elbows up as you stand'],
    mistakes: ['Elbows dropping so the bar rolls forward', 'Rounding the upper back'],
  },
  {
    id: 'leg-press', name: 'Leg Press',
    equipment: ['machine'], pattern: 'squat', mechanic: 'compound',
    targets: { quads: 1, glute_max: 0.5, adductors: 0.5 },
    level: 1, stress: { knee: 1, lower_back: 1 }, load: 'weight', unilateral: false, repRange: [8, 15],
    cues: ['Feet shoulder-width in the middle of the plate', 'Lower until knees pass 90 degrees if comfortable', 'Keep the lower back flat on the pad', 'Press up without locking the knees'],
    mistakes: ['Hips rolling off the pad at the bottom', 'Snapping the knees straight at the top'],
  },
  {
    id: 'leg-extension', name: 'Leg Extension',
    equipment: ['machine'], pattern: 'leg_extension', mechanic: 'isolation',
    targets: { quads: 1 },
    level: 1, stress: { knee: 1 }, load: 'weight', unilateral: false, repRange: [10, 15],
    cues: ['Line up your knees with the machine pivot', 'Pad sits just above the ankles', 'Extend to straight legs and squeeze', 'Lower slowly into a deep bend'],
    mistakes: ['Kicking the weight up fast', 'Lifting the hips off the seat'],
  },
  {
    id: 'goblet-squat', name: 'Goblet Squat',
    equipment: ['dumbbell'], pattern: 'squat', mechanic: 'compound',
    targets: { quads: 1, glute_max: 0.5, adductors: 0.5, abs: 0.25 },
    level: 1, stress: { knee: 1 }, load: 'weight', unilateral: false, repRange: [8, 15],
    cues: ['Hold a dumbbell or kettlebell at your chest', 'Feet shoulder-width, toes slightly out', 'Sit between the heels, elbows inside knees', 'Stand by pushing through the whole foot'],
    mistakes: ['Chest collapsing forward', 'Heels lifting off the floor'],
  },
  {
    id: 'db-bulgarian-split-squat', name: 'Dumbbell Bulgarian Split Squat', aliases: ['Rear-Foot-Elevated Split Squat'],
    equipment: ['dumbbell', 'bench'], pattern: 'lunge', mechanic: 'compound',
    targets: { quads: 1, glute_max: 0.5, adductors: 0.5 },
    level: 2, stress: { knee: 1 }, load: 'weight', unilateral: true, repRange: [8, 12],
    cues: ['Rear foot laces-down on a bench', 'Front foot far enough out to sink straight down', 'Lower until the back knee nears the floor', 'Drive up through the front foot'],
    mistakes: ['Front foot too close, heel lifting', 'Pushing off with the back leg'],
  },
  {
    id: 'db-reverse-lunge', name: 'Dumbbell Reverse Lunge',
    equipment: ['dumbbell'], pattern: 'lunge', mechanic: 'compound',
    targets: { quads: 1, glute_max: 0.5, adductors: 0.25 },
    level: 2, stress: { knee: 1 }, load: 'weight', unilateral: true, repRange: [8, 12],
    cues: ['Step back into a long stride', 'Lower the back knee toward the floor', 'Keep the front knee over mid-foot', 'Push through the front heel to return'],
    mistakes: ['Stepping so narrow you lose balance', 'Torso pitching far forward'],
  },
  {
    id: 'db-step-up', name: 'Dumbbell Step-up',
    equipment: ['dumbbell', 'bench'], pattern: 'lunge', mechanic: 'compound',
    targets: { quads: 1, glute_max: 0.5 },
    level: 2, stress: { knee: 1 }, load: 'weight', unilateral: true, repRange: [8, 12],
    cues: ['Use a sturdy box or bench about knee height', 'Place the whole foot on the box', 'Drive up through the top leg', 'Lower slowly; do not push off the floor'],
    mistakes: ['Bouncing off the bottom foot', 'Using a box that can tip'],
  },
  {
    id: 'bodyweight-squat', name: 'Bodyweight Squat', aliases: ['Air Squat'],
    equipment: [], pattern: 'squat', mechanic: 'compound',
    targets: { quads: 1, glute_max: 0.5, adductors: 0.25 },
    level: 1, stress: {}, load: 'bodyweight', unilateral: false, repRange: [15, 30],
    cues: ['Feet shoulder-width, arms forward', 'Sit the hips back and down', 'Go as deep as you can with heels down', 'Stand tall and squeeze the glutes'],
    mistakes: ['Knees caving inward', 'Rising onto the toes'],
    harder: 'split-squat',
  },
  {
    id: 'hindu-squat', name: 'Hindu Squat', aliases: ['Baithak', 'Bethak', 'Baithaks'],
    equipment: [], pattern: 'squat', mechanic: 'compound',
    targets: { quads: 1, glute_max: 0.25, calves: 0.25 },
    level: 2, stress: { knee: 1 }, load: 'bodyweight', unilateral: false, repRange: [20, 50],
    cues: ['Feet hip-width, arms out in front', 'Rise onto the toes as you sink down', 'Swing the arms back as you descend', 'Stand and swing the arms forward in rhythm'],
    mistakes: ['Knees collapsing inward at the bottom', 'Going so fast you lose balance'],
    easier: 'bodyweight-squat',
  },
  {
    id: 'split-squat', name: 'Split Squat', aliases: ['Static Lunge'],
    equipment: [], pattern: 'lunge', mechanic: 'compound',
    targets: { quads: 1, glute_max: 0.5, adductors: 0.25 },
    level: 1, stress: { knee: 1 }, load: 'bodyweight', unilateral: true, repRange: [10, 20],
    cues: ['Take a long stride, back heel up', 'Drop straight down', 'Bring the back knee close to the floor', 'Push through the front foot to rise'],
    mistakes: ['Front heel lifting', 'Leaning far forward'],
    easier: 'bodyweight-squat', harder: 'bulgarian-split-squat-bw',
  },
  {
    id: 'bulgarian-split-squat-bw', name: 'Bodyweight Bulgarian Split Squat',
    equipment: ['bench'], pattern: 'lunge', mechanic: 'compound',
    targets: { quads: 1, glute_max: 0.5, adductors: 0.5 },
    level: 2, stress: { knee: 1 }, load: 'bodyweight', unilateral: true, repRange: [10, 20],
    cues: ['Rear foot on a chair or bench', 'Sink straight down with control', 'Bring the back knee near the floor', 'Drive up through the front foot'],
    mistakes: ['Front foot too close to the bench', 'Using a chair that slides'],
    easier: 'split-squat', harder: 'pistol-squat',
  },
  {
    id: 'pistol-squat', name: 'Pistol Squat', aliases: ['Single-Leg Squat'],
    equipment: [], pattern: 'squat', mechanic: 'compound',
    targets: { quads: 1, glute_max: 0.5, glute_med: 0.25, adductors: 0.25 },
    level: 3, stress: { knee: 2 }, load: 'bodyweight', unilateral: true, repRange: [3, 8],
    cues: ['Stand on one leg, the other leg out front', 'Reach the arms forward for balance', 'Sink all the way down under control', 'Drive up without the free foot touching'],
    mistakes: ['Heel lifting off the floor', 'Collapsing into the bottom position'],
    easier: 'bulgarian-split-squat-bw',
  },
  {
    id: 'sissy-squat', name: 'Sissy Squat',
    equipment: [], pattern: 'leg_extension', mechanic: 'isolation',
    targets: { quads: 1 },
    level: 2, stress: { knee: 2 }, load: 'bodyweight', unilateral: false, repRange: [8, 15],
    cues: ['Hold a wall or doorframe for balance', 'Rise onto the toes and lean back', 'Push the knees forward as you lower', 'Keep a straight line from knees to head'],
    mistakes: ['Bending at the hips into a normal squat', 'Going deeper than your knees tolerate'],
  },
  {
    id: 'wall-sit', name: 'Wall Sit',
    equipment: [], pattern: 'squat', mechanic: 'isolation',
    targets: { quads: 1, glute_max: 0.25 },
    level: 1, stress: { knee: 1 }, load: 'time', unilateral: false, repRange: [30, 60],
    cues: ['Back flat against the wall', 'Slide down until the knees are near 90 degrees', 'Keep the knees over the ankles', 'Breathe steadily and hold'],
    mistakes: ['Pushing on the thighs with the hands', 'Sitting too high to be challenging'],
  },

  // =====================================================================
  // LEGS - HAMSTRINGS (hip extension bias)
  // =====================================================================
  {
    id: 'romanian-deadlift', name: 'Romanian Deadlift', aliases: ['RDL'],
    equipment: ['barbell'], pattern: 'hinge', mechanic: 'compound',
    targets: { hamstrings_hip: 1, glute_max: 0.5, lower_back: 0.5, adductors: 0.5, forearms: 0.25 },
    level: 2, stress: { lower_back: 1 }, load: 'weight', unilateral: false, repRange: [6, 10],
    cues: ['Start standing, bar against your thighs', 'Push the hips back with soft knees', 'Slide the bar down close to your legs', 'Stop at a deep hamstring stretch, then stand'],
    mistakes: ['Rounding the back to reach lower', 'Squatting the weight down'],
  },
  {
    id: 'db-romanian-deadlift', name: 'Dumbbell Romanian Deadlift', aliases: ['DB RDL'],
    equipment: ['dumbbell'], pattern: 'hinge', mechanic: 'compound',
    targets: { hamstrings_hip: 1, glute_max: 0.5, lower_back: 0.5, adductors: 0.5 },
    level: 2, stress: { lower_back: 1 }, load: 'weight', unilateral: false, repRange: [8, 12],
    cues: ['Dumbbells in front of your thighs', 'Hinge the hips back, knees slightly bent', 'Keep the weights close to your legs', 'Stand by driving the hips forward'],
    mistakes: ['Letting the dumbbells drift forward', 'Rounding the lower back'],
  },
  {
    id: 'single-leg-db-rdl', name: 'Single-Leg Dumbbell RDL',
    equipment: ['dumbbell'], pattern: 'hinge', mechanic: 'compound',
    targets: { hamstrings_hip: 1, glute_max: 0.5, glute_med: 0.25 },
    level: 2, stress: {}, load: 'weight', unilateral: true, repRange: [8, 12],
    cues: ['Dumbbell in the hand opposite the standing leg', 'Hinge forward as the free leg reaches back', 'Keep the hips square to the floor', 'Stand tall, squeezing the glute'],
    mistakes: ['Hips opening toward the ceiling', 'Rounding the back for depth'],
    easier: 'single-leg-rdl-bw',
  },
  {
    id: 'barbell-good-morning', name: 'Barbell Good Morning',
    equipment: ['barbell', 'rack'], pattern: 'hinge', mechanic: 'compound',
    targets: { hamstrings_hip: 1, glute_max: 0.5, lower_back: 0.5, adductors: 0.25 },
    level: 2, stress: { lower_back: 2 }, load: 'weight', unilateral: false, repRange: [8, 12],
    cues: ['Bar on the upper back, knees soft', 'Push the hips back as the torso tilts forward', 'Keep the back flat', 'Return by driving the hips forward'],
    mistakes: ['Rounding the spine under load', 'Going heavy before the hinge is solid'],
  },
  {
    id: 'single-leg-rdl-bw', name: 'Single-Leg Romanian Deadlift', aliases: ['Bodyweight Single-Leg RDL'],
    equipment: [], pattern: 'hinge', mechanic: 'compound',
    targets: { hamstrings_hip: 1, glute_max: 0.5, glute_med: 0.25 },
    level: 2, stress: {}, load: 'bodyweight', unilateral: true, repRange: [10, 15],
    cues: ['Stand on one leg with a slight knee bend', 'Hinge forward, reaching the hands to the floor', 'The back leg rises in line with the torso', 'Pause at the stretch, then stand'],
    mistakes: ['Twisting the hips open', 'Rushing the reps without control'],
    harder: 'single-leg-db-rdl',
  },
  {
    id: 'band-good-morning', name: 'Band Good Morning',
    equipment: ['band'], pattern: 'hinge', mechanic: 'compound',
    targets: { hamstrings_hip: 1, glute_max: 0.5, lower_back: 0.5 },
    level: 1, stress: { lower_back: 1 }, load: 'bodyweight', unilateral: false, repRange: [12, 20],
    cues: ['Stand on the band, loop it over the upper back', 'Hinge the hips back with soft knees', 'Keep the back flat', 'Stand tall against the band'],
    mistakes: ['Band riding up onto the neck', 'Rounding the back'],
  },

  // =====================================================================
  // LEGS - HAMSTRINGS (knee flexion bias)
  // =====================================================================
  {
    id: 'seated-leg-curl', name: 'Seated Leg Curl',
    equipment: ['machine'], pattern: 'leg_curl', mechanic: 'isolation',
    targets: { hamstrings_knee: 1, calves: 0.25 },
    level: 1, stress: {}, load: 'weight', unilateral: false, repRange: [10, 15],
    cues: ['Back against the pad, knees at the pivot', 'Lock the thigh pad down firmly', 'Curl the heels under the seat', 'Return slowly to nearly straight'],
    mistakes: ['Thigh pad loose so the hips lift', 'Cutting the stretch short at the top'],
  },
  {
    id: 'lying-leg-curl', name: 'Lying Leg Curl', aliases: ['Prone Leg Curl'],
    equipment: ['machine'], pattern: 'leg_curl', mechanic: 'isolation',
    targets: { hamstrings_knee: 1, calves: 0.25 },
    level: 1, stress: {}, load: 'weight', unilateral: false, repRange: [10, 15],
    cues: ['Kneecaps just off the edge of the pad', 'Press the hips into the bench', 'Curl the heels toward your glutes', 'Lower slowly to straight'],
    mistakes: ['Hips lifting to cheat the weight up', 'Kicking up fast'],
  },
  {
    id: 'db-lying-leg-curl', name: 'Dumbbell Lying Leg Curl',
    equipment: ['dumbbell', 'bench'], pattern: 'leg_curl', mechanic: 'isolation',
    targets: { hamstrings_knee: 1 },
    level: 2, stress: {}, load: 'weight', unilateral: false, repRange: [10, 15],
    cues: ['Lie face down, knees at the bench edge', 'Grip a light dumbbell between your feet', 'Curl the heels toward your glutes', 'Lower slowly, hips pressed down'],
    mistakes: ['Dumbbell slipping from the feet', 'Lifting the hips to finish the rep'],
  },
  {
    id: 'sliding-leg-curl', name: 'Sliding Leg Curl', aliases: ['Towel Leg Curl'],
    equipment: [], pattern: 'leg_curl', mechanic: 'isolation',
    targets: { hamstrings_knee: 1, glute_max: 0.5, hamstrings_hip: 0.25 },
    level: 1, stress: {}, load: 'bodyweight', unilateral: false, repRange: [8, 15],
    cues: ['Lie on your back, heels on a towel or in socks', 'Lift the hips into a bridge', 'Slide the heels out slowly, then curl them in', 'Keep the hips high throughout'],
    mistakes: ['Hips dropping as the heels slide out', 'Using a floor with too much grip'],
    harder: 'single-leg-sliding-leg-curl',
  },
  {
    id: 'single-leg-sliding-leg-curl', name: 'Single-Leg Sliding Leg Curl',
    equipment: [], pattern: 'leg_curl', mechanic: 'isolation',
    targets: { hamstrings_knee: 1, glute_max: 0.5, hamstrings_hip: 0.25 },
    level: 2, stress: {}, load: 'bodyweight', unilateral: true, repRange: [6, 12],
    cues: ['Bridge up with one heel on a towel', 'Hold the other leg off the floor', 'Slide out slowly and curl back in', 'Keep the pelvis level'],
    mistakes: ['Hips rotating to one side', 'Dropping the hips at full extension'],
    easier: 'sliding-leg-curl', harder: 'nordic-curl-negative',
  },
  {
    id: 'nordic-curl-negative', name: 'Nordic Curl Negative', aliases: ['Eccentric Nordic'],
    equipment: [], pattern: 'leg_curl', mechanic: 'isolation',
    targets: { hamstrings_knee: 1 },
    level: 2, stress: { knee: 1 }, load: 'bodyweight', unilateral: false, repRange: [3, 8],
    cues: ['Kneel on a pad, heels under a heavy sofa', 'Keep a straight line from knees to head', 'Lean forward as slowly as you can', 'Catch yourself with your hands, push back up'],
    mistakes: ['Bending at the hips to escape the load', 'Using an anchor that shifts or lifts'],
    easier: 'single-leg-sliding-leg-curl', harder: 'nordic-curl',
  },
  {
    id: 'nordic-curl', name: 'Nordic Hamstring Curl', aliases: ['Nordic Curl', 'NHE'],
    equipment: [], pattern: 'leg_curl', mechanic: 'isolation',
    targets: { hamstrings_knee: 1 },
    level: 3, stress: { knee: 1 }, load: 'bodyweight', unilateral: false, repRange: [3, 6],
    cues: ['Anchor the heels securely, knees padded', 'Lower under control with the hips straight', 'Pull yourself back up with the hamstrings', 'Use a small hand push only if needed'],
    mistakes: ['Piking at the hips', 'Doing too many reps too soon'],
    easier: 'nordic-curl-negative',
  },

  // =====================================================================
  // LEGS - GLUTE MAX
  // =====================================================================
  {
    id: 'barbell-hip-thrust', name: 'Barbell Hip Thrust',
    equipment: ['barbell', 'bench'], pattern: 'hip_thrust', mechanic: 'compound',
    targets: { glute_max: 1, hamstrings_hip: 0.25, quads: 0.25, adductors: 0.25 },
    level: 2, stress: {}, load: 'weight', unilateral: false, repRange: [8, 12],
    cues: ['Upper back on the bench edge, padded bar on hips', 'Feet flat so shins are vertical at the top', 'Drive the hips up with the chin tucked', 'Squeeze the glutes hard at the top'],
    mistakes: ['Overarching the lower back at the top', 'Feet too far out, shifting work to hamstrings'],
  },
  {
    id: 'db-hip-thrust', name: 'Dumbbell Hip Thrust',
    equipment: ['dumbbell', 'bench'], pattern: 'hip_thrust', mechanic: 'compound',
    targets: { glute_max: 1, hamstrings_hip: 0.25, quads: 0.25 },
    level: 1, stress: {}, load: 'weight', unilateral: false, repRange: [10, 15],
    cues: ['Upper back on a bench, dumbbell on your hips', 'Feet flat, about shoulder-width', 'Drive the hips up until the body is level', 'Pause and squeeze at the top'],
    mistakes: ['Arching the back instead of extending the hips', 'Rushing past the top squeeze'],
  },
  {
    id: 'single-leg-hip-thrust', name: 'Single-Leg Hip Thrust',
    equipment: ['bench'], pattern: 'hip_thrust', mechanic: 'compound',
    targets: { glute_max: 1, hamstrings_hip: 0.25, glute_med: 0.25 },
    level: 1, stress: {}, load: 'bodyweight', unilateral: true, repRange: [8, 15],
    cues: ['Upper back on a bench or sofa edge', 'One foot planted, the other knee to the chest', 'Drive the hips up through the heel', 'Keep the pelvis level at the top'],
    mistakes: ['Hips tilting to one side', 'Pushing through the toes'],
    easier: 'single-leg-glute-bridge',
  },
  {
    id: 'glute-bridge', name: 'Glute Bridge', aliases: ['Hip Bridge'],
    equipment: [], pattern: 'hip_thrust', mechanic: 'compound',
    targets: { glute_max: 1, hamstrings_hip: 0.25 },
    level: 1, stress: {}, load: 'bodyweight', unilateral: false, repRange: [12, 25],
    cues: ['Lie on your back, knees bent, feet flat', 'Drive through the heels to lift the hips', 'Squeeze the glutes at the top', 'Lower slowly'],
    mistakes: ['Arching the lower back', 'Feet too far from the hips'],
    harder: 'single-leg-glute-bridge',
  },
  {
    id: 'single-leg-glute-bridge', name: 'Single-Leg Glute Bridge',
    equipment: [], pattern: 'hip_thrust', mechanic: 'compound',
    targets: { glute_max: 1, hamstrings_hip: 0.25, glute_med: 0.25 },
    level: 1, stress: {}, load: 'bodyweight', unilateral: true, repRange: [10, 20],
    cues: ['Lie on your back, one foot planted', 'Hold the other leg straight in the air', 'Drive the hips up through the planted heel', 'Keep the pelvis level'],
    mistakes: ['Hips dropping on the free-leg side', 'Pushing through the toes'],
    easier: 'glute-bridge', harder: 'single-leg-hip-thrust',
  },
  {
    id: 'cable-pull-through', name: 'Cable Pull-Through',
    equipment: ['cable'], pattern: 'hinge', mechanic: 'compound',
    targets: { glute_max: 1, hamstrings_hip: 0.5 },
    level: 1, stress: {}, load: 'weight', unilateral: false, repRange: [10, 15],
    cues: ['Face away from a low pulley, rope between legs', 'Hinge the hips back, arms long', 'Snap the hips forward to stand tall', 'Squeeze the glutes; do not lean back'],
    mistakes: ['Squatting instead of hinging', 'Pulling with the arms'],
  },
  {
    id: 'kettlebell-swing', name: 'Kettlebell Swing', aliases: ['KB Swing'],
    equipment: ['kettlebell'], pattern: 'hinge', mechanic: 'compound',
    targets: { glute_max: 1, hamstrings_hip: 0.5, lower_back: 0.25, forearms: 0.25 },
    level: 2, stress: { lower_back: 1 }, load: 'weight', unilateral: false, repRange: [10, 20],
    cues: ['Hike the bell back between your legs', 'Snap the hips forward to float it to chest height', 'Arms stay loose; the hips do the work', 'Let it fall, then hinge again'],
    mistakes: ['Squatting the swing instead of hinging', 'Lifting the bell with the shoulders'],
  },
  {
    id: 'conventional-deadlift', name: 'Conventional Deadlift', aliases: ['Deadlift'],
    equipment: ['barbell'], pattern: 'hinge', mechanic: 'compound',
    targets: { glute_max: 1, hamstrings_hip: 0.5, lower_back: 0.5, quads: 0.5, adductors: 0.5, traps: 0.25, forearms: 0.25 },
    level: 2, stress: { lower_back: 2, hip: 1 }, load: 'weight', unilateral: false, repRange: [5, 8],
    cues: ['Bar over mid-foot, shins close to the bar', 'Hinge and grip, chest up, back flat', 'Push the floor away, bar close to the legs', 'Finish with the glutes, not by leaning back'],
    mistakes: ['Rounding the lower back off the floor', 'Bar drifting away from the legs'],
  },

  // =====================================================================
  // LEGS - GLUTE MED
  // =====================================================================
  {
    id: 'machine-hip-abduction', name: 'Machine Hip Abduction', aliases: ['Abductor Machine'],
    equipment: ['machine'], pattern: 'hip_abduction', mechanic: 'isolation',
    targets: { glute_med: 1, glute_max: 0.25 },
    level: 1, stress: {}, load: 'weight', unilateral: false, repRange: [12, 20],
    cues: ['Sit tall, pads on the outside of the knees', 'Push the knees out as wide as you can', 'Pause, then return slowly', 'A slight forward lean adds more glute'],
    mistakes: ['Letting the weight stack slam', 'Bouncing through half reps'],
  },
  {
    id: 'cable-hip-abduction', name: 'Cable Hip Abduction',
    equipment: ['cable'], pattern: 'hip_abduction', mechanic: 'isolation',
    targets: { glute_med: 1 },
    level: 1, stress: {}, load: 'weight', unilateral: true, repRange: [12, 20],
    cues: ['Ankle strap on the leg furthest from the pulley', 'Hold the frame for balance', 'Sweep the leg out to the side', 'Keep the toes forward, torso upright'],
    mistakes: ['Leaning the torso to lift higher', 'Turning the toes up to the ceiling'],
  },
  {
    id: 'side-lying-hip-abduction', name: 'Side-Lying Hip Abduction', aliases: ['Side Leg Raise'],
    equipment: [], pattern: 'hip_abduction', mechanic: 'isolation',
    targets: { glute_med: 1 },
    level: 1, stress: {}, load: 'bodyweight', unilateral: true, repRange: [12, 25],
    cues: ['Lie on your side, bottom knee bent', 'Top leg straight, slightly behind the body', 'Lift the heel toward the ceiling', 'Lower slowly, hips stacked'],
    mistakes: ['Rolling back so the hip flexors lift', 'Swinging the leg forward'],
    harder: 'side-plank-hip-abduction',
  },
  {
    id: 'side-plank-hip-abduction', name: 'Side Plank with Hip Abduction',
    equipment: [], pattern: 'hip_abduction', mechanic: 'compound',
    targets: { glute_med: 1, obliques: 0.5 },
    level: 2, stress: { shoulder: 1 }, load: 'bodyweight', unilateral: true, repRange: [8, 15],
    cues: ['Side plank on the forearm, body straight', 'Raise the top leg up, then lower', 'Keep the hips lifted throughout', 'Elbow stays under the shoulder'],
    mistakes: ['Hips sagging toward the floor', 'Rotating the chest toward the floor'],
    easier: 'side-lying-hip-abduction',
  },
  {
    id: 'band-lateral-walk', name: 'Band Lateral Walk', aliases: ['Monster Walk', 'Band Side Walk'],
    equipment: ['band'], pattern: 'hip_abduction', mechanic: 'isolation',
    targets: { glute_med: 1, glute_max: 0.25 },
    level: 1, stress: {}, load: 'bodyweight', unilateral: false, repRange: [10, 20],
    cues: ['Mini band just above the knees or at ankles', 'Sit into a half squat, chest up', 'Step sideways, leading with the heel', 'Keep constant tension on the band'],
    mistakes: ['Letting the knees cave in', 'Standing up tall between steps'],
  },

  // =====================================================================
  // LEGS - ADDUCTORS
  // =====================================================================
  {
    id: 'machine-hip-adduction', name: 'Machine Hip Adduction', aliases: ['Adductor Machine'],
    equipment: ['machine'], pattern: 'hip_adduction', mechanic: 'isolation',
    targets: { adductors: 1 },
    level: 1, stress: {}, load: 'weight', unilateral: false, repRange: [12, 20],
    cues: ['Set the start width to a comfortable stretch', 'Squeeze the knees together', 'Pause, then open slowly', 'Sit tall against the pad'],
    mistakes: ['Start width too wide for your hips', 'Slamming the pads together'],
  },
  {
    id: 'copenhagen-plank', name: 'Copenhagen Plank', aliases: ['Copenhagen Adduction'],
    equipment: ['bench'], pattern: 'hip_adduction', mechanic: 'compound',
    targets: { adductors: 1, obliques: 0.5 },
    level: 2, stress: { hip: 1, knee: 1 }, load: 'time', unilateral: true, repRange: [15, 40],
    cues: ['Side plank with the top foot on a bench', 'Lift the bottom leg up to meet the bench', 'Keep a straight line from head to feet', 'Start with short holds'],
    mistakes: ['Hips sagging', 'Holding through groin pain'],
    easier: 'copenhagen-plank-short',
  },
  {
    id: 'copenhagen-plank-short', name: 'Short-Lever Copenhagen Plank',
    equipment: ['bench'], pattern: 'hip_adduction', mechanic: 'compound',
    targets: { adductors: 1, obliques: 0.5 },
    level: 1, stress: { hip: 1 }, load: 'time', unilateral: true, repRange: [20, 45],
    cues: ['Side plank with the top knee on a bench', 'Press the knee down into the bench', 'Lift the hips into a straight line', 'Breathe and hold'],
    mistakes: ['Hips piking back', 'Shoulder shrugging up toward the ear'],
    easier: 'side-lying-adduction', harder: 'copenhagen-plank',
  },
  {
    id: 'cossack-squat', name: 'Cossack Squat',
    equipment: [], pattern: 'lunge', mechanic: 'compound',
    targets: { adductors: 1, quads: 0.5, glute_max: 0.5 },
    level: 2, stress: { knee: 1, hip: 1 }, load: 'bodyweight', unilateral: true, repRange: [6, 12],
    cues: ['Very wide stance, toes slightly out', 'Shift into one hip, the other leg straight', 'Keep the heel of the bent leg down', 'Push back to the centre and switch'],
    mistakes: ['Heel lifting on the bent leg', 'Rounding the back to get lower'],
  },
  {
    id: 'db-lateral-lunge', name: 'Dumbbell Lateral Lunge', aliases: ['Side Lunge'],
    equipment: ['dumbbell'], pattern: 'lunge', mechanic: 'compound',
    targets: { adductors: 1, quads: 0.5, glute_max: 0.5 },
    level: 2, stress: { knee: 1, hip: 1 }, load: 'weight', unilateral: true, repRange: [8, 12],
    cues: ['Hold a dumbbell at your chest', 'Step wide to the side and sit into that hip', 'Keep the trailing leg straight', 'Push off to return'],
    mistakes: ['Knee caving inward past the toes', 'Chest dropping far forward'],
  },
  {
    id: 'side-lying-adduction', name: 'Side-Lying Hip Adduction', aliases: ['Inner Thigh Raise'],
    equipment: [], pattern: 'hip_adduction', mechanic: 'isolation',
    targets: { adductors: 1 },
    level: 1, stress: {}, load: 'bodyweight', unilateral: true, repRange: [12, 25],
    cues: ['Lie on your side, top leg bent in front', 'Keep the bottom leg straight', 'Lift the bottom leg toward the ceiling', 'Lower slowly'],
    mistakes: ['Rolling back onto the hips', 'Swinging the leg up'],
    harder: 'copenhagen-plank-short',
  },

  // =====================================================================
  // LEGS - CALVES
  // =====================================================================
  {
    id: 'standing-calf-raise-machine', name: 'Standing Calf Raise',
    equipment: ['machine'], pattern: 'calf_raise', mechanic: 'isolation',
    targets: { calves: 1 },
    level: 1, stress: {}, load: 'weight', unilateral: false, repRange: [8, 15],
    cues: ['Balls of the feet on the edge, knees straight', 'Lower the heels into a deep stretch', 'Pause 1-2 seconds at the bottom', 'Rise as high as possible'],
    mistakes: ['Bouncing out of the bottom', 'Bending the knees to cheat'],
  },
  {
    id: 'seated-calf-raise', name: 'Seated Calf Raise',
    equipment: ['machine'], pattern: 'calf_raise', mechanic: 'isolation',
    targets: { calves: 1 },
    level: 1, stress: {}, load: 'weight', unilateral: false, repRange: [10, 20],
    cues: ['Pad on the lower thighs, balls of feet on the step', 'Lower the heels slowly to a full stretch', 'Pause at the bottom', 'Press up to a full squeeze'],
    mistakes: ['Half reps near the top only', 'Rushing the reps'],
  },
  {
    id: 'single-leg-db-calf-raise', name: 'Single-Leg Dumbbell Calf Raise',
    equipment: ['dumbbell'], pattern: 'calf_raise', mechanic: 'isolation',
    targets: { calves: 1 },
    level: 1, stress: {}, load: 'weight', unilateral: true, repRange: [8, 15],
    cues: ['Stand on one foot on a stair edge', 'Hold a dumbbell and a rail for balance', 'Drop the heel into a deep stretch', 'Rise as high as you can'],
    mistakes: ['Bending the knee to bounce', 'Rolling onto the outer edge of the foot'],
    easier: 'single-leg-calf-raise',
  },
  {
    id: 'db-seated-calf-raise', name: 'Dumbbell Seated Calf Raise',
    equipment: ['dumbbell', 'bench'], pattern: 'calf_raise', mechanic: 'isolation',
    targets: { calves: 1 },
    level: 1, stress: {}, load: 'weight', unilateral: false, repRange: [12, 20],
    cues: ['Sit on a bench, balls of the feet on a step', 'Rest the dumbbells on your knees', 'Lower the heels slowly, then rise', 'Pause at both ends'],
    mistakes: ['Bouncing through tiny reps', 'No step, so there is no stretch'],
  },
  {
    id: 'bodyweight-calf-raise', name: 'Bodyweight Calf Raise',
    equipment: [], pattern: 'calf_raise', mechanic: 'isolation',
    targets: { calves: 1 },
    level: 1, stress: {}, load: 'bodyweight', unilateral: false, repRange: [15, 30],
    cues: ['Stand with the balls of the feet on a step', 'Lower the heels below the step', 'Rise all the way onto the toes', 'Pause at the top and bottom'],
    mistakes: ['Bouncing quickly with no pause', 'Skipping the stretch at the bottom'],
    harder: 'single-leg-calf-raise',
  },
  {
    id: 'single-leg-calf-raise', name: 'Single-Leg Calf Raise',
    equipment: [], pattern: 'calf_raise', mechanic: 'isolation',
    targets: { calves: 1 },
    level: 1, stress: {}, load: 'bodyweight', unilateral: true, repRange: [10, 20],
    cues: ['One foot on a step, a hand on the wall', 'Drop the heel into a deep stretch', 'Rise as high as possible', 'Lower slowly over 2 seconds'],
    mistakes: ['Bending the knee to bounce', 'Leaning on the wall to lift yourself'],
    easier: 'bodyweight-calf-raise', harder: 'single-leg-db-calf-raise',
  },

  // =====================================================================
  // CORE - ABS (rectus abdominis)
  // =====================================================================
  {
    id: 'cable-crunch', name: 'Cable Crunch', aliases: ['Kneeling Cable Crunch'],
    equipment: ['cable'], pattern: 'core_flexion', mechanic: 'isolation',
    targets: { abs: 1, obliques: 0.25 },
    level: 1, stress: {}, load: 'weight', unilateral: false, repRange: [10, 15],
    cues: ['Kneel facing a high pulley, rope by your head', 'Keep the hips still', 'Curl the ribs down toward the pelvis', 'Return slowly to a long spine'],
    mistakes: ['Sitting back onto the heels to pull', 'Pulling with the arms'],
  },
  {
    id: 'hanging-leg-raise', name: 'Hanging Leg Raise',
    equipment: ['pullup_bar'], pattern: 'core_flexion', mechanic: 'compound',
    targets: { abs: 1, obliques: 0.25, forearms: 0.25 },
    level: 2, stress: { shoulder: 1 }, load: 'bodyweight', unilateral: false, repRange: [8, 15],
    cues: ['Dead hang with the legs together', 'Raise the legs by curling the pelvis up', 'Lift the toes to bar height or higher', 'Lower slowly without swinging'],
    mistakes: ['Swinging for momentum', 'Lifting from the hips without curling the pelvis'],
    easier: 'hanging-knee-raise',
  },
  {
    id: 'hanging-knee-raise', name: 'Hanging Knee Raise',
    equipment: ['pullup_bar'], pattern: 'core_flexion', mechanic: 'compound',
    targets: { abs: 1, forearms: 0.25 },
    level: 1, stress: { shoulder: 1 }, load: 'bodyweight', unilateral: false, repRange: [10, 15],
    cues: ['Dead hang, shoulders gently engaged', 'Bring the knees up toward the chest', 'Tilt the pelvis up at the top', 'Lower slowly to stop any swing'],
    mistakes: ['Swinging the body to lift the knees', 'Stopping at hip height with no curl'],
    easier: 'reverse-crunch', harder: 'hanging-leg-raise',
  },
  {
    id: 'crunch', name: 'Crunch', aliases: ['Floor Crunch'],
    equipment: [], pattern: 'core_flexion', mechanic: 'isolation',
    targets: { abs: 1 },
    level: 1, stress: {}, load: 'bodyweight', unilateral: false, repRange: [12, 25],
    cues: ['Lie on your back, knees bent', 'Fingertips at the temples, not pulling the head', 'Curl the shoulders up, ribs toward the hips', 'Lower slowly'],
    mistakes: ['Yanking the neck forward', 'Sitting all the way up using the hip flexors'],
  },
  {
    id: 'reverse-crunch', name: 'Reverse Crunch',
    equipment: [], pattern: 'core_flexion', mechanic: 'isolation',
    targets: { abs: 1 },
    level: 1, stress: {}, load: 'bodyweight', unilateral: false, repRange: [10, 20],
    cues: ['Lie on your back, knees bent at 90 degrees', 'Curl the hips up off the floor', 'Bring the knees toward the chest', 'Lower the hips slowly'],
    mistakes: ['Swinging the legs for momentum', 'Just moving the legs without lifting hips'],
    harder: 'hanging-knee-raise',
  },
  {
    id: 'plank', name: 'Plank', aliases: ['Front Plank', 'Forearm Plank'],
    equipment: [], pattern: 'core_anti_extension', mechanic: 'compound',
    targets: { abs: 1, obliques: 0.25 },
    level: 1, stress: {}, load: 'time', unilateral: false, repRange: [20, 60],
    cues: ['Forearms under the shoulders', 'Squeeze the glutes and brace the abs', 'Keep a straight line from head to heels', 'Breathe steadily'],
    mistakes: ['Hips sagging toward the floor', 'Hips piked up high'],
  },
  {
    id: 'dead-bug', name: 'Dead Bug',
    equipment: [], pattern: 'core_anti_extension', mechanic: 'isolation',
    targets: { abs: 1 },
    level: 1, stress: {}, load: 'bodyweight', unilateral: false, repRange: [8, 12],
    cues: ['Lie on your back, arms up, knees at 90 degrees', 'Press the lower back into the floor', 'Lower the opposite arm and leg slowly', 'Return and switch sides'],
    mistakes: ['Lower back arching off the floor', 'Moving too fast to control'],
  },

  // =====================================================================
  // CORE - OBLIQUES
  // =====================================================================
  {
    id: 'cable-woodchop', name: 'Cable Woodchop',
    equipment: ['cable'], pattern: 'core_rotation', mechanic: 'compound',
    targets: { obliques: 1, abs: 0.25 },
    level: 1, stress: {}, load: 'weight', unilateral: true, repRange: [10, 15],
    cues: ['Set the pulley high, stand side-on', 'Pull diagonally down across the body', 'Rotate through the torso, arms long', 'Return slowly with control'],
    mistakes: ['Pulling with the arms only', 'Twisting from the lower back'],
  },
  {
    id: 'pallof-press', name: 'Pallof Press',
    equipment: ['cable'], pattern: 'core_rotation', mechanic: 'isolation',
    targets: { obliques: 1, abs: 0.5 },
    level: 1, stress: {}, load: 'weight', unilateral: true, repRange: [10, 15],
    cues: ['Stand side-on to the pulley at chest height', 'Hold the handle at your chest', 'Press straight out without rotating', 'Hold 2 seconds, bring it back'],
    mistakes: ['Letting the torso twist toward the pulley', 'Standing too close for real tension'],
  },
  {
    id: 'side-plank', name: 'Side Plank',
    equipment: [], pattern: 'core_lateral', mechanic: 'compound',
    targets: { obliques: 1, glute_med: 0.5 },
    level: 1, stress: { shoulder: 1 }, load: 'time', unilateral: true, repRange: [20, 45],
    cues: ['Elbow under the shoulder, feet stacked', 'Lift the hips into a straight line', 'Keep the chest facing forward', 'Breathe and hold'],
    mistakes: ['Hips sagging toward the floor', 'Shoulder shrugging up to the ear'],
  },
  {
    id: 'suitcase-carry', name: 'Suitcase Carry',
    equipment: ['dumbbell'], pattern: 'carry', mechanic: 'compound',
    targets: { obliques: 1, forearms: 0.5, glute_med: 0.25, traps: 0.25 },
    level: 1, stress: {}, load: 'time', unilateral: true, repRange: [20, 45],
    cues: ['Hold one heavy dumbbell at your side', 'Stand tall, shoulders level', 'Walk slowly without leaning', 'Switch hands and repeat'],
    mistakes: ['Leaning away from the weight', 'Letting the loaded shoulder drop'],
  },
  {
    id: 'db-side-bend', name: 'Dumbbell Side Bend',
    equipment: ['dumbbell'], pattern: 'core_lateral', mechanic: 'isolation',
    targets: { obliques: 1 },
    level: 1, stress: { lower_back: 1 }, load: 'weight', unilateral: true, repRange: [10, 15],
    cues: ['Hold one dumbbell at your side', 'Bend sideways toward the weight', 'Pull back up using the opposite side', 'Move only side to side'],
    mistakes: ['Twisting or bending forward', 'Holding weights in both hands'],
  },
  {
    id: 'bicycle-crunch', name: 'Bicycle Crunch',
    equipment: [], pattern: 'core_rotation', mechanic: 'isolation',
    targets: { obliques: 1, abs: 0.5 },
    level: 1, stress: {}, load: 'bodyweight', unilateral: false, repRange: [10, 20],
    cues: ['Lie on your back, hands lightly at the head', 'Bring one elbow toward the opposite knee', 'Extend the other leg long', 'Move slowly, rotating from the ribs'],
    mistakes: ['Pulling on the neck', 'Pedalling fast with no rotation'],
  },
  {
    id: 'band-pallof-press', name: 'Band Pallof Press',
    equipment: ['band'], pattern: 'core_rotation', mechanic: 'isolation',
    targets: { obliques: 1, abs: 0.5 },
    level: 1, stress: {}, load: 'bodyweight', unilateral: true, repRange: [10, 15],
    cues: ['Anchor the band at chest height, stand side-on', 'Hold the band at your chest', 'Press straight out and resist the twist', 'Hold 2 seconds, bring it back'],
    mistakes: ['Rotating toward the anchor', 'Standing so close the band is slack'],
  },
];
