// @vitest-environment node
import { describe, expect, test } from 'vitest'
import {
  FIGURE_ASPECT,
  FIG_MAX,
  FIG_MIN,
  INK,
  PRS_SHOWN,
  SAFE_BOTTOM,
  SAFE_TOP,
  STORY_H,
  STORY_W,
  ellipsize,
  fitLove,
  fitSize,
  fontString,
  layoutStory,
  wrap,
  wrapBalanced,
  type FontSpec,
  type Measure,
  type StoryInput,
  type StoryOp,
} from './story.ts'

/** A stand-in for canvas.measureText: every character is 0.55 em, plus letter spacing. */
const measure: Measure = (text, font, spacing) =>
  text.length * font.size * 0.55 + spacing * Math.max(0, text.length - 1)
const display = (size: number): FontSpec => ({ family: 'display', weight: 700, size })

const base: StoryInput = {
  kicker: 'Date poori hui',
  title: 'Upper B',
  date: 'Monday, 3 March 2025',
  stats: [
    { label: 'Time', value: '50:00' },
    { label: 'Sets', value: '23' },
    { label: 'Volume', value: '12,768', unit: 'kg' },
  ],
  prs: [
    { name: 'Barbell Bench Press', value: '82.5 kg' },
    { name: 'Dumbbell Curl', value: '16 reps' },
  ],
  equivalent: {
    icon: 'elephant',
    text: 'Aaj tumne 3.2 haathi utha liye',
    note: 'approx · 1 Asian elephant ≈ 4,000 kg',
  },
  love: 'Pasina = pyaar ka saboot.',
  heat: { chest_mid: 1.2, lats: 0.6, biceps: 0.2 },
}

type TextOp = Extract<StoryOp, { op: 'text' }>
type PathOp = Extract<StoryOp, { op: 'path' }>
const texts = (ops: StoryOp[]) => ops.filter((o): o is TextOp => o.op === 'text')
const textOf = (ops: StoryOp[]) => texts(ops).map((t) => t.text)
const paths = (ops: StoryOp[]) => ops.filter((o): o is PathOp => o.op === 'path')

describe('text helpers', () => {
  test('fontString uses the self-hosted faces, italic for the love serif', () => {
    expect(fontString({ family: 'display', weight: 800, size: 100 })).toBe(
      '800 100px "Bricolage Grotesque", system-ui, sans-serif',
    )
    expect(fontString({ family: 'love', weight: 400, size: 70 })).toBe(
      'italic 400 70px "Instrument Serif", Georgia, serif',
    )
  })

  test('fitSize shrinks in 2 px steps until the text fits, never below the minimum', () => {
    expect(fitSize(measure, 'abcd', display(100), 1000, 40).size).toBe(100)
    const fitted = fitSize(measure, 'abcdefghij', display(100), 300, 40)
    expect(measure('abcdefghij', fitted, 0)).toBeLessThanOrEqual(300)
    expect(fitted.size).toBe(54)
    expect(fitSize(measure, 'a very long title indeed', display(100), 50, 40).size).toBe(40)
  })

  test('ellipsize cuts with an ellipsis only when needed', () => {
    expect(ellipsize(measure, 'Squat', display(20), 1000)).toBe('Squat')
    const cut = ellipsize(measure, 'Dumbbell Romanian Deadlift', display(20), 120)
    expect(cut.endsWith('…')).toBe(true)
    expect(measure(cut, display(20), 0)).toBeLessThanOrEqual(120)
  })

  test('ellipsize cuts at a word break, dropping trailing punctuation, when one fits', () => {
    // 11 px per character at 20 px: 200 px holds "Kal phir milenge…" (17), not more.
    expect(ellipsize(measure, 'Kal phir milenge, same jagah', display(20), 200)).toBe(
      'Kal phir milenge…',
    )
    // One long word: cut inside it.
    expect(ellipsize(measure, 'Supercalifragilistic', display(20), 100)).toBe('Supercal…')
  })

  test('wrap fills lines greedily and ellipsizes the last allowed line', () => {
    expect(wrap(measure, 'one two three', display(10), 1000, 2)).toEqual(['one two three'])
    expect(wrap(measure, 'one two three four', display(10), 60, 2)).toEqual([
      'one two',
      'three four',
    ])
    const two = wrap(measure, 'aa bb cc dd ee ff gg hh', display(10), 50, 2)
    expect(two).toHaveLength(2)
    expect(two[1]?.endsWith('…')).toBe(true)
    expect(wrap(measure, '', display(10), 50, 2)).toEqual([])
  })

  test('a short love line shrinks onto one line; a long one takes two', () => {
    const short = fitLove(measure, 'Pasina = pyaar ka saboot.')
    // 27 characters at 0.55 em fit the 888 px column at 58 px, not at 72.
    expect(short.size).toBe(58)
    expect(wrap(measure, '“Pasina = pyaar ka saboot.”', short, 888, 2)).toHaveLength(1)
    const long = fitLove(measure, 'Mohabbat nibhayi. Ab protein aur neend, aur kal phir milenge.')
    expect(long.size).toBeGreaterThanOrEqual(48)
    expect(
      wrap(
        measure,
        '“Mohabbat nibhayi. Ab protein aur neend, aur kal phir milenge.”',
        long,
        888,
        3,
      ),
    ).toHaveLength(2)
  })

  test('wrapBalanced never leaves one word alone on the second line', () => {
    const text = 'Aaj tumne 35 auto-rickshaw utha liye'
    const greedy = wrap(measure, text, display(10), 180, 2)
    expect(greedy[1]).toBe('liye')
    const balanced = wrapBalanced(measure, text, display(10), 180, 2)
    expect(balanced).toEqual(['Aaj tumne 35', 'auto-rickshaw utha liye'])
    expect(wrapBalanced(measure, 'short', display(10), 180, 2)).toEqual(['short'])
  })
})

describe('layoutStory', () => {
  const card = layoutStory(base, measure)

  test('is a 1080 × 1920 story on pure black with the brand’s glows', () => {
    expect([card.width, card.height]).toEqual([STORY_W, STORY_H])
    expect([STORY_W, STORY_H]).toEqual([1080, 1920])
    expect(card.ops[0]).toEqual({ op: 'fill', color: '#000000' })
    const glows = card.ops.filter((o) => o.op === 'glow')
    expect(glows.map((g) => g.color)).toEqual([INK.ishq, INK.ishqDeep, INK.sona])
  })

  test('the fun line is drawn with a code-drawn icon, never an emoji (the same on every phone)', () => {
    const emoji = /\p{Extended_Pictographic}/u
    for (const t of texts(card.ops)) expect(emoji.test(t.text), t.text).toBe(false)
    const icon = paths(card.ops).filter((p) => p.tag === 'icon:elephant')
    expect(icon.map((p) => p.stroke?.color)).toEqual([INK.ishq, INK.sona])
    expect(icon.every((p) => p.fill === null)).toBe(true)
    // Beside the line: left of its text, on the same rows.
    const line = texts(card.ops).find((t) => t.text.startsWith('Aaj tumne'))
    const [a, , , d, e, f] = icon[0]?.m ?? []
    expect(a).toBeCloseTo(88 / 48)
    expect(d).toBeCloseTo(88 / 48)
    expect((e ?? 0) + 88).toBeLessThan(line?.x ?? 0)
    expect(Math.abs((f ?? 0) + 44 - (line?.y ?? 0))).toBeLessThan(60)
  })

  test('carries the brand, the day, the stats, the records, the fun line and the love line', () => {
    const all = textOf(card.ops)
    expect(all).toEqual(
      expect.arrayContaining([
        'FitAashiq',
        'by AawaraAashiq',
        'DATE POORI HUI',
        'Upper B',
        'Monday, 3 March 2025',
        'TIME',
        '50:00',
        'SETS',
        '23',
        'VOLUME',
        '12,768',
        ' kg',
        'approx · 1 Asian elephant ≈ 4,000 kg',
        'NAYA RECORD',
        'Barbell Bench Press',
        '82.5 kg',
        'Dumbbell Curl',
        '16 reps',
      ]),
    )
    // Lines that may wrap, read back as one.
    const joined = all.join(' ')
    expect(joined).toContain('Aaj tumne 3.2 haathi utha liye')
    expect(joined).toContain('“Pasina = pyaar ka saboot.”')
    // The brand mark: the heart from public/icon.svg, with its dumbbell cut out.
    expect(paths(card.ops).filter((p) => p.tag === 'mark')).toHaveLength(1)
    expect(card.ops.filter((o) => o.op === 'rrect' && o.tag === 'mark')).toHaveLength(5)
  })

  test('the love line is in the brand serif, the records in gold', () => {
    const love = texts(card.ops).find((t) => t.text.startsWith('“'))
    expect(love?.font.family).toBe('love')
    expect(texts(card.ops).find((t) => t.text === '82.5 kg')?.color).toBe(INK.sona)
    expect(texts(card.ops).find((t) => t.text === 'NAYA RECORD')?.rotate?.deg).toBe(-5)
  })

  test('the figure paints each region with its heat step, both halves, both views', () => {
    const regionFill = (id: string) =>
      new Set(
        paths(card.ops)
          .filter((p) => p.tag === id)
          .map((p) => p.fill),
      )
    expect(regionFill('chest_mid')).toEqual(new Set([INK.heat[5]]))
    expect(regionFill('lats')).toEqual(new Set([INK.heat[3]]))
    expect(regionFill('biceps')).toEqual(new Set([INK.heat[1]]))
    expect(regionFill('quads')).toEqual(new Set([INK.heat[0]]))
    // Left half as drawn, right half mirrored (negative x scale), on each view.
    const chest = paths(card.ops).filter((p) => p.tag === 'chest_mid')
    expect(chest.filter((p) => p.m[0] > 0)).toHaveLength(chest.filter((p) => p.m[0] < 0).length)
    // Hot regions get a glow pass underneath; cool ones don't.
    expect(paths(card.ops).some((p) => p.tag === 'glow:chest_mid' && p.shadow)).toBe(true)
    expect(paths(card.ops).some((p) => p.tag === 'glow:biceps')).toBe(false)
    expect(card.figure.w).toBe(Math.round(card.figure.h * FIGURE_ASPECT))
  })

  const longLove =
    'Mohabbat nibhayi. Ab protein aur neend. Kal phir milenge, same jagah, same waqt, same josh.'
  const busy: Record<string, StoryInput> = {
    base,
    'four records, a two-line fun line with its note, a long love line': {
      ...base,
      prs: ['A', 'B', 'C', 'D'].map((n) => ({ name: `Lift ${n}`, value: '100 kg' })),
      equivalent: {
        icon: 'rickshaw',
        text: 'Aaj tumne 35 auto-rickshaw utha liye aur phir bhi muskura rahe ho',
        note: 'approx · 1 Bajaj RE auto-rickshaw ≈ 362 kg',
      },
      love: longLove,
    },
    'three records and a two-line love line': {
      ...base,
      prs: ['A', 'B', 'C'].map((n) => ({ name: `Lift ${n}`, value: '100 kg' })),
      love: longLove,
    },
    'twelve records, a long title, every block present': {
      ...base,
      title: 'Full body C (extra long day)',
      prs: Array.from({ length: 12 }, (_, i) => ({ name: `Lift ${String(i)}`, value: '1 kg' })),
      equivalent: {
        icon: 'elephant',
        text: 'Aaj tumne 12 haathi utha liye, wah',
        note: 'approx · x',
      },
      love: longLove,
    },
  }

  test.each(Object.entries(busy))(
    'stays inside the card and clear of Instagram’s bars: %s',
    (_, input) => {
      const laid = layoutStory(input, measure)
      for (const t of texts(laid.ops)) {
        expect(t.y, t.text).toBeGreaterThan(SAFE_TOP)
        expect(t.y, t.text).toBeLessThanOrEqual(SAFE_BOTTOM)
        const w = measure(t.text, t.font, t.spacing)
        const left = t.align === 'left' ? t.x : t.align === 'right' ? t.x - w : t.x - w / 2
        expect(left, t.text).toBeGreaterThanOrEqual(80)
        expect(left + w, t.text).toBeLessThanOrEqual(STORY_W - 80)
      }
      expect(laid.figure.h).toBeGreaterThanOrEqual(FIG_MIN)
      expect(laid.figure.y + laid.figure.h).toBeLessThan(SAFE_BOTTOM)
    },
  )

  test('a busy card gives up detail in order: love on one line, fewer records, the note', () => {
    expect(card.trimmed).toBe(0)
    const four = layoutStory(
      busy['four records, a two-line fun line with its note, a long love line'] ?? base,
      measure,
    )
    expect(four.trimmed).toBeGreaterThanOrEqual(1)
    expect(texts(four.ops).filter((t) => t.font.family === 'love')).toHaveLength(1)
    // Whatever was dropped from the list is still counted.
    const listed = textOf(four.ops).filter((t) => t.startsWith('Lift ')).length
    expect(textOf(four.ops)).toContain(
      `+${String(4 - listed)} aur ${4 - listed === 1 ? 'record' : 'records'}`,
    )
  })

  test('shows three records and counts the rest', () => {
    const many = layoutStory(
      {
        ...base,
        prs: ['A', 'B', 'C', 'D', 'E'].map((n) => ({ name: `Lift ${n}`, value: '10 kg' })),
      },
      measure,
    )
    const all = textOf(many.ops)
    expect(all.filter((t) => t.startsWith('Lift '))).toHaveLength(PRS_SHOWN)
    expect(all).toContain('+2 aur records')
    const four = layoutStory(
      { ...base, prs: ['A', 'B', 'C', 'D'].map((n) => ({ name: n, value: '1 kg' })) },
      measure,
    )
    expect(textOf(four.ops)).toContain('+1 aur record')
  })

  test('no records: no stamp; no fun line or love line: nothing drawn for them', () => {
    const bare = layoutStory({ ...base, prs: [], equivalent: null, love: null }, measure)
    expect(textOf(bare.ops)).not.toContain('NAYA RECORD')
    expect(bare.ops.some((o) => o.op === 'rrect' && o.tag === 'stamp')).toBe(false)
    expect(bare.ops.some((o) => o.op === 'speckle')).toBe(false)
    expect(textOf(bare.ops).some((t) => t.startsWith('“'))).toBe(false)
    // The figure takes the room the missing blocks leave, up to its maximum.
    expect(bare.figure.h).toBe(FIG_MAX)
  })

  test('the figure shrinks for a busy card but never below its minimum', () => {
    const busy = layoutStory(
      {
        ...base,
        prs: ['A', 'B', 'C', 'D'].map((n) => ({ name: n, value: '1 kg' })),
        love: 'Kya session tha! Body bhi khush, dil bhi. Aur haan, kal phir milte hain, same time.',
      },
      measure,
    )
    expect(busy.figure.h).toBeLessThan(layoutStory({ ...base, prs: [] }, measure).figure.h)
    expect(busy.figure.h).toBeGreaterThanOrEqual(FIG_MIN)
  })

  test('long names are cut, a long title shrinks, a long love line wraps to two lines', () => {
    const long = layoutStory(
      {
        ...base,
        title: 'Full body C (extra long day)',
        prs: [{ name: 'Single-arm Dumbbell Romanian Deadlift on a Deficit', value: '32.5 kg' }],
        love: 'Mohabbat nibhayi. Ab protein aur neend. Kal phir milenge, same jagah, same waqt.',
      },
      measure,
    )
    const title = texts(long.ops).find((t) => t.text.startsWith('Full body C'))
    expect(title?.font.size).toBeLessThan(168)
    expect(textOf(long.ops).some((t) => t.startsWith('Single-arm') && t.endsWith('…'))).toBe(true)
    const love = texts(long.ops).filter((t) => t.font.family === 'love')
    expect(love).toHaveLength(2)
    expect(love[0]?.text.startsWith('“')).toBe(true)
    expect(love[1]?.text.endsWith('”') || love[1]?.text.endsWith('…')).toBe(true)
  })

  test('a stat with a unit draws the unit after the number, smaller', () => {
    const value = texts(card.ops).find((t) => t.text === '12,768')
    const unit = texts(card.ops).find((t) => t.text === ' kg')
    expect(unit?.font.size).toBeLessThan(value?.font.size ?? 0)
    expect(unit?.x).toBeGreaterThan(value?.x ?? Infinity)
    expect(unit?.y).toBe(value?.y)
  })

  test('is deterministic', () => {
    expect(layoutStory(base, measure)).toEqual(layoutStory(base, measure))
  })
})
