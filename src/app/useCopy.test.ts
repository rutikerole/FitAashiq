import { expect, test } from 'vitest'
import { makeProfile } from '../core/test/fixtures.ts'
import { savageAllowed } from './useCopy.ts'

test('Savage roasts: adults who chose them, never under 18, pregnant or unwell (ADR-010)', () => {
  const adult = makeProfile({ age: 30 })
  expect(savageAllowed(true, adult)).toBe(true)
  expect(savageAllowed(false, adult)).toBe(false)
  expect(savageAllowed(true, makeProfile({ age: 16 }))).toBe(false)
  expect(savageAllowed(true, { ...adult, health: { ...adult.health, pregnant: true } })).toBe(false)
  expect(savageAllowed(true, { ...adult, health: { ...adult.health, unwell: true } })).toBe(false)
  expect(savageAllowed(true, undefined)).toBe(false)
})
