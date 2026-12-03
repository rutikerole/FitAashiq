// Two more cards drawn by the story card's pipeline (ADR-027, ADR-029): the Rishta level card
// from the level-up ceremony, and the "Aashiq weds Barbell" shaadi card at Saat Janam or after a
// year together. Pure layouts, input + a text measurer → draw ops, like story.ts; draw.ts paints.
// Neither input has a field for a name: what leaves the phone says "Aashiq", never the nickname.
import type { ShaadiReason } from '../../core/fun/shaadi.ts'
import {
  INK,
  SAFE_BOTTOM,
  SAFE_TOP,
  STORY_H,
  STORY_W,
  fitSize,
  mark,
  wrapBalanced,
  type CardLayout,
  type FontSpec,
  type Matrix,
  type Measure,
  type Paint,
  type StoryOp,
} from './story.ts'

const CX = STORY_W / 2
const CONTENT_W = STORY_W - 2 * 96

/** The heart of the brand mark (public/icon.svg, 512 units), as in story.ts. */
const HEART =
  'M256 440 104 292c-58-56-60-146-2-190 52-40 118-24 154 32 36-56 102-72 154-32 58 44 56 134-2 190Z'

/**
 * The gold foil: the card palette's golds (INK.sona, INK.sonaSoft) with a pale highlight where
 * the light catches and a darker gold in the folds. FOIL.text never goes darker than sona-600,
 * so every word in foil keeps AA contrast on black (cards.test.ts).
 */
export const FOIL = {
  shine: '#fff4d8',
  fold: '#a86f12',
  deep: '#e6a01a',
} as const

const foilStops = (shine: string, dark: string): readonly (readonly [number, string])[] => [
  [0, dark],
  [0.22, INK.sonaSoft],
  [0.38, shine],
  [0.52, INK.sona],
  [0.72, dark],
  [0.88, INK.sonaSoft],
  [1, INK.sona],
]
/** Foil across a box, corner to corner. */
const foil = (x0: number, y0: number, x1: number, y1: number, text = false): Paint => ({
  linear: [x0, y0, x1, y1],
  stops: foilStops(FOIL.shine, text ? FOIL.deep : FOIL.fold),
})

/** The numeral on a gold heart: dark brown, like the ceremony's (LevelUp.module.css). */
export const GOLD_NUMERAL = '#3a2400'

const FAMILY = {
  sans: (weight: number, size: number): FontSpec => ({ family: 'display', weight, size }),
  serif: (size: number): FontSpec => ({ family: 'love', weight: 400, size }),
}

type TextExtra = Partial<Extract<StoryOp, { op: 'text' }>>

function writer(ops: StoryOp[]) {
  return (
    t: string,
    x: number,
    y: number,
    font: FontSpec,
    color: Paint,
    align: 'left' | 'center' | 'right' = 'center',
    spacing = 0,
    extra: TextExtra = {},
  ) => {
    ops.push({ op: 'text', text: t, x, y, font, color, align, spacing, ...extra })
  }
}

/** A matrix that scales by `s`, turns by `deg` and moves the origin to (x, y). */
export function turn(x: number, y: number, deg: number, s = 1): Matrix {
  const r = (deg * Math.PI) / 180
  const c = Math.cos(r) * s
  const n = Math.sin(r) * s
  return [c, n, -n, c, x, y]
}

/** A circle as path data, centred on (cx, cy). */
export const circlePath = (cx: number, cy: number, r: number) =>
  `M${String(cx - r)} ${String(cy)}a${String(r)} ${String(r)} 0 1 0 ${String(2 * r)} 0a${String(r)} ${String(r)} 0 1 0 ${String(-2 * r)} 0Z`

/**
 * One petal pointing up from the origin: its base `from` units out, its tip `to` units out,
 * `w` wide at its fullest. Rotated copies of it make a ring.
 */
export function petal(from: number, to: number, w: number): string {
  const len = to - from
  const a = -(from + len * 0.28)
  const b = -(from + len * 0.72)
  const f = (n: number) => String(Math.round(n * 100) / 100)
  return `M0 ${f(-from)}C${f(w)} ${f(a)} ${f(w * 0.8)} ${f(b)} 0 ${f(-to)}C${f(-w * 0.8)} ${f(b)} ${f(-w)} ${f(a)} 0 ${f(-from)}Z`
}

/** `count` copies of a path, evenly turned about (cx, cy), the first pointing up (or `offset`°). */
function ring(
  cx: number,
  cy: number,
  count: number,
  d: string,
  style: Pick<Extract<StoryOp, { op: 'path' }>, 'fill' | 'stroke' | 'shadow'>,
  tag: string,
  offset = 0,
  k = 1,
): StoryOp[] {
  return Array.from({ length: count }, (_, i) => ({
    op: 'path' as const,
    d,
    m: turn(cx, cy, offset + (360 / count) * i, k),
    ...style,
    tag,
  }))
}

// ---------- the Rishta level card ----------

export interface RishtaCardInput {
  /** The level reached, 1-based, and how many there are. */
  level: number
  of: number
  /** "Pehli Date", and its line. */
  name: string
  line: string
  /** Finished workouts (the breakdown's "Har workout" count) and pyaar points. */
  dates: number
  pyaar: number
  /** The next level's name, or null at the top. */
  next: string | null
}

const grouped = (n: number) => Math.round(n).toLocaleString('en-IN')

export function layoutRishta(input: RishtaCardInput, measure: Measure): CardLayout {
  const top = input.level >= input.of
  const ops: StoryOp[] = [
    { op: 'fill', color: INK.bg },
    { op: 'glow', x: CX, y: 760, r: 820, color: top ? INK.sona : INK.ishq, alpha: 0.34 },
    { op: 'glow', x: 80, y: 1900, r: 760, color: top ? INK.ishq : INK.sona, alpha: 0.16 },
    { op: 'glow', x: 1040, y: 120, r: 620, color: INK.ishqDeep, alpha: 0.3 },
  ]
  const text = writer(ops)

  // Light rays from the heart, each fading along its length (a gradient in the ray's own space).
  const HY = 700
  ops.push(
    ...ring(
      CX,
      HY,
      24,
      'M0 0-34-820H34Z',
      {
        fill: {
          linear: [0, 0, 0, -820],
          stops: [
            [0, 'rgba(255, 182, 39, 0.16)'],
            [1, 'rgba(255, 182, 39, 0)'],
          ],
        },
      },
      'ray',
      7.5,
    ),
  )
  ops.push({ op: 'grain', seed: 41, count: 2400, alpha: 0.05 })

  // Brand row.
  const y0 = SAFE_TOP + 20
  ops.push(...mark(92, y0 - 4, 64))
  text('FitAashiq', 168, y0 + 46, FAMILY.sans(800, 46), INK.display, 'left')
  text('by AawaraAashiq', STORY_W - 96, y0 + 44, FAMILY.sans(500, 30), INK.text3, 'right')

  text(
    'RISHTA LEVEL UP',
    CX,
    352,
    FAMILY.sans(700, 36),
    top ? INK.sona : INK.ishqSoft,
    'center',
    12,
  )

  // Rings and the heart, with the level's numeral pressed into it.
  for (const [r, color, width] of [
    [284, 'rgba(255, 182, 39, 0.55)', 4],
    [250, 'rgba(255, 61, 110, 0.5)', 3],
  ] as const)
    ops.push({
      op: 'path',
      d: circlePath(0, 0, r),
      m: [1, 0, 0, 1, CX, HY],
      fill: null,
      stroke: { color, width },
      tag: 'ring',
    })
  const size = 520
  const s = size / 512
  const hx = CX - size / 2
  const hy = HY - size * 0.52
  ops.push({
    op: 'path',
    d: HEART,
    m: [s, 0, 0, s, hx, hy],
    fill: {
      linear: [0, 90, 0, 440],
      stops: top
        ? [
            [0, INK.sonaSoft],
            [0.55, INK.sona],
            [1, FOIL.deep],
          ]
        : [
            [0, INK.ishqSoft],
            [0.45, INK.ishq],
            [1, INK.ishqDeep],
          ],
    },
    shadow: { color: top ? 'rgba(255, 182, 39, 0.6)' : 'rgba(255, 61, 110, 0.65)', blur: 90 },
    tag: 'heart',
  })
  // A soft light on the upper-left lobe: the heart has depth.
  ops.push({
    op: 'path',
    d: circlePath(0, 0, 34),
    m: [1, 0, 0, 0.75, hx + 150 * s, hy + 150 * s],
    fill: 'rgba(255, 255, 255, 0.22)',
    shadow: { color: 'rgba(255, 255, 255, 0.5)', blur: 30 },
    tag: 'shine',
  })
  const numeral = FAMILY.sans(800, 230)
  text(String(input.level), CX, HY + 78, numeral, top ? GOLD_NUMERAL : INK.display, 'center', -6, {
    shadow: top
      ? { color: 'rgba(255, 244, 216, 0.7)', blur: 2 }
      : { color: 'rgba(90, 10, 34, 0.55)', blur: 24 },
  })

  // Level, name, line.
  let y = HY + 345
  text(
    `Level ${String(input.level)} of ${String(input.of)}`,
    CX,
    y,
    FAMILY.sans(600, 38),
    INK.text2,
  )
  const nameFont = fitSize(measure, input.name, FAMILY.sans(800, 150), CONTENT_W, 90, -4)
  y += Math.round(nameFont.size * 1.02)
  text(input.name, CX, y, nameFont, top ? INK.sona : INK.display, 'center', -4, {
    shadow: {
      color: top ? 'rgba(255, 182, 39, 0.45)' : 'rgba(255, 61, 110, 0.5)',
      blur: 60,
    },
  })
  const lineFont = fitSize(measure, input.line, FAMILY.serif(68), CONTENT_W * 2 - 80, 48)
  const lines = wrapBalanced(measure, input.line, lineFont, CONTENT_W, 2)
  y += 34
  for (const l of lines) {
    y += Math.round(lineFont.size * 1.12)
    text(l, CX, y, lineFont, INK.display)
  }

  // The seven pips: passed ones deep pink, this one gold and wider.
  y += 62
  const pip = { w: 56, now: 96, h: 12, gap: 16 }
  const total = (input.of - 1) * pip.w + pip.now + (input.of - 1) * pip.gap
  let px = CX - total / 2
  for (let l = 1; l <= input.of; l++) {
    const w = l === input.level ? pip.now : pip.w
    ops.push({
      op: 'rrect',
      x: px,
      y,
      w,
      h: pip.h,
      r: pip.h / 2,
      fill: l < input.level ? INK.ishqDeep : l === input.level ? INK.sona : INK.body,
      tag: 'pip',
    })
    px += w + pip.gap
  }

  // The numbers: dates and pyaar, side by side.
  y += 140
  const cols = [
    { value: grouped(input.dates), label: input.dates === 1 ? 'DATE' : 'DATES' },
    { value: grouped(input.pyaar), label: 'PYAAR' },
  ]
  cols.forEach((c, i) => {
    const x = CX + (i === 0 ? -210 : 210)
    text(c.value, x, y, FAMILY.sans(800, 104), INK.display, 'center', -3)
    text(c.label, x, y + 50, FAMILY.sans(700, 28), INK.text3, 'center', 6)
  })
  ops.push({
    op: 'rrect',
    x: CX - 1.5,
    y: y - 90,
    w: 3,
    h: 130,
    r: 1.5,
    fill: 'rgba(255, 255, 255, 0.14)',
    tag: 'divider',
  })
  {
    const nextY = Math.min(SAFE_BOTTOM - 10, y + 160)
    const nextText = input.next ? `Agla padaav: ${input.next}` : 'Manzil mil gayi. Ab bas saath.'
    const nf = FAMILY.sans(600, 36)
    const nw = measure(nextText, nf, 0) + 64
    ops.push({
      op: 'rrect',
      x: CX - nw / 2,
      y: nextY - 50,
      w: nw,
      h: 70,
      r: 35,
      fill: 'rgba(255, 255, 255, 0.04)',
      stroke: { color: 'rgba(255, 255, 255, 0.14)', width: 2 },
      tag: 'next',
    })
    text(nextText, CX, nextY, nf, INK.text2)
  }

  return { width: STORY_W, height: STORY_H, ops }
}

// ---------- the shaadi card: "Aashiq weds Barbell" ----------

export interface ShaadiCardInput {
  reason: ShaadiReason
  /** As shaadiFacts writes them: "414", "dates", "57.2 lakh kg". */
  dates: string
  datesWord: string
  baraat: string
}

/** The shaadi card's fixed words (everything else on it is one of the input's numbers). */
export const SHAADI_WORDS = {
  kicker: 'SHUBH VIVAH',
  reason: { saat_janam: 'SAAT JANAM KA RISHTA', anniversary: 'EK SAAL SAATH' },
  bride: 'Aashiq',
  weds: 'weds',
  groom: 'Barbell',
  venue: 'Sthaan: jahan roz milte hain',
} as const

/** The mandala's centre and outer radius on the card (it is drawn at 300 units, scaled). */
export const MANDALA = { x: CX, y: 590, r: 255 } as const

/**
 * An Indian wedding-invitation mandala from rotated petals, rings and dots: 300 units across its
 * outer dots, scaled by `k`.
 */
export function mandala(cx: number, cy: number, k = 1): StoryOp[] {
  const ops: StoryOp[] = []
  const at: Matrix = [k, 0, 0, k, cx, cy]
  // A halo behind it all.
  ops.push({ op: 'glow', x: cx, y: cy, r: 520 * k, color: INK.sona, alpha: 0.16 })
  // Outer dots, then a fine ring.
  ops.push(
    ...ring(
      cx,
      cy,
      48,
      circlePath(0, -300, 5),
      { fill: INK.sonaSoft, shadow: { color: 'rgba(255, 182, 39, 0.8)', blur: 10 } },
      'dot',
      0,
      k,
    ),
  )
  ops.push({
    op: 'path',
    d: circlePath(0, 0, 278),
    m: at,
    fill: null,
    stroke: { color: foil(-278, -278, 278, 278), width: 3 },
    tag: 'ring',
  })
  // 24 slim outer petals, gold line on a faint gold wash.
  ops.push(
    ...ring(
      cx,
      cy,
      24,
      petal(196, 270, 22),
      {
        fill: 'rgba(255, 182, 39, 0.1)',
        stroke: { color: foil(-22, -270, 22, -196), width: 3 },
      },
      'petal:outer',
      7.5,
      k,
    ),
  )
  // 16 lotus petals, deep pink to ishq, outlined in gold.
  ops.push(
    ...ring(
      cx,
      cy,
      16,
      petal(98, 214, 46),
      {
        fill: {
          linear: [0, -98, 0, -214],
          stops: [
            [0, INK.ishqDeep],
            [1, INK.ishq],
          ],
        },
        stroke: { color: INK.sona, width: 3.5 },
        shadow: { color: 'rgba(255, 61, 110, 0.45)', blur: 22 },
      },
      'petal:lotus',
      0,
      k,
    ),
  )
  // Small gold tips between the lotus petals.
  ops.push(
    ...ring(
      cx,
      cy,
      16,
      petal(150, 196, 10),
      { fill: INK.sona, shadow: { color: 'rgba(255, 182, 39, 0.7)', blur: 12 } },
      'petal:tip',
      11.25,
      k,
    ),
  )
  ops.push({
    op: 'path',
    d: circlePath(0, 0, 96),
    m: at,
    fill: INK.bg,
    stroke: { color: foil(-96, -96, 96, 96), width: 5 },
    tag: 'ring',
  })
  // 8 inner petals, soft pink.
  ops.push(
    ...ring(
      cx,
      cy,
      8,
      petal(26, 90, 26),
      {
        fill: {
          linear: [0, -26, 0, -90],
          stops: [
            [0, INK.ishq],
            [1, INK.ishqSoft],
          ],
        },
        stroke: { color: INK.sona, width: 2.5 },
      },
      'petal:inner',
      22.5,
      k,
    ),
  )
  // The centre: a gold bindu with the brand's heart.
  ops.push({
    op: 'path',
    d: circlePath(0, 0, 30),
    m: at,
    fill: foil(-30, -30, 30, 30),
    shadow: { color: 'rgba(255, 182, 39, 0.9)', blur: 26 },
    tag: 'bindu',
  })
  const hs = (34 / 512) * k
  ops.push({
    op: 'path',
    d: HEART,
    m: [hs, 0, 0, hs, cx - 17 * k, cy - 18 * k],
    fill: INK.ishqDeep,
    tag: 'bindu',
  })
  return ops
}

/**
 * A short gold rule centred on (cx, y): with a diamond in the middle, or, given `gap`, two rules
 * either side of a word.
 */
function flourish(cx: number, y: number, half: number, gap = 0): StoryOp[] {
  if (gap > 0)
    return [-1, 1].map((side) => {
      const near = cx + side * gap
      const far = cx + side * half
      return {
        op: 'rrect' as const,
        x: Math.min(near, far),
        y: y - 1.5,
        w: half - gap,
        h: 3,
        r: 1.5,
        fill: {
          linear: [far, 0, near, 0] as const,
          stops: [
            [0, 'rgba(255, 182, 39, 0)'],
            [1, INK.sona],
          ] as const,
        },
        tag: 'flourish',
      }
    })
  return [
    {
      op: 'rrect',
      x: cx - half,
      y: y - 1.5,
      w: half - 22,
      h: 3,
      r: 1.5,
      fill: {
        linear: [cx - half, 0, cx - 22, 0],
        stops: [
          [0, 'rgba(255, 182, 39, 0)'],
          [1, INK.sona],
        ],
      },
      tag: 'flourish',
    },
    {
      op: 'rrect',
      x: cx + 22,
      y: y - 1.5,
      w: half - 22,
      h: 3,
      r: 1.5,
      fill: {
        linear: [cx + 22, 0, cx + half, 0],
        stops: [
          [0, INK.sona],
          [1, 'rgba(255, 182, 39, 0)'],
        ],
      },
      tag: 'flourish',
    },
    {
      op: 'path',
      d: 'M0-12 12 0 0 12-12 0Z',
      m: [1, 0, 0, 1, cx, y],
      fill: INK.sona,
      shadow: { color: 'rgba(255, 182, 39, 0.8)', blur: 14 },
      tag: 'flourish',
    },
  ]
}

/** A fan of petals in a corner of the frame; `deg` points it into the card. */
function corner(x: number, y: number, deg: number): StoryOp[] {
  return [-36, -18, 0, 18, 36].map((a, i) => ({
    op: 'path' as const,
    d: petal(8, i === 2 ? 74 : 56, i === 2 ? 13 : 10),
    m: turn(x, y, deg + a),
    fill: 'rgba(255, 182, 39, 0.12)',
    stroke: { color: INK.sona, width: 2.5 },
    tag: 'corner',
  }))
}

export function layoutShaadi(input: ShaadiCardInput, measure: Measure): CardLayout {
  const W = STORY_W
  const H = STORY_H
  const ops: StoryOp[] = [
    { op: 'fill', color: INK.bg },
    { op: 'glow', x: CX, y: 1040, r: 1100, color: INK.ishqDeep, alpha: 0.55 },
    { op: 'glow', x: CX, y: -80, r: 700, color: INK.ishq, alpha: 0.22 },
    { op: 'glow', x: CX, y: 2000, r: 900, color: INK.sona, alpha: 0.2 },
    { op: 'grain', seed: 77, count: 2600, alpha: 0.05 },
  ]
  const text = writer(ops)

  // The frame: a gold-foil border, a fine inner rule, petal fans in the corners.
  const outer = { x: 40, y: 40, w: W - 80, h: H - 80 }
  ops.push(
    {
      op: 'rrect',
      ...outer,
      r: 40,
      fill: null,
      stroke: { color: foil(0, 0, W, H), width: 10 },
      tag: 'frame',
    },
    {
      op: 'rrect',
      x: 70,
      y: 70,
      w: W - 140,
      h: H - 140,
      r: 26,
      fill: null,
      stroke: { color: foil(W, 0, 0, H), width: 3 },
      tag: 'frame',
    },
  )
  ops.push(
    ...corner(70, 70, 135),
    ...corner(W - 70, 70, 225),
    ...corner(70, H - 70, 45),
    ...corner(W - 70, H - 70, 315),
  )

  // "Shubh vivah", the mandala, why this card.
  text(SHAADI_WORDS.kicker, CX, SAFE_TOP + 70, FAMILY.sans(700, 40), INK.sonaSoft, 'center', 16)
  ops.push(...flourish(CX, SAFE_TOP + 110, 200))
  ops.push(...mandala(MANDALA.x, MANDALA.y, MANDALA.r / 300))
  text(
    SHAADI_WORDS.reason[input.reason],
    CX,
    MANDALA.y + MANDALA.r + 82,
    FAMILY.sans(700, 32),
    INK.ishqSoft,
    'center',
    10,
  )

  // The couple, in the serif, in foil.
  const names = FAMILY.serif(176)
  let y = MANDALA.y + MANDALA.r + 272
  const foilText = (t: string, ty: number) => {
    const w = measure(t, names, 0)
    text(t, CX, ty, names, foil(CX - w / 2, ty - 160, CX + w / 2, ty, true), 'center', 0, {
      shadow: { color: 'rgba(255, 182, 39, 0.35)', blur: 40 },
    })
  }
  foilText(SHAADI_WORDS.bride, y)
  y += 100
  const weds = FAMILY.serif(80)
  text(SHAADI_WORDS.weds, CX, y, weds, INK.ishqSoft, 'center', 0, {
    shadow: { color: 'rgba(255, 61, 110, 0.5)', blur: 30 },
  })
  ops.push(...flourish(CX, y - 22, 250, measure(SHAADI_WORDS.weds, weds, 0) / 2 + 30))
  y += 166
  foilText(SHAADI_WORDS.groom, y)

  // The facts: real numbers only.
  y += 112
  const dates = `${input.dates} ${input.datesWord} ke baad`
  text(dates, CX, y, fitSize(measure, dates, FAMILY.sans(600, 50), CONTENT_W, 36), INK.display)
  y += 76
  const label = 'Baraat: '
  const valueFont = FAMILY.sans(800, 56)
  const labelFont = FAMILY.sans(600, 48)
  const lw = measure(label, labelFont, 0)
  const vw = measure(input.baraat, valueFont, 0)
  const left = CX - (lw + vw) / 2
  text(label, left, y, labelFont, INK.text2, 'left')
  text(input.baraat, left + lw, y, valueFont, INK.sona, 'left', 0, {
    shadow: { color: 'rgba(255, 182, 39, 0.4)', blur: 24 },
  })
  y += 72
  text(SHAADI_WORDS.venue, CX, y, FAMILY.serif(48), INK.text2)

  // The brand, small, at the foot.
  const by = SAFE_BOTTOM - 14
  const brand = 'FitAashiq · by AawaraAashiq'
  const bf = FAMILY.sans(600, 30)
  const bw = measure(brand, bf, 0) + 52
  ops.push(...mark(CX - bw / 2, by - 34, 40))
  text(brand, CX - bw / 2 + 52, by, bf, INK.text3, 'left')

  return { width: W, height: H, ops }
}
