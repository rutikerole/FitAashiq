import { useCallback } from 'react'
import { CardSheet } from './CardSheet.tsx'
import type { ShareEnv } from './deliver.ts'
import { renderSaal, type SaalCardInput } from './saal.ts'

export interface SaalCardSheetProps {
  input: SaalCardInput
  /** "fitaashiq-saal-2025-love.png". */
  fileName: string
  onClose: () => void
  /** The browser's share and download unless a test passes its own. */
  env?: ShareEnv
}

/**
 * One card of "Saal bhar ka ishq" (ADR-034), previewed before it goes anywhere, then shared or
 * downloaded: the same sheet as every other card (ADR-029). Loaded on the first tap of "Share".
 */
export function SaalCardSheet({ input, fileName, onClose, env }: SaalCardSheetProps) {
  const paint = useCallback((canvas: HTMLCanvasElement) => renderSaal(canvas, input), [input])
  return (
    <CardSheet
      title="Saal ka card"
      paint={paint}
      fileName={fileName}
      description={`Saal bhar ka ishq, card ${String(input.index + 1)} of ${String(input.count)}. ${input.card.speech}`}
      sentLine="Saal ka card chala gaya. Ishq ka elaan ho gaya!"
      onClose={onClose}
      env={env}
    />
  )
}
