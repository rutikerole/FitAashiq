// @vitest-environment node
import { describe, expect, test } from 'vitest'
import { EXERCISES } from '../../core/data/exercises.ts'
import { duelText, type Duel, type DuelText } from '../../core/stats/duel.ts'
import { BODY } from '../muscle-map/paths.ts'
import {
  BODY_OUTLINE,
  FIG_MIN,
  GHOST_ALPHA,
  GHOST_BODY,
  KICKER,
  describeDuel,
  duelLove,
  layoutDuel,
  viewFor,
  type DashOp,
  type DuelCardInput,
  type DuelOp,
} from './duelCard.ts'
import { duelCardInput } from './duelInput.ts'
import { INK, SAFE_BOTTOM, SAFE_TOP, STORY_W, type Measure, type StoryOp } from './story.ts'

/** A stand-in for canvas.measureText, as in story.test.ts. */
const measure: Measure = (text, font, spacing) =>
  text.length * font.size * 0.55 + spacing * Math.max(0, text.length - 1)

type TextOp = Extract<StoryOp, { op: 'text' }>
type PathOp = Extract<StoryOp, { op: 'path' }>
const texts = (ops: DuelOp[]) => ops.filter((o): o is TextOp => o.op === 'text')
const paths = (ops: DuelOp[]) => ops.filter((o): o is PathOp => o.op === 'path')
const dashes = (ops: DuelOp[]) => ops.filter((o): o is DashOp => o.op === 'dash')

const at = (y: number, m: number, d: number) => new Date(y, m - 1, d, 7).getTime()
const duel = (over: Partial<Duel> = {}): Duel => ({
  metric: 'e1rm',
  then: { sessionId: 'a', at: at(2025, 12, 2), value: 76, set: { kg: 60, reps: 8, sec: null } },
  now: { sessionId: 'b', at: at(2026, 12, 1), value: 97.33, set: { kg: 80, reps: 6, sec: null } },
  gain: 28,
  sameWeekday: true,
  ...over,
})
const card = (text: DuelText = duelText(duel(), 'metric', false), name = 'Barbell Bench Press') =>
  ({ exercise: name, text, heat: { chest_mid: 1, delt_front: 0.5, triceps_long: 0.25 } }) as const

describe('layoutDuel', () => {
  test('says the exercise, the kicker, both sides and a gold gain with the weekday', () => {
    const ops = layoutDuel(card(), measure).ops
    const words = texts(ops).map((t) => t.text)
    expect(words).toEqual(
      expect.arrayContaining([
        KICKER.toUpperCase(),
        'Barbell Bench Press',
        '+28%',
        'stronger · same Tuesday',
        'PURANA TU',
        'NAYA TU',
        '2 Dec 2025',
        '1 Dec 2026',
        '60 × 8',
        '80 × 6',
        '76 kg e1RM',
        '97.3 kg e1RM',
        '“Wahi lift. Naya aashiq.”',
      ]),
    )
    const pct = texts(ops).find((t) => t.text === '+28%')
    expect(pct?.color).toBe(INK.sona)
    expect(texts(ops).find((t) => t.text === '97.3 kg e1RM')?.color).toBe(INK.sona)
  })

  test('a different weekday: just the dates, no weekday claim', () => {
    const words = texts(
      layoutDuel(card(duelText(duel({ sameWeekday: false }), 'metric', false)), measure).ops,
    ).map((t) => t.text)
    expect(words).toContain('stronger')
    expect(words.some((w) => w.includes('same'))).toBe(false)
    expect(words).toEqual(expect.arrayContaining(['2 Dec 2025', '1 Dec 2026']))
  })

  test('a loss is said smaller and plain, never in gold', () => {
    const ops = layoutDuel(card(duelText(duel({ gain: -8 }), 'metric', false)), measure).ops
    const win = layoutDuel(card(), measure).ops
    const pct = texts(ops).find((t) => t.text === '−8%')
    const gold = texts(win).find((t) => t.text === '+28%')
    expect(pct?.color).toBe(INK.display)
    expect(pct?.font.size).toBeLessThan(gold?.font.size ?? 0)
    expect(texts(ops).some((t) => t.color === INK.sona)).toBe(false)
    expect(texts(ops).map((t) => t.text)).toContain('“Comeback ki kahani yahin se.”')
  })

  test('nameless: every word on the card comes from the lift and the numbers', () => {
    const input = card()
    const allowed = new Set<string>([
      'FitAashiq',
      'by AawaraAashiq',
      KICKER.toUpperCase(),
      input.exercise,
      input.text.percent,
      `${input.text.word} · ${input.text.weekday ?? ''}`,
      'PURANA TU',
      'NAYA TU',
      'vs',
      ...[input.text.then, input.text.now].flatMap((s) => [s.date, s.set, s.small.shown]),
      `“${duelLove(input.text.percent)}”`,
    ])
    for (const t of texts(layoutDuel(input, measure).ops)) expect(allowed).toContain(t.text)
  })

  test('everything sits in the safe area, for short and long names, gains and losses', () => {
    const inputs: DuelCardInput[] = [
      card(),
      card(undefined, 'Chest-Supported Dumbbell Rear Delt Raise With Pause'),
      card(duelText(duel({ gain: -50, metric: 'reps' }), 'imperial', false), 'Pull-up'),
      card(duelText(duel(), 'imperial', true), 'Incline Dumbbell Press'),
    ]
    for (const input of inputs) {
      const layout = layoutDuel(input, measure)
      for (const t of texts(layout.ops)) {
        expect(t.y).toBeGreaterThan(SAFE_TOP)
        expect(t.y).toBeLessThanOrEqual(SAFE_BOTTOM)
        const w = measure(t.text, t.font, t.spacing)
        const left = t.align === 'center' ? t.x - w / 2 : t.align === 'right' ? t.x - w : t.x
        expect(left).toBeGreaterThanOrEqual(0)
        expect(left + w).toBeLessThanOrEqual(STORY_W)
      }
      const { then, now } = layout.figures
      expect(then.h).toBeGreaterThanOrEqual(FIG_MIN)
      expect(then.x + then.w).toBeLessThan(now.x)
      expect(now.y + now.h).toBeLessThan(SAFE_BOTTOM)
    }
  })

  test('a long name goes to two balanced lines instead of shrinking to nothing', () => {
    const name = 'Chest-Supported Dumbbell Rear Delt Raise'
    const lines = texts(layoutDuel(card(undefined, name), measure).ops).filter((t) =>
      name.includes(t.text),
    )
    expect(lines.length).toBe(2)
    expect(lines.map((l) => l.text).join(' ')).toBe(name)
    expect(lines[0]?.font.size).toBeLessThan(76)
  })

  test('every exercise name in the library is drawn whole', () => {
    for (const e of EXERCISES) {
      const all = texts(layoutDuel(card(undefined, e.name), measure).ops)
      const top = all.find((t) => t.text === KICKER.toUpperCase())?.y ?? 0
      const pct = all.find((t) => t.text === '+28%')?.y ?? 0
      const shown = all.filter((t) => t.y > top && t.y < pct - 100).map((t) => t.text)
      expect(shown.join(' ')).toBe(e.name)
    }
  })

  test('"then" is a ghost: faint fills, no glow, a dashed outline; "now" glows', () => {
    const layout = layoutDuel(card(), measure)
    const ps = paths(layout.ops)
    const ghost = ps.filter((p) => p.tag.startsWith('ghost:'))
    const live = ps.filter((p) => p.tag === 'chest_mid')
    expect(ghost.length).toBeGreaterThan(0)
    for (const p of ghost) {
      expect(p.shadow).toBeUndefined()
      expect(p.stroke).toBeUndefined()
    }
    expect(ps.find((p) => p.tag === 'ghost:chest_mid')?.fill).toBe(
      `rgba(255, 122, 154, ${String(GHOST_ALPHA)})`,
    )
    expect(ps.find((p) => p.tag === 'ghost:body')?.fill).toBe(GHOST_BODY)
    expect(live[0]?.fill).toBe(INK.heat[5])
    expect(ps.some((p) => p.tag === 'glow:chest_mid' && p.shadow)).toBe(true)
    expect(ps.some((p) => p.tag === 'glow:triceps_long')).toBe(false) // a minor muscle glows not
    // The dashed outline is only on the ghost, in the left column.
    const ds = dashes(layout.ops)
    expect(ds.length).toBeGreaterThan(0)
    for (const d of ds) expect(d.m[4]).toBeLessThan(STORY_W / 2)
    expect(ds.filter((d) => d.tag === 'body').every((d) => d.d === BODY_OUTLINE)).toBe(true)
    expect(ds.some((d) => d.tag === 'chest_mid')).toBe(true)
  })

  test('the ghost outline has no centre seam, and its fill is opaque so halves never overlap', () => {
    expect(BODY_OUTLINE).not.toBe(BODY)
    expect(BODY.startsWith(BODY_OUTLINE)).toBe(true)
    expect(BODY_OUTLINE.toLowerCase()).not.toMatch(/z\s*$/)
    expect(GHOST_BODY).toMatch(/^#[0-9a-f]{6}$/)
  })

  test('shows the side of the body the lift works', () => {
    expect(viewFor({ chest_mid: 1, triceps_long: 0.5 })).toBe('front')
    expect(viewFor({ lats: 1, biceps: 0.5 })).toBe('back')
    expect(viewFor({})).toBe('front')
    const back = paths(layoutDuel({ ...card(), heat: { lats: 1 } }, measure).ops)
    expect(back.some((p) => p.tag === 'lats')).toBe(true)
    expect(back.some((p) => p.tag === 'chest_mid')).toBe(false)
  })
})

describe('the card input and its description', () => {
  test('per-hand dumbbells and pounds, from the exercise library; no person in it', () => {
    const input = duelCardInput('db-curl', duel({ metric: 'kg' }), 'imperial')
    expect(input.exercise).toBe('Dumbbell Curl')
    expect(input.text.now.small.shown).toBe('214.6 lb/haath')
    expect(input.heat.biceps).toBe(1)
  })

  test('the description reads every number, with "per hand" spoken', () => {
    const text = describeDuel(duelCardInput('db-curl', duel({ metric: 'kg' }), 'metric'))
    expect(text).toBe(
      'Purana Tu vs Naya Tu card: Dumbbell Curl. Purana tu, 2 Dec 2025: 76 kg per hand, from 60 × 8. Naya tu, 1 Dec 2026: 97.3 kg per hand, from 80 × 6. +28% heavier, same Tuesday.',
    )
    const reps = describeDuel(
      card(
        duelText(
          duel({
            metric: 'reps',
            then: { ...duel().then, value: 6 },
            now: { ...duel().now, value: 9 },
            sameWeekday: false,
          }),
          'metric',
          false,
        ),
        'Pull-up',
      ),
    )
    expect(reps).toBe(
      'Purana Tu vs Naya Tu card: Pull-up. Purana tu, 2 Dec 2025: 6 reps. Naya tu, 1 Dec 2026: 9 reps. +28% more reps.',
    )
  })

  test('the love line follows the result', () => {
    expect(duelLove('+5%')).toBe('Wahi lift. Naya aashiq.')
    expect(duelLove('0%')).toBe('Wazan wahi, wafa wahi.')
    expect(duelLove('−5%')).toBe('Comeback ki kahani yahin se.')
  })
})
