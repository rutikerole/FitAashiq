// @vitest-environment node
import fc from 'fast-check'
import { describe, expect, test } from 'vitest'
import { downsample } from './chart.ts'

describe('sparkline downsampling', () => {
  test('a record in the last stretch survives when the latest session is lower', () => {
    const v = Array.from({ length: 48 }, (_, i) => 50 + i)
    v[46] = 200 // the all-time best
    v[47] = 100 // the latest, lower
    const out = downsample(v, 24)
    expect(out).toHaveLength(24)
    expect(Math.max(...out)).toBe(200)
    expect(out[out.length - 1]).toBe(100)
  })

  test('property: never loses the all-time best, ends on the latest, keeps order and size', () => {
    fc.assert(
      fc.property(
        fc.array(fc.integer({ min: 0, max: 500 }), { minLength: 1, maxLength: 300 }),
        // Two points at least: one can't be both the best and the latest.
        fc.integer({ min: 2, max: 40 }),
        (values, max) => {
          const out = downsample(values, max)
          expect(out).toHaveLength(Math.min(values.length, max))
          expect(out[out.length - 1]).toBe(values[values.length - 1])
          expect(Math.max(...out)).toBe(Math.max(...values))
          // Each point is the best of a run of consecutive sessions, in order: the bucket's
          // maximum, found at or after the previous point's position.
          let from = 0
          for (const [k, y] of out.entries()) {
            const last = k === out.length - 1
            const at = last ? values.length - 1 : values.indexOf(y, from)
            expect(at).toBeGreaterThanOrEqual(from)
            from = at + (last ? 0 : 1)
          }
        },
      ),
      { numRuns: 500 },
    )
  })

  test('one point is the latest', () => {
    expect(downsample([5, 9, 3], 1)).toEqual([3])
  })

  test('property: every bucket keeps its best (each point ≥ every value it stands for)', () => {
    fc.assert(
      fc.property(
        fc.array(fc.integer({ min: 0, max: 500 }), { minLength: 2, maxLength: 300 }),
        fc.integer({ min: 2, max: 40 }),
        (values, max) => {
          fc.pre(values.length > max)
          const out = downsample(values, max)
          // The head (all but the latest) is split into max − 1 equal runs.
          const head = values.length - 1
          const size = head / (max - 1)
          for (let b = 0; b < max - 1; b++) {
            const run = values.slice(Math.floor(b * size), Math.floor((b + 1) * size))
            expect(out[b]).toBe(Math.max(...run))
          }
        },
      ),
      { numRuns: 300 },
    )
  })
})
