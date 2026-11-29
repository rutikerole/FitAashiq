import { expect, test } from 'vitest'
import { makeProfile } from '../core/test/fixtures.ts'
import { eligible } from '../core/copy/pick.ts'
import { COPY } from '../core/data/copy.ts'
import { gentleFor, savageAllowed } from './useCopy.ts'

test('Savage roasts: adults who chose them, never under 18, pregnant or unwell (ADR-010)', () => {
  const adult = makeProfile({ age: 30 })
  expect(savageAllowed(true, adult)).toBe(true)
  expect(savageAllowed(false, adult)).toBe(false)
  expect(savageAllowed(true, makeProfile({ age: 16 }))).toBe(false)
  expect(savageAllowed(true, { ...adult, health: { ...adult.health, pregnant: true } })).toBe(false)
  expect(savageAllowed(true, { ...adult, health: { ...adult.health, unwell: true } })).toBe(false)
  expect(savageAllowed(true, undefined)).toBe(false)
})

test('gentle people: pregnancy, light start, injury, under 18 and 50+, or unwell', () => {
  const adult = makeProfile({ age: 30 })
  expect(gentleFor(adult)).toBe(false)
  expect(gentleFor(makeProfile({ age: 16 }))).toBe(true)
  expect(gentleFor(makeProfile({ age: 55 }))).toBe(true)
  expect(gentleFor(makeProfile({ injuries: ['knee'] }))).toBe(true)
  expect(gentleFor({ ...adult, health: { ...adult.health, pregnant: true } })).toBe(true)
  const flagged = { ...adult, health: { ...adult.health, clearanceAdvised: true } }
  expect(gentleFor(flagged)).toBe(true)
  expect(savageAllowed(true, flagged)).toBe(false) // a light start for a health reason
})

test('lines that push are never drawn for a gentle context, in any moment', () => {
  const pushing = COPY.filter((l) => l.push)
  expect(pushing.length).toBeGreaterThan(10)
  for (const moment of new Set(pushing.map((l) => l.m))) {
    const ctx = {
      savage: true,
      sex: 'male' as const,
      name: 'R',
      days: 12,
      streak: 3,
      exercise: 'Squat',
    }
    expect(eligible(moment, { ...ctx, gentle: true }).some((l) => l.push)).toBe(false)
    expect(eligible(moment, ctx).some((l) => l.push)).toBe(true)
  }
})

test('every moment keeps at least 5 gentle lines, so the same one never repeats in a row', () => {
  const ctx = {
    savage: false,
    gentle: true,
    sex: 'male' as const,
    name: 'R',
    days: 12,
    streak: 3,
    exercise: 'Squat',
  }
  for (const m of new Set(COPY.map((l) => l.m)))
    expect(eligible(m, ctx).length, m).toBeGreaterThanOrEqual(5)
})
