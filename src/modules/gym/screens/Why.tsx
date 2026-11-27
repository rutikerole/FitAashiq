import { useApp } from '../../../app/context.ts'
import { explainReason, explainWarning } from '../../../core/engine/explain.ts'
import { Card, Header, Screen } from '../../../ui/components/Layout.tsx'
import styles from './Why.module.css'

/** "Why this plan": generated from the very rules the engine applied (ADR-005). */
export function Why() {
  const { plan } = useApp()
  if (!plan) return null
  return (
    <Screen label="Why this plan">
      <Header
        title="Why this plan"
        onBack={() => {
          window.history.back()
        }}
      />
      <p className={styles.lead}>
        No black box. Every choice below is a rule from the training research, applied to your
        answers.
      </p>
      <ol className={styles.list}>
        {plan.reasons.map((r, i) => {
          const x = explainReason(r)
          return (
            <li key={r.id}>
              <Card>
                <span className={styles.n}>{String(i + 1).padStart(2, '0')}</span>
                <h2 className={styles.title}>{x.title}</h2>
                <p className={styles.body}>{x.body}</p>
              </Card>
            </li>
          )
        })}
        {plan.warnings.map((w, i) => {
          const x = explainWarning(w)
          return (
            <li key={`w${String(i)}`}>
              <Card className={styles.warn}>
                <h2 className={styles.title}>{x.title}</h2>
                <p className={styles.body}>{x.body}</p>
              </Card>
            </li>
          )
        })}
      </ol>
      <p className={styles.fine}>
        Sources: docs/RESEARCH.md (Schoenfeld, Pelland, Refalo, Maeo and the ACSM / NSCA position
        stands).
      </p>
    </Screen>
  )
}
