import { describe, expect, test } from 'vitest'
import { addDays, dayKey } from '../dates.ts'
import { logOf } from '../test/dietLogs.ts'
import type { DayType, FoodLog } from './model.ts'
import {
  mealKey,
  predictMeals,
  reasonText,
  sameAsYesterday,
  suggestTemplates,
  WEEKDAYS,
} from './predict.ts'

// Tuesday 1 December 2026, 13:00 local.
const NOW = new Date(2026, 11, 1, 13).getTime()
const ago = (d: number) => dayKey(addDays(NOW, -d))

describe('predictMeals', () => {
  test('the most likely lunch comes first, each with its reason', () => {
    const logs: FoodLog[] = []
    for (const d of [7, 14, 21, 28])
      logs.push(
        logOf(ago(d), 'dopahar', 'rajma'),
        logOf(ago(d), 'dopahar', 'chawal'),
        logOf(ago(d), 'dopahar', 'dahi'),
      )
    for (const d of [1, 2, 3])
      logs.push(logOf(ago(d), 'dopahar', 'dal-toor-tadka'), logOf(ago(d), 'dopahar', 'roti', 2))
    // Three days running (0.9 + 0.81 + 0.73) outscores four Tuesdays (1.5 × (0.48 + 0.23 + 0.11 + 0.05)).
    const [first, second] = predictMeals(logs, NOW, 'dopahar')
    expect(first?.items.map((i) => [i.foodRef, i.qty])).toEqual([
      ['food:dal-toor-tadka', 1],
      ['food:roti', 2],
    ])
    expect(first?.reason).toEqual({ id: 'frequent', count: 3, days: 14, slot: 'dopahar' })
    expect(reasonText(first?.reason ?? { id: 'frequent', count: 0, days: 0, slot: 'raat' })).toBe(
      'Pichhle 14 din mein 3 baar, dopahar mein',
    )
    expect(second?.key).toBe(mealKey(['food:rajma', 'food:chawal', 'food:dahi']))
    expect(second?.reason).toEqual({ id: 'weekday', count: 4, weekday: 2, slot: 'dopahar' })
    expect(reasonText(second?.reason ?? { id: 'frequent', count: 0, days: 0, slot: 'raat' })).toBe(
      'Pichhle 4 Mangalwar dopahar mein yahi',
    )
  })

  test('the same weekday counts 1.5×: a Tuesday habit beats a one-off from yesterday', () => {
    const logs = [7, 14].map((d) => logOf(ago(d), 'dopahar', 'chole'))
    logs.push(logOf(ago(1), 'dopahar', 'poha'))
    expect(predictMeals(logs, NOW, 'dopahar')[0]?.key).toBe('food:chole')
  })

  test('recency decays: last week’s habit beats one from a month ago', () => {
    const logs = [
      logOf(ago(2), 'nashta', 'poha'),
      logOf(ago(25), 'nashta', 'chai'),
      logOf(ago(26), 'nashta', 'chai'),
    ]
    expect(predictMeals(logs, NOW, 'nashta')[0]?.key).toBe('food:poha')
  })

  test('only this slot, only the last 28 days, never today, never ghosts or vague logs', () => {
    const logs = [
      logOf(ago(1), 'raat', 'chicken-curry'),
      logOf(ago(29), 'dopahar', 'poha'),
      logOf(ago(0), 'dopahar', 'chole'),
      logOf(ago(3), 'dopahar', 'paneer', 1, { planned: true }),
      { ...logOf(ago(3), 'dopahar', 'roti'), foodRef: 'vague:bhaari' },
    ]
    expect(predictMeals(logs, NOW, 'dopahar')).toEqual([])
  })

  test('at most three, in a stable order', () => {
    const logs = ['poha', 'chai', 'dahi', 'doodh', 'roti'].map((id) =>
      logOf(ago(3), 'nashta', id, 1, { day: ago(3) }),
    )
    // One meal of five foods, plus four single-food meals on other days.
    const more = ['poha', 'chai', 'dahi', 'doodh'].map((id, i) => logOf(ago(4 + i), 'nashta', id))
    const p = predictMeals([...logs, ...more], NOW, 'nashta')
    expect(p).toHaveLength(3)
    expect(predictMeals([...more, ...logs].reverse(), NOW, 'nashta')).toEqual(p)
  })

  test('fasting days predict fasting days, and normal days normal days', () => {
    const vrat: DayType[] = [{ day: ago(7), kind: 'vrat', at: 0 }]
    const logs = [logOf(ago(7), 'dopahar', 'sabudana-khichdi'), logOf(ago(2), 'dopahar', 'rajma')]
    expect(predictMeals(logs, NOW, 'dopahar', vrat).map((m) => m.key)).toEqual(['food:rajma'])
    const todayVrat: DayType[] = [...vrat, { day: ago(0), kind: 'vrat', at: 0 }]
    expect(predictMeals(logs, NOW, 'dopahar', todayVrat).map((m) => m.key)).toEqual([
      'food:sabudana-khichdi',
    ])
  })

  test('a meal seen only weeks ago says how often in 28 days', () => {
    const p = predictMeals([logOf(ago(20), 'shaam', 'chai')], NOW, 'shaam')
    expect(p[0]?.reason).toEqual({ id: 'frequent', count: 1, days: 28, slot: 'shaam' })
    expect(WEEKDAYS).toHaveLength(7)
  })
})

describe('kal jaisa', () => {
  test('copies yesterday’s slot, or the whole day, in order, without ghosts', () => {
    const logs = [
      logOf(ago(1), 'nashta', 'poha'),
      logOf(ago(1), 'nashta', 'chai'),
      logOf(ago(1), 'raat', 'roti', 3),
      logOf(ago(1), 'raat', 'paneer', 1, { planned: true }),
      logOf(ago(2), 'nashta', 'dahi'),
    ]
    expect(sameAsYesterday(logs, NOW, 'nashta').map((i) => i.foodRef)).toEqual([
      'food:poha',
      'food:chai',
    ])
    expect(sameAsYesterday(logs, NOW).map((i) => [i.foodRef, i.qty])).toEqual([
      ['food:poha', 1],
      ['food:chai', 1],
      ['food:roti', 3],
    ])
    expect(sameAsYesterday([], NOW)).toEqual([])
  })
})

describe('template suggestions', () => {
  const combo = (d: number) => [logOf(ago(d), 'nashta', 'poha'), logOf(ago(d), 'nashta', 'chai')]

  test('a 2+ food meal eaten 3 times in 14 days is offered once', () => {
    const logs = [...combo(1), ...combo(4), ...combo(9)]
    expect(suggestTemplates(logs, NOW, [], [])).toEqual([
      { key: mealKey(['food:poha', 'food:chai']), items: expect.any(Array) as unknown, count: 3 },
    ])
  })

  test('not if it is already a template or was waved away, or too old, or a single food', () => {
    const logs = [...combo(1), ...combo(4), ...combo(9)]
    const key = mealKey(['food:poha', 'food:chai'])
    const template = {
      id: 't',
      name: 'Mera nashta',
      items: [
        { foodRef: 'food:chai', qty: 1, unit: 'cup' as const },
        { foodRef: 'food:poha', qty: 1, unit: 'plate' as const },
      ],
    }
    expect(suggestTemplates(logs, NOW, [template], [])).toEqual([])
    expect(suggestTemplates(logs, NOW, [], [key])).toEqual([])
    expect(suggestTemplates([...combo(1), ...combo(4), ...combo(20)], NOW, [], [])).toEqual([])
    const single = [1, 2, 3].map((d) => logOf(ago(d), 'shaam', 'chai'))
    expect(suggestTemplates(single, NOW, [], [])).toEqual([])
  })
})
