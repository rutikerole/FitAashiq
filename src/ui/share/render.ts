// Renders the story card to a canvas and a PNG. Fonts are the app's own self-hosted files
// (font-src 'self'); nothing here touches the network beyond them.
import { canvasMeasure, drawStory, type Ctx } from './draw.ts'
import { STORY_H, STORY_W, fontString, layoutStory, type StoryInput } from './story.ts'

/**
 * Canvas text doesn't wait for web fonts: load both faces first, or the card would be drawn in a
 * fallback face. If a face can't load (it is precached, so this is rare) the card still renders,
 * in the fallback serif/sans.
 */
export async function loadStoryFonts(
  fonts: FontFaceSet | undefined = (document as { fonts?: FontFaceSet }).fonts,
) {
  if (!fonts) return
  await Promise.all([
    fonts.load(fontString({ family: 'display', weight: 800, size: 100 })),
    fonts.load(fontString({ family: 'display', weight: 500, size: 40 })),
    fonts.load(fontString({ family: 'love', weight: 400, size: 70 })),
  ])
  await fonts.ready
}

/** Draws the card into `canvas` (resized to 1080 × 1920). */
export async function renderStory(canvas: HTMLCanvasElement, input: StoryInput): Promise<void> {
  await loadStoryFonts()
  canvas.width = STORY_W
  canvas.height = STORY_H
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Canvas 2D is not available')
  const c: Ctx = ctx
  drawStory(c, layoutStory(input, canvasMeasure(c)), (d) => new Path2D(d))
}

export function canvasToPng(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob)
      else reject(new Error('The card could not be turned into a PNG'))
    }, 'image/png')
  })
}
