// Key poses per movement pattern + exercise-level variants and props (docs/RESEARCH.md §9).
// Angle conventions are documented in rig.ts. Coordinates live in a 0..200 viewBox, y down.
import type { EquipmentId, PatternId, RegionId } from '../../core/types.ts'
import type { DemoParams, Joint, Joints, Pose, Pt, Shape, Spec, Tone } from './rig.ts'

export const FLOOR = 186
const AN = 183 // ankle height standing
const BT = 148 // bench top
type T = Spec['tempo']
const ECC: T = [0.3, 2, 0.3, 1] // starts at the top: 2 s down, 1 s up
const CON: T = [0.3, 1, 0.4, 2] // starts at the bottom: 1 s up, 2 s down
const HOLD: T = [0.6, 1.6, 1.2, 1.6]
const FAST: T = [0.05, 0.55, 0.1, 0.55]

type G = 'lu' | 'tx' | 'ua' | 'fa' | 'hn' | 'th' | 'sh'
const LEGS: G[] = ['th']
const GLUTE: G[] = ['lu', 'th']
const CORE: G[] = ['lu', 'tx']
const ARM: G[] = ['ua']
/** Working segments per primary region. */
export const GLOW: Record<RegionId, G[]> = {
  chest_upper: ['tx'],
  chest_mid: ['tx'],
  chest_lower: ['tx'],
  delt_front: ARM,
  delt_side: ARM,
  delt_rear: ARM,
  lats: ['tx'],
  upper_back: ['tx'],
  traps: ['tx'],
  lower_back: ['lu'],
  biceps: ARM,
  brachialis: ARM,
  forearms: ['fa', 'hn'],
  triceps_long: ARM,
  triceps_short: ARM,
  quads: LEGS,
  hamstrings_hip: LEGS,
  hamstrings_knee: LEGS,
  glute_max: GLUTE,
  glute_med: GLUTE,
  adductors: LEGS,
  calves: ['sh'],
  abs: CORE,
  obliques: CORE,
}

const ln = (a: Pt, b: Pt, w = 1.5, t: Tone = 'frame'): Shape => ({ k: 'line', a, b, w, t })
const pad = (a: Pt, b: Pt, w = 7): Shape => ln(a, b, w, 'pad')
const disc = (c: Pt, r: number, t: Tone = 'pad'): Shape => ({ k: 'circle', c, r, t })
const bench = (x0: number, x1: number, y = BT): Shape[] => [
  pad([x0, y + 3.5], [x1, y + 3.5]),
  ln([x0 + 6, y + 7], [x0 + 6, FLOOR]),
  ln([x1 - 6, y + 7], [x1 - 6, FLOOR]),
]
const post = (x: number, y = 20): Shape => ln([x, FLOOR], [x, y], 2)
const at = (p: Pt, dx: number, dy: number): Pt => [p[0] + dx, p[1] + dy]
const fixed =
  (s: Shape[]): Spec['frame'] =>
  () =>
    s

type Opt = Partial<Spec> & Pick<Spec, 'keys'>

/** Builds the spec for one exercise. `p.id` and `p.equipment` pick variants within a pattern. */
export function build(pattern: PatternId, p: DemoParams): Spec {
  const id = p.id ?? ''
  const eq = p.equipment ?? []
  const has = (e: EquipmentId): boolean => eq.includes(e)
  const work = WORK[pattern]
  const S = (o: Opt): Spec => ({
    view: 'side',
    base: {},
    tempo: ECC,
    anchor: 'an1',
    at: [100, AN],
    work,
    ...o,
  })
  const stand = (o: Opt): Spec => S({ stand: true, ...o })
  const is = (...k: string[]): boolean => k.some((x) => id.includes(x))
  const machine = has('machine')
  /** Standing behind an incline bench with the chest on the pad. */
  const incline = {
    stand: true,
    at: [56, AN] as Pt,
    base: { th: -20, sh: -20, lu: 130, tx: 130, hd: 135 },
    frame: fixed([pad([86, 126], [124, 94], 8), ln([102, 118], [102, FLOOR], 2)]),
  }

  switch (pattern) {
    case 'squat': {
      if (id === 'leg-press')
        return S({
          anchor: 'hip',
          at: [58, 142],
          base: { lu: -130, tx: -130, hd: -150, ua: 20, fa: 70 },
          keys: [
            { th: 128, sh: 128, ft: 218 },
            { th: 176, sh: 100, ft: 190 },
          ],
          hold: 'none',
          frame: (j) => [
            pad([48, 152], [16, 122]),
            pad([46, 152], [80, 152]),
            ln([60, 156], [60, FLOOR], 2),
            ln(at(j.an1, -6, 8), at(j.to1, 8, -10), 4, 'pad'),
            ln([110, FLOOR], at(j.to1, 2, 6), 1.2),
          ],
        })
      if (id === 'wall-sit')
        return stand({
          at: [118, AN],
          base: { th: 78, sh: -4 },
          keys: [{}, { th: 88, sh: 0 }],
          tempo: HOLD,
          frame: (j) => [ln([j.hip[0] - 10, FLOOR], [j.hip[0] - 10, 30], 3)],
          hold: 'none',
        })
      const bar = has('barbell')
      const fs = id === 'front-squat'
      const db = has('dumbbell')
      const arms: Pose = bar
        ? fs
          ? { ua: 80, fa: -135 }
          : { ua: -55, fa: 150 }
        : db
          ? { ua: 15, fa: 165 }
          : { ua: 90, fa: 90 }
      const bottom: Pose = { th: 82, sh: -33, lu: 140, tx: 146, hd: 160 }
      if (id === 'pistol-squat')
        return stand({
          base: { ua: 90, fa: 90, TH: 30, SH: 30 },
          keys: [{}, { ...bottom, lu: 128, tx: 130, TH: 96, SH: 96, FT: 170 }],
        })
      const rot = bar && !fs ? { ua: -90, fa: 115 } : bar ? { ua: 50, fa: -165 } : {}
      return stand({
        base: arms,
        keys: [{}, { ...bottom, ...rot, ...(db ? { ua: 35, fa: 172 } : {}) }],
        hold: bar ? (fs ? 'front' : 'back') : 'gr1',
      })
    }
    case 'lunge': {
      if (is('lateral', 'cossack'))
        return stand({
          view: 'front',
          at: [140, AN],
          pins: ['an2'],
          base: { th: 22, sh: 22, ft: 70, ua: 12, fa: -160 },
          keys: [{}, { th: 62, sh: -2, TH: 22, SH: 22, lu: 172, tx: 175 }],
          join: true,
        })
      if (id.includes('step-up'))
        return stand({
          at: [126, 158],
          base: { th: 72, sh: -8, TH: -10, SH: -12, lu: 165, tx: 168 },
          keys: [{}, { th: 2, sh: 0, TH: 40, SH: -20, FT: 60, lu: 180, tx: 180 }],
          tempo: CON,
          frame: fixed([
            pad([108, 164.5], [158, 164.5], 7),
            ln([112, 168], [112, FLOOR], 2),
            ln([154, 168], [154, FLOOR], 2),
          ]),
        })
      const bss = id.includes('bulgarian')
      return stand({
        at: [122, AN],
        pins: ['an2'],
        base: bss
          ? { th: 38, sh: -10, TH: -30, SH: -108, FT: -95 }
          : { th: 40, sh: -10, TH: -33, SH: -33, FT: 70 },
        keys: [{}, { th: 76, sh: -14, TH: 0, SH: -80, lu: 176, tx: 178 }],
        frame: bss ? fixed(bench(14, 52)) : undefined,
      })
    }
    case 'hinge': {
      const rdl: Pose = { th: 30, sh: -3, lu: 115, tx: 112, hd: 125, ua: -12, fa: -12 }
      const up: Pose = { th: 0, sh: 0, lu: 180, tx: 180, hd: 180, ua: 0, fa: 0 }
      if (id === 'kettlebell-swing')
        return stand({
          base: { ...rdl, ua: -12, fa: -18 },
          keys: [{}, { th: 0, sh: 0, lu: 180, tx: 180, hd: 180, ua: 92, fa: 92 }],
          tempo: FAST,
        })
      if (id.startsWith('single-leg'))
        return stand({
          uni: true,
          keys: [{}, { th: 12, sh: -6, lu: 98, tx: 95, hd: 100, TH: -82, SH: -84, FT: 0 }],
        })
      if (is('good-morning'))
        return stand({
          base: { ua: -55, fa: 150 },
          keys: [{}, { th: 22, sh: -6, lu: 108, tx: 104, hd: 115, ua: -125, fa: 80 }],
          hold: 'back',
          ...(has('band') ? { to: 'to1' as const } : {}),
        })
      if (id === 'cable-pull-through')
        return stand({
          base: { ...rdl, lu: 120, tx: 116, ua: -25, fa: -30 },
          keys: [{}, { th: 0, sh: 0, lu: 180, tx: 180, hd: 180, ua: 15, fa: 20 }],
          tempo: CON,
          to: [14, 176],
        })
      if (id === 'conventional-deadlift')
        return stand({
          base: { th: 55, sh: -22, lu: 112, tx: 110, hd: 125, ua: -8, fa: -8 },
          keys: [{}, up],
          tempo: CON,
        })
      return stand({
        keys: [{}, rdl],
        tempo: id === 'rack-pull' ? CON : ECC,
        ...(id === 'rack-pull' ? { base: rdl, keys: [{}, up] } : {}),
      })
    }
    case 'hip_thrust': {
      const floor = id.includes('glute-bridge')
      const sl = p.unilateral === true
      const far: Pose = sl ? { TH: 140, SH: 140, FT: 230 } : {}
      if (floor)
        return S({
          anchor: 'neck',
          at: [48, 176],
          pins: sl ? ['an1'] : ['an1', 'an2'],
          base: { lu: -90, tx: -90, hd: -92, th: 140, sh: -5, ua: 90, fa: 90, ...far },
          keys: [{}, { lu: -52, tx: -80 }],
          tempo: CON,
          hold: 'lap',
        })
      return S({
        anchor: 'neck',
        at: [46, 136],
        pins: sl ? ['an1'] : ['an1', 'an2'],
        base: { lu: -122, tx: -112, hd: -70, th: 130, sh: -8, ua: 60, fa: 120, ...far },
        keys: [{}, { lu: -92, tx: -90, hd: -60, ua: 80, fa: 140 }],
        tempo: CON,
        hold: 'lap',
        frame: fixed(bench(4, 50)),
      })
    }
    case 'leg_curl': {
      if (is('nordic'))
        return S({
          anchor: 'kn1',
          at: [72, 178],
          base: { th: 0, sh: -90, ft: -20, ua: 20, fa: 60 },
          keys: [{}, { th: -48, lu: 132, tx: 132, hd: 134, ua: 70, fa: 70 }],
          tempo: [0.3, 2.4, 0.2, 1],
          hold: 'none',
          frame: (j) => [disc(at(j.an1, -2, -8), 5)],
        })
      if (is('sliding'))
        return S({
          anchor: 'neck',
          at: [46, 176],
          base: { lu: -78, tx: -86, hd: -92, th: 78, sh: 78, ft: 170, ua: 60, fa: 75 },
          keys: [{}, { lu: -62, th: 130, sh: 20, ft: 100 }],
          tempo: CON,
          ...(p.unilateral
            ? {
                base: {
                  lu: -78,
                  tx: -86,
                  hd: -92,
                  th: 78,
                  sh: 78,
                  ft: 170,
                  ua: 60,
                  fa: 75,
                  TH: 120,
                  SH: 120,
                },
              }
            : {}),
        })
      if (id === 'seated-leg-curl')
        return S({
          anchor: 'hip',
          at: [74, 132],
          base: { lu: -172, tx: -175, ua: 15, fa: 60 },
          keys: [
            { th: 90, sh: 90, ft: 175 },
            { sh: -8, ft: 85 },
          ],
          tempo: CON,
          frame: (j) => [
            pad([60, 141], [96, 141]),
            pad([58, 138], [52, 92]),
            ln([76, 145], [76, FLOOR], 2),
            disc(at(j.an1, 0, 6), 5.5),
            disc(at(j.kn1, -6, -9), 5),
          ],
        })
      return S({
        anchor: 'hip',
        at: [86, 139],
        base: { lu: 90, tx: 95, hd: 100, ua: 0, fa: 70, th: -90, sh: -90, ft: 0 },
        keys: [{}, { sh: -195, ft: -100 }],
        tempo: CON,
        hold: 'to1',
        frame: (j) => [...bench(38, 168), ...(machine ? [disc(at(j.an1, 4, -7), 5.5)] : [])],
      })
    }
    case 'leg_extension': {
      if (id === 'sissy-squat')
        return stand({
          anchor: 'to1',
          at: [128, AN],
          base: { ft: 50, ua: 90, fa: 90 },
          keys: [{}, { sh: -58, th: 48, lu: 222, tx: 218, hd: 205 }],
        })
      return S({
        anchor: 'hip',
        at: [76, 136],
        base: { lu: -172, tx: -174, ua: 8, fa: 40, th: 90, sh: 2, ft: 92 },
        keys: [{}, { sh: 84, ft: 170 }],
        tempo: CON,
        frame: (j) => [
          pad([62, 145], [100, 145]),
          pad([60, 141], [56, 94]),
          ln([78, 149], [78, FLOOR], 2),
          disc(at(j.an1, 6, 2), 5.5),
        ],
      })
    }
    case 'calf_raise': {
      const seated = id.includes('seated')
      if (seated)
        return S({
          anchor: 'hip',
          at: [70, 138],
          base: { th: 90, sh: 0, ft: 90, ua: 40, fa: 80 },
          keys: [{}, { th: 104, ft: 52, fa: 92 }],
          tempo: CON,
          hold: 'kn1',
          frame: (j) => [
            ...bench(40, 92),
            ...(machine ? [pad(at(j.kn1, -8, -8), at(j.kn1, 10, -8), 6)] : []),
          ],
        })
      return stand({
        anchor: 'to1',
        at: [110, AN],
        base: p.unilateral ? { TH: -5, SH: -75, FT: 20 } : {},
        keys: [{}, { ft: 42 }],
        tempo: CON,
        frame: machine
          ? (j) => [
              pad(at(j.neck, -12, -4), at(j.neck, 10, -4), 6),
              ln(at(j.neck, -14, -4), [86, FLOOR], 2),
            ]
          : undefined,
      })
    }
    case 'hip_abduction':
    case 'hip_adduction': {
      const add = pattern === 'hip_adduction'
      if (machine)
        return S({
          view: 'front',
          anchor: 'hip',
          at: [100, 128],
          base: { sl: 0.32, sh: add ? 34 : 8, ft: 80, ua: 25, fa: 10, th: add ? 60 : 10 },
          keys: [{}, { th: add ? 10 : 60, sh: add ? 8 : 34 }],
          tempo: CON,
          frame: fixed([pad([80, 140], [120, 140], 9), ln([100, 145], [100, FLOOR], 2)]),
        })
      if (is('copenhagen'))
        return S({
          view: 'front',
          anchor: 'an1',
          at: [174, 142],
          pins: ['gr2'],
          base: { hd: -92, th: 0, sh: 0, ft: 80, FT: 80, UA: 88, FA: 178, ua: 8, fa: 8 },
          keys: [
            { lu: -86, tx: -86, TH: 24, SH: 24 },
            { lu: -92, tx: -92, TH: 2, SH: 2 },
          ],
          tempo: CON,
          frame: fixed(bench(150, 196)),
        })
      if (is('side-plank'))
        return S({
          view: 'front',
          anchor: 'an2',
          at: [158, 181],
          base: { lu: -110, tx: -110, hd: -108, UA: 70, FA: 160, ua: 8, fa: 8, ft: 80, FT: 80 },
          keys: [
            { th: 0, sh: 0 },
            { th: 40, sh: 40 },
          ],
          tempo: CON,
        })
      if (is('side-lying'))
        return S({
          view: 'front',
          anchor: 'hip',
          at: [104, 172],
          base: { lu: -90, tx: -90, hd: -84, UA: 180, FA: 180, ua: 8, fa: 8, ft: 80, FT: 80 },
          keys: add
            ? [
                { th: 30, sh: -20, TH: 0, SH: 0 },
                { TH: -22, SH: -22 },
              ]
            : [
                { th: 0, sh: 0, TH: 0, SH: 0 },
                { th: 40, sh: 40 },
              ],
          tempo: CON,
        })
      return stand({
        view: 'front',
        anchor: 'an2',
        at: [92, AN],
        base: {
          th: 2,
          sh: 2,
          TH: 2,
          SH: 2,
          ft: 80,
          ua: 10,
          fa: 8,
          UA: 30,
          FA: 40,
          lu: 182,
          tx: 184,
        },
        keys: [{}, { th: 34, sh: 34, lu: 186, tx: 189 }],
        tempo: CON,
        hold: 'an1',
        to: id.includes('band') ? 'an2' : [14, 178],
      })
    }
    case 'back_extension': {
      if (id === 'superman')
        return S({
          anchor: 'hip',
          at: [92, 176],
          base: { lu: 90, tx: 90, hd: 92, ua: 92, fa: 92, th: -90, sh: -90, ft: -170 },
          keys: [{}, { lu: 96, tx: 104, hd: 110, ua: 112, fa: 112, th: -98, sh: -102 }],
          tempo: CON,
          hold: 'none',
        })
      return S({
        at: [42, 168],
        base: { th: -45, sh: -45, ft: 40, hd: 60 },
        keys: [
          { lu: 40, tx: 30, hd: 30, ua: 200, fa: 60 },
          { lu: 135, tx: 135, hd: 135, ua: 300, fa: 160 },
        ],
        tempo: CON,
        hold: 'none',
        frame: (j) => [
          pad(at(j.hip, 8, 10), at(j.hip, -16, 34), 8),
          pad(at(j.an1, -2, 8), at(j.an1, 10, 4), 5),
          ln([66, FLOOR], at(j.hip, -10, 30), 2),
          ln([30, FLOOR], at(j.an1, 0, 8), 2),
        ],
      })
    }
    case 'push_horizontal': {
      const benchPress = has('bench')
      if (benchPress || id === 'db-floor-press') {
        const floor = !benchPress
        const y = floor ? 176 : 138
        return S({
          anchor: 'hip',
          at: [floor ? 112 : 108, y],
          base: {
            lu: -90,
            tx: -90,
            hd: -90,
            ...(floor ? { th: 140, sh: -6 } : { th: 76, sh: -6 }),
          },
          keys: [{ ua: 180, fa: 180 }, floor ? { ua: 84, fa: 180 } : { ua: 42, fa: 188 }],
          frame: floor ? undefined : fixed(bench(30, 142)),
        })
      }
      if (machine)
        return S({
          anchor: 'hip',
          at: [72, 136],
          base: { lu: -175, tx: -178, th: 90, sh: 0 },
          keys: [
            { ua: -60, fa: 92 },
            { ua: 88, fa: 90 },
          ],
          tempo: CON,
          frame: (j) => [
            pad([56, 145], [96, 145]),
            pad([58, 141], [54, 84]),
            ln([76, 149], [76, FLOOR], 2),
            ln(at(j.gr1, 0, -8), at(j.gr1, 0, 8), 4, 'equip'),
          ],
        })
      if (id === 'wall-push-up')
        return stand({
          anchor: 'to1',
          at: [76, AN],
          pins: ['gr1', 'gr2'],
          base: { lu: 152, tx: 152, hd: 152, th: -28, sh: -28, ft: 62, wr: -80 },
          keys: [
            { ua: 90, fa: 90 },
            { lu: 136, tx: 136, hd: 140, th: -44, sh: -44, ua: -60, fa: 70 },
          ],
          frame: fixed([ln([158, FLOOR], [158, 20], 3)]),
        })
      return pushUp(S, id === 'hindu-push-up')
    }
    case 'push_incline': {
      if (id === 'decline-push-up')
        return S({
          anchor: 'to1',
          at: [40, BT - 2],
          pins: ['gr1', 'gr2'],
          base: { ft: 20, wr: 85 },
          keys: [
            { th: -86, sh: -86, lu: 94, tx: 94, hd: 98, ua: 0, fa: 0 },
            { th: -105, sh: -105, lu: 75, tx: 75, hd: 80, ua: -120, fa: -20 },
          ],
          frame: fixed(bench(8, 56)),
        })
      return S({
        anchor: 'hip',
        at: [100, 140],
        base: { lu: -122, tx: -122, hd: -112, th: 82, sh: -4 },
        keys: [
          { ua: 180, fa: 180 },
          { ua: 14, fa: 170 },
        ],
        frame: fixed([
          pad([88, 152], [130, 152]),
          pad([84, 150], [36, 116]),
          ln([110, 156], [110, FLOOR], 2),
          ln([70, 140], [70, FLOOR], 2),
        ]),
      })
    }
    case 'push_decline': {
      if (is('dip') && !id.startsWith('bench'))
        return S({
          anchor: 'gr1',
          at: [104, 96],
          base: {
            th: 8,
            sh: -70,
            ft: 30,
            ...(id === 'chest-dip' ? { lu: 158, tx: 155, hd: 160 } : { lu: 176, tx: 176 }),
          },
          keys: [
            { ua: 0, fa: 2 },
            { ua: -82, fa: 22, ...(id === 'chest-dip' ? { lu: 145, tx: 142 } : {}) },
          ],
          frame: fixed([ln([78, 98], [130, 98], 4, 'equip'), ln([124, 100], [124, FLOOR], 2)]),
          hold: 'none',
        })
      if (id === 'bench-dip')
        return S({
          anchor: 'gr1',
          at: [62, 158],
          pins: ['an1', 'an2'],
          base: { th: 62, sh: 62, ft: 170, wr: -90, lu: 180, tx: 180 },
          keys: [
            { ua: 0, fa: 0 },
            { ua: -70, fa: 15, th: 80, sh: 40 },
          ],
          frame: fixed(bench(8, 66, 160)),
        })
      if (id === 'incline-push-up')
        return S({
          anchor: 'to1',
          at: [26, AN + 1],
          pins: ['gr1', 'gr2'],
          base: { ft: 22, wr: 85 },
          keys: [
            { th: -62, sh: -62, lu: 118, tx: 118, hd: 115, ua: 0, fa: 0 },
            { th: -70, sh: -70, lu: 110, tx: 110, hd: 108, ua: -120, fa: -10 },
          ],
          frame: fixed(bench(120, 180)),
        })
      if (id === 'bridged-db-floor-press')
        return S({
          anchor: 'neck',
          at: [56, 176],
          base: { lu: -68, tx: -82, hd: -92, th: 128, sh: -8 },
          pins: ['an1', 'an2'],
          keys: [
            { ua: 180, fa: 180 },
            { ua: 84, fa: 180 },
          ],
        })
      return S({
        anchor: 'hip',
        at: [114, 128],
        base: { lu: -76, tx: -76, hd: -78, th: 70, sh: -30, ft: 70 },
        keys: [
          { ua: 180, fa: 180 },
          { ua: 54, fa: 192 },
        ],
        frame: fixed([
          pad([138, 132], [36, 158]),
          ln([60, 158], [60, FLOOR], 2),
          ln([120, 140], [120, FLOOR], 2),
          disc([142, 150], 4.5),
        ]),
      })
    }
    case 'push_vertical': {
      if (is('pike'))
        return S({
          anchor: 'to1',
          at: [44, id.startsWith('elevated') ? BT - 2 : AN + 1],
          pins: ['gr1', 'gr2'],
          base: { ft: id.startsWith('elevated') ? 20 : -10, wr: 85, th: -30, sh: -30 },
          keys: [
            { lu: 35, tx: 35, hd: 30, ua: 0, fa: 0 },
            { lu: 22, tx: 18, hd: 22, ua: 80, fa: -30 },
          ],
          frame: id.startsWith('elevated') ? fixed(bench(14, 62)) : undefined,
        })
      if (id === 'wall-handstand-push-up')
        return S({
          anchor: 'gr1',
          at: [96, AN + 1],
          pins: ['gr2'],
          base: { lu: 0, tx: 0, hd: 5, th: 182, sh: 178, ft: 100, wr: -85 },
          keys: [
            { ua: -4, fa: 0 },
            { ua: 70, fa: -40 },
          ],
          frame: fixed([ln([112, FLOOR], [112, 4], 3)]),
        })
      const seated = has('bench') || machine
      const landmine = id === 'landmine-press'
      return (seated ? S : stand)({
        anchor: seated ? 'hip' : 'an1',
        at: seated ? [84, 140] : [96, AN],
        base: seated ? { th: 82, sh: -4, hd: 186 } : { hd: 188 },
        keys: landmine
          ? [
              { ua: 20, fa: 170 },
              { ua: 140, fa: 140 },
            ]
          : [
              { ua: 24, fa: 176 },
              { ua: 178, fa: 181, hd: 176 },
            ],
        tempo: CON,
        uni: true,
        to: has('band') ? 'to1' : landmine ? [14, 184] : undefined,
        frame: seated
          ? fixed([
              pad([70, 152], [106, 152]),
              pad([66, 148], [66, 64]),
              ln([88, 156], [88, FLOOR], 2),
            ])
          : undefined,
      })
    }
    case 'fly': {
      const lying = has('bench')
      const hi = id.startsWith('high')
      const out: Pose = { ua: 78, fa: 86 }
      return S({
        view: 'front',
        anchor: lying ? 'hip' : machine ? 'hip' : 'an1',
        at: lying ? [100, 140] : machine ? [100, 128] : [116, AN],
        stand: !lying && !machine,
        floor: !lying,
        base: lying
          ? { th: 30, sh: 10, sl: 0.6, ft: 80 }
          : machine
            ? { sl: 0.32, th: 12, sh: 4, ft: 80 }
            : { th: 6, sh: 6, ft: 80 },
        keys: machine
          ? [
              { ua: 88, fa: 175, su: 1 },
              { ua: 88, fa: 175, su: 0.25 },
            ]
          : lying
            ? [out, { ua: 70, fa: 60, su: 0.2, sf: 0.2 }]
            : hi
              ? [
                  { ua: 110, fa: 115 },
                  { ua: 18, fa: -18, su: 0.65, sf: 0.65 },
                ]
              : [
                  { ua: 50, fa: 60 },
                  { ua: -100, fa: -110, su: 0.3, sf: 0.3 },
                ],
        tempo: CON,
        to: hi
          ? [
              [194, 26],
              [6, 26],
            ]
          : [
              [194, 178],
              [6, 178],
            ],
        frame: lying
          ? fixed([pad([100, 40], [100, 172], 34)])
          : machine
            ? fixed([pad([80, 140], [120, 140], 9), ln([100, 145], [100, FLOOR], 2)])
            : undefined,
      })
    }
    case 'raise_lateral': {
      const upright = id === 'wide-grip-upright-row'
      return (machine ? S : stand)({
        view: 'front',
        anchor: machine ? 'hip' : 'an1',
        at: machine ? [100, 128] : [108, AN],
        base: machine ? { sl: 0.32, th: 12, sh: 4, ft: 80 } : { th: 4, sh: 4, ft: 80 },
        keys: upright
          ? [
              { ua: 12, fa: -6 },
              { ua: 100, fa: -28 },
            ]
          : [
              { ua: 8, fa: 12 },
              { ua: 86, fa: 96 },
            ],
        tempo: CON,
        uni: true,
        to: has('band')
          ? 'to1'
          : [
              [40, 180],
              [160, 180],
            ],
        frame: machine
          ? fixed([pad([80, 140], [120, 140], 9), ln([100, 145], [100, FLOOR], 2)])
          : undefined,
      })
    }
    case 'raise_front': {
      if (id === 'prone-y-raise')
        return S({
          anchor: 'hip',
          at: [76, 176],
          base: { lu: 90, tx: 90, hd: 96, th: -90, sh: -90, ft: -170 },
          keys: [
            { ua: 94, fa: 94 },
            { ua: 118, fa: 118, hd: 100 },
          ],
          tempo: CON,
        })
      if (has('bench'))
        return S({
          ...incline,
          keys: [
            { ua: 0, fa: 0 },
            { ua: 140, fa: 140 },
          ],
          tempo: CON,
        })
      return stand({
        keys: [
          { ua: 4, fa: 6 },
          { ua: 92, fa: 96 },
        ],
        tempo: CON,
      })
    }
    case 'fly_rear': {
      if (id === 'prone-t-raise')
        return S({
          anchor: 'hip',
          at: [76, 176],
          base: { lu: 90, tx: 90, hd: 96, th: -90, sh: -90, ft: -170, su: 0.35, sf: 0.35 },
          keys: [
            { ua: 20, fa: 20 },
            { ua: 160, fa: 160 },
          ],
          tempo: CON,
        })
      if (has('dumbbell')) {
        const keys: Spec['keys'] = [
          { ua: 0, fa: 4 },
          { ua: -170, fa: -170, su: 0.3, sf: 0.3 },
        ]
        return has('bench')
          ? S({ ...incline, keys, tempo: CON })
          : stand({ base: { th: 26, sh: -4, lu: 108, tx: 104, hd: 118 }, keys, tempo: CON })
      }
      return (machine ? S : stand)({
        view: 'front',
        anchor: machine ? 'hip' : 'an1',
        at: machine ? [100, 128] : [108, AN],
        base: machine ? { sl: 0.32, th: 12, sh: 4, ft: 80 } : { th: 4, sh: 4, ft: 80 },
        keys: [
          { ua: 70, fa: 70, su: 0.3, sf: 0.3 },
          { ua: 90, fa: 90, su: 1, sf: 1 },
        ],
        tempo: CON,
        hold: has('band') ? 'gr1' : 'none',
        frame: machine
          ? fixed([pad([80, 140], [120, 140], 9), ln([100, 145], [100, FLOOR], 2)])
          : undefined,
      })
    }
    case 'pull_horizontal': {
      const row: Pose = { th: 34, sh: -6, lu: 116, tx: 112, hd: 125 }
      if (is('face-pull'))
        return stand({
          base: { th: 4, sh: -2, lu: 176 },
          keys: [
            { ua: 112, fa: 108 },
            { ua: -150, fa: 120, su: 0.6 },
          ],
          tempo: CON,
          to: [196, 40],
        })
      if (id === 'inverted-row')
        return S({
          at: [30, 180],
          pins: ['gr1', 'gr2'],
          base: { ft: 175 },
          keys: [
            { lu: 100, tx: 100, hd: 100, th: -80, sh: -80, ua: 180, fa: 180 },
            { lu: 115, tx: 115, hd: 112, th: -65, sh: -65, ua: -20, fa: 170 },
          ],
          tempo: CON,
          hold: 'none',
          frame: (j) => [disc(j.gr1, 3.2, 'equip'), post(j.gr1[0] + 7, j.gr1[1])],
        })
      if (id === 'doorframe-row')
        return S({
          at: [120, 180],
          pins: ['gr1'],
          base: { ft: 120 },
          keys: [
            { lu: 205, tx: 205, hd: 200, th: 25, sh: 25, ua: 95, fa: 95 },
            { lu: 190, tx: 190, hd: 185, th: 10, sh: 10, ua: 20, fa: 120 },
          ],
          tempo: CON,
          uni: true,
          hold: 'none',
          frame: (j) => [ln([j.gr1[0] + 5, FLOOR], [j.gr1[0] + 5, 14], 4, 'pad')],
        })
      if (is('seated-cable', 'band-row'))
        return S({
          anchor: 'hip',
          at: [64, 168],
          base: { th: 82, sh: 98, ft: 180 },
          keys: [
            { lu: 158, tx: 154, hd: 160, ua: 86, fa: 88 },
            { lu: 186, tx: 186, hd: 182, ua: -40, fa: 86 },
          ],
          tempo: CON,
          to: has('band') ? 'to1' : [190, 160],
          frame: has('band')
            ? undefined
            : fixed([pad([40, 176], [86, 176], 7), pad([140, 150], [140, 182], 4)]),
        })
      if (id === 'chest-supported-db-row')
        return S({
          ...incline,
          keys: [
            { ua: 0, fa: 0 },
            { ua: -70, fa: 0 },
          ],
          tempo: CON,
        })
      if (id === 'one-arm-db-row')
        return S({
          anchor: 'hip',
          at: [80, 112],
          base: {
            lu: 95,
            tx: 94,
            hd: 100,
            th: -10,
            sh: -4,
            TH: 10,
            SH: -90,
            FT: 0,
            UA: 45,
            FA: 45,
          },
          keys: [
            { ua: 0, fa: 0 },
            { ua: -82, fa: 0 },
          ],
          tempo: CON,
          frame: fixed(bench(52, 170, 156)),
        })
      return stand({
        base: { ...row, ...(id === 'split-stance-db-row' ? { TH: -24, SH: -24, FT: 60 } : {}) },
        keys: [
          { ua: 0, fa: 0 },
          { ua: -78, fa: -2 },
        ],
        tempo: CON,
        uni: true,
        pins: id === 'split-stance-db-row' ? ['an2'] : [],
      })
    }
    case 'pull_vertical': {
      if (id === 'lat-pulldown' || id === 'band-lat-pulldown')
        return S({
          anchor: id === 'lat-pulldown' ? 'hip' : 'kn1',
          at: id === 'lat-pulldown' ? [86, 136] : [86, 178],
          base:
            id === 'lat-pulldown'
              ? { th: 90, sh: 0, lu: 172 }
              : { th: 0, sh: -90, ft: -10, lu: 175 },
          keys: [
            { ua: 170, fa: 172 },
            { ua: 40, fa: 160, lu: 166, tx: 164 },
          ],
          tempo: CON,
          to: [104, 4],
          frame:
            id === 'lat-pulldown'
              ? fixed([
                  pad([68, 145], [104, 145]),
                  ln([86, 149], [86, FLOOR], 2),
                  disc([120, 124], 5),
                ])
              : undefined,
        })
      const neg = id === 'pull-up-negative'
      const small = id === 'dead-hang' || id === 'scapular-pull-up'
      const top: Pose = small
        ? { e: -7, th: 12 }
        : { ua: 40, fa: 175, lu: 172, tx: 170, hd: 172, th: 30, sh: -60 }
      return S({
        anchor: 'gr1',
        at: [110, 28],
        base: { ua: 180, fa: 180, th: 14, sh: -70, ft: 30, ...(neg ? top : {}) },
        keys: neg ? [{}, { ua: 180, fa: 180, lu: 180, tx: 180, th: 14, sh: -70 }] : [{}, top],
        tempo: neg ? [0.6, 3, 0.4, 1] : CON,
        hold: id.includes('band') ? 'kn1' : 'none',
        to: id.includes('band') ? [110, 28] : undefined,
        frame: fixed([
          disc([110, 28], 3.2, 'equip'),
          ln([110, 28], [86, 2], 1.2),
          ln([110, 28], [134, 2], 1.2),
        ]),
      })
    }
    case 'pullover': {
      if (id === 'straight-arm-pulldown')
        return stand({
          base: { th: 10, sh: -4, lu: 160, tx: 158, hd: 160 },
          keys: [
            { ua: 150, fa: 152 },
            { ua: 12, fa: 14 },
          ],
          tempo: CON,
          to: [180, 20],
        })
      return S({
        anchor: 'hip',
        at: [108, 138],
        base: { lu: -90, tx: -90, hd: -90, th: 76, sh: -6 },
        keys: [
          { ua: 180, fa: 186 },
          { ua: 276, fa: 270 },
        ],
        frame: fixed(bench(30, 142)),
        join: true,
      })
    }
    case 'shrug':
      return stand({
        view: 'front',
        at: [110, AN],
        base: { th: 4, sh: 4, ft: 80, ua: 4, fa: 4 },
        keys: [{}, { e: 11 }],
        tempo: [0.3, 0.8, 0.8, 1.4],
      })
    case 'curl': {
      if (id === 'preacher-curl')
        return S({
          anchor: 'hip',
          at: [70, 138],
          base: { th: 90, sh: 0, lu: 168, tx: 160, hd: 165, ua: 42 },
          keys: [{ fa: 70 }, { fa: 170 }],
          tempo: CON,
          frame: (j) => [
            pad([56, 147], [92, 147]),
            ln([74, 151], [74, FLOOR], 2),
            pad(at(j.sh1, 14, 18), at(j.el1, 4, 12), 6),
            ln(at(j.el1, 4, 14), [112, FLOOR], 2),
          ],
        })
      if (id === 'incline-db-curl')
        return S({
          anchor: 'hip',
          at: [96, 140],
          base: { lu: -150, tx: -150, hd: -160, th: 82, sh: -4, ua: -6 },
          keys: [{ fa: -4 }, { fa: 150 }],
          tempo: CON,
          frame: fixed([
            pad([86, 152], [126, 152]),
            pad([82, 150], [56, 98]),
            ln([104, 156], [104, FLOOR], 2),
          ]),
        })
      const bay = id === 'bayesian-cable-curl'
      return stand({
        keys: bay
          ? [
              { ua: -30, fa: -28 },
              { ua: -26, fa: 120 },
            ]
          : [
              { ua: -3, fa: 4 },
              { ua: 4, fa: 150 },
            ],
        tempo: CON,
        uni: true,
        to: has('band') ? 'to1' : bay ? [8, 150] : has('cable') ? [150, 178] : undefined,
      })
    }
    case 'triceps_overhead':
      return stand({
        base: {
          ua: 160,
          lu: has('cable') ? 160 : 180,
          tx: has('cable') ? 158 : 180,
          hd: has('cable') ? 166 : 176,
        },
        keys: [{ fa: -28 }, { fa: 168 }],
        tempo: CON,
        join: false,
        to: has('band') ? 'to1' : [8, 168],
      })
    case 'triceps_extension': {
      if (is('skull'))
        return S({
          anchor: 'hip',
          at: [108, 138],
          base: { lu: -90, tx: -90, hd: -90, th: 76, sh: -6, ua: -168 },
          keys: [{ fa: -168 }, { fa: -40 }],
          frame: fixed(bench(30, 142)),
        })
      if (id === 'db-kickback')
        return stand({
          at: [110, AN],
          base: { th: 34, sh: -6, lu: 110, tx: 106, hd: 118, ua: -96, UA: 20, FA: 30 },
          keys: [{ fa: 0 }, { fa: -98 }],
          tempo: CON,
          uni: true,
        })
      if (id === 'sphinx-push-up' || id === 'bench-triceps-extension') {
        const b = id === 'bench-triceps-extension'
        return S({
          anchor: 'to1',
          at: [30, AN + 1],
          pins: ['gr1', 'gr2'],
          base: { ft: 20, wr: 0 },
          keys: b
            ? [
                { th: -68, sh: -68, lu: 112, tx: 112, hd: 112, ua: 72, fa: 72 },
                { th: -80, sh: -80, lu: 100, tx: 100, hd: 100, ua: 110, fa: 30 },
              ]
            : [
                { th: -81, sh: -81, lu: 99, tx: 99, hd: 100, ua: 0, fa: 90 },
                { th: -74, sh: -74, lu: 106, tx: 106, hd: 106, ua: 20, fa: -10 },
              ],
          frame: b ? fixed(bench(150, 198)) : undefined,
        })
      }
      return stand({
        base: { lu: 172, tx: 168, hd: 170, ua: -6 },
        keys: [{ fa: 140 }, { fa: 2 }],
        tempo: [0.3, 1, 0.4, 1.6],
        to: [150, 6],
      })
    }
    case 'wrist_curl':
      return S({
        anchor: 'hip',
        at: [72, 138],
        base: { th: 90, sh: 0, lu: 150, tx: 140, hd: 150, ua: 20, fa: 90 },
        keys: [{ wr: -70 }, { wr: 60 }],
        tempo: CON,
        frame: fixed(bench(44, 96)),
      })
    case 'core_flexion': {
      if (is('hanging'))
        return S({
          anchor: 'gr1',
          at: [104, 14],
          base: { ua: 180, fa: 180, th: 4, sh: id.includes('knee') ? -8 : 4, ft: 40, lu: 178 },
          keys: [
            {},
            id.includes('knee')
              ? { th: 100, sh: 6, lu: 172 }
              : { th: 98, sh: 96, ft: 170, lu: 170 },
          ],
          tempo: CON,
          hold: 'none',
          frame: fixed([
            disc([104, 14], 3.2, 'equip'),
            ln([104, 14], [92, 0], 1.2),
            ln([104, 14], [116, 0], 1.2),
          ]),
        })
      if (id === 'cable-crunch')
        return S({
          anchor: 'kn1',
          at: [70, 178],
          base: { th: 0, sh: -90, ft: -10 },
          keys: [
            { lu: 168, tx: 160, hd: 160, ua: 140, fa: -20 },
            { lu: 140, tx: 70, hd: 60, ua: 50, fa: -110 },
          ],
          tempo: CON,
          to: [130, 6],
        })
      if (id === 'reverse-crunch')
        return S({
          anchor: 'neck',
          at: [56, 176],
          base: { lu: -90, tx: -90, hd: -90, ua: 90, fa: 90 },
          keys: [
            { th: 180, sh: 90, ft: 175 },
            { lu: -66, th: 215, sh: 140, ft: 230 },
          ],
          tempo: CON,
        })
      return S({
        anchor: 'hip',
        at: [112, 176],
        base: { lu: -90, th: 140, sh: -5, ft: 90 },
        keys: [
          { tx: -90, hd: -90, ua: 100, fa: -80 },
          { tx: -122, hd: -138, ua: 68, fa: -112 },
        ],
        tempo: CON,
      })
    }
    case 'core_anti_extension': {
      if (id === 'dead-bug')
        return S({
          anchor: 'hip',
          at: [104, 176],
          base: { lu: -90, tx: -90, hd: -90, ua: 180, fa: 180, th: 180, sh: 90, ft: 175 },
          keys: [{}, { ua: 280, fa: 280, TH: 98, SH: 96, FT: 170 }],
          tempo: CON,
        })
      if (id === 'bird-dog')
        return S({
          anchor: 'kn1',
          at: [76, 179],
          pins: ['gr2'],
          base: { th: 0, sh: -90, ft: -20, lu: 107, tx: 107, hd: 115, ua: 0, fa: 0, wr: 80 },
          keys: [{}, { ua: 100, fa: 100, wr: 0, TH: -88, SH: -88, FT: 0 }],
          tempo: CON,
        })
      return S({
        anchor: 'to1',
        at: [32, AN + 1],
        pins: ['gr1', 'gr2'],
        base: { ft: 20, ua: 0, fa: 90, wr: 0 },
        keys: [
          { th: -76, sh: -76, lu: 102, tx: 100, hd: 98 },
          { th: -81, sh: -81, lu: 99, tx: 99, hd: 98 },
        ],
        tempo: HOLD,
      })
    }
    case 'core_rotation': {
      if (id === 'bicycle-crunch')
        return S({
          anchor: 'hip',
          at: [104, 176],
          base: { lu: -90, tx: -118, hd: -130, ua: -60, fa: 150 },
          keys: [
            { th: 200, sh: 120, TH: 120, SH: 110 },
            { th: 120, sh: 110, TH: 200, SH: 120 },
          ],
          tempo: [0.1, 0.9, 0.1, 0.9],
        })
      const chop = id === 'cable-woodchop'
      return stand({
        view: 'front',
        at: [128, AN],
        base: { th: 12, sh: 12, ft: 80, TH: 12, SH: 12 },
        join: true,
        keys: chop
          ? [
              { ua: 120, fa: 216 },
              { ua: -25, fa: -31 },
            ]
          : [
              { ua: 15, fa: -140 },
              { ua: -70, fa: -85, su: 0.35, sf: 0.35 },
            ],
        tempo: CON,
        to: chop ? [194, 14] : [4, 84],
      })
    }
    case 'core_lateral':
      if (id === 'side-plank')
        return S({
          view: 'front',
          anchor: 'an2',
          at: [172, 181],
          pins: ['gr2'],
          base: { UA: 70, FA: 160, ua: 110, fa: 110, hd: -108, ft: 80, FT: 80 },
          keys: [
            { lu: -103, tx: -103 },
            { lu: -110, tx: -110 },
          ],
          tempo: HOLD,
        })
      return stand({
        view: 'front',
        at: [110, AN],
        base: { th: 4, sh: 4, ft: 80, ua: 4, fa: 4, UA: 35, FA: -40 },
        keys: [
          { lu: 182, tx: 186 },
          { lu: 174, tx: 160, hd: 166 },
        ],
        tempo: CON,
        uni: true,
      })
    case 'carry':
      return S({
        anchor: 'hip',
        at: [96, 114],
        base: { ua: 2, fa: 2 },
        keys: [
          { th: 20, sh: 6, ft: 96, TH: -18, SH: -28, FT: 50 },
          { th: -18, sh: -28, ft: 50, TH: 20, SH: 6, FT: 96 },
        ],
        tempo: [0, 0.6, 0, 0.6],
      })
  }
}

function pushUp(S: (o: Opt) => Spec, hindu: boolean): Spec {
  return S({
    anchor: 'to1',
    at: [34, AN + 1],
    pins: ['gr1', 'gr2'],
    base: { ft: 18, wr: 85 },
    keys: hindu
      ? [
          { th: -30, sh: -30, lu: 40, tx: 40, hd: 35, ua: 40, fa: 40 },
          { th: -86, sh: -86, lu: 94, tx: 96, hd: 100, ua: -120, fa: -20 },
          { th: -98, sh: -98, lu: 130, tx: 140, hd: 150, ua: 10, fa: 10 },
        ]
      : [
          { th: -68, sh: -68, lu: 112, tx: 112, hd: 110, ua: 0, fa: 0 },
          { th: -86, sh: -86, lu: 94, tx: 94, hd: 96, ua: -120, fa: -20 },
        ],
  })
}

const WORK: Record<PatternId, RegionId> = {
  squat: 'quads',
  lunge: 'quads',
  hinge: 'hamstrings_hip',
  hip_thrust: 'glute_max',
  leg_curl: 'hamstrings_knee',
  leg_extension: 'quads',
  calf_raise: 'calves',
  hip_abduction: 'glute_med',
  hip_adduction: 'adductors',
  back_extension: 'lower_back',
  push_horizontal: 'chest_mid',
  push_incline: 'chest_upper',
  push_decline: 'chest_lower',
  push_vertical: 'delt_front',
  fly: 'chest_mid',
  raise_lateral: 'delt_side',
  raise_front: 'delt_front',
  fly_rear: 'delt_rear',
  pull_horizontal: 'upper_back',
  pull_vertical: 'lats',
  pullover: 'lats',
  shrug: 'traps',
  curl: 'biceps',
  triceps_overhead: 'triceps_long',
  triceps_extension: 'triceps_short',
  wrist_curl: 'forearms',
  core_flexion: 'abs',
  core_anti_extension: 'abs',
  core_rotation: 'obliques',
  core_lateral: 'obliques',
  carry: 'forearms',
}

// ---------- Implements ----------
const unit = (a: Pt, b: Pt): Pt => {
  const d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1
  return [(b[0] - a[0]) / d, (b[1] - a[1]) / d]
}
const off = (p: Pt, u: Pt, k: number): Pt => [p[0] + u[0] * k, p[1] + u[1] * k]

function dumbbell(g: Pt, hand: Pt): Shape[] {
  const n: Pt = [-hand[1], hand[0]]
  return [
    ln(off(g, n, -7), off(g, n, 7), 3, 'equip'),
    ln(off(g, n, -7.5), off(g, n, -4.5), 9, 'equip'),
    ln(off(g, n, 4.5), off(g, n, 7.5), 9, 'equip'),
  ]
}

function band(a: Pt, b: Pt): Shape {
  const u = unit(a, b)
  const len = Math.hypot(b[0] - a[0], b[1] - a[1])
  const p: Pt[] = []
  for (let i = 0; i <= 24; i++) {
    const k = (i / 24) * len
    const w = Math.sin((i / 24) * Math.PI * 8) * 1.6
    p.push([a[0] + u[0] * k - u[1] * w, a[1] + u[1] * k + u[0] * w])
  }
  return { k: 'poly', p, w: 1.4, t: 'band' }
}

const isPair = (t: Pt | [Pt, Pt]): t is [Pt, Pt] => Array.isArray(t[0])

/** Props for one frame: frame/bench behind the figure, implements in front. */
export function gear(s: Spec, j: Joints, p: DemoParams): { back: Shape[]; front: Shape[] } {
  const back = s.frame ? [...s.frame(j)] : []
  const front: Shape[] = []
  const eq = p.equipment ?? []
  const hold = s.hold ?? 'gr1'
  if (hold === 'none') return { back, front }
  const side = s.view === 'side'
  const bar = eq.includes('barbell')
  const fwd = (a: Pt, b: Pt): Pt => {
    const u = unit(a, b)
    return [-u[1], u[0]]
  }
  const point = (): Pt => {
    if (hold === 'back')
      return off(off(j.neck, fwd(j.neck, j.waist), -10), unit(j.waist, j.neck), -2)
    if (hold === 'front') return off(j.neck, fwd(j.neck, j.waist), 10)
    if (hold === 'lap') return off(j.hip, fwd(j.waist, j.hip), -10)
    return j[hold]
  }
  const anchor = (far: boolean, g: Pt): Pt => {
    const to = s.to
    if (to === undefined) return [g[0], 4]
    if (typeof to === 'string') return j[(far ? to.replace('1', '2') : to) as Joint]
    return isPair(to) ? to[far ? 1 : 0] : to
  }
  const both = hold === 'gr1' && p.unilateral !== true && !s.join && !(side && bar)
  const hands: [Pt, Pt, boolean][] = [[point(), unit(j.wr1, j.gr1), false]]
  if (both) hands.unshift([j.gr2, unit(j.wr2, j.gr2), true])
  for (const [g, h, far] of hands) {
    const layer = far && side ? back : front
    const a = anchor(far, g)
    if (eq.includes('cable')) layer.push(ln(g, a, 0.9, 'cable'), disc(a, 3, 'frame'))
    else if (eq.includes('band') && s.to !== undefined) layer.push(band(g, a))
    if (bar && side) {
      if (s.to !== undefined && !eq.includes('band')) layer.push(ln(g, a, 4, 'equip'))
      layer.push(disc(g, 15, 'plate'), disc(g, 2.5, 'equip'))
    } else if (eq.includes('dumbbell') && !bar) layer.push(...dumbbell(g, h))
    else if (eq.includes('kettlebell')) {
      layer.push(ln(g, off(g, h, 5), 3, 'equip'), disc(off(g, h, 11), 8, 'equip'))
    }
  }
  if (bar && !side) {
    const u = unit(j.gr2, j.gr1)
    const n: Pt = [-u[1], u[0]]
    const a = off(j.gr2, u, -24)
    const b = off(j.gr1, u, 24)
    const plate = (c: Pt): Shape => ln(off(c, n, -16), off(c, n, 16), 7, 'plate')
    front.push(ln(a, b, 3, 'equip'), plate(off(a, u, 4)), plate(off(b, u, -4)))
  }
  return { back, front }
}
