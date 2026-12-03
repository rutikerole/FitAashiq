// Paints the duel card (ADR-035). Every op but the ghost's dashed outline is a story-card op and is
// painted by draw.ts's own drawOp; only the dash is drawn here.
import { canvasMeasure, drawOp, type Ctx, type MakePath } from './draw.ts'
import type { DuelCardInput, DuelLayout, DashOp } from './duelCard.ts'
import { layoutDuel } from './duelCard.ts'
import { loadStoryFonts } from './render.ts'
import { STORY_H, STORY_W } from './story.ts'

export type DuelCtx = Ctx & Pick<CanvasRenderingContext2D, 'setLineDash'>

function drawDash(ctx: DuelCtx, op: DashOp, path: (d: string) => Path2D) {
  ctx.save()
  ctx.setTransform(...op.m)
  ctx.lineJoin = 'round'
  ctx.lineCap = 'round'
  ctx.lineWidth = op.width
  ctx.strokeStyle = op.color
  ctx.setLineDash([...op.dash])
  ctx.stroke(path(op.d))
  ctx.restore()
}

/** Paints a laid-out duel card. Paths are parsed once per distinct `d`. */
export function drawDuel(ctx: DuelCtx, layout: DuelLayout, makePath: MakePath) {
  const cache = new Map<string, Path2D>()
  const path = (d: string) => {
    let p = cache.get(d)
    if (!p) {
      p = makePath(d)
      cache.set(d, p)
    }
    return p
  }
  for (const op of layout.ops)
    if (op.op === 'dash') drawDash(ctx, op, path)
    else drawOp(ctx, op, layout, path)
}

/** Draws the duel card into `canvas` (resized to 1080 × 1920), in the app's own fonts. */
export async function renderDuel(canvas: HTMLCanvasElement, input: DuelCardInput): Promise<void> {
  await loadStoryFonts()
  canvas.width = STORY_W
  canvas.height = STORY_H
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Canvas 2D is not available')
  const c: DuelCtx = ctx
  drawDuel(c, layoutDuel(input, canvasMeasure(c)), (d) => new Path2D(d))
}
