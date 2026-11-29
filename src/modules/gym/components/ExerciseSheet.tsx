import { useState } from 'react'
import { useReducedMotion } from '../../../platform/motion.ts'
import { region as regionInfo } from '../../../core/data/regions.ts'
import { cautionJoints } from '../../../core/engine/candidates.ts'
import type { ExerciseDef, JointId, RegionId } from '../../../core/types.ts'
import { Button } from '../../../ui/components/Button.tsx'
import { Icon } from '../../../ui/components/Icon.tsx'
import { Sheet } from '../../../ui/components/Sheet.tsx'
import { Demo as ExerciseDemo } from '../../../ui/demo/LazyDemo.tsx'
import { EQUIPMENT_LABEL, JOINT_LABEL } from '../labels.ts'
import { SAFETY } from '../safety.ts'
import styles from './sheets.module.css'

/** Demo, form cues, common mistakes and a swap button for one exercise. */
export function ExerciseSheet({
  open,
  onClose,
  exercise: e,
  region,
  injuries,
  onSwap,
}: {
  open: boolean
  onClose: () => void
  exercise: ExerciseDef
  region: RegionId
  injuries: ReadonlySet<JointId>
  onSwap?: () => void
}) {
  const caution = cautionJoints(e, injuries)
  const [playing, setPlaying] = useState(true)
  const still = useReducedMotion()
  return (
    <Sheet open={open} onClose={onClose} title={e.name}>
      <div className={styles.stack}>
        <div className={styles.demo}>
          <ExerciseDemo exercise={e} size={220} playing={playing} />
          {/* Nothing animates under reduced motion (start and end poses instead): no pause. */}
          {still ? null : (
            <button
              type="button"
              className={styles.badge}
              onClick={() => {
                setPlaying((p) => !p)
              }}
            >
              {playing ? 'Pause demo' : 'Play demo'}
            </button>
          )}
        </div>
        <p className={styles.note}>
          {regionInfo(region).label} ·{' '}
          {e.equipment.length > 0
            ? e.equipment.map((k) => EQUIPMENT_LABEL[k]).join(', ')
            : 'No equipment'}
          {e.aliases && e.aliases.length > 0 ? ` · aka ${e.aliases.join(', ')}` : ''}
        </p>
        <p className={styles.label}>Form cues</p>
        <ul className={styles.cues}>
          {e.cues.map((c) => (
            <li key={c}>{c}</li>
          ))}
        </ul>
        <p className={styles.label}>Common mistakes</p>
        <ul className={`${styles.cues} ${styles.mistakes}`}>
          {e.mistakes.map((m) => (
            <li key={m}>{m}</li>
          ))}
        </ul>
        {caution.length > 0 ? (
          <p className={styles.note}>
            <strong>Careful with your {caution.map((j) => JOINT_LABEL[j]).join(' and ')}.</strong>{' '}
            Use a lighter weight and a comfortable range. {SAFETY.painRule}
          </p>
        ) : null}
        {onSwap ? (
          <Button variant="secondary" size="lg" block onClick={onSwap}>
            <Icon name="swap" size={20} /> Swap exercise
          </Button>
        ) : null}
        <Button
          variant="ghost"
          block
          onClick={() => {
            window.location.hash = `/progress/exercise/${e.id}`
          }}
        >
          See history
        </Button>
      </div>
    </Sheet>
  )
}
