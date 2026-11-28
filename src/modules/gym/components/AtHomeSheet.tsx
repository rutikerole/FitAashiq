import { useState } from 'react'
import type { EquipmentBase, EquipmentId } from '../../../core/types.ts'
import { Button } from '../../../ui/components/Button.tsx'
import { Choice, MultiChoice } from '../../../ui/components/Controls.tsx'
import { Sheet } from '../../../ui/components/Sheet.tsx'
import styles from './sheets.module.css'

/**
 * "Aaj ghar pe": same day, same muscle regions, different equipment. Only possible because the
 * plan is built from regions rather than fixed exercises.
 */
export function AtHomeSheet({
  open,
  onClose,
  initial,
  initialExtras,
  onStart,
}: {
  open: boolean
  onClose: () => void
  initial: EquipmentBase
  initialExtras: EquipmentId[]
  onStart: (atHome: { base: EquipmentBase; extras: EquipmentId[] }) => void
}) {
  const [base, setBase] = useState<EquipmentBase>(initial)
  const [extras, setExtras] = useState<EquipmentId[]>(
    initialExtras.length > 0 ? initialExtras : ['bench'],
  )
  return (
    // Choosing a kit shows or hides the extras and moves the content under the finger.
    <Sheet open={open} onClose={onClose} title="Aaj ghar pe?" stepKey={base}>
      <div className={styles.stack}>
        <p className={styles.note}>
          Today’s workout keeps its muscle regions and swaps every exercise for one you can do with
          this kit.
        </p>
        <Choice
          label="Equipment today"
          look="card"
          value={base}
          onChange={setBase}
          options={[
            { value: 'home', label: 'Dumbbells', sub: 'Plus anything ticked below' },
            { value: 'bodyweight', label: 'Bodyweight only', sub: 'Hotel room, park, living room' },
            { value: 'gym', label: 'Different gym', sub: 'Full equipment' },
          ]}
        />
        {base !== 'gym' ? (
          <MultiChoice
            label="Extra equipment today"
            values={extras}
            onChange={setExtras}
            options={[
              { value: 'bench', label: 'Bench or chair' },
              { value: 'pullup_bar', label: 'Pull-up bar' },
              { value: 'band', label: 'Bands' },
            ]}
          />
        ) : null}
        <Button
          size="hero"
          block
          onClick={() => {
            onStart({ base, extras: base === 'gym' ? [] : extras })
          }}
        >
          Iske saath shuru karo
        </Button>
      </div>
    </Sheet>
  )
}
