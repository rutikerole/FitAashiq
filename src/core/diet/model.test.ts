import { describe, expect, test } from 'vitest'
import { DEFAULT_DIET_PROFILE, foodRef, parseFoodRef } from './model.ts'
import { parseText } from './parse.ts'

describe('food refs', () => {
  test('round-trip kind and id', () => {
    expect(parseFoodRef(foodRef('food', 'dal-toor-tadka'))).toEqual({
      kind: 'food',
      id: 'dal-toor-tadka',
    })
    expect(parseFoodRef('vague:bhaari')).toEqual({ kind: 'vague', id: 'bhaari' })
    expect(parseFoodRef('quick:protein')).toEqual({ kind: 'quick', id: 'protein' })
  })

  test('anything else is rejected', () => {
    for (const bad of ['', 'food:', 'meal:x', 'food:a b', `food:${'x'.repeat(65)}`, 'food:x:y'])
      expect(parseFoodRef(bad), bad).toBeNull()
  })

  test('Khana starts off, protein only, NIN katori, normal roti, no trend fine-tuning', () => {
    expect(DEFAULT_DIET_PROFILE).toMatchObject({
      enabled: false,
      numbersMode: 'protein_only',
      katoriMl: 200,
      rotiAttaG: 30,
      weightTrend: false,
      doctorGuided: false,
    })
  })
})

describe('odd quantities', () => {
  test('a range that runs backwards, or a fraction over zero, is not a quantity', () => {
    expect(parseText('do-ek roti')[0]?.qty).toBe(1)
    expect(parseText('1/0 roti')[0]?.qty).toBe(1)
  })
})
