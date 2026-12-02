import { useState } from 'react'
import { useApp } from '../../../app/context.ts'
import { reasonOf } from '../../../app/errors.ts'
import type { Blocker } from '../../../core/engine/context.ts'
import { navigate } from '../../../app/router.ts'
import { rebuildPlan } from '../../../db/repo.ts'
import { Button } from '../../../ui/components/Button.tsx'
import { Icon } from '../../../ui/components/Icon.tsx'
import { Card, Kicker, Screen } from '../../../ui/components/Layout.tsx'
import { useToast } from '../../../ui/components/toastContext.ts'
import { SAFETY } from '../safety.ts'
import styles from './Why.module.css'

/** Shown instead of a plan until the user attests medical clearance (ADR-010). No jokes here. */
export function Blocked({ reason }: { reason: Blocker }) {
  const { profile } = useApp()
  const toast = useToast()
  const [busy, setBusy] = useState(false)
  if (!profile) return null
  // One rebuild per press (a double tap must not run two), and a failure is said, not swallowed.
  const update = (next: typeof profile) => {
    if (busy) return
    setBusy(true)
    void rebuildPlan(next).then(
      () => {
        setBusy(false)
      },
      (e: unknown) => {
        setBusy(false)
        toast(`Plan update nahi hua (${reasonOf(e)}). Please try again.`, 'plain')
      },
    )
  }
  if (reason === 'unwell')
    return (
      <Screen label="Get well first">
        <span className={styles.care} aria-hidden="true">
          <Icon name="heart" size={32} />
        </span>
        <Kicker>Sehat pehle</Kicker>
        <h1 className={styles.heading}>Pehle theek ho jao.</h1>
        <Card className={styles.blocked}>
          <p className={styles.body}>{SAFETY.unwell}</p>
        </Card>
        <Button
          size="lg"
          block
          disabled={busy}
          onClick={() => {
            update({ ...profile, health: { ...profile.health, unwell: false } })
          }}
        >
          I’m better now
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
  return (
    <Screen label="Doctor check first">
      <span className={styles.care} aria-hidden="true">
        <Icon name="heart" size={32} />
      </span>
      <Kicker>Sehat pehle</Kicker>
      <h1 className={styles.heading}>Pehle doctor se milo.</h1>
      <Card className={styles.blocked}>
        <p className={styles.body}>
          {reason === 'pregnancy_clearance' ? SAFETY.pregnancy : SAFETY.locked}
        </p>
      </Card>
      <Button
        size="lg"
        block
        disabled={busy}
        onClick={() => {
          update({ ...profile, health: { ...profile.health, clearedAt: Date.now() } })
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
