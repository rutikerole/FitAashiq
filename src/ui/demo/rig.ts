// Parametric 2D figure rig for the exercise demos (docs/RESEARCH.md §9). Pure TS: no React, no DOM.
// Angles are degrees. Side view: world angles, 0 = down, 90 = the way the figure faces (+x),
// 180 = up. Front view: the torso uses world angles, limbs are relative to the torso axis with
// + pointing outward (mirrored for the far side). Lengths are in the 200-unit viewBox.
import type { EquipmentId, ExerciseDef, PatternId, RegionId } from '../../core/types.ts'
import { FLOOR, GLOW, build, gear } from './patterns.ts'

export type Pt = [number, number]
export type View = 'side' | 'front'
type Side = 1 | 2
type LimbPart = 'ua' | 'fa' | 'hn' | 'th' | 'sh' | 'ft'
export type Seg = 'lu' | 'tx' | `${LimbPart}${Side}`
export type Joint =
  | 'hip'
  | 'waist'
  | 'neck'
  | 'head'
  | `${'sh' | 'el' | 'wr' | 'gr' | 'hp' | 'kn' | 'an' | 'to'}${Side}`
export type Joints = Record<Joint, Pt>

/** Key pose. Upper-case limb angles are the far side and default to the near side. */
export interface Pose {
  lu?: number // pelvis → waist
  tx?: number // waist → neck (thorax)
  hd?: number // neck → head
  ua?: number
  fa?: number
  th?: number
  sh?: number
  ft?: number
  UA?: number
  FA?: number
  TH?: number
  SH?: number
  FT?: number
  wr?: number // wrist flexion, relative to the forearm
  e?: number // shoulder elevation (shrug), px
  su?: number // projection (foreshortening) of the upper arms, 0..1
  sf?: number // ... forearms and hands
  sl?: number // ... thighs
  st?: number // ... torso
}
type Full = Required<Pose>

export type Tone = 'pad' | 'frame' | 'equip' | 'plate' | 'cable' | 'band'
export type Shape =
  | { k: 'line'; a: Pt; b: Pt; w: number; t: Tone }
  | { k: 'circle'; c: Pt; r: number; t: Tone }
  | { k: 'poly'; p: Pt[]; w: number; t: Tone }

export interface Spec {
  view: View
  base: Pose
  /** Key poses, cumulative: each one only lists what changes. First = start, last = end. */
  keys: [Pose, ...Pose[]]
  /** Seconds: hold at start, move to end, hold at end, move back. */
  tempo: [number, number, number, number]
  /** This joint is placed at `at` in every frame. */
  anchor: Joint
  at: Pt
  /** Limb ends (gr1, gr2, an1, an2) held where they are in the first key, solved with IK. */
  pins?: Joint[]
  /** The far hand follows the near hand (one handle, two hands). */
  join?: boolean
  /** Unilateral exercises: the far arm holds its first pose. */
  uni?: boolean
  /** Where the implement sits. Default gr1. */
  hold?: Joint | 'back' | 'front' | 'lap' | 'none'
  /** Cable pulley or band anchor: a point, one per hand (front view), or a joint (to1 = feet). */
  to?: Pt | [Pt, Pt] | Joint
  frame?: (j: Joints) => Shape[]
  floor?: boolean
  stand?: boolean
  work: RegionId
}

export interface DemoParams {
  id?: string
  equipment?: readonly EquipmentId[]
  unilateral?: boolean
  primary?: RegionId
}

export interface Figure {
  view: View
  j: Joints
  back: Shape[]
  front: Shape[]
  work: Set<Seg>
  /** Joints that must not move during the rep (anchor and pins). */
  fixed: Joint[]
  /** Expected drawn length of every segment (after projection). */
  len: Record<Seg, number>
  floor: boolean
}

export const LEN = { lu: 18, tx: 26, head: 20, ua: 26, fa: 23, hn: 6, th: 37, sh: 35, ft: 12 }
export const HEAD_R = 8.5
const SW = 12 // front view: half shoulder width
const HW = 7 // front view: half hip width

const RAD = Math.PI / 180
const dir = (a: number, l: number): Pt => [Math.sin(a * RAD) * l, Math.cos(a * RAD) * l]
const add = (p: Pt, q: Pt): Pt => [p[0] + q[0], p[1] + q[1]]
const sub = (p: Pt, q: Pt): Pt => [p[0] - q[0], p[1] - q[1]]
const cross = (o: Pt, m: Pt, e: Pt): number =>
  (m[0] - o[0]) * (e[1] - o[1]) - (m[1] - o[1]) * (e[0] - o[0])

export const easeInOut = (x: number): number => 0.5 - 0.5 * Math.cos(Math.PI * x)

const DEF = { lu: 180, tx: 180, hd: 180, ua: 0, fa: 0, th: 0, sh: 0, ft: 90 }
const DEF2 = { wr: 0, e: 0, su: 1, sf: 1, sl: 1, st: 1 }
const FAR = [
  ['UA', 'ua'],
  ['FA', 'fa'],
  ['TH', 'th'],
  ['SH', 'sh'],
  ['FT', 'ft'],
] as const

function resolve(s: Spec, freezeArm: boolean): [Full, ...Full[]] {
  let cur: Pose = { ...DEF, ...DEF2, ...s.base }
  const out = s.keys.map((k) => {
    cur = { ...cur, ...k }
    const f = { ...DEF, ...DEF2, UA: 0, FA: 0, TH: 0, SH: 0, FT: 0, ...cur }
    for (const [F, n] of FAR) f[F] = cur[F] ?? f[n]
    return f
  })
  const [first, ...rest] = out
  if (!first) throw new Error('A pattern needs at least one key pose')
  if (freezeArm) for (const f of rest) Object.assign(f, { UA: first.UA, FA: first.FA })
  return [first, ...rest]
}

function lerp(a: Full, b: Full, f: number): Full {
  const o = { ...a }
  for (const k of Object.keys(a) as (keyof Full)[]) o[k] = a[k] + (b[k] - a[k]) * f
  return o
}

/** Forward kinematics with the pelvis at the origin. */
function fk(q: Full, view: View): Joints {
  const fr = view === 'front'
  const hip: Pt = [0, 0]
  const waist = add(hip, dir(q.lu, LEN.lu * q.st))
  const neck = add(waist, dir(q.tx, LEN.tx * q.st))
  const head = add(neck, dir(q.hd, LEN.head * Math.max(q.st, 0.6)))
  const top = add(neck, dir(q.tx, q.e))
  const j: Partial<Joints> = { hip, waist, neck, head }
  for (const s of [1, 2] as const) {
    const m = s === 1 || !fr ? 1 : -1
    const o = fr ? m : 0
    const armAx = fr ? q.tx - 180 : 0
    const legAx = fr ? q.lu - 180 : 0
    const sh = add(top, dir(q.tx - 90, SW * o))
    const fa = armAx + m * (s === 1 ? q.fa : q.FA)
    const el = add(sh, dir(armAx + m * (s === 1 ? q.ua : q.UA), LEN.ua * q.su))
    const wr = add(el, dir(fa, LEN.fa * q.sf))
    const hp = add(hip, dir(q.lu - 90, HW * o))
    const kn = add(hp, dir(legAx + m * (s === 1 ? q.th : q.TH), LEN.th * q.sl))
    const an = add(kn, dir(legAx + m * (s === 1 ? q.sh : q.SH), LEN.sh))
    Object.assign(j, {
      [`sh${s}`]: sh,
      [`el${s}`]: el,
      [`wr${s}`]: wr,
      [`gr${s}`]: add(wr, dir(fa + m * q.wr, LEN.hn * q.sf)),
      [`hp${s}`]: hp,
      [`kn${s}`]: kn,
      [`an${s}`]: an,
      [`to${s}`]: add(an, dir(legAx + m * (s === 1 ? q.ft : q.FT), LEN.ft * (fr ? 0.5 : 1))),
    })
  }
  return j as Joints
}

function place(j: Joints, s: Spec): Joints {
  const d = sub(s.at, j[s.anchor])
  const o = {} as Joints
  for (const k of Object.keys(j) as Joint[]) o[k] = add(j[k], d)
  return o
}

/** Analytic two-bone IK: the middle joint for root a, end b, bend side s (±1). */
export function ik(a: Pt, b: Pt, l1: number, l2: number, s: number): Pt {
  const dx = b[0] - a[0]
  const dy = b[1] - a[1]
  const d = Math.min(Math.max(Math.hypot(dx, dy), Math.abs(l1 - l2) + 1e-6), l1 + l2 - 1e-6)
  const c = (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d)
  const ang = Math.atan2(dy, dx) + s * Math.acos(Math.min(1, Math.max(-1, c)))
  return [a[0] + l1 * Math.cos(ang), a[1] + l1 * Math.sin(ang)]
}

const LIMBS = {
  gr1: ['sh1', 'el1', 'wr1'],
  gr2: ['sh2', 'el2', 'wr2'],
  an1: ['hp1', 'kn1', 'an1'],
  an2: ['hp2', 'kn2', 'an2'],
} as const
type PinEnd = keyof typeof LIMBS
const END: Record<PinEnd, Joint> = { gr1: 'gr1', gr2: 'gr2', an1: 'to1', an2: 'to2' }
const isPin = (j: Joint): j is PinEnd => j in LIMBS

interface Rig {
  s: Spec
  keys: [Full, ...Full[]]
  /** Pinned end → [main joint, tip joint] world positions from the first key. */
  pins: [PinEnd, Pt, Pt][]
  bend: Record<PinEnd, number>
}

const cache = new Map<string, Rig>()

function rig(pattern: PatternId, p: DemoParams): Rig {
  const key = `${pattern}|${p.id ?? ''}|${(p.equipment ?? []).join()}|${p.unilateral === true}`
  const hit = cache.get(key)
  if (hit) return hit
  const s = build(pattern, p)
  const keys = resolve(s, s.uni === true && p.unilateral === true)
  const frames = keys.map((k) => place(fk(k, s.view), s))
  const bend = { gr1: 1, gr2: 1, an1: 1, an2: 1 }
  for (const e of Object.keys(LIMBS) as PinEnd[]) {
    const [a, m, b] = LIMBS[e]
    let best = 0
    for (const f of frames) {
      const c = cross(f[a], f[m], f[b])
      if (Math.abs(c) > Math.abs(best)) best = c
    }
    bend[e] = best > 0 ? -1 : 1
  }
  const f0 = place(fk(keys[0], s.view), s)
  const pins = (s.pins ?? []).filter(isPin).map((e): [PinEnd, Pt, Pt] => {
    const main = LIMBS[e][2]
    return [e, f0[main], f0[END[e]]]
  })
  const r = { s, keys, pins, bend }
  cache.set(key, r)
  return r
}

/** Movement progress (0 = start pose, 1 = end pose) for a cycle phase t in 0..1. */
export function progress(tempo: Spec['tempo'], t: number): number {
  const [h0, go, h1, back] = tempo
  const total = h0 + go + h1 + back
  const x = (((t % 1) + 1) % 1) * total
  if (x < h0) return 0
  if (x < h0 + go) return easeInOut((x - h0) / go)
  if (x < h0 + go + h1) return 1
  return 1 - easeInOut((x - h0 - go - h1) / back)
}

/** Seconds for one full rep cycle. */
export function cycleSeconds(pattern: PatternId, p: DemoParams = {}): number {
  return rig(pattern, p).s.tempo.reduce((a, b) => a + b, 0)
}

/** The figure at cycle phase t (0..1, loops). */
export function solve(pattern: PatternId, t: number, p: DemoParams = {}): Figure {
  const r = rig(pattern, p)
  return figureAt(r, progress(r.s.tempo, t), p)
}

/** The figure at movement progress u (0 = start pose, 1 = end pose). */
export function solveAt(pattern: PatternId, u: number, p: DemoParams = {}): Figure {
  return figureAt(rig(pattern, p), Math.min(1, Math.max(0, u)), p)
}

function figureAt(r: Rig, u: number, p: DemoParams): Figure {
  const { s, keys } = r
  const n = keys.length
  const x = u * (n - 1)
  const i = Math.min(Math.floor(x), Math.max(n - 2, 0))
  const a = keys[i] ?? keys[0]
  const q = lerp(a, keys[i + 1] ?? a, x - i)
  const j = place(fk(q, s.view), s)
  const l = { ua: LEN.ua * q.su, fa: LEN.fa * q.sf, th: LEN.th * q.sl }
  const fixed: Joint[] = [s.anchor]
  for (const [e, main, tip] of r.pins) {
    const [root, mid] = LIMBS[e]
    const arm = e.startsWith('gr')
    j[mid] = ik(j[root], main, arm ? l.ua : l.th, arm ? l.fa : LEN.sh, r.bend[e])
    j[LIMBS[e][2]] = main
    j[END[e]] = tip
    fixed.push(LIMBS[e][2], END[e])
  }
  if (s.join) {
    // Reaches as far as it can: bone lengths always win over the hands meeting exactly.
    j.el2 = ik(j.sh2, j.wr1, l.ua, l.fa, r.bend.gr2)
    const u = sub(j.wr1, j.el2)
    const d = Math.hypot(u[0], u[1]) || 1
    j.wr2 = add(j.el2, [(u[0] / d) * l.fa, (u[1] / d) * l.fa])
    j.gr2 = add(j.wr2, sub(j.gr1, j.wr1))
  }
  const uni = p.unilateral === true
  const work = new Set<Seg>()
  for (const g of GLOW[p.primary ?? s.work]) {
    if (g === 'lu' || g === 'tx') work.add(g)
    else {
      work.add(`${g}1`)
      if (!uni) work.add(`${g}2`)
    }
  }
  const len = { lu: LEN.lu * q.st, tx: LEN.tx * q.st } as Record<Seg, number>
  const foot = LEN.ft * (s.view === 'front' ? 0.5 : 1)
  for (const side of [1, 2] as const) {
    Object.assign(len, {
      [`ua${side}`]: l.ua,
      [`fa${side}`]: l.fa,
      [`hn${side}`]: LEN.hn * q.sf,
      [`th${side}`]: l.th,
      [`sh${side}`]: LEN.sh,
      [`ft${side}`]: foot,
    })
  }
  const { back, front } = gear(s, j, p)
  return { view: s.view, j, back, front, work, fixed, len, floor: s.floor !== false }
}

export function paramsOf(ex: ExerciseDef): DemoParams {
  const primary = (Object.keys(ex.targets) as RegionId[]).find((k) => ex.targets[k] === 1)
  return {
    id: ex.id,
    equipment: ex.equipment,
    unilateral: ex.unilateral,
    ...(primary ? { primary } : {}),
  }
}

// ---------- Drawing (pure: shared by the component, tests and the contact sheet) ----------
export type Cls = Tone | 'floor' | 'near' | 'far' | 'work' | 'workFar' | 'head'
export interface Item {
  tag: 'line' | 'circle' | 'polygon' | 'polyline'
  /** Geometry attributes only; they are what changes from frame to frame. */
  a: Record<string, number | string>
  w: number
  c: Cls
}

/** [segment, from, to] in back-to-front order for one side. */
const LEG: [LimbPart, string, string][] = [
  ['th', 'hp', 'kn'],
  ['sh', 'kn', 'an'],
  ['ft', 'an', 'to'],
]
const SIDE_W: Record<LimbPart | 'lu' | 'tx', number> = {
  lu: 15,
  tx: 22,
  ua: 10.5,
  fa: 8.5,
  hn: 6.5,
  th: 14,
  sh: 10.5,
  ft: 6.5,
}
const FRONT_W = { ...SIDE_W, lu: 23, tx: 27, th: 13 }
const r2 = (v: number): number => Math.round(v * 100) / 100
const pts = (p: Pt[]): string => p.map(([x, y]) => `${r2(x)},${r2(y)}`).join(' ')

function shapeItem(s: Shape): Item {
  if (s.k === 'line') return { tag: 'line', a: lineAttrs(s.a, s.b), w: s.w, c: s.t }
  if (s.k === 'circle')
    return { tag: 'circle', a: { cx: r2(s.c[0]), cy: r2(s.c[1]), r: s.r }, w: 0, c: s.t }
  return { tag: s.t === 'band' ? 'polyline' : 'polygon', a: { points: pts(s.p) }, w: s.w, c: s.t }
}
const lineAttrs = (a: Pt, b: Pt): Item['a'] => ({
  x1: r2(a[0]),
  y1: r2(a[1]),
  x2: r2(b[0]),
  y2: r2(b[1]),
})

/** Everything to draw, back to front. The item list has the same shape for every frame. */
export function draw(f: Figure): Item[] {
  const out: Item[] = []
  const W = f.view === 'front' ? FRONT_W : SIDE_W
  const seg = (name: Seg, a: Pt, b: Pt, w: number, far: boolean): void => {
    const hot = f.work.has(name)
    const c: Cls = hot ? (far ? 'workFar' : 'work') : far ? 'far' : 'near'
    out.push({ tag: 'line', a: lineAttrs(a, b), w, c })
  }
  const limb = (side: Side, parts: [LimbPart, string, string][]): void => {
    const far = side === 2 && f.view === 'side'
    for (const [s, a, b] of parts) {
      seg(`${s}${side}`, f.j[`${a}${side}` as Joint], f.j[`${b}${side}` as Joint], W[s], far)
    }
  }
  const arm: [LimbPart, string, string][] = [
    ['ua', 'sh', 'el'],
    ['fa', 'el', 'wr'],
    ['hn', 'wr', 'gr'],
  ]
  if (f.floor) out.push({ tag: 'line', a: lineAttrs([8, FLOOR], [192, FLOOR]), w: 1, c: 'floor' })
  for (const s of f.back) out.push(shapeItem(s))
  limb(2, LEG)
  if (f.view === 'side') limb(2, arm)
  else limb(1, LEG)
  seg('lu', f.j.hip, f.j.waist, W.lu, false)
  seg('tx', f.j.waist, f.j.neck, W.tx, false)
  out.push({
    tag: 'circle',
    a: { cx: r2(f.j.head[0]), cy: r2(f.j.head[1]), r: HEAD_R },
    w: 0,
    c: 'head',
  })
  if (f.view === 'side') limb(1, LEG)
  else limb(2, arm)
  limb(1, arm)
  for (const s of f.front) out.push(shapeItem(s))
  return out
}
