// @vitest-environment node
import { describe, expect, test } from 'vitest'
import { ALL_MUSCLES, LETTER_TEMPLATES, MUSCLE } from '../data/letters.ts'
import { addDays, weekKey } from '../dates.ts'
import type { MuscleGroup } from '../types.ts'
import {
  MISS_DAYS,
  PRAISE_SETS,
  letterFacts,
  pickLetter,
  type LetterFacts,
  type LetterInput,
} from './letters.ts'
import type { HistorySession, HistorySet } from './rishta.ts'

// Wednesday 14 January 2026, noon local.
const NOW = new Date(2026, 0, 14, 12).getTime()
const WEEK = weekKey(NOW)
const ALL: MuscleGroup[] = Object.keys(MUSCLE) as MuscleGroup[]

function facts(partial: Partial<LetterFacts> = {}): LetterFacts {
  return { trained: true, lastTrained: {}, weekSets: {}, weekRecords: [], ...partial }
}
function letter(partial: Partial<LetterInput> = {}) {
  return pickLetter({
    facts: facts(),
    name: 'Rutu',
    now: NOW,
    weekKey: WEEK,
    deload: false,
    gentle: false,
    planGroups: ALL,
    ...partial,
  })
}
const daysAgo = (d: number) => addDays(NOW, -d)

// Kind words only (ADR-020, V2 brief): nothing about how a body looks, nothing that pushes
// through pain or illness, no markup.
const BANNED = [
  'fat',
  'mota',
  'moti',
  'motu',
  'ugly',
  'skinny',
  'patla',
  'patli',
  'tummy',
  'belly',
  'pet ',
  'weight loss',
  'dard',
  'pain',
  'no excuse',
  'bahana',
  'sharam',
  'kamzor',
  'weak',
  'lazy',
  'aalsi',
  'push through',
]

describe('the templates', () => {
  test('25 or more, each unique, every kind written', () => {
    expect(LETTER_TEMPLATES.length).toBeGreaterThanOrEqual(25)
    expect(new Set(LETTER_TEMPLATES.map((t) => t.id)).size).toBe(LETTER_TEMPLATES.length)
    expect(new Set(LETTER_TEMPLATES.map((t) => t.body)).size).toBe(LETTER_TEMPLATES.length)
    for (const kind of ['miss', 'praise', 'record', 'deload'] as const)
      expect(
        LETTER_TEMPLATES.filter((t) => t.kind === kind && !t.group).length,
      ).toBeGreaterThanOrEqual(4)
  })

  test('every muscle group has a "miss you" letter of its own', () => {
    for (const g of ALL)
      expect(LETTER_TEMPLATES.some((t) => t.kind === 'miss' && t.group === g)).toBe(true)
  })

  test('kind words only: no body talk, no pushing through pain, no markup or URLs', () => {
    for (const t of LETTER_TEMPLATES) {
      const text = ` ${t.body.toLowerCase()} `
      for (const word of BANNED) expect(text, `${t.id}: "${word}"`).not.toContain(word)
      expect(t.body).not.toMatch(/[<>]|https?:|www\./)
      expect(t.body.length).toBeLessThanOrEqual(120)
      for (const [, token] of t.body.matchAll(/\{(\w+)\}/g))
        expect(['days', 'sets', 'exercise']).toContain(token)
    }
  })

  test('tokens fit the kind: only "miss" letters count days, only "record" ones name a lift', () => {
    for (const t of LETTER_TEMPLATES) {
      if (t.body.includes('{days}')) expect(t.kind).toBe('miss')
      if (t.body.includes('{exercise}')) expect(t.kind).toBe('record')
      if (t.body.includes('{sets}')) expect(t.kind).toBe('praise')
      if (t.kind === 'record') expect(t.body).toContain('{exercise}')
    }
  })
})

describe('letterFacts', () => {
  const s = (id: string, startedAt: number): HistorySession => ({ id, startedAt, planId: 'p' })
  const x = (sessionId: string, exerciseId: string, doneAt: number, kind = 'work'): HistorySet => ({
    sessionId,
    exerciseId,
    kind: kind as HistorySet['kind'],
    kg: 40,
    reps: 8,
    sec: null,
    doneAt,
  })

  test('last trained counts main and big targets; this week counts main targets only', () => {
    const old = s('a', daysAgo(10))
    const now = s('b', daysAgo(0))
    const f = letterFacts(
      [old, now],
      [
        // Bench: chest main, front delts and triceps big; this week.
        x('b', 'barbell-bench-press', NOW),
        x('b', 'barbell-bench-press', NOW + 1),
        // Squat ten days ago.
        x('a', 'barbell-back-squat', daysAgo(10)),
        // Warm-ups, unfinished sessions and unknown lifts are not training.
        x('b', 'barbell-row', NOW, 'warmup'),
        x('active', 'romanian-deadlift', NOW),
        x('b', 'gone-exercise', NOW),
      ],
      new Map([['b', ['barbell-bench-press', 'gone-exercise']]]),
      NOW,
    )
    expect(f.trained).toBe(true)
    expect(f.lastTrained.chest).toBe(NOW + 1)
    expect(f.lastTrained.shoulders).toBe(NOW + 1)
    expect(f.lastTrained.quads).toBe(daysAgo(10))
    expect(f.lastTrained.back).toBeUndefined()
    expect(f.lastTrained.hamstrings).toBeUndefined()
    expect(f.weekSets).toEqual({ chest: 2 })
    expect(f.weekRecords).toEqual([{ exercise: 'Barbell Bench Press', group: 'chest' }])
  })

  test('no history: nothing trained', () => {
    expect(letterFacts([], [], new Map(), NOW)).toEqual({
      trained: false,
      lastTrained: {},
      weekSets: {},
      weekRecords: [],
    })
  })
})

describe('pickLetter', () => {
  test('a brand-new user gets no letter', () => {
    expect(letter({ facts: facts({ trained: false }) })).toBeNull()
  })

  test('nothing to say: no letter', () => {
    expect(letter({ facts: facts({ lastTrained: { chest: daysAgo(1) } }) })).toBeNull()
  })

  test(`a group the plan trains, untrained for ${String(MISS_DAYS)} days, writes to say so`, () => {
    const l = letter({
      facts: facts({ lastTrained: { hamstrings: daysAgo(9), chest: daysAgo(1) } }),
    })
    expect(l).toMatchObject({
      kind: 'miss',
      from: 'hamstrings',
      greeting: 'Dear Rutu,',
      signoff: 'Tumhare Hamstrings',
    })
    expect(l?.body).not.toMatch(/[{}]/)
    const t = LETTER_TEMPLATES.find((x) => x.id === l?.id)
    if (t?.body.includes('{days}')) expect(l?.body).toContain('9 din')
  })

  test(`${String(MISS_DAYS - 1)} days is not missing yet`, () => {
    const l = letter({ facts: facts({ lastTrained: { hamstrings: daysAgo(MISS_DAYS - 1) } }) })
    expect(l).toBeNull()
    expect(
      letter({ facts: facts({ lastTrained: { hamstrings: daysAgo(MISS_DAYS) } }) })?.kind,
    ).toBe('miss')
  })

  test('only groups the plan trains, and the longest wait writes', () => {
    const f = facts({ lastTrained: { calves: daysAgo(30), quads: daysAgo(12), core: daysAgo(10) } })
    expect(letter({ facts: f, planGroups: ['quads', 'core'] })?.from).toBe('quads')
    expect(letter({ facts: f, planGroups: ['chest'] })).toBeNull()
  })

  test('after a break every group waits as long: they take turns by week, stably', () => {
    const lastTrained = Object.fromEntries(ALL.map((g) => [g, daysAgo(20)]))
    const from = new Set<string>()
    for (let w = 0; w < 12; w++) {
      const key = weekKey(addDays(NOW, 7 * w))
      const a = letter({ facts: facts({ lastTrained }), weekKey: key })
      const b = letter({ facts: facts({ lastTrained }), weekKey: key })
      expect(b).toEqual(a)
      from.add(a?.from ?? '')
    }
    expect(from.size).toBeGreaterThan(1)
  })

  test('the template is fixed by the week: same week, same words', () => {
    const f = facts({ lastTrained: { back: daysAgo(15) } })
    expect(letter({ facts: f })).toEqual(letter({ facts: f }))
    const ids = new Set(
      Array.from(
        { length: 20 },
        (_, w) => letter({ facts: f, weekKey: weekKey(addDays(NOW, 7 * w)) })?.id,
      ),
    )
    expect(ids.size).toBeGreaterThan(1)
  })

  test('going gently (ill, injured, paused): never a "miss you" letter', () => {
    const f = facts({ lastTrained: { glutes: daysAgo(20) } })
    expect(letter({ facts: f, gentle: true })).toBeNull()
    const withRecord = facts({
      lastTrained: { glutes: daysAgo(20) },
      weekRecords: [{ exercise: 'Leg Press', group: 'quads' }],
    })
    expect(letter({ facts: withRecord, gentle: true })?.kind).toBe('record')
  })

  test('a deload week gets only a deload letter, from all the muscles', () => {
    const f = facts({
      lastTrained: { glutes: daysAgo(20) },
      weekSets: { chest: 12 },
      weekRecords: [{ exercise: 'Leg Press', group: 'quads' }],
    })
    const l = letter({ facts: f, deload: true })
    expect(l).toMatchObject({ kind: 'deload', from: 'all', signoff: ALL_MUSCLES })
    expect(letter({ facts: facts({ trained: false }), deload: true })).toBeNull()
  })

  test('a record this week: a letter about the latest one, from the group it trained', () => {
    const l = letter({
      facts: facts({
        weekRecords: [
          { exercise: 'Leg Press', group: 'quads' },
          { exercise: 'Barbell Bench Press', group: 'chest' },
        ],
        weekSets: { back: 20 },
      }),
    })
    expect(l).toMatchObject({ kind: 'record', from: 'chest', signoff: 'Tumhari Chest' })
    expect(l?.body).toContain('Barbell Bench Press')
  })

  test(`praise for the group trained most this week, from ${String(PRAISE_SETS)} sets`, () => {
    expect(letter({ facts: facts({ weekSets: { back: PRAISE_SETS - 1 } }) })).toBeNull()
    const l = letter({ facts: facts({ weekSets: { back: 7, quads: 9, core: 9 } }) })
    expect(l).toMatchObject({ kind: 'praise', from: 'quads', signoff: 'Tumhare Quads' })
    expect(l?.body).not.toMatch(/[{}]/)
  })

  test('every template is reachable and renders with its tokens filled', () => {
    const seen = new Set<string>()
    for (const t of LETTER_TEMPLATES) {
      const g = t.group ?? 'core'
      const f: LetterFacts =
        t.kind === 'miss'
          ? facts({ lastTrained: { [g]: daysAgo(11) } })
          : t.kind === 'record'
            ? facts({ weekRecords: [{ exercise: 'Leg Press', group: g }] })
            : facts({ weekSets: { [g]: 8 } })
      for (let w = 0; w < 200; w++) {
        const l = letter({ facts: f, deload: t.kind === 'deload', weekKey: `w${String(w)}` })
        if (!l) throw new Error(`no letter for ${t.id}`)
        seen.add(l.id)
        expect(l.body).not.toMatch(/[{}]/)
        expect(l.body).not.toMatch(/\s{2}|^\s|\s$/)
      }
    }
    expect([...seen].sort()).toEqual(LETTER_TEMPLATES.map((t) => t.id).sort())
  })

  test('an empty nickname is "Aashiq"', () => {
    const f = facts({ weekSets: { chest: 9 } })
    expect(letter({ facts: f, name: '  ' })?.greeting).toBe('Dear Aashiq,')
  })
})

describe('a pause in the wait (ADR-027: a paused week gets no "we miss you")', () => {
  const waited = facts({ lastTrained: { chest: daysAgo(12) }, weekSets: { back: PRAISE_SETS } })

  test('last week paused (ill), back this week: no miss letter; the next rule writes', () => {
    const lastWeek = weekKey(addDays(NOW, -7))
    const l = letter({ facts: waited, paused: new Set([lastWeek]) })
    expect(l?.kind).toBe('praise')
    expect(l?.from).toBe('back')
    expect(letter({ facts: waited, paused: new Set([lastWeek]), gentle: false })?.kind).not.toBe(
      'miss',
    )
  })

  test('the week the wait began, or this week, paused: no miss letter either', () => {
    for (const d of [12, 0]) {
      const l = letter({ facts: waited, paused: new Set([weekKey(daysAgo(d))]) })
      expect(l?.kind).not.toBe('miss')
    }
  })

  test('a pause before the wait began changes nothing', () => {
    const before = weekKey(daysAgo(12 + 14))
    expect(letter({ facts: waited, paused: new Set([before]) })?.kind).toBe('miss')
    expect(letter({ facts: waited, paused: new Set() })?.kind).toBe('miss')
  })
})

describe('one letter a week, the same all week', () => {
  const waited = facts({ lastTrained: { chest: daysAgo(9) } })

  test('kept, it reads the same on Thursday as on Wednesday: kind, words and days', () => {
    // A Wednesday whose week picks a miss letter that counts the days.
    const at = Array.from({ length: 52 }, (_, i) => addDays(NOW, 7 * i)).find((t) =>
      letter({
        facts: facts({ lastTrained: { chest: addDays(t, -9) } }),
        now: t,
        weekKey: weekKey(t),
      })?.body.includes('9'),
    )
    if (at === undefined) throw new Error('no week picks a letter with {days}')
    const f = facts({ lastTrained: { chest: addDays(at, -9) } })
    const week = { facts: f, weekKey: weekKey(at) }
    const wed = letter({ ...week, now: at })
    expect(wed?.kind).toBe('miss')
    expect(wed?.kept).toMatchObject({ id: wed?.id, from: 'chest', days: 9 })
    const thu = letter({ ...week, now: addDays(at, 1), kept: wed?.kept ?? null })
    expect(thu).toEqual(wed)
    // Not kept, the day moves the number (what used to happen).
    const moved = letter({ ...week, now: addDays(at, 1) })
    expect(moved?.body).not.toBe(wed?.body)
    expect(moved?.body).toContain('10')
  })

  test('kept, a new reason to write mid-week does not change its kind', () => {
    const praise = letter({ facts: facts({ weekSets: { back: PRAISE_SETS } }) })
    expect(praise?.kind).toBe('praise')
    // By Friday chest has waited 8 days: the week's letter is still the thank-you.
    const later = facts({ weekSets: { back: PRAISE_SETS + 3 }, lastTrained: { chest: daysAgo(6) } })
    const fri = letter({ facts: later, now: addDays(NOW, 2), kept: praise?.kept ?? null })
    expect(fri).toEqual(praise)
    expect(letter({ facts: later, now: addDays(NOW, 2) })?.kind).toBe('miss')
  })

  test('kept, but no longer allowed: a pause or being unwell takes back a miss letter', () => {
    const wed = letter({ facts: waited })
    const kept = wed?.kept ?? null
    expect(letter({ facts: waited, kept, paused: new Set([WEEK]) })?.kind).not.toBe('miss')
    expect(letter({ facts: waited, kept, gentle: true })?.kind).not.toBe('miss')
  })

  test('kept, a deload week still gets only a deload letter, and only a deload week does', () => {
    const wed = letter({ facts: waited })
    expect(letter({ facts: waited, kept: wed?.kept ?? null, deload: true })?.kind).toBe('deload')
    const rest = letter({ facts: waited, deload: true })
    expect(letter({ facts: waited, kept: rest?.kept ?? null })?.kind).toBe('miss')
  })

  test('a kept letter whose template is gone is written afresh', () => {
    const l = letter({ facts: waited, kept: { id: 'no-such-letter', from: 'chest', days: 3 } })
    expect(l?.kind).toBe('miss')
    expect(l?.kept.days).toBe(9)
    expect(LETTER_TEMPLATES.some((t) => t.id === l?.id)).toBe(true)
  })
})
