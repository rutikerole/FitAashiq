import { useCallback } from 'react'
import { CardSheet } from './CardSheet.tsx'
import type { ShareEnv } from './deliver.ts'
import { storyFileName } from './deliver.ts'
import { renderStory } from './render.ts'
import type { StoryInput } from './story.ts'

export interface StorySheetProps {
  input: StoryInput
  /** When the session started: names the file ("fitaashiq-2026-12-03-lower-a.png"). */
  at: number
  /** What the card shows, read out for the preview image. */
  description: string
  onClose: () => void
  /** The browser's share and download unless a test passes its own. */
  env?: ShareEnv
}

/**
 * The story card, previewed before it goes anywhere (ADR-029): the person sees exactly the image
 * they share. Loaded on demand from the Summary, so none of this is in the app's first download.
 */
export function StorySheet({ input, at, description, onClose, env }: StorySheetProps) {
  const paint = useCallback((canvas: HTMLCanvasElement) => renderStory(canvas, input), [input])
  return (
    <CardSheet
      title="Story card"
      paint={paint}
      fileName={storyFileName(at, input.title)}
      description={description}
      sentLine="Story chali gayi. Pyaar phailao!"
      onClose={onClose}
      env={env}
    />
  )
}
