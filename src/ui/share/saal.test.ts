// @vitest-environment node
import { describe, expect, test } from 'vitest'
import { addDays, weekStart } from '../../core/dates.ts'
import { recordsBySession, rishta } from '../../core/engine/rishta.ts'
import { funEquivalent } from '../../core/fun/equivalents.ts'
import type { LoggedSet } from '../../core/stats/digest.ts'
import {
  rollingWindow,
  wrapped,
  yearWindow,
  type Wrapped,
  type WrappedSession,
  type WrappedWindow,
} from '../../core/stats/wrapped.ts'
import type { Units } from '../../core/units.ts'
import { layoutSaal } from './saal.ts'
import { heartMonths, saalCards, saalFileName, type SaalCard } from './saalCards.ts'
import { SAFE_BOTTOM, SAFE_TOP, STORY_H, STORY_W, type FontSpec, type StoryOp } from './story.ts'

const at = (y: number, m: number, d: number, h = 7) => new Date(y, m, d, h).getTime()
/** A measurer like a wide real face: every glyph 0.56 em, plus the letter spacing. */
const measure = (text: string, font: FontSpec, spacing: number) =>
  text.length * font.size * 0.56 + Math.max(0, text.length - 1) * spacing

/** Three workouts a week from `from`; squats heavier every week, a calf raise once in a while. */
function history(from: number, weeks: number, bodyweight = false) {
  const sessions: WrappedSession[] = []
  const sets: (LoggedSet & { doneAt: number })[] = []
  let n = 0
  for (let w = 0; w < weeks; w++)
    for (const day of [0, 2, 4]) {
      const start = addDays(weekStart(from), 7 * w + day) + 7 * 3_600_000
      const id = `s${String(n++).padStart(4, '0')}`
      sessions.push({ id, startedAt: start, endedAt: start + 3_600_000, planId: 'p' })
      for (let k = 0; k < 3; k++)
        sets.push(
          bodyweight
            ? {
                sessionId: id,
                exerciseId: 'push-up',
                kg: null,
                reps: 10 + (w % 9),
                sec: null,
                kind: 'work',
                id: `${id}-${String(k)}`,
                doneAt: start + k * 60_000,
              }
            : {
                sessionId: id,
                exerciseId: 'barbell-back-squat',
                kg: 60 + w * 2.5,
                reps: 5,
                sec: null,
                kind: 'work',
                id: `${id}-${String(k)}`,
                doneAt: start + k * 60_000,
              },
        )
      if (!bodyweight && w % 10 === 0 && day === 0)
        sets.push({
          sessionId: id,
          exerciseId: 'seated-calf-raise',
          kg: 30,
          reps: 12,
          sec: null,
          kind: 'work',
          id: `${id}-c`,
          doneAt: start + 600_000,
        })
    }
  return { sessions, sets }
}

function year(h: ReturnType<typeof history>, win: WrappedWindow, units: Units = 'metric'): Wrapped {
  const records = recordsBySession(h.sessions, h.sets, () => false)
  const r = rishta({
    sessions: h.sessions,
    sets: h.sets,
    goal: 3,
    paused: new Set(),
    noEstimate: () => false,
    now: at(2026, 11, 3),
    records,
  })
  return wrapped({
    window: win,
    sessions: h.sessions,
    sets: h.sets,
    records,
    reachedAt: r.reachedAt,
    goal: 3,
    paused: new Set(),
    targets: { quads: 10, calves: 6 },
    noEstimate: false,
    units,
  })
}

const BIG = history(at(2024, 11, 2), 105)
const W2025 = year(BIG, yearWindow(2025))
const CARDS = saalCards(W2025, 'metric')

describe('the story of a year', () => {
  test('a full year tells eleven cards, opening on the dates and closing on the recap', () => {
    expect(CARDS.map((c) => c.id)).toEqual([
      'intro',
      'calendar',
      'kg',
      'heaviest',
      'love',
      'month',
      'streak',
      'records',
      'body',
      'rishta',
      'recap',
    ])
    expect(CARDS[0]?.kicker).toBe('2025')
    expect(CARDS[0]?.value).toBe(W2025.totals.workouts)
  })

  test('the heaviest day quotes that workout’s own summary line', () => {
    const card = CARDS.find((c) => c.id === 'heaviest')
    const h = W2025.heaviest
    if (!card || !h) throw new Error('no heaviest day')
    const line = funEquivalent(h, { seed: h.sessionId, units: 'metric' })
    expect(card.line).toBe(`“${line?.text ?? ''}”`)
    expect(card.note).toBe(line?.note)
  })

  test('a muscle the plan asks for and that waited is called gently', () => {
    const body = CARDS.find((c) => c.id === 'body')
    expect(body?.line).toBe('Calves ko call kar lo. Yaad kar rahe hain.')
    expect(body?.title).toBe('Quads')
  })

  test('the numbers on the cards are written as Progress writes them', () => {
    const kg = CARDS.find((c) => c.id === 'kg')
    if (!kg || kg.value === null) throw new Error('no kg card')
    expect(kg.show(kg.value)).toMatch(/^\d+(\.\d)? lakh$/)
    const lb = saalCards(year(BIG, yearWindow(2025), 'imperial'), 'imperial').find(
      (c) => c.id === 'kg',
    )
    expect(lb?.unit).toBe('lb')
  })

  test('the recap lists the year in a few rows, first love last', () => {
    const recap = CARDS.at(-1)
    if (recap?.hero.kind !== 'recap') throw new Error('no recap')
    expect(recap.hero.rows.map((r) => r.label)).toEqual([
      'Dates',
      'Pyaar uthaaya',
      'Ghante saath',
      'Lagaataar',
      'Naye records',
      'Pehli mohabbat',
    ])
    expect(recap.hero.rows.at(-1)?.value).toBe('Barbell Back Squat')
  })

  test('bodyweight training counts reps, and its biggest day is told in cricket', () => {
    const bw = saalCards(year(history(at(2024, 11, 2), 105, true), yearWindow(2025)), 'metric')
    const kg = bw.find((c) => c.id === 'kg')
    expect(kg?.unit).toBe('reps')
    expect(kg?.kicker).toBe('KUL PYAAR, REPS MEIN')
    expect(bw.find((c) => c.id === 'heaviest')?.kicker).toBe('SABSE LAMBI DATE')
  })

  test('files are named for the year and the card', () => {
    expect(saalFileName(W2025, CARDS[4] as SaalCard)).toBe('fitaashiq-saal-2025-love.png')
  })
})

describe('the hearts calendar', () => {
  test('a calendar year is twelve months, one heart a day, each in its place', () => {
    const months = heartMonths(W2025)
    expect(months.map((m) => m.label)).toEqual([
      'Jan',
      'Feb',
      'Mar',
      'Apr',
      'May',
      'Jun',
      'Jul',
      'Aug',
      'Sep',
      'Oct',
      'Nov',
      'Dec',
    ])
    expect(months.map((m) => m.days.length)).toEqual([
      31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31,
    ])
    // 2025-01-01 was a Wednesday: a workout (Mon, Wed, Fri) every week, so 1 Jan is lit.
    expect(months[0]?.days[0]).toBeGreaterThan(0)
    // 2 Jan (a Thursday) was a rest day.
    expect(months[0]?.days[1]).toBe(0)
    const lit = months.flatMap((m) => m.days).filter((d) => d !== null && d > 0).length
    expect(lit).toBe(W2025.activeDays)
  })

  test('the last 365 days fold the month they touch twice into one block', () => {
    const w = year(BIG, rollingWindow(at(2026, 11, 3, 18)))
    const months = heartMonths(w)
    expect(months).toHaveLength(12)
    expect(months[0]?.label).toBe('Dec')
    expect(months.flatMap((m) => m.days).filter((d) => d !== null)).toHaveLength(365)
  })
})

describe('the PNG cards', () => {
  const texts = (ops: StoryOp[]) => ops.flatMap((o) => (o.op === 'text' ? [o] : []))
  const all: [string, SaalCard[]][] = [
    ['metric', CARDS],
    ['imperial', saalCards(year(BIG, yearWindow(2025), 'imperial'), 'imperial')],
    [
      'bodyweight',
      saalCards(
        year(history(at(2024, 11, 2), 105, true), rollingWindow(at(2026, 11, 3))),
        'metric',
      ),
    ],
    ['quiet year', saalCards(year(history(at(2025, 10, 1), 6), yearWindow(2025)), 'metric')],
  ]

  test.each(all)(
    'every %s card is 1080 × 1920, and every word sits in the safe area',
    (_, cards) => {
      cards.forEach((card, index) => {
        const layout = layoutSaal({ card, index, count: cards.length, edition: '2025' }, measure)
        expect([layout.width, layout.height]).toEqual([STORY_W, STORY_H])
        for (const t of texts(layout.ops)) {
          const w = measure(t.text, t.font, t.spacing)
          const left = t.align === 'center' ? t.x - w / 2 : t.align === 'right' ? t.x - w : t.x
          expect(t.y - t.font.size, `${card.id}: ${t.text}`).toBeGreaterThanOrEqual(SAFE_TOP)
          expect(t.y, `${card.id}: ${t.text}`).toBeLessThanOrEqual(SAFE_BOTTOM)
          expect(left, `${card.id}: ${t.text}`).toBeGreaterThanOrEqual(40)
          expect(left + w, `${card.id}: ${t.text}`).toBeLessThanOrEqual(STORY_W - 40)
        }
      })
    },
  )

  test('a card says only what its screen card says, plus the brand and the edition', () => {
    CARDS.forEach((card, index) => {
      const layout = layoutSaal({ card, index, count: CARDS.length, edition: '2025' }, measure)
      const said = [
        card.kicker,
        card.title ?? '',
        card.value === null ? '' : card.show(card.value),
        card.unit ?? '',
        card.line,
        card.note ?? '',
        ...(card.hero.kind === 'recap'
          ? card.hero.rows.flatMap((r) => [r.label.toUpperCase(), r.value])
          : []),
        ...(card.hero.kind === 'calendar'
          ? card.hero.months.map((m) => m.label.toUpperCase())
          : []),
        ...(card.hero.kind === 'months'
          ? card.hero.bars.flatMap((b) => [b.label, String(b.dates)])
          : []),
        ...(card.hero.kind === 'rishta' ? [String(card.hero.level)] : []),
        'FitAashiq',
        '2025',
        'ISHQ',
        'AASHIQ',
      ].join('\n')
      for (const t of texts(layout.ops)) expect(said, `${card.id}: ${t.text}`).toContain(t.text)
    })
  })

  test('the hearts calendar draws one heart a day of the window, lit ones in the heat ramp', () => {
    const card = CARDS[1] as SaalCard
    const ops = layoutSaal({ card, index: 1, count: CARDS.length, edition: '2025' }, measure).ops
    const hearts = ops.filter((o) => o.op === 'path' && o.tag.startsWith('day:'))
    expect(hearts).toHaveLength(365)
    expect(hearts.filter((o) => o.op === 'path' && o.tag !== 'day:0')).toHaveLength(
      W2025.activeDays,
    )
  })

  test('the dots at the foot mark this card, in gold', () => {
    const ops = layoutSaal(
      { card: CARDS[3] as SaalCard, index: 3, count: CARDS.length, edition: '2025' },
      measure,
    ).ops
    const dots = ops.filter((o) => o.op === 'rrect' && o.tag === 'dot')
    expect(dots).toHaveLength(CARDS.length)
    expect(dots.map((d) => (d.op === 'rrect' ? d.w : 0)).indexOf(44)).toBe(3)
  })
})
