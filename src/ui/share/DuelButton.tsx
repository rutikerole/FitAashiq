import { useMemo, useState, type ComponentType, type ReactNode } from 'react'
import { cardGone } from '../../app/chunks.ts'
import type { Duel } from '../../core/stats/duel.ts'
import type { Units } from '../../core/units.ts'
import { Button } from '../components/Button.tsx'
import { Icon } from '../components/Icon.tsx'
import { useToast } from '../components/toastContext.ts'
import type { DuelCardSheetProps } from './DuelCardSheet.tsx'
import { duelCardInput } from './duelInput.ts'

export interface DuelButtonProps {
  exerciseId: string
  duel: Duel
  units: Units
  children: ReactNode
  variant?: 'secondary' | 'gold'
}

/**
 * Opens the duel card (ADR-035). The sheet and the card's drawing load on the first tap, so the
 * exercise page and the Summary carry only this button. A chunk that cannot load (an old tab after
 * an update, or offline before install) is handled as every card's is (`cardGone`).
 */
export function DuelButton({
  exerciseId,
  duel,
  units,
  children,
  variant = 'secondary',
}: DuelButtonProps) {
  const [Sheet, setSheet] = useState<ComponentType<DuelCardSheetProps> | null>(null)
  const input = useMemo(() => duelCardInput(exerciseId, duel, units), [exerciseId, duel, units])
  const [opening, setOpening] = useState(false)
  const toast = useToast()

  async function open() {
    if (opening) return
    setOpening(true)
    try {
      const mod = await import('./DuelCardSheet.tsx')
      setSheet(() => mod.DuelCardSheet)
    } catch {
      toast(await cardGone('Duel card'), 'plain')
    } finally {
      setOpening(false)
    }
  }

  return (
    <>
      <Button
        variant={variant}
        size="lg"
        block
        aria-busy={opening}
        onClick={() => {
          void open()
        }}
      >
        <Icon name="upload" />
        {children}
      </Button>
      {Sheet ? (
        <Sheet
          input={input}
          at={duel.now.at}
          onClose={() => {
            setSheet(null)
          }}
        />
      ) : null}
    </>
  )
}
