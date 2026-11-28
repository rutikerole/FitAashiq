import { useEffect, useRef, useState } from 'react'
import { createTapGuard } from '../../../platform/tapGuard.ts'
import { region as regionInfo } from '../../../core/data/regions.ts'
import {
  candidates,
  cautionJoints,
  exercise,
  hasExercise,
} from '../../../core/engine/candidates.ts'
import type { EngineContext } from '../../../core/engine/context.ts'
import type { RegionId, SlotRole } from '../../../core/types.ts'
import { Button } from '../../../ui/components/Button.tsx'
import { Sheet } from '../../../ui/components/Sheet.tsx'
import { Demo as ExerciseDemo } from '../../../ui/demo/LazyDemo.tsx'
import { JOINT_LABEL, placeOf } from '../labels.ts'
import styles from './sheets.module.css'

export type SwapScope = 'today' | 'always'

/**
 * Valid alternatives for one region (the signature mechanic). Every option trains the same
 * region, so any pick keeps the plan balanced (ADR-005).
 */
export function AlternativesSheet({
  open,
  onClose,
  region,
  role,
  ctx,
  currentId,
  exclude = [],
  scopes,
  onPick,
}: {
  open: boolean
  onClose: () => void
  region: RegionId
  role: SlotRole
  ctx: EngineContext
  currentId: string
  /** Exercises already used elsewhere in this session (never offered twice). */
  exclude?: readonly string[]
  scopes: readonly SwapScope[]
  onPick: (exerciseId: string, scope: SwapScope) => void
}) {
  const [chosen, setChosen] = useState<string | null>(null)
  // The scope buttons appear where the option was: guard the double tap's second touch.
  const [guard] = useState(() => createTapGuard(350))
  const [stepping, setStepping] = useState(false)
  // The tapped option (or "Back") is gone after the step changes: if focus fell to <body>,
  // put it on the new step's first control.
  const body = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const active = document.activeElement
    if (active === null || active === document.body)
      body.current?.querySelector<HTMLElement>('button')?.focus()
  }, [chosen])
  const info = regionInfo(region)
  const options = candidates(region, role, ctx).filter((e) => !exclude.includes(e.id))
  const close = () => {
    setChosen(null)
    onClose()
  }
  return (
    // Options ⇄ "Swap for how long?" swaps the content in place, in both directions.
    <Sheet open={open} onClose={close} title={`${info.label}: options`} stepKey={chosen ?? ''}>
      <div className={styles.stack} ref={body}>
        <p className={styles.note}>
          {info.hint} Every option here trains the same region, so your plan stays balanced.
        </p>
        {chosen ? (
          <div className={styles.stack}>
            <p className={styles.optionName}>
              {exerciseName(currentId)} → {exerciseName(chosen)}
            </p>
            <p className={styles.label}>Swap for how long?</p>
            <Button
              size="lg"
              block
              aria-disabled={stepping}
              onClick={(ev) => {
                // Keyboard clicks (detail 0) are deliberate, never a double tap's second touch.
                if (ev.detail !== 0 && guard.active()) return
                onPick(chosen, 'today')
                close()
              }}
            >
              Sirf aaj
            </Button>
            <Button
              variant="secondary"
              size="lg"
              block
              aria-disabled={stepping}
              onClick={(ev) => {
                // "Hamesha" changes the plan for good: never on the second touch of the tap
                // that picked the option (the buttons appear right under it). Keyboard clicks
                // (detail 0) are deliberate.
                if (ev.detail !== 0 && guard.active()) return
                onPick(chosen, 'always')
                close()
              }}
            >
              Hamesha (plan mein bhi badlo)
            </Button>
            <Button
              variant="ghost"
              block
              onClick={() => {
                setChosen(null)
              }}
            >
              Back to options
            </Button>
          </div>
        ) : (
          <ul className={styles.list}>
            {options.map((e) => {
              const caution = cautionJoints(e, ctx.injuries)
              return (
                <li key={e.id}>
                  <button
                    type="button"
                    className={styles.option}
                    aria-current={e.id === currentId ? 'true' : undefined}
                    onClick={() => {
                      if (e.id === currentId) return
                      if (scopes.length > 1) {
                        setStepping(true)
                        guard.arm(() => {
                          setStepping(false)
                        })
                        setChosen(e.id)
                      } else {
                        onPick(e.id, scopes[0] ?? 'always')
                        close()
                      }
                    }}
                  >
                    <span className={styles.thumb}>
                      <ExerciseDemo exercise={e} size={64} playing={false} decorative />
                    </span>
                    <span className={styles.optionText}>
                      <span className={styles.optionName}>{e.name}</span>
                      <span className={styles.badges}>
                        <span
                          className={`${styles.badge} ${placeOf(e) !== 'Gym' ? styles.badgeHome : ''}`}
                        >
                          {placeOf(e)}
                        </span>
                        {e.level === 1 ? <span className={styles.badge}>Easy to learn</span> : null}
                        {e.id === currentId ? <span className={styles.badge}>Current</span> : null}
                        {caution.map((j) => (
                          <span key={j} className={`${styles.badge} ${styles.badgeWarn}`}>
                            Careful: {JOINT_LABEL[j]}
                          </span>
                        ))}
                      </span>
                    </span>
                  </button>
                </li>
              )
            })}
          </ul>
        )}
      </div>
    </Sheet>
  )
}

function exerciseName(id: string): string {
  return hasExercise(id) ? exercise(id).name : id
}
