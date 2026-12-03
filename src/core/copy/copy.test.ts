// @vitest-environment node
import fc from 'fast-check'
import { describe, expect, test } from 'vitest'
import { COPY } from '../data/copy.ts'
import { eligible, pickLine, render, windowSize, type CopyContext } from './pick.ts'
import type { Moment } from './types.ts'

const MOMENTS = [...new Set(COPY.map((l) => l.m))]
// Soreness can be an early injury: no savage pushing-through there either (UX review).
const KIND_MOMENTS: Moment[] = [
  'onboarding_injury',
  'excuse_sick',
  'excuse_injured',
  'excuse_sore',
  'deload',
  'ghost_under',
]
const ctx: CopyContext = { savage: false, sex: 'unspecified', name: '' }

// Brand-safety guard (ADR-020): no body-shaming, slurs or markup can ever ship in the copy bank.
const BANNED = [
  'fat',
  'mota',
  'moti',
  'motu',
  'ugly',
  'kaala',
  'kaali',
  'gora',
  'chubby',
  'skinny',
  'patla',
  'patli',
  'haddi',
  'tondu',
  'tummy',
  'belly',
  'jaanwar',
  'pagal',
  'retard',
  'randi',
  'chutiya',
  'bhosdi',
  'madarchod',
  'behenchod',
  'gandu',
  'saala',
  'kamina',
  'idiot',
  'stupid',
  'loser',
  'weakling',
  'depressed',
  'suicide',
  'drunk',
  'daaru',
  'sharab',
  'sexy',
  'hot body',
  'kill yourself',
]

describe('copy bank', () => {
  test('has 150+ unique lines across every moment', () => {
    expect(COPY.length).toBeGreaterThanOrEqual(150)
    expect(new Set(COPY.map((l) => l.id)).size).toBe(COPY.length)
    expect(new Set(COPY.map((l) => l.t.toLowerCase())).size).toBe(COPY.length)
    expect(MOMENTS.length).toBe(37)
  })

  test.each(MOMENTS)('%s has ≥ 6 lines a default (playful, unspecified-sex) user can see', (m) => {
    expect(
      eligible(m, { ...ctx, days: 5, streak: 3, exercise: 'Squat' }).length,
    ).toBeGreaterThanOrEqual(6)
  })

  test('kind moments never carry savage lines', () => {
    for (const line of COPY) if (KIND_MOMENTS.includes(line.m)) expect(line.savage).toBeUndefined()
  })

  test('no banned vocabulary, markup, URLs or over-long lines', () => {
    for (const { t, id } of COPY) {
      const lower = t.toLowerCase()
      for (const word of BANNED)
        expect(new RegExp(`\\b${word}\\b`).test(lower), `${id}: ${word}`).toBe(false)
      expect(/[<>]|javascript:|https?:|www\./i.test(t), id).toBe(false)
      expect(t.length, id).toBeLessThanOrEqual(110)
    }
  })

  test('only known tokens are used', () => {
    for (const { t, id } of COPY) {
      const stripped = t
        .replace(/\{(name|days|streak|exercise)\}/g, '')
        .replace(/\{g:[^|}]*\|[^}]*\}/g, '')
      expect(/[{}]/.test(stripped), id).toBe(false)
    }
  })
})

describe('rotation (ADR-020)', () => {
  test('never repeats within the window', () => {
    fc.assert(
      fc.property(
        fc.constantFrom(...MOMENTS),
        fc.array(fc.double({ min: 0, max: 0.999999, noNaN: true }), {
          minLength: 20,
          maxLength: 40,
        }),
        (m, rands) => {
          const full = {
            ...ctx,
            savage: true,
            sex: 'female' as const,
            days: 4,
            streak: 2,
            exercise: 'Squat',
          }
          const n = eligible(m, full).length
          const w = windowSize(n)
          let recent: string[] = []
          const shown: string[] = []
          for (const r of rands) {
            const pick = pickLine(m, full, recent, r)
            if (!pick) throw new Error('no line')
            recent = pick.recent
            shown.push(pick.line.id)
          }
          for (let i = 0; i < shown.length; i++) {
            const window = shown.slice(Math.max(0, i - w), i)
            expect(window).not.toContain(shown[i])
          }
        },
      ),
      { numRuns: 100 },
    )
  })

  test('savage lines only when Savage mode is on', () => {
    for (const m of MOMENTS) {
      expect(eligible(m, ctx).some((l) => l.savage)).toBe(false)
    }
  })

  test('renders tokens as plain text with fallbacks', () => {
    expect(render('Oye {name}, {days} din?', { ...ctx, days: 3 })).toBe('Oye Aashiq, 3 din?')
    expect(render('Thak {g:gaya|gayi}?', { ...ctx, sex: 'female' })).toBe('Thak gayi?')
    expect(render('{name}', { ...ctx, name: '<b>x</b>' })).toBe('<b>x</b>') // React renders this as text
  })
})
