import { useApp } from '../../../app/context.ts'
import { navigate } from '../../../app/router.ts'
import { saveProfileAndPlan } from '../../../db/repo.ts'
import { Button } from '../../../ui/components/Button.tsx'
import { Card, Screen } from '../../../ui/components/Layout.tsx'
import { SAFETY } from '../safety.ts'
import styles from './Why.module.css'

/** Shown instead of a plan until the user attests medical clearance (ADR-010). No jokes here. */
export function Blocked({ reason }: { reason: 'too_young' | 'locked' | 'pregnancy_clearance' }) {
  const { profile } = useApp()
  if (!profile) return null
  return (
    <Screen label="Doctor check first">
      <h1>Pehle doctor se milo.</h1>
      <Card>
        <p className={styles.body}>
          {reason === 'pregnancy_clearance' ? SAFETY.pregnancy : SAFETY.locked}
        </p>
      </Card>
      <Button
        size="lg"
        block
        onClick={() => {
          void saveProfileAndPlan({
            ...profile,
            health: { ...profile.health, clearedAt: Date.now() },
          })
        }}
      >
        A doctor has cleared me to exercise
      </Button>
      <Button
        variant="ghost"
        block
        onClick={() => {
          navigate('/more')
        }}
      >
        Settings & data
      </Button>
    </Screen>
  )
}
