// The Instagram-story card (ADR-029), as a pure layout: input + a text measurer → draw ops.
// No DOM here, so every position, colour and line is unit-tested; draw.ts only executes the ops.
import { FUN_ICON_GRID, FUN_ICON_STROKE, FUN_ICONS, type FunIconId } from '../../core/fun/icons.ts'
import type { RegionId } from '../../core/types.ts'
import { heatStep } from '../muscle-map/heat.ts'
import { ARM, BACK, BODY, FRONT, type MuscleShape } from '../muscle-map/paths.ts'

export const STORY_W = 1080
export const STORY_H = 1920
/** Instagram covers about this much at the top (progress bar, name) and bottom (reply bar). */
export const SAFE_TOP = 150
export const SAFE_BOTTOM = 1770
const X = 96
const CONTENT_W = STORY_W - 2 * X

/** Mirrors src/ui/tokens.css (a test keeps them equal). */
export const INK = {
  bg: '#000000',
  display: '#faf8f4',
  text1: '#edeae4',
  text2: '#b4b4bb',
  text3: '#8e8e97',
  ishq: '#ff3d6e',
  ishqSoft: '#ff7a9a',
  ishqDeep: '#9e1f42',
  sona: '#ffb627',
  sonaSoft: '#ffd27a',
  /** --surface-4: the silhouette, a step above the untrained muscles. */
  body: '#242428',
  heat: ['#1b1b1e', '#3e2027', '#702a3c', '#a83252', '#e23a66', '#ff7a9a'],
} as const

export type Family = 'display' | 'love'
export interface FontSpec {
  family: Family
  weight: number
  size: number
}
const FAMILY: Record<Family, string> = {
  display: '"Bricolage Grotesque", system-ui, sans-serif',
  love: '"Instrument Serif", Georgia, serif',
}
export function fontString({ family, weight, size }: FontSpec): string {
  return `${family === 'love' ? 'italic ' : ''}${String(weight)} ${String(size)}px ${FAMILY[family]}`
}

/** Width of `text` in px, with `spacing` px between letters. */
export type Measure = (text: string, font: FontSpec, spacing: number) => number

export interface StoryStat {
  label: string
  value: string
  unit?: string
}
export interface StoryPR {
  name: string
  value: string
}
export interface StoryInput {
  /** "Date poori hui" or "Hafte ka vaada poora". */
  kicker: string
  /** The day's name, e.g. "Lower A". */
  title: string
  /** e.g. "Tuesday, 3 December 2026". */
  date: string
  stats: readonly StoryStat[]
  prs: readonly StoryPR[]
  /** The fun line, with its code-drawn picture (no emoji: they differ from phone to phone). */
  equivalent: { icon: FunIconId; text: string; note: string | null } | null
  love: string | null
  heat: Partial<Record<RegionId, number>>
}

export type Matrix = readonly [number, number, number, number, number, number]
/**
 * A colour, or a linear gradient (the shaadi card's gold foil). A gradient's line is in the
 * op's own drawing space: card pixels for text and boxes, the path's units for a path.
 */
export type Paint =
  | string
  | {
      linear: readonly [x0: number, y0: number, x1: number, y1: number]
      stops: readonly (readonly [offset: number, color: string])[]
    }
export interface Rotation {
  deg: number
  cx: number
  cy: number
}
export type StoryOp =
  | { op: 'fill'; color: string }
  | { op: 'glow'; x: number; y: number; r: number; color: string; alpha: number }
  | { op: 'grain'; seed: number; count: number; alpha: number }
  | {
      op: 'text'
      text: string
      x: number
      y: number
      font: FontSpec
      color: Paint
      align: 'left' | 'center' | 'right'
      spacing: number
      /** Outer glow (canvas shadow), for the hero lines. */
      shadow?: { color: string; blur: number }
      rotate?: Rotation
    }
  | {
      op: 'path'
      d: string
      m: Matrix
      fill: Paint | null
      stroke?: { color: Paint; width: number }
      shadow?: { color: string; blur: number }
      /** Tag for tests and debugging: which region (or 'body', 'mark'). */
      tag: string
    }
  | {
      op: 'rrect'
      x: number
      y: number
      w: number
      h: number
      r: number
      fill: Paint | null
      stroke?: { color: Paint; width: number }
      rotate?: Rotation
      tag: string
    }
  /** Worn-ink specks over a box (a rubber stamp never prints evenly). */
  | {
      op: 'speckle'
      x: number
      y: number
      w: number
      h: number
      seed: number
      count: number
      color: string
      rotate?: Rotation
    }

// ---------- text helpers (pure, given a measurer) ----------

/** The largest size ≤ font.size (down to `min`) at which `text` fits `max` px. */
export function fitSize(
  measure: Measure,
  text: string,
  font: FontSpec,
  max: number,
  min: number,
  spacing = 0,
): FontSpec {
  let size = font.size
  while (size > min && measure(text, { ...font, size }, spacing) > max) size -= 2
  return { ...font, size: Math.max(min, size) }
}

/** `text` cut with an ellipsis to fit `max` px: at a word break when one fits, else mid-word. */
export function ellipsize(
  measure: Measure,
  text: string,
  font: FontSpec,
  max: number,
  spacing = 0,
): string {
  if (measure(text, font, spacing) <= max) return text
  const fits = (s: string) => measure(`${s}…`, font, spacing) <= max
  const words = text.split(' ')
  for (let n = words.length - 1; n > 0; n--) {
    const head = words
      .slice(0, n)
      .join(' ')
      .replace(/[\s,.;:·-]+$/, '')
    if (head && fits(head)) return `${head}…`
  }
  let cut = text
  while (cut.length > 1 && !fits(cut.trimEnd())) cut = cut.slice(0, -1)
  return `${cut.trimEnd()}…`
}

/** Greedy word wrap into at most `lines` lines; the last line is ellipsized if needed. */
export function wrap(
  measure: Measure,
  text: string,
  font: FontSpec,
  max: number,
  lines: number,
): string[] {
  const words = text.split(/\s+/).filter(Boolean)
  const out: string[] = []
  let cur = ''
  for (let i = 0; i < words.length; i++) {
    const word = words[i] ?? ''
    const next = cur ? `${cur} ${word}` : word
    if (!cur || measure(next, font, 0) <= max) {
      cur = next
      continue
    }
    if (out.length === lines - 1) {
      cur = `${cur} ${words.slice(i).join(' ')}`
      break
    }
    out.push(cur)
    cur = word
  }
  if (cur) out.push(cur)
  return out.map((l) => ellipsize(measure, l, font, max))
}

/**
 * Like wrap, but two lines are balanced: the break that makes the longer line shortest, so a
 * line never ends with one orphaned word ("…utha / liye").
 */
export function wrapBalanced(
  measure: Measure,
  text: string,
  font: FontSpec,
  max: number,
  lines: number,
): string[] {
  const greedy = wrap(measure, text, font, max, lines)
  if (greedy.length !== 2) return greedy
  const words = text.split(/\s+/).filter(Boolean)
  let best: string[] = greedy
  let bestWidth = Infinity
  for (let i = 1; i < words.length; i++) {
    const a = words.slice(0, i).join(' ')
    const b = words.slice(i).join(' ')
    const wide = Math.max(measure(a, font, 0), measure(b, font, 0))
    if (wide <= max && wide < bestWidth) {
      best = [a, b]
      bestWidth = wide
    }
  }
  return best
}

// ---------- the brand mark (public/icon.svg, 512 units) ----------

const MARK_HEART =
  'M256 440 104 292c-58-56-60-146-2-190 52-40 118-24 154 32 36-56 102-72 154-32 58 44 56 134-2 190Z'
export const MARK_BARS: readonly (readonly [number, number, number, number, number])[] = [
  [150, 231, 212, 22, 6],
  [164, 190, 30, 104, 8],
  [134, 208, 22, 68, 7],
  [318, 190, 30, 104, 8],
  [356, 208, 22, 68, 7],
]

export function mark(x: number, y: number, size: number): StoryOp[] {
  const s = size / 512
  return [
    {
      op: 'path',
      d: MARK_HEART,
      m: [s, 0, 0, s, x, y],
      fill: INK.ishq,
      shadow: { color: 'rgba(255, 61, 110, 0.55)', blur: 28 },
      tag: 'mark',
    },
    ...MARK_BARS.map(([bx, by, w, h, r]): StoryOp => ({
      op: 'rrect',
      x: x + bx * s,
      y: y + by * s,
      w: w * s,
      h: h * s,
      r: r * s,
      fill: INK.bg,
      tag: 'mark',
    })),
  ]
}

// ---------- the fun line's picture (src/core/fun/icons.ts, a 48-unit grid) ----------

/** A code-drawn icon at (x, y), `size` px square: the pink shape with a glow, then the gold detail. */
export function funIcon(id: FunIconId, x: number, y: number, size: number): StoryOp[] {
  const icon = FUN_ICONS[id]
  const s = size / FUN_ICON_GRID
  const m: Matrix = [s, 0, 0, s, x, y]
  return [
    {
      op: 'path',
      d: icon.pink,
      m,
      fill: null,
      stroke: { color: INK.ishq, width: FUN_ICON_STROKE },
      shadow: { color: 'rgba(255, 61, 110, 0.6)', blur: 18 },
      tag: `icon:${id}`,
    },
    {
      op: 'path',
      d: icon.gold,
      m,
      fill: null,
      stroke: { color: INK.sona, width: FUN_ICON_STROKE },
      tag: `icon:${id}`,
    },
  ]
}

// ---------- the muscle figure (src/ui/muscle-map/paths.ts, 200 × 440 per view) ----------

const VIEW_W = 200
const VIEW_H = 440
/** The drawn body spans x ≈ 37–163 of each 200-wide view: crop the empty sides. */
const FIG_INSET = 34
const FIG_GAP = 26
const FIG_UNITS = 2 * (VIEW_W - 2 * FIG_INSET) + FIG_GAP
export const FIGURE_ASPECT = FIG_UNITS / VIEW_H

export function figure(
  x: number,
  y: number,
  height: number,
  heat: Partial<Record<RegionId, number>>,
): StoryOp[] {
  const s = height / VIEW_H
  const ops: StoryOp[] = []
  const views: readonly (readonly MuscleShape[])[] = [FRONT, BACK]
  views.forEach((shapes, i) => {
    const ox = x - FIG_INSET * s + i * (VIEW_W - 2 * FIG_INSET + FIG_GAP) * s
    const left: Matrix = [s, 0, 0, s, ox, y]
    // Mirror x → 200 − x, as the SVG renderer does.
    const right: Matrix = [-s, 0, 0, s, ox + VIEW_W * s, y]
    for (const m of [left, right]) {
      ops.push({ op: 'path', d: BODY, m, fill: INK.body, tag: 'body' })
      ops.push({ op: 'path', d: ARM, m, fill: INK.body, tag: 'body' })
    }
    // A soft glow under clearly trained regions, then every region crisp on top.
    for (const { region, d } of shapes) {
      const step = heatStep(heat[region] ?? 0)
      if (step < 3) continue
      for (const m of [left, right])
        ops.push({
          op: 'path',
          d,
          m,
          fill: INK.heat[step],
          shadow: { color: step === 5 ? INK.ishq : INK.ishqDeep, blur: 46 },
          tag: `glow:${region}`,
        })
    }
    for (const { region, d } of shapes) {
      const step = heatStep(heat[region] ?? 0)
      for (const m of [left, right])
        ops.push({
          op: 'path',
          d,
          m,
          fill: INK.heat[step],
          stroke: { color: INK.bg, width: 2 },
          tag: region,
        })
    }
  })
  return ops
}

// ---------- the card ----------

export const F = {
  brand: { family: 'display', weight: 800, size: 46 },
  byline: { family: 'display', weight: 500, size: 30 },
  kicker: { family: 'display', weight: 700, size: 34 },
  title: { family: 'display', weight: 800, size: 168 },
  date: { family: 'display', weight: 500, size: 40 },
  statLabel: { family: 'display', weight: 700, size: 26 },
  statValue: { family: 'display', weight: 800, size: 108 },
  statUnit: { family: 'display', weight: 700, size: 42 },
  equivalent: { family: 'display', weight: 700, size: 50 },
  note: { family: 'display', weight: 500, size: 28 },
  stamp: { family: 'display', weight: 800, size: 34 },
  prName: { family: 'display', weight: 600, size: 40 },
  prValue: { family: 'display', weight: 800, size: 48 },
  more: { family: 'display', weight: 600, size: 30 },
  love: { family: 'love', weight: 400, size: 72 },
} as const satisfies Record<string, FontSpec>

export const PRS_SHOWN = 3
const LOVE_ONE_LINE_MIN = 56
const LOVE_MIN = 48
const EQ_LINE = 60
const PR_ROW = 74
const STAMP_H = 68
/** The figure grows into whatever height the other blocks leave, within these bounds. */
export const FIG_MIN = 420
export const FIG_MAX = 720

/** What draw.ts paints: any card's size and ops. */
export interface CardLayout {
  width: number
  height: number
  ops: StoryOp[]
}

export interface StoryLayout extends CardLayout {
  /** Where the figure went, for tests: top-left and size. */
  figure: { x: number; y: number; w: number; h: number }
  /** How much detail a busy card gave up to fit (0 = none; see layoutStory). */
  trimmed: number
}

export function layoutStory(input: StoryInput, measure: Measure): StoryLayout {
  const ops: StoryOp[] = [
    { op: 'fill', color: INK.bg },
    { op: 'glow', x: 140, y: 420, r: 900, color: INK.ishq, alpha: 0.32 },
    { op: 'glow', x: 1040, y: 1120, r: 640, color: INK.ishqDeep, alpha: 0.24 },
    { op: 'glow', x: 900, y: 1900, r: 860, color: INK.sona, alpha: 0.18 },
    { op: 'grain', seed: 29, count: 2400, alpha: 0.05 },
  ]
  const text = (
    t: string,
    x: number,
    y: number,
    font: FontSpec,
    color: string,
    align: 'left' | 'center' | 'right' = 'left',
    spacing = 0,
    extra: Partial<Extract<StoryOp, { op: 'text' }>> = {},
  ) => {
    ops.push({ op: 'text', text: t, x, y, font, color, align, spacing, ...extra })
  }

  // Brand row.
  let y = SAFE_TOP + 20
  ops.push(...mark(X - 4, y - 4, 64))
  text('FitAashiq', X + 72, y + 46, F.brand, INK.display)
  text('by AawaraAashiq', STORY_W - X, y + 44, F.byline, INK.text3, 'right')

  // Kicker, title, date.
  y += 170
  text(input.kicker.toUpperCase(), X, y, F.kicker, INK.ishqSoft, 'left', 9)
  const titleFont = fitSize(measure, input.title, F.title, CONTENT_W + 6, 96, -4)
  y += Math.round(titleFont.size * 0.9)
  text(
    ellipsize(measure, input.title, titleFont, CONTENT_W + 6, -4),
    X - 6,
    y,
    titleFont,
    INK.display,
    'left',
    -4,
    {
      shadow: { color: 'rgba(255, 61, 110, 0.45)', blur: 60 },
    },
  )
  y += 70
  text(input.date, X, y, F.date, INK.text2)

  // Below the date the fixed blocks (fun line, records, love line) are measured first, and the
  // figure gets the height that's left.
  const eq = input.equivalent
  const eqLines = eq ? wrapBalanced(measure, eq.text, F.equivalent, CONTENT_W - 104, 2) : []
  const bodyTop = y + 60
  const gaps = 36 + 30
  const love = input.love ? `“${input.love}”` : null
  // A busy card gives up detail, least important first, rather than shrink the figure below its
  // minimum or spill into Instagram's reply bar: the love line goes to one line (1), fewer
  // records are listed, the rest counted in "+N aur" (2), the fun line's note goes (3), then
  // one record is listed (4).
  const fit = (level: number) => {
    const showNote = eq !== null && eq.note !== null && level < 3
    const eqHeight = eq ? 16 + eqLines.length * EQ_LINE + (showNote ? 44 : 0) + 24 : 0
    const shown = input.prs.slice(0, level >= 4 ? 1 : level >= 2 ? 2 : PRS_SHOWN)
    const more = input.prs.length - shown.length
    const prHeight =
      shown.length > 0 ? STAMP_H + 30 + shown.length * PR_ROW + (more > 0 ? 48 : 0) + 16 : 0
    const loveFont =
      love && input.love
        ? level >= 1
          ? fitSize(measure, love, F.love, CONTENT_W, LOVE_MIN)
          : fitLove(measure, input.love)
        : null
    const loveLines =
      love && loveFont
        ? level >= 1
          ? [ellipsize(measure, love, loveFont, CONTENT_W)]
          : wrapBalanced(measure, love, loveFont, CONTENT_W, 2)
        : []
    const loveLineH = loveFont ? Math.round(loveFont.size * 1.08) : 0
    const loveHeight = loveLines.length * loveLineH
    const room = SAFE_BOTTOM - bodyTop - eqHeight - prHeight - loveHeight - gaps
    return { level, showNote, shown, more, loveFont, loveLines, loveLineH, loveHeight, room }
  }
  let fitted = fit(0)
  for (let level = 1; fitted.room < FIG_MIN && level <= 4; level++) fitted = fit(level)
  const { showNote, shown, more, loveFont, loveLines, loveLineH, loveHeight, room } = fitted

  const figH = Math.round(Math.max(FIG_MIN, Math.min(FIG_MAX, room)))
  const figW = Math.round(figH * FIGURE_ASPECT)
  const figX = X - 4

  // Figure on the left, the three numbers stacked on the right, centred on the figure.
  ops.push(...figure(figX, bodyTop, figH, input.heat))
  const statsX = figX + figW + 64
  const statsW = STORY_W - X - statsX
  const stats = input.stats.slice(0, 3)
  const block = Math.min(200, figH / 3)
  const statsTop = bodyTop + (figH - block * stats.length) / 2
  stats.forEach((s, i) => {
    const top = statsTop + i * block
    const unitW = s.unit ? measure(` ${s.unit}`, F.statUnit, 0) : 0
    const valueFont = fitSize(
      measure,
      s.value,
      { ...F.statValue, size: Math.min(F.statValue.size, Math.round(block * 0.62)) },
      statsW - unitW,
      56,
      -3,
    )
    const base = top + block / 2 + valueFont.size * 0.42
    text(
      s.label.toUpperCase(),
      statsX,
      base - valueFont.size * 0.86,
      F.statLabel,
      INK.text3,
      'left',
      5,
    )
    text(s.value, statsX - 4, base, valueFont, INK.display, 'left', -3)
    if (s.unit)
      text(` ${s.unit}`, statsX - 4 + measure(s.value, valueFont, -3), base, F.statUnit, INK.text2)
  })
  y = bodyTop + figH + 36

  // The fun line.
  if (eq) {
    y += 16
    ops.push(...funIcon(eq.icon, X - 6, y + 2, 88))
    eqLines.forEach((line, i) => {
      text(line, X + 104, y + 46 + i * EQ_LINE, F.equivalent, INK.display)
    })
    y += eqLines.length * EQ_LINE
    if (eq.note && showNote) {
      text(ellipsize(measure, eq.note, F.note, CONTENT_W - 104), X + 104, y + 30, F.note, INK.text3)
      y += 44
    }
    y += 24
  }

  // Records: a gold rubber stamp and the list.
  if (shown.length > 0) {
    const stampW = Math.round(measure('NAYA RECORD', F.stamp, 6) + 60)
    const stampY = y + 8
    const rotate = { deg: -5, cx: X + stampW / 2, cy: stampY + STAMP_H / 2 }
    ops.push(
      {
        op: 'rrect',
        x: X,
        y: stampY,
        w: stampW,
        h: STAMP_H,
        r: 12,
        fill: 'rgba(255, 182, 39, 0.10)',
        stroke: { color: INK.sona, width: 5 },
        rotate,
        tag: 'stamp',
      },
      {
        op: 'rrect',
        x: X + 9,
        y: stampY + 9,
        w: stampW - 18,
        h: STAMP_H - 18,
        r: 7,
        fill: null,
        stroke: { color: INK.sona, width: 2 },
        rotate,
        tag: 'stamp',
      },
    )
    text('NAYA RECORD', X + stampW / 2, stampY + 46, F.stamp, INK.sona, 'center', 6, { rotate })
    ops.push({
      op: 'speckle',
      x: X - 4,
      y: stampY - 4,
      w: stampW + 8,
      h: STAMP_H + 8,
      seed: 7,
      count: 140,
      color: INK.bg,
      rotate,
    })
    y += STAMP_H + 30
    for (const pr of shown) {
      const valueW = measure(pr.value, F.prValue, 0)
      const name = ellipsize(measure, pr.name, F.prName, CONTENT_W - valueW - 40)
      text(name, X, y + 50, F.prName, INK.text1)
      text(pr.value, STORY_W - X, y + 52, F.prValue, INK.sona, 'right')
      y += PR_ROW
    }
    if (more > 0) {
      text(
        `+${String(more)} aur ${more === 1 ? 'record' : 'records'}`,
        X,
        y + 36,
        F.more,
        INK.sonaSoft,
      )
      y += 48
    }
    y += 16
  }

  // The love line, centred, in the brand's serif, resting on the safe bottom edge.
  if (loveFont && loveLines.length > 0) {
    const top = Math.max(y + 30, SAFE_BOTTOM - loveHeight)
    loveLines.forEach((line, i) => {
      text(line, STORY_W / 2, top + (i + 0.78) * loveLineH, loveFont, INK.display, 'center', 0, {
        shadow: { color: 'rgba(255, 61, 110, 0.35)', blur: 40 },
      })
    })
  }

  return {
    width: STORY_W,
    height: STORY_H,
    ops,
    figure: { x: figX, y: bodyTop, w: figW, h: figH },
    trimmed: fitted.level,
  }
}

/**
 * The love line's size: one line if it fits at a still-large size (two short stubs look broken),
 * else the largest size at which it fits in two balanced lines.
 */
export function fitLove(measure: Measure, love: string): FontSpec {
  const text = `“${love}”`
  const oneLine = fitSize(measure, text, F.love, CONTENT_W, LOVE_ONE_LINE_MIN)
  if (measure(text, oneLine, 0) <= CONTENT_W) return oneLine
  let font: FontSpec = F.love
  while (font.size > LOVE_MIN && wrap(measure, text, font, CONTENT_W, 3).length > 2)
    font = { ...font, size: font.size - 4 }
  return font
}
