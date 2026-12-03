import { useCallback, useMemo } from 'react'
import type { Duel } from '../../core/stats/duel.ts'
import type { Units } from '../../core/units.ts'
import { CardSheet } from './CardSheet.tsx'
import { storyFileName, type ShareEnv } from './deliver.ts'
import { describeDuel, duelCardInput } from './duelCard.ts'
import { renderDuel } from './duelDraw.ts'

export interface DuelCardSheetProps {
  exerciseId: string
  duel: Duel
  units: Units
  onClose: () => void
  /** The browser's share and download unless a test passes its own. */
  env?: ShareEnv
}

/**
 * The duel card, previewed before it goes anywhere (ADR-035, the ADR-029 sheet): the same lift,
 * then and now. Loaded on tap from the exercise page or the Summary, never in the first download.
 */
export function DuelCardSheet({ exerciseId, duel, units, onClose, env }: DuelCardSheetProps) {
  const input = useMemo(() => duelCardInput(exerciseId, duel, units), [exerciseId, duel, units])
  const paint = useCallback((canvas: HTMLCanvasElement) => renderDuel(canvas, input), [input])
  return (
    <CardSheet
      title="Duel card"
      paint={paint}
      fileName={storyFileName(duel.now.at, `duel ${input.exercise}`)}
      description={describeDuel(input)}
      sentLine="Purana tu vs naya tu: duel chala gaya!"
      onClose={onClose}
      env={env}
    />
  )
}
