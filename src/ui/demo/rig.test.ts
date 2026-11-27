// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { EXERCISES } from '../../core/data/exercises.ts'
import type { PatternId } from '../../core/types.ts'
import { build } from './patterns.ts'
import {
  type DemoParams,
  type Figure,
  type Joint,
  type Seg,
  draw,
  ik,
  paramsOf,
  progress,
  solve,
} from './rig.ts'

const PATTERNS: PatternId[] = [
  'squat',
  'lunge',
  'hinge',
  'hip_thrust',
  'leg_curl',
  'leg_extension',
  'calf_raise',
  'hip_abduction',
  'hip_adduction',
  'back_extension',
  'push_horizontal',
  'push_incline',
  'push_decline',
  'push_vertical',
  'fly',
  'raise_lateral',
  'raise_front',
  'fly_rear',
  'pull_horizontal',
  'pull_vertical',
  'pullover',
  'shrug',
  'curl',
  'triceps_overhead',
  'triceps_extension',
  'wrist_curl',
  'core_flexion',
  'core_anti_extension',
  'core_rotation',
  'core_lateral',
  'carry',
]
const TS = [0, 0.25, 0.5, 0.75, 1]

const SEG_ENDS: Record<Seg, [Joint, Joint]> = {
  lu: ['hip', 'waist'],
  tx: ['waist', 'neck'],
  ua1: ['sh1', 'el1'],
  fa1: ['el1', 'wr1'],
  hn1: ['wr1', 'gr1'],
  th1: ['hp1', 'kn1'],
  sh1: ['kn1', 'an1'],
  ft1: ['an1', 'to1'],
  ua2: ['sh2', 'el2'],
  fa2: ['el2', 'wr2'],
  hn2: ['wr2', 'gr2'],
  th2: ['hp2', 'kn2'],
  sh2: ['kn2', 'an2'],
  ft2: ['an2', 'to2'],
}
const dist = (f: Figure, a: Joint, b: Joint): number =>
  Math.hypot(f.j[a][0] - f.j[b][0], f.j[a][1] - f.j[b][1])

// Every pattern with its default variant, plus every real exercise (variants differ a lot).
const cases: [string, PatternId, DemoParams][] = [
  ...PATTERNS.map((p): [string, PatternId, DemoParams] => [`pattern ${p}`, p, {}]),
  ...EXERCISES.map((e): [string, PatternId, DemoParams] => [e.id, e.pattern, paramsOf(e)]),
]

describe('rig', () => {
  it('covers all 31 patterns', () => {
    expect(new Set(EXERCISES.map((e) => e.pattern))).toEqual(new Set(PATTERNS))
  })

  it.each(cases)('%s: sane, rigid, planted and moving', (_, pattern, p) => {
    const figs = TS.map((t) => solve(pattern, t, p))
    for (const f of figs) {
      for (const [x, y] of Object.values(f.j)) {
        expect(Number.isFinite(x) && Number.isFinite(y)).toBe(true)
        expect(x).toBeGreaterThanOrEqual(0)
        expect(x).toBeLessThanOrEqual(200)
        expect(y).toBeGreaterThanOrEqual(0)
        expect(y).toBeLessThanOrEqual(200)
      }
      for (const [seg, [a, b]] of Object.entries(SEG_ENDS) as [Seg, [Joint, Joint]][]) {
        expect(dist(f, a, b)).toBeCloseTo(f.len[seg], 4)
      }
    }
    const first = figs[0]
    if (!first) throw new Error('no frames')
    for (const f of figs) {
      for (const k of first.fixed) {
        expect(Math.hypot(f.j[k][0] - first.j[k][0], f.j[k][1] - first.j[k][1])).toBeLessThan(1e-6)
      }
    }
    const spec = build(pattern, p)
    if (spec.stand) expect(first.fixed.some((k) => /^(an|to)/.test(k))).toBe(true)
    const mid = solve(pattern, 0.5, p)
    const moved = (Object.keys(first.j) as Joint[]).some(
      (k) => Math.hypot(first.j[k][0] - mid.j[k][0], first.j[k][1] - mid.j[k][1]) > 2,
    )
    expect(moved).toBe(true)
  })

  it('draws the same item structure on every frame', () => {
    const goblet = EXERCISES.find((e) => e.id === 'goblet-squat')
    if (!goblet) throw new Error('missing goblet-squat')
    const p = paramsOf(goblet)
    const shape = (t: number): string =>
      draw(solve('squat', t, p))
        .map((i) => `${i.tag}:${i.c}:${Object.keys(i.a).join()}`)
        .join('|')
    expect(shape(0.3)).toBe(shape(0))
  })

  it('analytic IK keeps both bone lengths', () => {
    const m = ik([0, 0], [30, 40], 30, 25, 1)
    expect(Math.hypot(m[0], m[1])).toBeCloseTo(30, 6)
    expect(Math.hypot(30 - m[0], 40 - m[1])).toBeCloseTo(25, 6)
  })

  it('eases through the tempo phases', () => {
    const tempo: [number, number, number, number] = [1, 1, 1, 1]
    expect(progress(tempo, 0)).toBe(0)
    expect(progress(tempo, 0.375)).toBeCloseTo(0.5, 6)
    expect(progress(tempo, 0.6)).toBe(1)
    expect(progress(tempo, 1)).toBe(0)
  })
})
