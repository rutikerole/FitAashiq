import { describe, expect, test } from 'vitest'
import { addDays, dayKey } from '../dates.ts'
import { DIET_FOODS } from '../test/dietFoods.ts'
import { logOf } from '../test/dietLogs.ts'
import { makeProfile } from '../test/fixtures.ts'
import { DEFAULT_DIET_PROFILE, type DietProfile } from './model.ts'
import { dietGate } from './safety.ts'
import { sourcesOf } from './search.ts'
import { portionLabel, suggestionsBlocked, suggestProtein, type SuggestInput } from './suggest.ts'

const NOW = new Date(2026, 11, 1, 18).getTime() // 6 pm
const ago = (d: number) => dayKey(addDays(NOW, -d))
const foods = sourcesOf(DIET_FOODS)
const diet = (o: Partial<DietProfile> = {}): DietProfile => ({ ...DEFAULT_DIET_PROFILE, ...o })

function input(o: Partial<SuggestInput> = {}): SuggestInput {
  return {
    gap: 20,
    foods,
    logs: [],
    pattern: 'veg',
    gate: dietGate(makeProfile(), diet()),
    numbersMode: 'protein_only',
    dayKind: 'normal',
    now: NOW,
    ...o,
  }
}

describe('gap-closing suggestions', () => {
  test('phrased as a portion plus approximate protein: "Ek katori Dahi = ≈ 6 g protein"', () => {
    expect(portionLabel(1, 'katori', 'Dahi')).toBe('Ek katori Dahi')
    expect(portionLabel(2, 'piece', 'Anda')).toBe('Do Anda')
    expect(portionLabel(1.5, 'handful', 'Chana')).toBe('Dedh mutthi Chana')
    expect(portionLabel(150, 'g', 'Paneer')).toBe('150 g Paneer')
    expect(portionLabel(4, 'glass', 'Doodh')).toBe('4 glass Doodh')
    const all = suggestProtein(
      input({ gap: 5, foods: sourcesOf(DIET_FOODS.filter((f) => f.id === 'dahi')) }),
    )
    const dahi = all.flatMap((s) => s.items).find((i) => i.food.id === 'dahi')
    expect(dahi?.protein).toBe(6)
    expect(all.some((s) => s.text.includes('Ek katori Dahi = ≈ 6 g protein'))).toBe(true)
  })

  test('the person’s own foods come first', () => {
    const logs = [
      logOf(ago(2), 'shaam', 'paneer-bhurji'),
      logOf(ago(5), 'shaam', 'paneer-bhurji'),
      logOf(ago(3), 'raat', 'doodh'),
    ]
    const s = suggestProtein(input({ logs }))
    expect(s[0]?.items[0]?.food.id).toBe('paneer-bhurji')
    expect(s[0]?.reason).toEqual({ id: 'yours', count: 2 })
    expect(s[1]?.items[0]?.food.id).toBe('doodh')
    expect(s[2]?.reason).toMatchObject({ id: 'staple', cheap: true })
  })

  test('own foods at the portion they usually eat; old history is ignored', () => {
    const logs = [logOf(ago(2), 'shaam', 'dahi', 2), logOf(ago(40), 'shaam', 'paneer-bhurji')]
    const s = suggestProtein(input({ logs }))
    expect(s[0]?.items[0]).toMatchObject({
      ref: 'food:dahi',
      qty: 2,
      label: 'Do katori Dahi',
      protein: 12,
    })
    expect(
      s.flatMap((x) => x.items).some((i) => i.food.id === 'paneer-bhurji' && i.qty !== 1),
    ).toBe(false)
  })

  test('staples fit the pattern: veg never sees egg or chicken; vegan never sees dairy; Jain only Jain foods', () => {
    const ids = (pattern: SuggestInput['pattern']) =>
      suggestProtein(input({ pattern, gap: 60 })).flatMap((s) => s.items.map((i) => i.food))
    expect(ids('veg').every((f) => f.tags.includes('veg'))).toBe(true)
    expect(ids('veg').some((f) => f.id === 'anda-ubla' || f.id === 'chicken-curry')).toBe(false)
    expect(ids('vegan').every((f) => f.tags.includes('vegan'))).toBe(true)
    expect(ids('jain').every((f) => f.tags.includes('jain'))).toBe(true)
    expect(ids('egg').length).toBeGreaterThan(0)
  })

  test('budget staples first among staples', () => {
    const s = suggestProtein(input())
    expect(s.every((x) => x.reason.id === 'staple' && x.reason.cheap)).toBe(true)
  })

  test('a lead short of the gap takes a partner; a big lead stands alone', () => {
    const s = suggestProtein(input({ gap: 25 }))
    expect(s.some((x) => x.items.length === 2)).toBe(true)
    const small = suggestProtein(input({ gap: 3 }))
    expect(small.every((x) => x.items.length === 1)).toBe(true)
    expect(small[0]?.protein).toBeGreaterThanOrEqual(3)
  })

  test('under-18s: servings only, no grams', () => {
    const s = suggestProtein(input({ gate: dietGate(makeProfile({ age: 15 }), diet()) }))
    expect(s.length).toBeGreaterThan(0)
    expect(s.every((x) => x.protein === null && !x.text.includes(' g '))).toBe(true)
  })

  test('a supplement only if the person logged it, and never to a teen', () => {
    const logs = [logOf(ago(1), 'shaam', 'whey'), logOf(ago(2), 'shaam', 'whey')]
    expect(
      suggestProtein(input())
        .flatMap((s) => s.items)
        .some((i) => i.food.id === 'whey'),
    ).toBe(false)
    expect(suggestProtein(input({ logs }))[0]?.items[0]?.food.id).toBe('whey')
    const teen = suggestProtein(input({ logs, gate: dietGate(makeProfile({ age: 16 }), diet()) }))
    expect(teen.flatMap((s) => s.items).some((i) => i.food.id === 'whey')).toBe(false)
  })

  test('vrat: only when asked, only vrat foods', () => {
    expect(suggestProtein(input({ dayKind: 'vrat' }))).toEqual([])
    const s = suggestProtein(input({ dayKind: 'vrat', asked: true }))
    expect(s.length).toBeGreaterThan(0)
    expect(s.flatMap((x) => x.items).every((i) => i.food.tags.includes('vrat'))).toBe(true)
  })

  test('none where a mode or a day forbids them', () => {
    const blocked = (o: Partial<SuggestInput>) => suggestionsBlocked(input(o))
    expect(blocked({ gate: dietGate(makeProfile(), diet({ doctorGuided: true })) })).toBe(
      'mode_doctor_guided',
    )
    expect(blocked({ gate: dietGate(makeProfile(), diet({ breastfeeding: true })) })).toBe(
      'mode_pregnancy',
    )
    expect(
      blocked({
        gate: dietGate(makeProfile({ health: { ...makeProfile().health, unwell: true } }), diet()),
      }),
    ).toBe('mode_unwell')
    expect(blocked({ numbersMode: 'no_numbers' })).toBe('no_numbers')
    for (const dayKind of ['nirjala', 'sick', 'travel', 'shaadi', 'untracked'] as const)
      expect(blocked({ dayKind, asked: true })).toBe(`day_${dayKind}`)
    expect(blocked({ now: new Date(2026, 11, 1, 11).getTime() })).toBe('too_early')
    expect(blocked({ now: new Date(2026, 11, 1, 11).getTime(), asked: true })).toBeNull()
    expect(blocked({ gap: 0 })).toBe('no_gap')
    expect(
      suggestProtein(input({ gate: dietGate(makeProfile(), diet({ doctorGuided: true })) })),
    ).toEqual([])
  })

  test('foods without a usable portion or with little protein are skipped', () => {
    const s = suggestProtein(
      input({
        gap: 80,
        foods: sourcesOf(DIET_FOODS.filter((f) => f.id === 'chai' || f.id === 'poha')),
      }),
    )
    expect(s).toEqual([])
  })
})
