// @vitest-environment node
import { describe, expect, test } from 'vitest'
import {
  FOIL,
  GOLD_NUMERAL,
  MANDALA,
  SHAADI_WORDS,
  circlePath,
  layoutRishta,
  layoutShaadi,
  mandala,
  petal,
  turn,
  type RishtaCardInput,
  type ShaadiCardInput,
} from './cards.ts'
import { layoutCard } from './render.ts'
import {
  INK,
  SAFE_BOTTOM,
  SAFE_TOP,
  STORY_H,
  STORY_W,
  type Measure,
  type Paint,
  type StoryOp,
} from './story.ts'

/** A stand-in for canvas.measureText, as in story.test.ts. */
const measure: Measure = (text, font, spacing) =>
  text.length * font.size * 0.55 + spacing * Math.max(0, text.length - 1)

type TextOp = Extract<StoryOp, { op: 'text' }>
type PathOp = Extract<StoryOp, { op: 'path' }>
const texts = (ops: StoryOp[]) => ops.filter((o): o is TextOp => o.op === 'text')
const paths = (ops: StoryOp[]) => ops.filter((o): o is PathOp => o.op === 'path')

const level: RishtaCardInput = {
  level: 2,
  of: 7,
  name: 'Pehli Date',
  line: 'Pehli mulaqat ho gayi. Dil abhi bhi dhak-dhak.',
  dates: 1,
  pyaar: 10,
  next: 'Dating',
}
const shaadi: ShaadiCardInput = {
  reason: 'saat_janam',
  dates: '414',
  datesWord: 'dates',
  baraat: '57.2 lakh kg',
}

// WCAG contrast, for the colours these cards add.
const lum = (hex: string) => {
  const [r = 0, g = 0, b = 0] = [1, 3, 5].map((i) => {
    const c = Number.parseInt(hex.slice(i, i + 2), 16) / 255
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
const ratio = (a: string, b: string) => {
  const [x = 0, y = 0] = [lum(a), lum(b)].sort((p, q) => q - p)
  return (x + 0.05) / (y + 0.05)
}
const colours = (p: Paint): string[] => (typeof p === 'string' ? [p] : p.stops.map(([, c]) => c))

/** Every word drawn must sit inside Instagram's safe area, and inside the card. */
function expectSafe(ops: StoryOp[]) {
  for (const t of texts(ops)) {
    expect(t.y - t.font.size * 0.8, t.text).toBeGreaterThanOrEqual(SAFE_TOP)
    expect(t.y + t.font.size * 0.25, t.text).toBeLessThanOrEqual(SAFE_BOTTOM)
    const w = measure(t.text, t.font, t.spacing)
    const left = t.align === 'center' ? t.x - w / 2 : t.align === 'right' ? t.x - w : t.x
    expect(left, t.text).toBeGreaterThanOrEqual(40)
    expect(left + w, t.text).toBeLessThanOrEqual(STORY_W - 40)
  }
}

describe('the Rishta level card', () => {
  const card = layoutRishta(level, measure)

  test('is a 1080 × 1920 card with the level, its line, the numbers and the next step', () => {
    expect([card.width, card.height]).toEqual([STORY_W, STORY_H])
    const all = texts(card.ops).map((t) => t.text)
    expect(all).toEqual([
      'FitAashiq',
      'by AawaraAashiq',
      'RISHTA LEVEL UP',
      '2',
      'Level 2 of 7',
      'Pehli Date',
      'Pehli mulaqat ho gayi.',
      'Dil abhi bhi dhak-dhak.',
      '1',
      'DATE',
      '10',
      'PYAAR',
      'Agla padaav: Dating',
    ])
    expectSafe(card.ops)
  })

  test('seven pips: those passed in deep pink, this one gold and wider, the rest grey', () => {
    const pips = card.ops.filter(
      (o): o is Extract<StoryOp, { op: 'rrect' }> => o.op === 'rrect' && o.tag === 'pip',
    )
    expect(pips.map((p) => p.fill)).toEqual([
      INK.ishqDeep,
      INK.sona,
      INK.body,
      INK.body,
      INK.body,
      INK.body,
      INK.body,
    ])
    expect(pips[1]?.w).toBeGreaterThan(pips[0]?.w ?? 0)
  })

  test('the numeral is white on the pink heart; at the top, dark brown on gold', () => {
    const numeral = (ops: StoryOp[]) => texts(ops).find((t) => /^\d$/.test(t.text))
    expect(numeral(card.ops)?.color).toBe(INK.display)
    expect(numeral(card.ops)?.font).toMatchObject({ family: 'display', weight: 800 })
    const top = layoutRishta({ ...level, level: 7, name: 'Saat Janam', next: null }, measure)
    expect(numeral(top.ops)?.color).toBe(GOLD_NUMERAL)
    const heart = paths(top.ops).find((p) => p.tag === 'heart')
    expect(heart && colours(heart.fill ?? '')).toContain(INK.sona)
    expect(texts(top.ops).map((t) => t.text)).toContain('Manzil mil gayi. Ab bas saath.')
    expectSafe(top.ops)
  })

  test('the longest name and line still fit', () => {
    const long = layoutRishta(
      { ...level, level: 4, name: 'Committed', line: 'Ab yeh timepass nahi raha.', dates: 12345 },
      measure,
    )
    expectSafe(long.ops)
  })
})

describe('the shaadi card: Aashiq weds Barbell', () => {
  const card = layoutShaadi(shaadi, measure)

  test('draws exactly its fixed words and the three numbers it was given, nothing else', () => {
    expect(texts(card.ops).map((t) => t.text)).toEqual([
      SHAADI_WORDS.kicker,
      'SAAT JANAM KA RISHTA',
      'Aashiq',
      'weds',
      'Barbell',
      '414 dates ke baad',
      'Baraat: ',
      '57.2 lakh kg',
      SHAADI_WORDS.venue,
      'FitAashiq · by AawaraAashiq',
    ])
    const anniversary = layoutShaadi({ ...shaadi, reason: 'anniversary' }, measure)
    expect(texts(anniversary.ops).map((t) => t.text)).toContain('EK SAAL SAATH')
    expectSafe(card.ops)
    expectSafe(anniversary.ops)
  })

  test('no personal data: the input has no name field, and the bride is always "Aashiq"', () => {
    // A key per number, nothing else: the type has no room for a nickname, an age or a weight.
    expect(Object.keys(shaadi).sort()).toEqual(['baraat', 'dates', 'datesWord', 'reason'])
    // Even an input carrying extra fields (as if a name leaked in) draws none of them.
    const leaky = { ...shaadi, nickname: 'Zorawar', name: 'Zorawar' } as ShaadiCardInput
    const all = texts(layoutShaadi(leaky, measure).ops).map((t) => t.text)
    expect(all.join(' ')).not.toContain('Zorawar')
    expect(all).toContain('Aashiq')
    const rishta = texts(
      layoutRishta({ ...level, nickname: 'Zorawar' } as RishtaCardInput, measure).ops,
    )
    expect(rishta.map((t) => t.text).join(' ')).not.toContain('Zorawar')
  })

  test('the names are in Instrument Serif, in gold foil that keeps AA contrast on black', () => {
    const names = texts(card.ops).filter((t) => t.text === 'Aashiq' || t.text === 'Barbell')
    expect(names).toHaveLength(2)
    for (const n of names) {
      expect(n.font.family).toBe('love')
      expect(typeof n.color).toBe('object')
      for (const c of colours(n.color))
        expect(ratio(c, INK.bg), `${n.text} ${c}`).toBeGreaterThanOrEqual(4.5)
    }
  })

  test('a gold-foil frame, a fine inner rule, and a petal fan in each corner', () => {
    const frame = card.ops.filter(
      (o): o is Extract<StoryOp, { op: 'rrect' }> => o.op === 'rrect' && o.tag === 'frame',
    )
    expect(frame).toHaveLength(2)
    expect(frame.map((f) => f.stroke && colours(f.stroke.color))[0]).toEqual(
      expect.arrayContaining([INK.sona, INK.sonaSoft, FOIL.shine]),
    )
    expect(paths(card.ops).filter((p) => p.tag === 'corner')).toHaveLength(20)
  })

  test('the mandala: rings of petals turned evenly about one centre', () => {
    const ops = mandala(540, 600)
    const ring = (tag: string) => paths(ops).filter((p) => p.tag === tag)
    expect(ring('petal:outer')).toHaveLength(24)
    expect(ring('petal:lotus')).toHaveLength(16)
    expect(ring('petal:tip')).toHaveLength(16)
    expect(ring('petal:inner')).toHaveLength(8)
    expect(ring('dot')).toHaveLength(48)
    for (const tag of ['petal:outer', 'petal:lotus', 'petal:inner', 'dot']) {
      const r = ring(tag)
      // One shape, turned: the same path every time, about the same centre.
      expect(new Set(r.map((p) => p.d)).size).toBe(1)
      for (const p of r) expect([p.m[4], p.m[5]]).toEqual([540, 600])
      const angles = r.map((p) => (Math.atan2(p.m[1], p.m[0]) * 180) / Math.PI)
      const step = 360 / r.length
      for (let i = 1; i < angles.length; i++) {
        const d = ((((angles[i] ?? 0) - (angles[i - 1] ?? 0)) % 360) + 360) % 360
        expect(d).toBeCloseTo(step, 6)
      }
    }
    // On the card it is scaled to MANDALA.r and sits above the names.
    const lotus = paths(card.ops).filter((p) => p.tag === 'petal:lotus')
    expect(Math.hypot(lotus[0]?.m[0] ?? 0, lotus[0]?.m[1] ?? 0)).toBeCloseTo(MANDALA.r / 300)
    const aashiq = texts(card.ops).find((t) => t.text === 'Aashiq')
    expect(MANDALA.y + MANDALA.r).toBeLessThan((aashiq?.y ?? 0) - 176)
  })
})

describe('geometry helpers', () => {
  test('petal: a closed shape from its base to its tip, pointing up', () => {
    const d = petal(100, 200, 40)
    expect(d.startsWith('M0 -100C')).toBe(true)
    expect(d).toContain(' 0 -200C')
    expect(d.endsWith('Z')).toBe(true)
  })

  test('turn: a rotation (and scale) about a moved origin', () => {
    const [a, b, c, d, e, f] = turn(10, 20, 90, 2)
    expect([a, b, c, d].map((n) => Math.round(n * 1e6) / 1e6)).toEqual([0, 2, -2, 0])
    expect([e, f]).toEqual([10, 20])
    expect(circlePath(0, 0, 5)).toBe('M-5 0a5 5 0 1 0 10 0a5 5 0 1 0 -10 0Z')
  })

  test('every card goes through one layout switch', () => {
    expect(layoutCard({ kind: 'rishta', input: level }, measure).ops).toEqual(
      layoutRishta(level, measure).ops,
    )
    expect(layoutCard({ kind: 'shaadi', input: shaadi }, measure).ops).toEqual(
      layoutShaadi(shaadi, measure).ops,
    )
  })
})

describe('new colours meet contrast', () => {
  test('the gold numeral on the gold heart, as on the card and in the ceremony', () => {
    expect(ratio(GOLD_NUMERAL, INK.sona)).toBeGreaterThanOrEqual(7)
    expect(ratio(GOLD_NUMERAL, INK.sonaSoft)).toBeGreaterThanOrEqual(7)
    // The ceremony uses the very same brown: scripts/cardPalette.test.ts reads its CSS.
  })

  test('foil text colours, and every word on the shaadi card, read on black', () => {
    for (const c of [FOIL.shine, FOIL.deep, INK.sona, INK.sonaSoft])
      expect(ratio(c, INK.bg), c).toBeGreaterThanOrEqual(4.5)
    for (const t of texts(layoutShaadi(shaadi, measure).ops))
      for (const c of colours(t.color))
        expect(ratio(c, INK.bg), `${t.text}: ${c}`).toBeGreaterThanOrEqual(4.5)
  })
})
