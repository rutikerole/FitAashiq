import { useState, type ComponentType } from 'react'
import { LEVELS, type Rishta } from '../../../../core/engine/rishta.ts'
import type { Badge } from '../../../../core/engine/yaadein.ts'
import { shaadiReason } from '../../../../core/fun/shaadi.ts'
import { Button } from '../../../../ui/components/Button.tsx'
import { Sheet } from '../../../../ui/components/Sheet.tsx'
import { Icon } from '../../../../ui/components/Icon.tsx'
import { cardGone, isChunkGone } from '../../../../app/chunks.ts'
import { reasonOf } from '../../../../app/errors.ts'
import { useToast } from '../../../../ui/components/toastContext.ts'
import type { RishtaCardSheetProps } from '../../../../ui/share/RishtaCardSheet.tsx'
import { useNow } from '../../hooks.ts'
import { LiquidHeart } from './LiquidHeart.tsx'
import { CountUp } from '../progress/CountUp.tsx'
import styles from './RishtaSheet.module.css'

/**
 * The weekly-goal rule in one Hinglish line; "Kaise?" opens the engine's exact words (with how
 * many weeks an earlier plan's goal judged), so every point stays explainable (ADR-027).
 */
const WEEK_GOAL_LINE = 'Har hafta jab vaada poora hua. Naya plan kamaaya hafta waapas nahi leta.'

const n = (v: number) => Math.round(v).toLocaleString('en-IN')
const date = (t: number) =>
  new Date(t).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })

/**
 * "Rishta ka hisaab" (ADR-027): every point traced to its rule and count, and the whole ladder
 * with the day each level was reached.
 *
 * At Saat Janam, and from the first date's anniversary on (core/fun/shaadi.ts), it also offers
 * "Shaadi card banao": the ceremony's card sheet, loaded on tap, on top of this sheet. The
 * ceremony never fires on the anniversary, so without this the anniversary card had no way in.
 */
export function RishtaSheet({
  open,
  rishta: r,
  badges,
  since,
  onClose,
  onReplay,
}: {
  open: boolean
  rishta: Rishta
  badges: readonly Badge[]
  /** The first date: the first finished workout's start (null with none). */
  since: number | null
  onClose: () => void
  onReplay: () => void
}) {
  const top = r.next === null
  const got = badges.filter((b) => b.unlockedAt !== null).length
  // The anniversary arrives with the day, so the clock is read as the history's is: by the minute.
  const now = useNow(60_000, open)
  const shaadi = shaadiReason(r.level, since, now) !== null
  const toast = useToast()
  const [CardSheet, setCardSheet] = useState<ComponentType<RishtaCardSheetProps> | null>(null)
  const [opening, setOpening] = useState(false)
  async function openCard() {
    if (opening) return
    setOpening(true)
    try {
      const { RishtaCardSheet } = await import('../../../../ui/share/RishtaCardSheet.tsx')
      setCardSheet(() => RishtaCardSheet)
    } catch (err) {
      // Its code is gone after an update (or unreachable offline): the story card's rules
      // (chunks.ts), never "reload and try again" mid-workout (device pass 83). A genuine error
      // in code that did load is said as it is, with no reload, which would not fix it.
      if (isChunkGone(err)) toast(await cardGone('Shaadi card'), 'plain')
      else toast(`Shaadi card nahi khula (${reasonOf(err)}). Dobara try karo.`, 'plain')
    } finally {
      setOpening(false)
    }
  }
  return (
    <>
      <Sheet open={open} onClose={onClose} title="Rishta ka hisaab">
        <div className={`${styles.hero} ${top ? styles.gold : ''}`}>
          <LiquidHeart
            fill={r.progress}
            level={r.level}
            gold={top}
            size={104}
            calm
            label={String(r.level)}
          />
          <div className={styles.heroText}>
            <p className={styles.kicker}>
              Level {r.level} of {LEVELS.length}
            </p>
            <p className={styles.name}>{r.name}</p>
            <p className={styles.line}>{r.line}</p>
          </div>
        </div>

        <div className={styles.total}>
          <p>
            <span className={`${styles.points} num`}>
              <CountUp id="rishta-points" value={r.points} format={n} />
            </span>{' '}
            pyaar
          </p>
          <p className={styles.toNext}>
            {r.next ? (
              <>
                <span className="num">{n(r.toNext ?? 0)}</span> aur, phir{' '}
                <strong>{r.next.name}</strong>
              </>
            ) : (
              'Sabse oonchi seedhi. Saat janam ka saath.'
            )}
          </p>
          <div className={styles.bar} aria-hidden="true">
            <span style={{ transform: `scaleX(${String(r.progress)})` }} />
          </div>
        </div>

        <h3 className={styles.h3}>Pyaar kahan se aaya</h3>
        <table className={styles.table}>
          <caption className="visually-hidden">How your pyaar adds up, rule by rule</caption>
          <thead className="visually-hidden">
            <tr>
              <th scope="col">Rule</th>
              <th scope="col">Times × pyaar</th>
              <th scope="col">Pyaar</th>
            </tr>
          </thead>
          <tbody>
            {r.breakdown.map((b) => (
              <tr key={b.id} className={b.count === 0 ? styles.zero : undefined}>
                <th scope="row">
                  <span className={styles.rule}>{b.label}</span>
                  {b.id === 'week_goal' ? (
                    <>
                      <span className={styles.how}>{WEEK_GOAL_LINE}</span>
                      <details className={styles.kaise}>
                        <summary>Kaise?</summary>
                        <span className={styles.how}>{b.how}</span>
                      </details>
                    </>
                  ) : (
                    <span className={styles.how}>{b.how}</span>
                  )}
                </th>
                <td className={`${styles.times} num`}>
                  {n(b.count)} × {b.each}
                </td>
                <td className={`${styles.sum} num`}>+{n(b.points)}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <th scope="row">Kul pyaar</th>
              <td />
              <td className={`${styles.sum} num`}>{n(r.points)}</td>
            </tr>
          </tfoot>
        </table>

        <h3 className={styles.h3}>Rishte ki seedhi</h3>
        <ol className={styles.ladder}>
          {LEVELS.map((l, i) => {
            const at = r.reachedAt[i] ?? null
            const reached = l.level <= r.level
            const now = l.level === r.level
            return (
              <li
                key={l.level}
                className={`${styles.step} ${reached ? styles.reached : ''} ${now ? styles.now : ''}`}
                aria-current={now ? 'step' : undefined}
              >
                <span className={styles.dot} aria-hidden="true">
                  {reached ? <Icon name="heart" size={14} /> : null}
                </span>
                <span className={styles.stepName}>{l.name}</span>
                <span className={`${styles.stepMeta} num`}>
                  {l.level === 1
                    ? 'Shuruaat'
                    : reached && at !== null
                      ? date(at)
                      : `${n(l.min)} pyaar`}
                </span>
              </li>
            )
          })}
        </ol>

        <div className={styles.actions}>
          {shaadi ? (
            <Button
              variant="gold"
              block
              aria-busy={opening}
              onClick={() => {
                void openCard()
              }}
            >
              <Icon name="heart" size={20} />
              Shaadi card banao
            </Button>
          ) : null}
          <a className={styles.yaadein} href="#/yaadein" onClick={onClose}>
            <Icon name="sparkle" size={20} />
            <span>Yaadein dekho</span>
            <span className={`${styles.count} num`}>
              {got}/{badges.length}
            </span>
          </a>
          {r.level > 1 ? (
            <button type="button" className={styles.replay} onClick={onReplay}>
              Woh pal dobara jiyo
            </button>
          ) : null}
        </div>
      </Sheet>
      {CardSheet && open ? (
        <CardSheet
          rishta={r}
          level={r.level}
          opensOn="shaadi"
          now={now}
          onClose={() => {
            setCardSheet(null)
          }}
        />
      ) : null}
    </>
  )
}
