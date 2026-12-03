import { describe, expect, test } from 'vitest'
import { FOOD } from '../test/dietFoods.ts'
import { logOf } from '../test/dietLogs.ts'
import type { DayType } from './model.ts'
import { proteinOnlySnapshot } from './parse.ts'
import {
  averageOf,
  DAY_TYPE_KINDS,
  DAY_TYPES,
  dayTotals,
  dayTypeOf,
  excludedDays,
  fitsDay,
  lastDays,
  presetDays,
  slotAt,
} from './daytypes.ts'

const at = (h: number, m = 0) => new Date(2026, 11, 1, h, m).getTime()

describe('day types', () => {
  test('the eight kinds; only normal days count', () => {
    expect(DAY_TYPE_KINDS).toEqual([
      'normal',
      'vrat',
      'roza',
      'nirjala',
      'sick',
      'travel',
      'shaadi',
      'untracked',
    ])
    expect(DAY_TYPE_KINDS.filter((k) => DAY_TYPES[k].counts)).toEqual(['normal'])
    expect(DAY_TYPE_KINDS.filter((k) => DAY_TYPES[k].targets)).toEqual(['normal'])
  })

  test('never inferred: a day of vrat foods with no row is normal', () => {
    const rows: DayType[] = [{ day: '2026-11-30', kind: 'sick', at: 0 }]
    expect(dayTypeOf('2026-12-01', rows)).toEqual({ day: '2026-12-01', kind: 'normal' })
    expect(dayTypeOf('2026-11-30', rows).kind).toBe('sick')
    expect(excludedDays(rows)).toEqual(new Set(['2026-11-30']))
  })

  test('roza swaps the slots for Sehri, Iftar and Raat; nirjala never mentions water', () => {
    expect(DAY_TYPES.roza.slots).toEqual(['sehri', 'iftar', 'raat'])
    expect(DAY_TYPES.nirjala.water).toBe(false)
    expect(DAY_TYPES.normal.water).toBe(true)
    expect(DAY_TYPES.travel.vagueByDefault && DAY_TYPES.shaadi.vagueByDefault).toBe(true)
  })

  test('suggestions: as usual on normal days, only when asked on vrat and roza, never otherwise', () => {
    expect(DAY_TYPES.normal.suggestions).toBe('normal')
    expect(DAY_TYPES.vrat.suggestions).toBe('asked')
    expect(DAY_TYPES.roza.suggestions).toBe('asked')
    for (const k of ['nirjala', 'sick', 'travel', 'shaadi', 'untracked'] as const)
      expect(DAY_TYPES[k].suggestions).toBe('never')
  })

  test('slots follow the clock', () => {
    expect(
      [at(4), at(5), at(10, 59), at(11), at(15, 59), at(16), at(19, 29), at(19, 30), at(23)].map(
        (t) => slotAt(t),
      ),
    ).toEqual(['raat', 'nashta', 'nashta', 'dopahar', 'dopahar', 'shaam', 'shaam', 'raat', 'raat'])
    expect([at(1), at(4), at(12), at(19), at(22)].map((t) => slotAt(t, 'roza'))).toEqual([
      'raat',
      'sehri',
      'iftar',
      'iftar',
      'raat',
    ])
  })

  test('vrat and Ekadashi lean on vrat foods; other days take everything', () => {
    expect(fitsDay(FOOD('sabudana-khichdi'), 'vrat')).toBe(true)
    expect(fitsDay(FOOD('roti'), 'vrat')).toBe(false)
    expect(fitsDay(FOOD('roti'), 'roza', 'ekadashi')).toBe(false)
    expect(fitsDay(FOOD('roti'), 'normal')).toBe(true)
  })

  test('presets: Navratri 9 days, Ramadan 30, Paryushan 8 or 10', () => {
    const nav = presetDays('2026-10-11', 'navratri', 5)
    expect(nav).toHaveLength(9)
    expect(nav[0]).toEqual({ day: '2026-10-11', kind: 'vrat', tradition: 'navratri', at: 5 })
    expect(nav.at(-1)?.day).toBe('2026-10-19')
    expect(presetDays('2027-02-08', 'ramadan', 0)[0]).toEqual({
      day: '2027-02-08',
      kind: 'roza',
      at: 0,
    })
    expect(presetDays('2027-02-08', 'ramadan', 0)).toHaveLength(30)
    expect(presetDays('2026-08-20', 'paryushan8', 0)).toHaveLength(8)
    expect(presetDays('2026-08-20', 'paryushan10', 0)).toHaveLength(10)
  })
})

describe('totals and averages', () => {
  test('day totals skip ghosts; a vague or protein-only log makes energy unknown', () => {
    const day = '2026-12-01'
    const dal = logOf(day, 'dopahar', 'dal-toor-tadka')
    const roti = logOf(day, 'dopahar', 'roti', 2)
    const ghost = logOf(day, 'shaam', 'paneer', 4, { planned: true })
    expect(dayTotals([dal, roti, ghost])).toEqual({
      kcal: (dal.snapshot.total?.kcal ?? 0) + (roti.snapshot.total?.kcal ?? 0),
      protein: (dal.snapshot.total?.protein ?? 0) + (roti.snapshot.total?.protein ?? 0),
      logged: true,
    })
    const quick = { ...dal, id: 'q', foodRef: 'quick:protein', snapshot: proteinOnlySnapshot(24) }
    expect(dayTotals([dal, quick])).toMatchObject({
      kcal: null,
      protein: (dal.snapshot.total?.protein ?? 0) + 24,
    })
    const vague = {
      ...dal,
      id: 'v',
      foodRef: 'vague:bhaari',
      snapshot: { per100: null, total: null, source: null },
    }
    expect(dayTotals([vague])).toEqual({ kcal: null, protein: 0, logged: true })
    expect(dayTotals([ghost])).toEqual({ kcal: null, protein: 0, logged: false })
  })

  test('averages leave out set-aside days and empty days, and count what was set aside', () => {
    const days = lastDays('2026-12-01', 7)
    expect(days[0]).toBe('2026-11-25')
    expect(days.at(-1)).toBe('2026-12-01')
    const logs = [
      logOf('2026-11-25', 'dopahar', 'paneer', 4), // 26 g
      logOf('2026-11-26', 'dopahar', 'paneer', 2), // 13 g
      logOf('2026-11-27', 'dopahar', 'sabudana-khichdi'), // a vrat day
      { ...logOf('2026-11-28', 'dopahar', 'roti'), snapshot: proteinOnlySnapshot(30) },
    ]
    const rows: DayType[] = [
      { day: '2026-11-27', kind: 'vrat', at: 0 },
      { day: '2026-11-29', kind: 'untracked', at: 0 },
    ]
    const avg = averageOf(days, logs, rows)
    expect(avg.days).toBe(3)
    expect(avg.protein).toBeCloseTo((26 + 13 + 30) / 3, 5)
    expect(avg.kcal).toBeCloseTo(
      ((logs[0]?.snapshot.total?.kcal ?? 0) + (logs[1]?.snapshot.total?.kcal ?? 0)) / 2,
      5,
    )
    expect(avg.setAside).toEqual({ vrat: 1, untracked: 1 })
    expect(averageOf(days, [], [])).toEqual({ protein: null, kcal: null, days: 0, setAside: {} })
  })
})
