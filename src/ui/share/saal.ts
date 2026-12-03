// "Saal bhar ka ishq" as 1080 × 1920 story cards (ADR-034), drawn by the story card's pipeline
// (ADR-029): a pure layout, card + a text measurer → draw ops; draw.ts paints them. Each card
// is one of the screen's cards (saalCards.ts), so the PNG says exactly what the screen said.
// Nothing here can carry a name.
import { FOIL, GOLD_NUMERAL, turn } from './cards.ts'
import { canvasMeasure, drawStory, type Ctx } from './draw.ts'
import { loadStoryFonts } from './render.ts'
import { DAY_HEART, FLAME, FLAME_CORE, HEART, PLATE, TROPHY, ring } from './saalArt.ts'
import type { SaalCard, SaalHero } from './saalCards.ts'
import {
  FIGURE_ASPECT,
  INK,
  SAFE_BOTTOM,
  SAFE_TOP,
  STORY_H,
  STORY_W,
  figure,
  fitSize,
  funIcon,
  mark,
  wrapBalanced,
  type CardLayout,
  type FontSpec,
  type Measure,
  type Paint,
  type StoryOp,
} from './story.ts'

const CX = STORY_W / 2
const X = 96
const CONTENT_W = STORY_W - 2 * X

export interface SaalCardInput {
  card: SaalCard
  /** Its place in the story (0-based) and how many cards there are: the dots at the foot. */
  index: number
  count: number
  /** Top right: "2025" or "365 DIN". */
  edition: string
}

const sans = (weight: number, size: number): FontSpec => ({ family: 'display', weight, size })
const serif = (size: number): FontSpec => ({ family: 'love', weight: 400, size })

/** Where the hero may go, and the text block's fonts. */
export const SAAL = {
  heroTop: 400,
  heroMax: 640,
  title: sans(800, 132),
  titleMin: 64,
  value: sans(800, 220),
  valueMin: 110,
  unit: sans(700, 60),
  line: serif(66),
  lineMin: 50,
  note: sans(500, 34),
  dotsY: SAFE_BOTTOM - 26,
} as const

const GOLD_CARDS: ReadonlySet<SaalCard['id']> = new Set(['records', 'kg', 'recap'])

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

const goldFoil = (x0: number, y0: number, x1: number, y1: number): Paint => ({
  linear: [x0, y0, x1, y1],
  stops: [
    [0, FOIL.fold],
    [0.3, INK.sonaSoft],
    [0.45, FOIL.shine],
    [0.6, INK.sona],
    [1, FOIL.deep],
  ],
})

/** A four-point sparkle, `r` from the centre to a tip. */
const sparkle = (r: number) => {
  const k = r * 0.22
  return `M0 ${String(-r)}L${String(k)} ${String(-k)}L${String(r)} 0L${String(k)} ${String(k)}L0 ${String(r)}L${String(-k)} ${String(k)}L${String(-r)} 0L${String(-k)} ${String(-k)}Z`
}

// ---------- the heroes: each draws into a square box (x, y, s) ----------

function heroHeart(
  ops: StoryOp[],
  x: number,
  y: number,
  s: number,
  words: string,
  measure: Measure,
) {
  const cx = x + s / 2
  const cy = y + s / 2
  // Rays from behind the heart, each fading along its length.
  for (let i = 0; i < 20; i++)
    ops.push({
      op: 'path',
      d: `M0 0-${String(s * 0.05)}-${String(s * 0.75)}H${String(s * 0.05)}Z`,
      m: turn(cx, cy, 9 + i * 18),
      fill: {
        linear: [0, 0, 0, -s * 0.75],
        stops: [
          [0, 'rgba(255, 182, 39, 0.18)'],
          [1, 'rgba(255, 182, 39, 0)'],
        ],
      },
      tag: 'ray',
    })
  for (const [r, color, width] of [
    [0.47, 'rgba(255, 182, 39, 0.5)', 4],
    [0.41, 'rgba(255, 61, 110, 0.45)', 3],
  ] as const)
    ops.push({
      op: 'path',
      d: ring(0, 0, s * r),
      m: [1, 0, 0, 1, cx, cy],
      fill: null,
      stroke: { color, width },
      tag: 'ring',
    })
  const size = s * 0.74
  const k = size / 512
  const hx = cx - size / 2
  const hy = cy - size * 0.52
  ops.push({
    op: 'path',
    d: HEART,
    m: [k, 0, 0, k, hx, hy],
    fill: {
      linear: [0, 90, 0, 440],
      stops: [
        [0, INK.ishqSoft],
        [0.45, INK.ishq],
        [1, INK.ishqDeep],
      ],
    },
    shadow: { color: 'rgba(255, 61, 110, 0.65)', blur: 90 },
    tag: 'heart',
  })
  ops.push({
    op: 'path',
    d: ring(0, 0, 34),
    m: [k, 0, 0, k * 0.75, hx + 150 * k, hy + 150 * k],
    fill: 'rgba(255, 255, 255, 0.22)',
    shadow: { color: 'rgba(255, 255, 255, 0.5)', blur: 30 },
    tag: 'shine',
  })
  const font = fitSize(measure, words, sans(800, Math.round(size * 0.3)), size * 0.62, 40, -4)
  ops.push({
    op: 'text',
    text: words,
    x: cx,
    y: cy + font.size * 0.3,
    font,
    color: INK.display,
    align: 'center',
    spacing: -4,
    shadow: { color: 'rgba(90, 10, 34, 0.6)', blur: 24 },
  })
}

/** Twelve months as small blocks of hearts, four to a row, seven days to a line. */
export const CAL = { cols: 4, week: 7, lines: 5, gapX: 0.9, gapY: 0.7, label: 1.5 } as const

function heroCalendar(
  ops: StoryOp[],
  y: number,
  s: number,
  months: Extract<SaalHero, { kind: 'calendar' }>['months'],
) {
  const rows = Math.ceil(months.length / CAL.cols)
  const wUnits = CAL.cols * CAL.week + (CAL.cols - 1) * CAL.gapX
  const hUnits = rows * (CAL.label + CAL.lines) + (rows - 1) * CAL.gapY
  const cell = Math.min(CONTENT_W / wUnits, s / hUnits)
  const left = CX - (wUnits * cell) / 2
  const top = y + (s - hUnits * cell) / 2
  const k = (cell * 0.84) / 10
  months.forEach((m, i) => {
    const bx = left + (i % CAL.cols) * (CAL.week + CAL.gapX) * cell
    const by = top + Math.floor(i / CAL.cols) * (CAL.label + CAL.lines + CAL.gapY) * cell
    ops.push({
      op: 'text',
      text: m.label.toUpperCase(),
      x: bx + 2,
      y: by + cell * 1.05,
      font: sans(700, Math.round(cell * 0.85)),
      color: INK.text3,
      align: 'left',
      spacing: Math.round(cell * 0.12),
    })
    m.days.forEach((heat, d) => {
      if (heat === null) return
      const hx = bx + (d % CAL.week) * cell + cell * 0.08
      const hy = by + (CAL.label + Math.floor(d / CAL.week)) * cell + cell * 0.08
      ops.push({
        op: 'path',
        d: DAY_HEART,
        m: [k, 0, 0, k, hx, hy],
        fill: heat === 0 ? '#1d1d20' : INK.heat[heat],
        ...(heat >= 4 ? { shadow: { color: 'rgba(255, 61, 110, 0.55)', blur: 16 } } : {}),
        tag: `day:${String(heat)}`,
      })
    })
  })
}

function heroPlate(ops: StoryOp[], x: number, y: number, s: number) {
  const k = (s * 0.9) / 200
  const ox = x + s * 0.05
  const oy = y + s * 0.05
  const m: readonly [number, number, number, number, number, number] = [k, 0, 0, k, ox, oy]
  ops.push({ op: 'glow', x: x + s / 2, y: y + s / 2, r: s * 0.7, color: INK.ishq, alpha: 0.3 })
  ops.push({
    op: 'path',
    d: PLATE.rim,
    m,
    fill: {
      linear: [30, 10, 170, 190],
      stops: [
        [0, INK.ishq],
        [0.55, INK.ishqDeep],
        [1, '#5a0f24'],
      ],
    },
    stroke: { color: goldFoil(0, 0, 200, 200), width: 3 },
    shadow: { color: 'rgba(255, 61, 110, 0.5)', blur: 70 },
    tag: 'plate',
  })
  ops.push({
    op: 'path',
    d: PLATE.inner,
    m,
    fill: 'rgba(0, 0, 0, 0.22)',
    stroke: { color: 'rgba(255, 210, 122, 0.55)', width: 1.6 },
    tag: 'plate',
  })
  for (const g of PLATE.grips) ops.push({ op: 'path', d: g, m, fill: INK.bg, tag: 'plate:grip' })
  ops.push({
    op: 'path',
    d: PLATE.hub,
    m,
    fill: goldFoil(76, 76, 124, 124),
    shadow: { color: 'rgba(255, 182, 39, 0.7)', blur: 24 },
    tag: 'plate:hub',
  })
  ops.push({ op: 'path', d: PLATE.hole, m, fill: INK.bg, tag: 'plate:hole' })
  // Words pressed into the rim, top and bottom.
  ops.push({
    op: 'text',
    text: 'ISHQ',
    x: x + s / 2,
    y: oy + 22 * k + 14,
    font: sans(800, Math.round(14 * k)),
    color: INK.sonaSoft,
    align: 'center',
    spacing: 10,
  })
  ops.push({
    op: 'text',
    text: 'AASHIQ',
    x: x + s / 2,
    y: oy + 184 * k,
    font: sans(800, Math.round(11 * k)),
    color: 'rgba(255, 210, 122, 0.8)',
    align: 'center',
    spacing: 8,
  })
}

function heroTrophy(ops: StoryOp[], x: number, y: number, s: number) {
  const k = (s * 0.86) / 200
  const ox = x + s * 0.07
  const oy = y + s * 0.06
  const m: readonly [number, number, number, number, number, number] = [k, 0, 0, k, ox, oy]
  ops.push({ op: 'glow', x: x + s / 2, y: y + s * 0.45, r: s * 0.75, color: INK.sona, alpha: 0.26 })
  ops.push({
    op: 'path',
    d: TROPHY.handles,
    m,
    fill: null,
    stroke: { color: goldFoil(20, 40, 180, 100), width: 9 },
    tag: 'trophy',
  })
  for (const d of [TROPHY.cup, TROPHY.stem, TROPHY.base])
    ops.push({
      op: 'path',
      d,
      m,
      fill: goldFoil(52, 28, 148, 186),
      shadow: { color: 'rgba(255, 182, 39, 0.55)', blur: 50 },
      tag: 'trophy',
    })
  ops.push({ op: 'path', d: TROPHY.heart, m, fill: INK.ishqDeep, tag: 'trophy:heart' })
  ops.push({
    op: 'path',
    d: TROPHY.shine,
    m,
    fill: null,
    stroke: { color: 'rgba(255, 255, 255, 0.55)', width: 5 },
    tag: 'trophy:shine',
  })
  for (const [sx, sy, r] of [
    [0.1, 0.18, 26],
    [0.9, 0.12, 34],
    [0.86, 0.62, 18],
    [0.16, 0.7, 20],
  ] as const)
    ops.push({
      op: 'path',
      d: sparkle(r),
      m: [1, 0, 0, 1, x + s * sx, y + s * sy],
      fill: INK.sonaSoft,
      shadow: { color: 'rgba(255, 182, 39, 0.9)', blur: 18 },
      tag: 'sparkle',
    })
}

function heroFlame(ops: StoryOp[], x: number, y: number, s: number) {
  const k = (s * 0.95) / 24
  const ox = x + s / 2 - 12 * k
  const oy = y + s * 0.02 - 2 * k
  ops.push({ op: 'glow', x: x + s / 2, y: y + s * 0.62, r: s * 0.7, color: INK.ishq, alpha: 0.32 })
  ops.push({
    op: 'path',
    d: FLAME,
    m: [k, 0, 0, k, ox, oy],
    fill: {
      linear: [0, 3, 0, 21],
      stops: [
        [0, INK.sona],
        [0.5, INK.ishq],
        [1, INK.ishqDeep],
      ],
    },
    shadow: { color: 'rgba(255, 61, 110, 0.7)', blur: 80 },
    tag: 'flame',
  })
  ops.push({
    op: 'path',
    d: FLAME_CORE,
    m: [k, 0, 0, k, ox, oy],
    fill: {
      linear: [0, 10, 0, 21],
      stops: [
        [0, FOIL.shine],
        [1, INK.sona],
      ],
    },
    shadow: { color: 'rgba(255, 182, 39, 0.8)', blur: 30 },
    tag: 'flame:core',
  })
}

function heroMonths(
  ops: StoryOp[],
  y: number,
  s: number,
  bars: Extract<SaalHero, { kind: 'months' }>['bars'],
  measure: Measure,
) {
  const n = Math.max(1, bars.length)
  const slot = CONTENT_W / n
  const w = slot * 0.62
  const max = Math.max(1, ...bars.map((b) => b.dates))
  const base = y + s - 70
  const tall = s - 150
  bars.forEach((b, i) => {
    const bx = X + i * slot + (slot - w) / 2
    const h = Math.max(10, (b.dates / max) * tall)
    ops.push({
      op: 'rrect',
      x: bx,
      y: base - h,
      w,
      h,
      r: Math.min(14, w / 2),
      fill: b.best
        ? goldFoil(bx, base - h, bx + w, base)
        : b.dates > 0
          ? {
              linear: [bx, base - h, bx, base],
              stops: [
                [0, INK.ishq],
                [1, INK.ishqDeep],
              ],
            }
          : INK.body,
      tag: b.best ? 'bar:best' : 'bar',
    })
    if (b.best) {
      ops.push({ op: 'glow', x: bx + w / 2, y: base - h, r: 220, color: INK.sona, alpha: 0.3 })
      const label = String(b.dates)
      const f = sans(800, 52)
      ops.push({
        op: 'text',
        text: label,
        x: bx + w / 2,
        y: base - h - 22,
        font: measure(label, f, 0) > slot * 1.6 ? sans(800, 40) : f,
        color: INK.sona,
        align: 'center',
        spacing: 0,
      })
    }
    ops.push({
      op: 'text',
      text: b.label,
      x: bx + w / 2,
      y: base + 48,
      font: sans(700, 32),
      color: b.best ? INK.sona : INK.text3,
      align: 'center',
      spacing: 0,
    })
  })
}

function heroRishta(ops: StoryOp[], x: number, y: number, s: number, level: number, of: number) {
  const top = level >= of
  const cx = x + s / 2
  const cy = y + s * 0.44
  ops.push({ op: 'glow', x: cx, y: cy, r: s * 0.75, color: top ? INK.sona : INK.ishq, alpha: 0.3 })
  const size = s * 0.78
  const k = size / 512
  const hx = cx - size / 2
  const hy = cy - size * 0.52
  ops.push({
    op: 'path',
    d: HEART,
    m: [k, 0, 0, k, hx, hy],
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
  ops.push({
    op: 'text',
    text: String(level),
    x: cx,
    y: cy + size * 0.16,
    font: sans(800, Math.round(size * 0.44)),
    color: top ? GOLD_NUMERAL : INK.display,
    align: 'center',
    spacing: -6,
    shadow: top
      ? { color: 'rgba(255, 244, 216, 0.7)', blur: 2 }
      : { color: 'rgba(90, 10, 34, 0.55)', blur: 24 },
  })
  // The seven pips: passed deep pink, this one gold and wider.
  const pip = { w: 52, now: 92, h: 12, gap: 14 }
  const total = (of - 1) * pip.w + pip.now + (of - 1) * pip.gap
  let px = cx - total / 2
  const py = y + s - 30
  for (let l = 1; l <= of; l++) {
    const w = l === level ? pip.now : pip.w
    ops.push({
      op: 'rrect',
      x: px,
      y: py,
      w,
      h: pip.h,
      r: pip.h / 2,
      fill: l < level ? INK.ishqDeep : l === level ? INK.sona : INK.body,
      tag: 'pip',
    })
    px += w + pip.gap
  }
}

function hero(
  ops: StoryOp[],
  h: SaalHero,
  x: number,
  y: number,
  s: number,
  edition: string,
  measure: Measure,
) {
  switch (h.kind) {
    case 'heart':
      heroHeart(
        ops,
        x,
        y,
        s,
        // The year itself, or the 365 days.
        /^\d+$/.test(edition) ? edition : '365',
        measure,
      )
      break
    case 'calendar':
      heroCalendar(ops, y, s, h.months)
      break
    case 'plate':
      heroPlate(ops, x, y, s)
      break
    case 'icon': {
      ops.push({ op: 'glow', x: x + s / 2, y: y + s / 2, r: s * 0.7, color: INK.ishq, alpha: 0.28 })
      ops.push({
        op: 'path',
        d: ring(0, 0, s * 0.42),
        m: [1, 0, 0, 1, x + s / 2, y + s / 2],
        fill: 'rgba(255, 61, 110, 0.06)',
        stroke: { color: 'rgba(255, 182, 39, 0.45)', width: 4 },
        tag: 'ring',
      })
      const size = s * 0.58
      ops.push(...funIcon(h.icon, x + (s - size) / 2, y + (s - size) / 2, size))
      break
    }
    case 'mark': {
      for (const [r, color, width] of [
        [0.47, 'rgba(255, 182, 39, 0.55)', 4],
        [0.4, 'rgba(255, 61, 110, 0.5)', 3],
      ] as const)
        ops.push({
          op: 'path',
          d: ring(0, 0, s * r),
          m: [1, 0, 0, 1, x + s / 2, y + s / 2],
          fill: null,
          stroke: { color, width },
          tag: 'ring',
        })
      ops.push({ op: 'glow', x: x + s / 2, y: y + s / 2, r: s * 0.6, color: INK.ishq, alpha: 0.3 })
      const size = s * 0.66
      ops.push(...mark(x + (s - size) / 2, y + (s - size) / 2 + size * 0.04, size))
      break
    }
    case 'months':
      heroMonths(ops, y, s, h.bars, measure)
      break
    case 'flame':
      heroFlame(ops, x, y, s)
      break
    case 'trophy':
      heroTrophy(ops, x, y, s)
      break
    case 'body': {
      const height = Math.min(s, CONTENT_W / FIGURE_ASPECT)
      const w = height * FIGURE_ASPECT
      ops.push({ op: 'glow', x: CX, y: y + s / 2, r: s * 0.7, color: INK.ishqDeep, alpha: 0.35 })
      ops.push(...figure(CX - w / 2, y + (s - height) / 2, height, h.heat))
      break
    }
    case 'rishta':
      heroRishta(ops, x, y, s, h.level, h.of)
      break
    case 'recap':
      break
  }
}

// ---------- the card ----------

/**
 * The largest size (down to `min`) at which `text` fits two balanced lines with nothing cut; at
 * `min`, three lines. Words are never lost to an ellipsis unless even that cannot hold them.
 */
export function fitLines(
  measure: Measure,
  text: string,
  font: FontSpec,
  min: number,
): { font: FontSpec; lines: string[] } {
  const whole = (lines: string[]) => lines.join(' ') === text.split(/\s+/).filter(Boolean).join(' ')
  for (let size = font.size; size >= min; size -= 2) {
    const f = { ...font, size }
    const lines = wrapBalanced(measure, text, f, CONTENT_W, 2)
    if (whole(lines)) return { font: f, lines }
  }
  const f = { ...font, size: min }
  return { font: f, lines: wrapBalanced(measure, text, f, CONTENT_W, 3) }
}

export function layoutSaal(input: SaalCardInput, measure: Measure): CardLayout {
  const { card } = input
  const gold = GOLD_CARDS.has(card.id)
  const ops: StoryOp[] = [
    { op: 'fill', color: INK.bg },
    {
      op: 'glow',
      x: CX,
      y: 720,
      r: 860,
      color: gold ? INK.sona : INK.ishq,
      alpha: gold ? 0.2 : 0.3,
    },
    { op: 'glow', x: 60, y: 1880, r: 780, color: gold ? INK.ishq : INK.sona, alpha: 0.15 },
    { op: 'glow', x: 1040, y: 120, r: 620, color: INK.ishqDeep, alpha: 0.32 },
    { op: 'grain', seed: 101 + input.index, count: 2400, alpha: 0.05 },
  ]
  const text = writer(ops)

  // Brand row: the mark and name; the edition, top right, in gold.
  const y0 = SAFE_TOP + 20
  ops.push(...mark(X - 4, y0 - 4, 64))
  text('FitAashiq', X + 72, y0 + 46, sans(800, 46), INK.display, 'left')
  text(input.edition, STORY_W - X, y0 + 44, sans(700, 34), INK.sona, 'right', 6)
  text(card.kicker, CX, 352, sans(700, 36), gold ? INK.sona : INK.ishqSoft, 'center', 12)

  if (card.hero.kind === 'recap') return recap(ops, input, measure)

  // The text block, measured first; the hero takes the room above it.
  const parts: { h: number; draw: (top: number) => void }[] = []
  if (card.title !== null) {
    const title = card.title
    const f = fitSize(measure, title, SAAL.title, CONTENT_W, SAAL.titleMin, -3)
    parts.push({
      h: Math.round(f.size * 1.05),
      draw: (top) => {
        text(title, CX, top + f.size * 0.82, f, INK.display, 'center', -3, {
          shadow: { color: 'rgba(255, 61, 110, 0.45)', blur: 50 },
        })
      },
    })
  }
  if (card.value !== null) {
    const value = card.show(card.value)
    const unit = card.unit ?? ''
    const gap = unit ? 22 : 0
    let vf = SAAL.value
    const uf = SAAL.unit
    const uw = unit ? measure(unit, uf, 0) : 0
    while (vf.size > SAAL.valueMin && measure(value, vf, -6) + gap + uw > CONTENT_W)
      vf = { ...vf, size: vf.size - 6 }
    const total = measure(value, vf, -6) + gap + uw
    const left = CX - total / 2
    parts.push({
      h: Math.round(vf.size * 0.96),
      draw: (top) => {
        const base = top + vf.size * 0.8
        text(
          value,
          left,
          base,
          vf,
          goldFoil(left, base - vf.size, left + total, base),
          'left',
          -6,
          {
            shadow: { color: 'rgba(255, 182, 39, 0.4)', blur: 46 },
          },
        )
        if (unit) text(unit, left + total - uw, base, uf, INK.text2, 'left')
      },
    })
  }
  {
    const { font: lf, lines } = fitLines(measure, card.line, SAAL.line, SAAL.lineMin)
    const lh = Math.round(lf.size * 1.16)
    parts.push({
      h: lines.length * lh + 10,
      draw: (top) => {
        lines.forEach((l, i) => {
          text(l, CX, top + 10 + lf.size * 0.85 + i * lh, lf, INK.text1)
        })
      },
    })
  }
  if (card.note !== null) {
    const { font: nf, lines } = fitLines(measure, card.note, SAAL.note, 26)
    const lh = Math.round(nf.size * 1.3)
    parts.push({
      h: lines.length * lh,
      draw: (top) => {
        lines.forEach((l, i) => {
          text(l, CX, top + nf.size * 0.9 + i * lh, nf, INK.text3)
        })
      },
    })
  }
  const GAP = 30
  const blockH = parts.reduce((a, p) => a + p.h, 0) + GAP * (parts.length - 1)
  const blockTop = SAAL.dotsY - 70 - blockH
  const room = blockTop - 40 - SAAL.heroTop
  const s = Math.max(240, Math.min(SAAL.heroMax, room))
  const hy = SAAL.heroTop + (room - s) / 2
  hero(ops, card.hero, CX - s / 2, hy, s, input.edition, measure)
  let top = blockTop
  for (const p of parts) {
    p.draw(top)
    top += p.h + GAP
  }

  dots(ops, input)
  return { width: STORY_W, height: STORY_H, ops }
}

/** The story's dots at the foot: which card of how many. */
function dots(ops: StoryOp[], input: SaalCardInput) {
  const w = 14
  const now = 44
  const gap = 12
  const total = (input.count - 1) * (w + gap) + now
  let x = CX - total / 2
  for (let i = 0; i < input.count; i++) {
    const width = i === input.index ? now : w
    ops.push({
      op: 'rrect',
      x,
      y: SAAL.dotsY - 7,
      w: width,
      h: 14,
      r: 7,
      fill: i === input.index ? INK.sona : i < input.index ? INK.ishqDeep : INK.body,
      tag: 'dot',
    })
    x += width + gap
  }
}

/** The last card: the year in a few lines, like the back of a ticket. */
function recap(ops: StoryOp[], input: SaalCardInput, measure: Measure): CardLayout {
  const { card } = input
  const text = writer(ops)
  const rows = card.hero.kind === 'recap' ? card.hero.rows : []
  const title = card.title ?? ''
  const tf = fitSize(measure, title, serif(150), CONTENT_W, 90)
  text(title, CX, 540, tf, goldFoil(CX - 400, 420, CX + 400, 560), 'center', 0, {
    shadow: { color: 'rgba(255, 182, 39, 0.35)', blur: 40 },
  })
  // A heart between two rules under the title.
  const hk = 40 / 512
  ops.push({
    op: 'path',
    d: HEART,
    m: [hk, 0, 0, hk, CX - 20, 590],
    fill: INK.ishq,
    shadow: { color: 'rgba(255, 61, 110, 0.7)', blur: 20 },
    tag: 'rule',
  })
  for (const side of [-1, 1])
    ops.push({
      op: 'rrect',
      x: side < 0 ? X + 60 : CX + 44,
      y: 610,
      w: CONTENT_W / 2 - 104,
      h: 3,
      r: 1.5,
      fill: 'rgba(255, 182, 39, 0.45)',
      tag: 'rule',
    })
  const rowH = Math.min(150, 820 / Math.max(1, rows.length))
  let y = 690
  rows.forEach((r, i) => {
    const vf = fitSize(measure, r.value, sans(800, 76), CONTENT_W * 0.58, 40, -2)
    text(r.label.toUpperCase(), X, y + rowH / 2 + 12, sans(700, 30), INK.text3, 'left', 5)
    text(
      r.value,
      STORY_W - X,
      y + rowH / 2 + vf.size * 0.34,
      vf,
      i === 0 ? INK.sona : INK.display,
      'right',
      -2,
    )
    if (i < rows.length - 1)
      ops.push({
        op: 'rrect',
        x: X,
        y: y + rowH - 1,
        w: CONTENT_W,
        h: 2,
        r: 1,
        fill: 'rgba(255, 255, 255, 0.1)',
        tag: 'row',
      })
    y += rowH
  })
  const lf = fitSize(measure, card.line, serif(70), CONTENT_W, 48)
  text(card.line, CX, Math.min(SAAL.dotsY - 90, y + 110), lf, INK.ishqSoft, 'center', 0, {
    shadow: { color: 'rgba(255, 61, 110, 0.5)', blur: 30 },
  })
  dots(ops, input)
  return { width: STORY_W, height: STORY_H, ops }
}

/** Draws a year card into `canvas` (resized to 1080 × 1920), fonts loaded first. */
export async function renderSaal(canvas: HTMLCanvasElement, input: SaalCardInput): Promise<void> {
  await loadStoryFonts()
  canvas.width = STORY_W
  canvas.height = STORY_H
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Canvas 2D is not available')
  const c: Ctx = ctx
  drawStory(c, layoutSaal(input, canvasMeasure(c)), (d) => new Path2D(d))
}
