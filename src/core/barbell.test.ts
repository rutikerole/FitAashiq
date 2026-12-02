// @vitest-environment node
import fc from 'fast-check'
import { describe, expect, test } from 'vitest'
import { layoutPlates, MIN_PLATE_W, plateLabel, plateLook } from './barbell.ts'
import { platesPerSide } from './plates.ts'
import { lbToKg } from './units.ts'

describe('plateLook', () => {
  test('IWF colours for metric plates', () => {
    expect([25, 20, 15, 10, 5].map((w) => plateLook(w, 'metric').color)).toEqual([
      'red',
      'blue',
      'yellow',
      'green',
      'white',
    ])
    expect(plateLook(2.5, 'metric').color).toBe('red')
    expect(plateLook(1.25, 'metric').color).toBe('silver')
  })
  test('imperial plates look like the metric plate nearest in weight', () => {
    expect([45, 35, 25, 10, 5, 2.5].map((w) => plateLook(w, 'imperial').color)).toEqual([
      'blue',
      'yellow',
      'green',
      'white',
      'red',
      'silver',
    ])
    expect(plateLook(45, 'imperial').d).toBe(plateLook(20, 'metric').d)
  })
  test('heavier plates are never thinner or smaller', () => {
    for (const units of ['metric', 'imperial'] as const) {
      const list = units === 'metric' ? [25, 20, 15, 10, 5, 2.5, 1.25] : [45, 35, 25, 10, 5, 2.5]
      const looks = list.map((w) => plateLook(w, units))
      for (let i = 1; i < looks.length; i++) {
        const [a, b] = [looks[i - 1], looks[i]]
        if (!a || !b) throw new Error('missing look')
        expect(a.t).toBeGreaterThan(b.t)
        expect(a.d).toBeGreaterThan(b.d)
      }
      expect(looks[0]?.d).toBeLessThanOrEqual(1)
    }
  })
  test('a plate that does not exist is an error, not a guess', () => {
    expect(() => plateLook(7, 'metric')).toThrow(/No plate of 7 kg/)
    expect(() => plateLook(20, 'imperial')).toThrow(/No plate of 20 lb/)
  })
})

describe('layoutPlates', () => {
  const geom = { sleeve: 80, height: 50 }
  test('plates stack from the collar outwards with a gap, at their natural size', () => {
    const out = layoutPlates([20, 10], 'metric', geom)
    expect(out.map((p) => [p.x, p.w, p.h])).toEqual([
      [0, 14, 0.94 * 50],
      [15, 10, 0.78 * 50],
    ])
  })
  test('an empty bar has no plates', () => {
    expect(layoutPlates([], 'metric', geom)).toEqual([])
  })
  test('too many plates close up and squeeze evenly to fit the sleeve', () => {
    const plates = platesPerSide(300, 'metric') ?? [] // 140 per side: 5×25 + 15
    const out = layoutPlates(plates, 'metric', geom)
    const last = out[out.length - 1]
    if (!last) throw new Error('no plates')
    expect(last.x + last.w).toBeCloseTo(80, 6)
    expect(out[1]?.x).toBe(out[0]?.w) // no gaps once crowded
    // Same squeeze for all: relative thickness is kept.
    expect((out[0]?.w ?? 0) / (last.w || 1)).toBeCloseTo(16 / 12, 6)
  })
  test('even at the logger’s maximum, every plate stays visible and the stack barely overruns', () => {
    for (const [kg, units] of [
      [1000, 'metric'],
      [lbToKg(2200), 'imperial'],
    ] as const) {
      const plates = platesPerSide(kg, units)
      if (!plates) throw new Error(`no plates for ${String(kg)}`)
      const out = layoutPlates(plates, units, geom)
      for (const p of out) expect(p.w).toBeGreaterThanOrEqual(MIN_PLATE_W)
      const last = out[out.length - 1]
      expect((last?.x ?? 0) + (last?.w ?? 0)).toBeLessThanOrEqual(80 + 2 * MIN_PLATE_W)
    }
  })
  test('every loadable weight lays out in order, inside the drawing (property)', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 0, max: 400 }).map((n) => 20 + n * 2.5),
        (kg) => {
          const plates = platesPerSide(kg, 'metric')
          if (!plates) return
          const out = layoutPlates(plates, 'metric', geom)
          for (let i = 1; i < out.length; i++) {
            const [a, b] = [out[i - 1], out[i]]
            if (!a || !b) throw new Error('missing plate')
            expect(b.x).toBeGreaterThanOrEqual(a.x + a.w - 1e-9)
          }
          for (const p of out) expect(p.h).toBeLessThanOrEqual(50)
        },
      ),
    )
  })
})

describe('plateLabel', () => {
  test('groups repeats and keeps the order', () => {
    expect(plateLabel([25, 25, 20, 2.5])).toBe('2×25 + 20 + 2.5')
    expect(plateLabel([20])).toBe('20')
    expect(plateLabel([5, 1.25])).toBe('5 + 1.25')
    expect(plateLabel([])).toBe('')
  })
})
