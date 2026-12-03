// The "Purana Tu vs Naya Tu" duel card (ADR-035), as a pure layout: input + a text measurer → draw
// ops, like the story card. The same lift, months apart: "then" is a ghost of the muscle map (about
// 30% opacity, a dashed outline), "now" glows. Every number on it comes from duelText.
import { exercise } from '../../core/engine/candidates.ts'
import { perHand } from '../../core/perHand.ts'
import { duelText, type Duel, type DuelSideText, type DuelText } from '../../core/stats/duel.ts'
import type { RegionId } from '../../core/types.ts'
import type { Units } from '../../core/units.ts'
import { heatStep } from '../muscle-map/heat.ts'
import { ARM, BACK, BODY, FRONT, type MuscleShape } from '../muscle-map/paths.ts'
import {
  INK,
  SAFE_BOTTOM,
  SAFE_TOP,
  STORY_H,
  STORY_W,
  ellipsize,
  fitSize,
  mark,
  wrapBalanced,
  type FontSpec,
  type Matrix,
  type Measure,
  type StoryOp,
} from './story.ts'

export interface DuelCardInput {
  /** The exercise's name: "Barbell Bench Press". */
  exercise: string
  text: DuelText
  /** The lift's muscles: its targets (1 primary, 0.5 significant, 0.25 minor). */
  heat: Partial<Record<RegionId, number>>
}

/** A dashed stroke (the ghost's outline), in the path's own units. Only the duel card draws it. */
export interface DashOp {
  op: 'dash'
  d: string
  m: Matrix
  color: string
  width: number
  dash: readonly [number, number]
  tag: string
}
export type DuelOp = StoryOp | DashOp

export interface DuelLayout {
  width: number
  height: number
  ops: DuelOp[]
  /** Where the two figures went (tests): top-left and size. */
  figures: { then: Box; now: Box }
}
interface Box {
  x: number
  y: number
  w: number
  h: number
}

/** The "then" map's opacity: a ghost of the same body. */
export const GHOST_ALPHA = 0.3
export const KICKER = 'Purana Tu vs Naya Tu'

const X = 96
const CONTENT_W = STORY_W - 2 * X
const COL_W = 400
const COL_X = { then: X + COL_W / 2, now: STORY_W - X - COL_W / 2 }

export const F = {
  brand: { family: 'display', weight: 800, size: 46 },
  byline: { family: 'display', weight: 500, size: 30 },
  kicker: { family: 'display', weight: 700, size: 34 },
  name: { family: 'display', weight: 800, size: 112 },
  percent: { family: 'display', weight: 800, size: 230 },
  word: { family: 'display', weight: 600, size: 56 },
  label: { family: 'display', weight: 700, size: 30 },
  date: { family: 'display', weight: 500, size: 34 },
  set: { family: 'display', weight: 800, size: 88 },
  value: { family: 'display', weight: 600, size: 38 },
  vs: { family: 'love', weight: 400, size: 128 },
  love: { family: 'love', weight: 400, size: 60 },
} as const satisfies Record<string, FontSpec>

const NAME_MIN = 80
const NAME_TWO_LINE = 76
const NAME_TWO_LINE_MIN = 56
const LOSS_SIZE = 150
export const FIG_MIN = 440
export const FIG_MAX = 640

/** The card's input: the lift's name and muscles, and duelText's words. Nothing about the person. */
export function duelCardInput(exerciseId: string, duel: Duel, units: Units): DuelCardInput {
  const e = exercise(exerciseId)
  return { exercise: e.name, text: duelText(duel, units, perHand(e)), heat: { ...e.targets } }
}

/** What the card shows, read out for the preview image. */
export function describeDuel(input: DuelCardInput): string {
  const { text } = input
  const side = (s: DuelSideText) =>
    s.set.includes('×') ? `${s.value.spoken}, from ${s.set}` : s.value.spoken
  const when = text.weekday ? `, ${text.weekday}` : ''
  return `${KICKER} card: ${input.exercise}. Purana tu, ${text.then.date}: ${side(text.then)}. Naya tu, ${text.now.date}: ${side(text.now)}. ${text.percent} ${text.word}${when}.`
}

/** The love line by how the duel went. Never mean: a loss is a comeback starting. */
export function duelLove(percent: string): string {
  if (percent.startsWith('+')) return 'Wahi lift. Naya aashiq.'
  if (percent === '0%') return 'Wazan wahi, wafa wahi.'
  return 'Comeback ki kahani yahin se.'
}

// ---------- the figure: one view of src/ui/muscle-map/paths.ts (200 × 440) ----------

const VIEW_W = 200
const VIEW_H = 440
/** The drawn body spans x ≈ 37–163 of the view: crop the empty sides. */
const INSET = 34
export const FIGURE_ASPECT = (VIEW_W - 2 * INSET) / VIEW_H

/**
 * The body's outline without its centre seam. BODY is one half closed along x = 100; stroking it
 * as is would draw a dashed line down the middle of the ghost. The tail that closes it is cut.
 */
const SEAM = 'l1.5 0l0-224c0 0 .4 0-1.5 0z'
export const BODY_OUTLINE = BODY.endsWith(SEAM) ? BODY.slice(0, -SEAM.length) : BODY

/** Front or back: whichever shows more of the lift's muscles (a tie shows the front). */
export function viewFor(heat: Partial<Record<RegionId, number>>): 'front' | 'back' {
  const score = (shapes: readonly MuscleShape[]) =>
    [...new Set(shapes.map((s) => s.region))].reduce((n, r) => n + (heat[r] ?? 0), 0)
  return score(BACK) > score(FRONT) ? 'back' : 'front'
}

/** "#rrggbb" → the same colour at `alpha`. */
function alpha(hex: string, a: number): string {
  const n = Number.parseInt(hex.slice(1), 16)
  return `rgba(${String((n >> 16) & 255)}, ${String((n >> 8) & 255)}, ${String(n & 255)}, ${String(a)})`
}

function figure(
  cx: number,
  y: number,
  h: number,
  heat: Partial<Record<RegionId, number>>,
  shapes: readonly MuscleShape[],
  ghost: boolean,
): DuelOp[] {
  const s = h / VIEW_H
  const ox = cx - (VIEW_W / 2) * s
  const left: Matrix = [s, 0, 0, s, ox, y]
  const right: Matrix = [-s, 0, 0, s, ox + VIEW_W * s, y] // mirrored, as the SVG renderer does
  const halves = [left, right]
  const ops: DuelOp[] = []
  // The ghost is a faint, light silhouette (not a darker body): untrained muscles are not drawn,
  // trained ones are their heat colour at GHOST_ALPHA, and no black seams cut it up.
  const bodyFill = ghost ? GHOST_BODY : INK.body
  for (const m of halves) {
    ops.push({ op: 'path', d: BODY, m, fill: bodyFill, tag: ghost ? 'ghost:body' : 'body' })
    ops.push({ op: 'path', d: ARM, m, fill: bodyFill, tag: ghost ? 'ghost:body' : 'body' })
  }
  if (!ghost)
    for (const { region, d } of shapes) {
      const step = heatStep(heat[region] ?? 0)
      if (step < 3) continue
      for (const m of halves)
        ops.push({
          op: 'path',
          d,
          m,
          fill: INK.heat[step],
          shadow: { color: step === 5 ? INK.ishq : INK.ishqDeep, blur: 54 },
          tag: `glow:${region}`,
        })
    }
  for (const { region, d } of shapes) {
    const step = heatStep(heat[region] ?? 0)
    if (ghost && step === 0) continue
    for (const m of halves)
      ops.push(
        ghost
          ? { op: 'path', d, m, fill: alpha(INK.heat[step], GHOST_ALPHA), tag: `ghost:${region}` }
          : {
              op: 'path',
              d,
              m,
              fill: INK.heat[step],
              stroke: { color: INK.bg, width: 2 },
              tag: region,
            },
      )
  }
  if (ghost) {
    // The ghost's dashed outline: the body and arm, then each trained muscle.
    const line = alpha(INK.text1, 0.55)
    for (const m of halves) {
      ops.push({
        op: 'dash',
        d: BODY_OUTLINE,
        m,
        color: line,
        width: 1.6,
        dash: [5, 4],
        tag: 'body',
      })
      ops.push({ op: 'dash', d: ARM, m, color: line, width: 1.6, dash: [5, 4], tag: 'arm' })
    }
    for (const { region, d } of shapes) {
      if (heatStep(heat[region] ?? 0) < 2) continue
      for (const m of halves)
        ops.push({
          op: 'dash',
          d,
          m,
          color: alpha(INK.ishqSoft, 0.7),
          width: 1.4,
          dash: [4, 3],
          tag: region,
        })
    }
  }
  return ops
}

/**
 * The ghost's silhouette: --text-3 at 20% over black, mixed to an opaque colour. Two translucent
 * halves would overlap down the centre and draw a seam.
 */
export const GHOST_BODY = (() => {
  const n = Number.parseInt(INK.text3.slice(1), 16)
  const c = (v: number) =>
    Math.round(v * 0.2)
      .toString(16)
      .padStart(2, '0')
  return `#${c((n >> 16) & 255)}${c((n >> 8) & 255)}${c(n & 255)}`
})()

// ---------- the card ----------

export function layoutDuel(input: DuelCardInput, measure: Measure): DuelLayout {
  const { text } = input
  const up = text.percent.startsWith('+')
  const ops: DuelOp[] = [
    { op: 'fill', color: INK.bg },
    { op: 'glow', x: 540, y: 640, r: 760, color: INK.sona, alpha: up ? 0.2 : 0.08 },
    { op: 'glow', x: COL_X.now, y: 1250, r: 620, color: INK.ishq, alpha: 0.3 },
    { op: 'glow', x: COL_X.then, y: 1250, r: 520, color: INK.text3, alpha: 0.07 },
    { op: 'grain', seed: 35, count: 2400, alpha: 0.05 },
  ]
  const write = (
    t: string,
    x: number,
    y: number,
    font: FontSpec,
    color: string,
    align: 'left' | 'center' | 'right' = 'center',
    spacing = 0,
    shadow?: { color: string; blur: number },
  ) => {
    ops.push({
      op: 'text',
      text: t,
      x,
      y,
      font,
      color,
      align,
      spacing,
      ...(shadow ? { shadow } : {}),
    })
  }

  // Brand row: the same as every card. Nameless: nothing about the person but the lift.
  let y = SAFE_TOP + 20
  ops.push(...mark(X - 4, y - 4, 64))
  write('FitAashiq', X + 72, y + 46, F.brand, INK.display, 'left')
  write('by AawaraAashiq', STORY_W - X, y + 44, F.byline, INK.text3, 'right')

  // Kicker and the exercise: one line if it fits large, else two balanced lines.
  y += 168
  write(KICKER.toUpperCase(), STORY_W / 2, y, F.kicker, INK.ishqSoft, 'center', 9)
  const one = fitSize(measure, input.exercise, F.name, CONTENT_W, NAME_MIN, -3)
  const fitsOne = measure(input.exercise, one, -3) <= CONTENT_W
  let nameFont: FontSpec = fitsOne ? one : { ...F.name, size: NAME_TWO_LINE }
  let nameLines = [input.exercise]
  if (!fitsOne) {
    // The largest size at which two balanced lines both fit whole (the longest name in the
    // library is 35 letters), down to NAME_TWO_LINE_MIN; past that the second line is cut.
    const fit = (font: FontSpec) => wrapBalanced(measure, input.exercise, font, CONTENT_W, 2)
    const whole = (lines: string[]) => lines.join(' ') === input.exercise
    nameLines = fit(nameFont)
    while (!whole(nameLines) && nameFont.size > NAME_TWO_LINE_MIN) {
      nameFont = { ...nameFont, size: nameFont.size - 4 }
      nameLines = fit(nameFont)
    }
  }
  for (const line of nameLines) {
    y += Math.round(nameFont.size * 0.98)
    write(
      ellipsize(measure, line, nameFont, CONTENT_W, -3),
      STORY_W / 2,
      y,
      nameFont,
      INK.display,
      'center',
      -3,
    )
  }

  // The delta: gold when it is a gain, plain when it is not (never dressed up as a win).
  y += 32 + Math.round(F.percent.size * 0.74)
  // A loss or a tie is said, not shouted: smaller and plain.
  const pctMax = up ? F.percent : { ...F.percent, size: LOSS_SIZE }
  y -= Math.round((F.percent.size - pctMax.size) * 0.74)
  const pctFont = fitSize(measure, text.percent, pctMax, CONTENT_W, 120, -6)
  write(
    text.percent,
    STORY_W / 2,
    y,
    pctFont,
    up ? INK.sona : INK.display,
    'center',
    -6,
    up ? { color: 'rgba(255, 182, 39, 0.55)', blur: 70 } : undefined,
  )
  y += 78
  const word = text.weekday ? `${text.word} · ${text.weekday}` : text.word
  write(
    ellipsize(measure, word, F.word, CONTENT_W),
    STORY_W / 2,
    y,
    F.word,
    up ? INK.sonaSoft : INK.text2,
  )

  // The two columns: label and date above each figure, the set and its value below.
  const labelY = y + 92
  const dateY = labelY + 48
  const figTop = dateY + 34
  const love = `“${duelLove(text.percent)}”`
  const loveFont = fitSize(measure, love, F.love, CONTENT_W, 44)
  const loveY = SAFE_BOTTOM - 16
  const valueGap = 56
  const setGap = 104
  const room = loveY - loveFont.size - 40 - valueGap - setGap - figTop
  const figH = Math.round(Math.max(FIG_MIN, Math.min(FIG_MAX, room)))
  const figW = Math.round(figH * FIGURE_ASPECT)
  const shapes = viewFor(input.heat) === 'back' ? BACK : FRONT

  write('PURANA TU', COL_X.then, labelY, F.label, INK.text3, 'center', 7)
  write('NAYA TU', COL_X.now, labelY, F.label, INK.ishqSoft, 'center', 7)
  write(text.then.date, COL_X.then, dateY, F.date, INK.text3)
  write(text.now.date, COL_X.now, dateY, F.date, INK.text2)

  ops.push(...figure(COL_X.then, figTop, figH, input.heat, shapes, true))
  ops.push(...figure(COL_X.now, figTop, figH, input.heat, shapes, false))
  write('vs', STORY_W / 2, figTop + figH * 0.48, F.vs, INK.ishq, 'center', 0, {
    color: 'rgba(255, 61, 110, 0.6)',
    blur: 40,
  })

  const setY = figTop + figH + setGap
  const setFont = (t: string) => fitSize(measure, t, F.set, COL_W, 52, -2)
  write(text.then.set, COL_X.then, setY, setFont(text.then.set), INK.text2, 'center', -2)
  write(text.now.set, COL_X.now, setY, setFont(text.now.set), INK.display, 'center', -2, {
    color: 'rgba(255, 61, 110, 0.45)',
    blur: 36,
  })
  const smallFont = (t: string) => fitSize(measure, t, F.value, COL_W, 28)
  const thenSmall = text.then.small.shown
  const nowSmall = text.now.small.shown
  write(thenSmall, COL_X.then, setY + valueGap, smallFont(thenSmall), INK.text3)
  write(nowSmall, COL_X.now, setY + valueGap, smallFont(nowSmall), up ? INK.sona : INK.text2)

  write(love, STORY_W / 2, loveY, loveFont, INK.display, 'center', 0, {
    color: 'rgba(255, 61, 110, 0.35)',
    blur: 40,
  })

  return {
    width: STORY_W,
    height: STORY_H,
    ops,
    figures: {
      then: { x: COL_X.then - figW / 2, y: figTop, w: figW, h: figH },
      now: { x: COL_X.now - figW / 2, y: figTop, w: figW, h: figH },
    },
  }
}
