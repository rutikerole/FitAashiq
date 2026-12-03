import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { useApp } from '../../../app/context.ts'
import { useCopyPicker } from '../../../app/useCopy.ts'
import { formatWeight, fromDisplayWeight, toDisplayWeight } from '../../../core/units.ts'
import { db } from '../../../db/db.ts'
import { logBodyweight } from '../../../db/repo.ts'
import { Button } from '../../../ui/components/Button.tsx'
import { Keypad } from '../../../ui/components/Keypad.tsx'
import { Card, Kicker } from '../../../ui/components/Layout.tsx'
import { useToast } from '../../../ui/components/toastContext.ts'
import { movingAverage, weekChange } from '../../../core/stats/trend.ts'
import { LineChart } from './LineChart.tsx'
import styles from './BodyweightCard.module.css'

/**
 * Body-weight trend: neutral by design. Numbers, a 7-day average, no judgement. It always lives
 * on Progress; Home shows it (`loggedOnly`) only once a weight has been logged (ADR-027).
 */
export function BodyweightCard({
  chart = false,
  loggedOnly = false,
}: {
  chart?: boolean
  /** Nothing at all until the first entry (and while the entries load). */
  loggedOnly?: boolean
}) {
  const { settings, profile } = useApp()
  const entries = useLiveQuery(() => db.bodyweights.orderBy('date').toArray(), [], [])
  const [open, setOpen] = useState(false)
  const toast = useToast()
  const pick = useCopyPicker()
  const units = settings.units
  const latest = entries[entries.length - 1]
  const points = entries.map((e) => ({ x: e.at, y: toDisplayWeight(e.kg, units) }))
  const avg = movingAverage(points, 7)
  const change = weekChange(entries, (kg) => toDisplayWeight(kg, units))

  if (loggedOnly && !latest) return null
  return (
    <Card>
      <div className={styles.head}>
        <div>
          <Kicker>Body weight</Kicker>
          <p className={styles.value}>
            {latest ? formatWeight(latest.kg, units) : 'Abhi tak nahi likha'}
          </p>
          {change !== null ? (
            <p className={styles.delta}>
              {change === 0
                ? 'Same as last week'
                : `${change > 0 ? '+' : '−'}${String(Math.abs(change))} ${units === 'metric' ? 'kg' : 'lb'} vs last week`}
            </p>
          ) : (
            <p className={styles.delta}>Optional. Number tumhara, marzi tumhari.</p>
          )}
        </div>
        <Button
          variant="secondary"
          onClick={() => {
            setOpen(true)
          }}
        >
          Log
        </Button>
      </div>
      {chart && points.length > 1 ? (
        <LineChart
          points={points}
          trend={avg}
          label={`Body weight trend, latest ${latest ? formatWeight(latest.kg, units) : ''}`}
          format={(y) => y.toFixed(1)}
        />
      ) : null}
      <Keypad
        open={open}
        title="Today's weight"
        unit={units === 'metric' ? 'kg' : 'lb'}
        initial={
          latest
            ? toDisplayWeight(latest.kg, units)
            : profile?.weightKg
              ? toDisplayWeight(profile.weightKg, units)
              : null
        }
        decimals
        max={units === 'metric' ? 300 : 660}
        onClose={() => {
          setOpen(false)
        }}
        onDone={(v) => {
          const kg = fromDisplayWeight(v, units)
          setOpen(false)
          if (kg < 25 || kg > 300) {
            toast('That number looks off. Try again?', 'plain')
            return
          }
          void logBodyweight(kg).then(async () => {
            const line = await pick('body_weight_logged')
            if (line) toast(line)
          })
        }}
      />
    </Card>
  )
}
