// Executes story ops on a 2D canvas. The layout decisions live in story.ts; this file only paints.
import { fontString, type CardLayout, type Measure, type Paint, type StoryOp } from './story.ts'

/** The slice of CanvasRenderingContext2D the card uses (a recording fake implements it in tests). */
export type Ctx = Pick<
  CanvasRenderingContext2D,
  | 'save'
  | 'restore'
  | 'setTransform'
  | 'translate'
  | 'rotate'
  | 'beginPath'
  | 'moveTo'
  | 'arcTo'
  | 'closePath'
  | 'fill'
  | 'stroke'
  | 'fillRect'
  | 'fillText'
  | 'measureText'
  | 'createRadialGradient'
  | 'createLinearGradient'
  | 'fillStyle'
  | 'strokeStyle'
  | 'lineWidth'
  | 'lineJoin'
  | 'lineCap'
  | 'font'
  | 'textAlign'
  | 'textBaseline'
  | 'shadowColor'
  | 'shadowBlur'
  | 'globalAlpha'
> & { letterSpacing?: string }

export type MakePath = (d: string) => Path2D

/** "#rrggbb" + alpha → "rgba(r, g, b, a)". */
export function rgba(hex: string, alpha: number): string {
  const n = Number.parseInt(hex.slice(1), 16)
  return `rgba(${String((n >> 16) & 255)}, ${String((n >> 8) & 255)}, ${String(n & 255)}, ${String(alpha)})`
}

/** Deterministic grain: the same card every time (mulberry32). */
export function prng(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** Text widths from the real canvas, with the same letter spacing the drawing uses. */
export function canvasMeasure(ctx: Ctx): Measure {
  return (text, font, spacing) => {
    ctx.font = fontString(font)
    if ('letterSpacing' in ctx) ctx.letterSpacing = `${String(spacing)}px`
    return ctx.measureText(text).width
  }
}

/** A colour as is; a linear gradient made on this context (in the current transform's space). */
export function paintOf(ctx: Ctx, p: Paint): string | CanvasGradient {
  if (typeof p === 'string') return p
  const [x0, y0, x1, y1] = p.linear
  const g = ctx.createLinearGradient(x0, y0, x1, y1)
  for (const [offset, color] of p.stops) g.addColorStop(offset, color)
  return g
}

function roundRect(ctx: Ctx, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.arcTo(x + w, y, x + w, y + h, r)
  ctx.arcTo(x + w, y + h, x, y + h, r)
  ctx.arcTo(x, y + h, x, y, r)
  ctx.arcTo(x, y, x + w, y, r)
  ctx.closePath()
}

function rotateAbout(ctx: Ctx, rotate: { deg: number; cx: number; cy: number } | undefined) {
  if (!rotate) return
  ctx.translate(rotate.cx, rotate.cy)
  ctx.rotate((rotate.deg * Math.PI) / 180)
  ctx.translate(-rotate.cx, -rotate.cy)
}

export function drawOp(
  ctx: Ctx,
  op: StoryOp,
  size: { width: number; height: number },
  path: (d: string) => Path2D,
) {
  ctx.save()
  switch (op.op) {
    case 'fill':
      ctx.fillStyle = op.color
      ctx.fillRect(0, 0, size.width, size.height)
      break
    case 'glow': {
      const g = ctx.createRadialGradient(op.x, op.y, 0, op.x, op.y, op.r)
      g.addColorStop(0, rgba(op.color, op.alpha))
      g.addColorStop(0.55, rgba(op.color, op.alpha * 0.35))
      g.addColorStop(1, rgba(op.color, 0))
      ctx.fillStyle = g
      ctx.fillRect(0, 0, size.width, size.height)
      break
    }
    case 'grain': {
      const rand = prng(op.seed)
      ctx.fillStyle = '#ffffff'
      for (let i = 0; i < op.count; i++) {
        ctx.globalAlpha = op.alpha * (0.4 + rand() * 0.6)
        const s = 1 + rand() * 1.6
        ctx.fillRect(rand() * size.width, rand() * size.height, s, s)
      }
      break
    }
    case 'text':
      rotateAbout(ctx, op.rotate)
      ctx.font = fontString(op.font)
      if ('letterSpacing' in ctx) ctx.letterSpacing = `${String(op.spacing)}px`
      ctx.textAlign = op.align
      ctx.textBaseline = 'alphabetic'
      ctx.fillStyle = paintOf(ctx, op.color)
      if (op.shadow) {
        ctx.shadowColor = op.shadow.color
        ctx.shadowBlur = op.shadow.blur
      }
      ctx.fillText(op.text, op.x, op.y)
      break
    case 'path': {
      ctx.setTransform(...op.m)
      const p = path(op.d)
      if (op.shadow) {
        ctx.shadowColor = op.shadow.color
        ctx.shadowBlur = op.shadow.blur
      }
      if (op.fill) {
        ctx.fillStyle = paintOf(ctx, op.fill)
        ctx.fill(p)
      }
      if (op.stroke) {
        // An outline over a fill is crisp; a line drawing with no fill keeps its glow.
        if (op.fill) ctx.shadowBlur = 0
        ctx.lineJoin = 'round'
        ctx.lineCap = 'round'
        ctx.lineWidth = op.stroke.width
        ctx.strokeStyle = paintOf(ctx, op.stroke.color)
        ctx.stroke(p)
      }
      break
    }
    case 'speckle': {
      rotateAbout(ctx, op.rotate)
      const rand = prng(op.seed)
      ctx.fillStyle = op.color
      for (let i = 0; i < op.count; i++) {
        ctx.globalAlpha = 0.35 + rand() * 0.5
        const s = 1.5 + rand() * 3
        ctx.fillRect(op.x + rand() * op.w, op.y + rand() * op.h, s, s)
      }
      break
    }
    case 'rrect':
      rotateAbout(ctx, op.rotate)
      roundRect(ctx, op.x, op.y, op.w, op.h, op.r)
      if (op.fill) {
        ctx.fillStyle = paintOf(ctx, op.fill)
        ctx.fill()
      }
      if (op.stroke) {
        ctx.lineWidth = op.stroke.width
        ctx.strokeStyle = paintOf(ctx, op.stroke.color)
        ctx.stroke()
      }
      break
  }
  ctx.restore()
}

/** Paints a laid-out card (the story, the Rishta level, the shaadi card). Paths are parsed once
 * per distinct `d`. */
export function drawStory(ctx: Ctx, layout: CardLayout, makePath: MakePath) {
  const cache = new Map<string, Path2D>()
  const path = (d: string) => {
    let p = cache.get(d)
    if (!p) {
      p = makePath(d)
      cache.set(d, p)
    }
    return p
  }
  for (const op of layout.ops) drawOp(ctx, op, layout, path)
}
