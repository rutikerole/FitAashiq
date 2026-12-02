// @vitest-environment node
import fc from 'fast-check'
import { describe, expect, test } from 'vitest'
import {
  BEAT_MS,
  BREATH_MS,
  EXHALE_MS,
  INHALE_MS,
  beatSecond,
  breathPhase,
  cycleOffset,
} from './breath.ts'

test('a breath is 4 s in and 6 s out', () => {
  expect([INHALE_MS, EXHALE_MS, BREATH_MS]).toEqual([4000, 6000, 10000])
})

describe('cycleOffset', () => {
  test('wraps every breath, also for a clock that went backwards', () => {
    expect(cycleOffset(0)).toBe(0)
    expect(cycleOffset(3999)).toBe(3999)
    expect(cycleOffset(10000)).toBe(0)
    expect(cycleOffset(23500)).toBe(3500)
    expect(cycleOffset(-1000)).toBe(9000)
  })
  test('is always inside one breath (property)', () => {
    fc.assert(
      fc.property(fc.integer({ min: -1e9, max: 1e9 }), (ms) => {
        const o = cycleOffset(ms)
        expect(o).toBeGreaterThanOrEqual(0)
        expect(o).toBeLessThan(BREATH_MS)
      }),
    )
  })
})

describe('breathPhase', () => {
  test('breathes in for the first 4 s of each breath, out for the next 6', () => {
    expect(breathPhase(0, 60_000)).toBe('inhale')
    expect(breathPhase(3999, 60_000)).toBe('inhale')
    expect(breathPhase(4000, 60_000)).toBe('exhale')
    expect(breathPhase(9999, 60_000)).toBe('exhale')
    expect(breathPhase(10_000, 60_000)).toBe('inhale')
  })
  test('the last 3 seconds are a heartbeat, whatever the breath', () => {
    expect(breathPhase(0, BEAT_MS)).toBe('beat')
    expect(breathPhase(5000, 1)).toBe('beat')
    expect(breathPhase(5000, BEAT_MS + 1)).toBe('exhale')
  })
  test('at zero and after, it is overtime', () => {
    expect(breathPhase(0, 0)).toBe('over')
    expect(breathPhase(0, -15_000)).toBe('over')
  })
})

describe('beatSecond', () => {
  test('counts 3, 2, 1 through the last three seconds', () => {
    expect(beatSecond(3000)).toBe(3)
    expect(beatSecond(2001)).toBe(3)
    expect(beatSecond(2000)).toBe(2)
    expect(beatSecond(1000)).toBe(1)
    expect(beatSecond(1)).toBe(1)
  })
  test('is quiet before the countdown and after zero', () => {
    expect(beatSecond(3001)).toBeNull()
    expect(beatSecond(0)).toBeNull()
    expect(beatSecond(-500)).toBeNull()
  })
})
