import { useCallback } from 'react'
import { CardSheet } from './CardSheet.tsx'
import { storyFileName, type ShareEnv } from './deliver.ts'
import { describeDuel, type DuelCardInput } from './duelCard.ts'
import { renderDuel } from './duelDraw.ts'

export interface DuelCardSheetProps {
  /** What the card draws (duelCardInput). */
  input: DuelCardInput
  /** "Now"'s session start: names the file. */
  at: number
  onClose: () => void
  /** The browser's share and download unless a test passes its own. */
  env?: ShareEnv
}

/**
 * The duel card, previewed before it goes anywhere (ADR-035, the ADR-029 sheet): the same lift,
 * then and now. Loaded on tap from the exercise page or the Summary, never in the first download.
 */
export function DuelCardSheet({ input, at, onClose, env }: DuelCardSheetProps) {
  const paint = useCallback((canvas: HTMLCanvasElement) => renderDuel(canvas, input), [input])
  return (
    <CardSheet
      title="Duel card"
      paint={paint}
      fileName={storyFileName(at, `duel ${input.exercise}`)}
      description={describeDuel(input)}
      sentLine="Purana tu vs naya tu: duel chala gaya!"
      onClose={onClose}
      env={env}
    />
  )
}
