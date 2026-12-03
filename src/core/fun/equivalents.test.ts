// @vitest-environment node
import fc from 'fast-check'
import { describe, expect, test } from 'vitest'
import {
  FUN_OBJECTS,
  FUN_RANGE,
  SWEET_RANGE,
  approxWeight,
  formatCount,
  funEquivalent,
  hashSeed,
  pickObject,
  type FunObject,
} from './equivalents.ts'
import { FUN_ICON_GRID, FUN_ICONS } from './icons.ts'

const metric = { seed: 'session-1', units: 'metric' as const }
const zero = { kg: 0, reps: 0, sec: 0 }

// Emoji are drawn by each phone's own font (and as a box on older ones): every picture on the
// summary and the shared card is now a code-drawn icon (icons.ts, ADR-029).
const EMOJI = /\p{Extended_Pictographic}/u

describe('icons, not emoji', () => {
  test('no object, line or note carries an emoji, and every line has a drawn icon', () => {
    for (const o of FUN_OBJECTS) {
      expect(EMOJI.test(JSON.stringify(o)), o.id).toBe(false)
      expect(Object.keys(FUN_ICONS)).toContain(o.icon)
    }
    const kinds = new Set<string>()
    for (const totals of [
      { kg: 448.5, reps: 30, sec: 0 },
      { kg: 4e6, reps: 0, sec: 0 },
      { kg: 0, reps: 412, sec: 0 },
      { kg: 0, reps: 138, sec: 0 },
      { kg: 0, reps: 0, sec: 300 },
      { kg: 0, reps: 5, sec: 0 },
      { kg: 0, reps: 0, sec: 45 },
    ]) {
      const eq = funEquivalent(totals, metric)
      if (!eq) throw new Error('no line')
      kinds.add(eq.kind)
      expect(EMOJI.test(JSON.stringify(eq)), eq.kind).toBe(false)
      expect(FUN_ICONS[eq.icon], eq.kind).toBeDefined()
    }
    expect(kinds.size).toBe(6)
  })

  test('the icon set is small and drawn on one grid, pink shape and gold detail', () => {
    const ids = Object.keys(FUN_ICONS)
    expect(ids.length).toBeGreaterThanOrEqual(6)
    expect(ids.length).toBeLessThanOrEqual(11)
    for (const [id, icon] of Object.entries(FUN_ICONS)) {
      for (const d of [icon.pink, icon.gold]) {
        expect(d, id).toMatch(/^M/)
        // Path data only: commands and numbers, nothing that could be markup.
        expect(d, id).toMatch(/^[MmLlHhVvCcSsQqTtAaZz0-9.,\s-]+$/)
        const nums = (d.match(/-?\d*\.?\d+/g) ?? []).map(Number)
        for (const n of nums) expect(Math.abs(n), id).toBeLessThanOrEqual(FUN_ICON_GRID)
      }
    }
  })
})

describe('the object table', () => {
  test('is sorted lightest first, with unique ids, positive weights and a drawn icon each', () => {
    const ids = FUN_OBJECTS.map((o) => o.id)
    expect(new Set(ids).size).toBe(ids.length)
    for (let i = 1; i < FUN_OBJECTS.length; i++) {
      const prev = FUN_OBJECTS[i - 1] as FunObject
      const cur = FUN_OBJECTS[i] as FunObject
      expect(cur.kg, cur.id).toBeGreaterThan(prev.kg)
      // Neighbours at most 6× apart: some object always lands in the sweet 2–12 range.
      expect(cur.kg / prev.kg, cur.id).toBeLessThanOrEqual(SWEET_RANGE.max / SWEET_RANGE.min)
    }
    for (const o of FUN_OBJECTS) {
      expect(o.kg).toBeGreaterThan(0)
      expect(FUN_ICONS[o.icon], o.id).toBeDefined()
      expect(o.label.length).toBeGreaterThan(0)
    }
  })

  test('has the familiar Indian things the brief asked for, at their sourced weights', () => {
    const kg = Object.fromEntries(FUN_OBJECTS.map((o) => [o.id, o.kg]))
    expect(kg).toMatchObject({ lpg: 29.5, enfield: 195, auto: 362, alto: 770, elephant: 4000 })
    expect(kg.cooker).toBeGreaterThan(1)
    expect(kg.rice).toBe(25)
  })

  test('a sweet-range object exists for every volume the table spans', () => {
    const first = FUN_OBJECTS[0] as FunObject
    const last = FUN_OBJECTS[FUN_OBJECTS.length - 1] as FunObject
    fc.assert(
      fc.property(
        fc.double({ min: first.kg * SWEET_RANGE.min, max: last.kg * SWEET_RANGE.max, noNaN: true }),
        (kg) => {
          const pick = pickObject(kg, 'x')
          expect(pick).not.toBeNull()
          expect(pick?.count).toBeGreaterThanOrEqual(SWEET_RANGE.min)
          expect(pick?.count).toBeLessThanOrEqual(SWEET_RANGE.max)
        },
      ),
      { numRuns: 300 },
    )
  })
})

describe('formatCount', () => {
  test('one decimal below 10, whole numbers from 10, no trailing .0', () => {
    expect(formatCount(2.34)).toBe('2.3')
    expect(formatCount(2.0)).toBe('2')
    expect(formatCount(1.96)).toBe('2')
    expect(formatCount(9.94)).toBe('9.9')
    expect(formatCount(9.96)).toBe('10')
    expect(formatCount(17.5)).toBe('18')
  })
})

describe('hashSeed', () => {
  test('is stable and spreads different seeds', () => {
    expect(hashSeed('abc')).toBe(hashSeed('abc'))
    expect(hashSeed('')).toBe(0x811c9dc5)
    expect(new Set(['a', 'b', 'c', 'd'].map(hashSeed)).size).toBe(4)
  })
})

describe('approxWeight', () => {
  test('whole numbers from 10, one decimal below, in the person’s unit', () => {
    expect(approxWeight(195, 'metric')).toBe('195 kg')
    expect(approxWeight(1.7, 'metric')).toBe('1.7 kg')
    expect(approxWeight(4000, 'metric')).toBe('4,000 kg')
    expect(approxWeight(195, 'imperial')).toBe('430 lb')
    expect(approxWeight(1.03, 'imperial')).toBe('2.3 lb')
  })
})

describe('pickObject', () => {
  test('prefers a count in the sweet range, and the seed picks among them', () => {
    // 1,500 kg: Activa 14 (fun), Enfield 7.7 and auto 4.1 (sweet), Alto 1.9 (fun).
    const picks = new Set<string>()
    for (let i = 0; i < 40; i++) picks.add(pickObject(1500, `s${String(i)}`)?.object.id ?? '')
    expect(picks).toEqual(new Set(['enfield', 'auto']))
  })

  test('is deterministic for a seed', () => {
    fc.assert(
      fc.property(fc.double({ min: 3, max: 50_000, noNaN: true }), fc.string(), (kg, seed) => {
        expect(pickObject(kg, seed)).toEqual(pickObject(kg, seed))
      }),
    )
  })

  test('falls back to the wider fun range when nothing is sweet', () => {
    const objects: FunObject[] = [
      { id: 'a', name: 'a', label: 'a', icon: 'bag', kg: 1 },
      { id: 'b', name: 'b', label: 'b', icon: 'car', kg: 100 },
    ]
    // 20 kg: a = 20 (fun, not sweet), b = 0.2.
    expect(pickObject(20, 'x', objects)).toEqual({ object: objects[0], count: 20 })
  })

  test('above the table, the heaviest object; below it, nothing', () => {
    const heaviest = FUN_OBJECTS[FUN_OBJECTS.length - 1] as FunObject
    const huge = pickObject(heaviest.kg * 40, 'x')
    expect(huge?.object.id).toBe(heaviest.id)
    expect(huge?.count).toBeCloseTo(40)
    const lightest = FUN_OBJECTS[0] as FunObject
    expect(pickObject(lightest.kg * 1.2, 'x')).toBeNull()
    expect(pickObject(0, 'x')).toBeNull()
    expect(pickObject(Number.NaN, 'x')).toBeNull()
    expect(pickObject(-5, 'x')).toBeNull()
    expect(pickObject(100, 'x', [])).toBeNull()
  })

  test('every pick in range is between 1.5 and 30', () => {
    fc.assert(
      fc.property(fc.double({ min: 3, max: 200_000, noNaN: true }), fc.string(), (kg, seed) => {
        const p = pickObject(kg, seed)
        expect(p).not.toBeNull()
        if (p && kg <= 30 * 7500) {
          expect(p.count).toBeGreaterThanOrEqual(FUN_RANGE.min)
          expect(p.count).toBeLessThanOrEqual(FUN_RANGE.max)
        }
      }),
    )
  })
})

describe('funEquivalent', () => {
  test('weight: the brief’s example line, with an approx note in the person’s unit', () => {
    // 448.5 kg = 2.3 Royal Enfields; the sweet pool is Activa (4.2) and Enfield (2.3).
    const seed = ['a', 'b', 'c', 'd', 'e', 'f'].find(
      (s) => pickObject(448.5, s)?.object.id === 'enfield',
    )
    if (!seed) throw new Error('no seed picks the Enfield')
    const eq = funEquivalent({ kg: 448.5, reps: 30, sec: 0 }, { seed, units: 'metric' })
    expect(eq).toEqual({
      kind: 'weight',
      icon: 'bike',
      text: 'Aaj tumne 2.3 Royal Enfield utha liye',
      note: 'approx · 1 Royal Enfield Classic 350 ≈ 195 kg',
      count: 448.5 / 195,
      objectId: 'enfield',
    })
    const lb = funEquivalent({ kg: 448.5, reps: 30, sec: 0 }, { seed, units: 'imperial' })
    expect(lb?.note).toBe('approx · 1 Royal Enfield Classic 350 ≈ 430 lb')
  })

  test('weight: feminine things take “utha li”', () => {
    const alto = FUN_OBJECTS.find((o) => o.id === 'alto') as FunObject
    expect(alto.fem).toBe(true)
    const seed = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'].find(
      (s) => pickObject(3000, s)?.object.id === 'alto',
    )
    if (!seed) throw new Error('no seed picks the Alto')
    expect(funEquivalent({ kg: 3000, reps: 0, sec: 0 }, { seed, units: 'metric' })?.text).toBe(
      'Aaj tumne 3.9 Maruti Alto utha li',
    )
  })

  test('every object’s note reads “1 <thing> ≈ <weight>”, never a doubled number', () => {
    for (const o of FUN_OBJECTS) {
      const kg = o.kg * 5
      const seed = Array.from({ length: 200 }, (_, i) => `s${String(i)}`).find(
        (x) => pickObject(kg, x)?.object.id === o.id,
      )
      if (!seed) throw new Error(`no seed picks ${o.id}`)
      for (const units of ['metric', 'imperial'] as const) {
        const note = funEquivalent({ kg, reps: 0, sec: 0 }, { seed, units })?.note ?? ''
        expect(note).toBe(`approx · 1 ${o.label} ≈ ${approxWeight(o.kg, units)}`)
        // The thing's name never starts with a number of its own ("1 1 litre…", "1 5 litre…").
        expect(note).toMatch(/^approx · 1 \p{L}/u)
      }
    }
    expect(FUN_OBJECTS.find((o) => o.id === 'milk')?.label).toBe('doodh ka packet (1 litre)')
  })

  test('every weight line says approx', () => {
    for (const kg of [3, 40, 400, 4000, 40_000, 400_000]) {
      const eq = funEquivalent({ kg, reps: 0, sec: 0 }, metric)
      expect(eq?.kind).toBe('weight')
      expect(eq?.note).toMatch(/^approx · /)
    }
  })

  test('bodyweight: reps become a T20 innings when there are enough', () => {
    expect(funEquivalent({ kg: 0, reps: 412, sec: 0 }, metric)).toEqual({
      kind: 'innings',
      icon: 'bat',
      text: 'Aaj tumne 3.4 T20 innings jitne reps maare',
      note: 'har rep ek gend · 1 innings = 120 gendein',
      count: 412 / 120,
    })
  })

  test('bodyweight: fewer reps become overs', () => {
    expect(funEquivalent({ kg: 0, reps: 138, sec: 0 }, metric)).toEqual({
      kind: 'overs',
      icon: 'bat',
      text: 'Aaj tumne 23 over ka spell daala',
      note: 'har rep ek gend · 1 over = 6 gendein',
      count: 23,
    })
    expect(funEquivalent({ kg: 0, reps: 9, sec: 0 }, metric)?.text).toBe(
      'Aaj tumne 1.5 over ka spell daala',
    )
    // 179 reps is still overs (29.8); 180 is 1.5 innings.
    expect(funEquivalent({ kg: 0, reps: 179, sec: 0 }, metric)?.kind).toBe('overs')
    expect(funEquivalent({ kg: 0, reps: 180, sec: 0 }, metric)?.kind).toBe('innings')
  })

  test('a tiny weight that the table can’t reach falls through to the reps', () => {
    expect(funEquivalent({ kg: 1, reps: 40, sec: 0 }, metric)?.kind).toBe('overs')
  })

  test('holds only: Maggi minutes, labelled approx', () => {
    expect(funEquivalent({ kg: 0, reps: 0, sec: 300 }, metric)).toEqual({
      kind: 'maggi',
      icon: 'pot',
      text: 'Itni der tike rahe ki 2.5 baar Maggi ban jaati',
      note: '5:00 hold · 1 Maggi ≈ 2 minute (approx)',
      count: 2.5,
    })
  })

  test('a very short session gets a small honest line, never a fake big number', () => {
    expect(funEquivalent({ kg: 0, reps: 5, sec: 0 }, metric)).toEqual({
      kind: 'reps_small',
      icon: 'heart',
      text: 'Aaj 5 reps. Har ek gina gaya',
      note: null,
      count: null,
    })
    expect(funEquivalent({ kg: 0, reps: 1, sec: 0 }, metric)?.text).toBe(
      'Aaj 1 rep. Har ek gina gaya',
    )
    expect(funEquivalent({ kg: 0, reps: 0, sec: 45 }, metric)).toEqual({
      kind: 'time_small',
      icon: 'stopwatch',
      text: 'Aaj 45 second tak tike rahe. Sabar bhi pyaar hai',
      note: null,
      count: null,
    })
  })

  test('nothing logged: no line', () => {
    expect(funEquivalent(zero, metric)).toBeNull()
    expect(funEquivalent({ kg: -1, reps: -3, sec: -2 }, metric)).toBeNull()
  })

  test('the same session always gets the same line', () => {
    const a = funEquivalent({ kg: 12_345, reps: 200, sec: 0 }, { seed: 'abc', units: 'metric' })
    const b = funEquivalent({ kg: 12_345, reps: 200, sec: 0 }, { seed: 'abc', units: 'metric' })
    expect(a).toEqual(b)
  })

  test('lines stay short enough for a phone and a story card, with no markup', () => {
    for (const o of FUN_OBJECTS) {
      const eq = funEquivalent({ kg: o.kg * 29.9, reps: 0, sec: 0 }, metric)
      expect(eq?.text.length ?? 0).toBeLessThanOrEqual(60)
      expect(/[<>{}]/.test(`${eq?.text ?? ''}${eq?.note ?? ''}`)).toBe(false)
    }
  })
})
