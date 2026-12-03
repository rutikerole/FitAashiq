// Renders the story card to a canvas and a PNG. Fonts are the app's own self-hosted files
// (font-src 'self'); nothing here touches the network beyond them.
import { layoutRishta, layoutShaadi, type RishtaCardInput, type ShaadiCardInput } from './cards.ts'
import { canvasMeasure, drawStory, type Ctx } from './draw.ts'
import {
  STORY_H,
  STORY_W,
  fontString,
  layoutStory,
  type CardLayout,
  type Measure,
  type StoryInput,
} from './story.ts'

/** Every card the app can make, all 1080 × 1920 and drawn by the same pipeline. */
export type CardSpec =
  | { kind: 'story'; input: StoryInput }
  | { kind: 'rishta'; input: RishtaCardInput }
  | { kind: 'shaadi'; input: ShaadiCardInput }

export function layoutCard(spec: CardSpec, measure: Measure): CardLayout {
  switch (spec.kind) {
    case 'story':
      return layoutStory(spec.input, measure)
    case 'rishta':
      return layoutRishta(spec.input, measure)
    case 'shaadi':
      return layoutShaadi(spec.input, measure)
  }
}

/**
 * Canvas text doesn't wait for web fonts: load both faces first, or the card would be drawn in a
 * fallback face. If a face can't load (it is precached, so this is rare) the card still renders,
 * in the fallback serif/sans: `load()` rejects then, and that must not cost the person the card.
 * Returns how many faces failed to load.
 */
export async function loadStoryFonts(
  fonts: FontFaceSet | undefined = (document as { fonts?: FontFaceSet }).fonts,
): Promise<number> {
  if (!fonts) return 0
  const loads = await Promise.allSettled([
    fonts.load(fontString({ family: 'display', weight: 800, size: 100 })),
    fonts.load(fontString({ family: 'display', weight: 500, size: 40 })),
    fonts.load(fontString({ family: 'love', weight: 400, size: 70 })),
  ])
  try {
    await fonts.ready
  } catch {
    // `ready` only waits for pending loads; a face that failed is already counted below.
  }
  return loads.filter((l) => l.status === 'rejected').length
}

/** Draws any card into `canvas` (resized to 1080 × 1920). */
export async function renderCard(canvas: HTMLCanvasElement, spec: CardSpec): Promise<void> {
  await loadStoryFonts()
  canvas.width = STORY_W
  canvas.height = STORY_H
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Canvas 2D is not available')
  const c: Ctx = ctx
  drawStory(c, layoutCard(spec, canvasMeasure(c)), (d) => new Path2D(d))
}

/** Draws the story card into `canvas` (resized to 1080 × 1920). */
export function renderStory(canvas: HTMLCanvasElement, input: StoryInput): Promise<void> {
  return renderCard(canvas, { kind: 'story', input })
}

export function canvasToPng(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob)
      else reject(new Error('The card could not be turned into a PNG'))
    }, 'image/png')
  })
}
