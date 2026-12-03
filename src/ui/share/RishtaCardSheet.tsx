import { useEffect, useMemo, useState } from 'react'
import { useApp } from '../../app/context.ts'
import { LEVELS, type Rishta } from '../../core/engine/rishta.ts'
import { shaadiFacts, shaadiReason, type ShaadiReason } from '../../core/fun/shaadi.ts'
import { digest, type Lifetime } from '../../core/stats/digest.ts'
import { db } from '../../db/db.ts'
import { Segmented } from '../components/Controls.tsx'
import { SHAADI_WORDS, type RishtaCardInput, type ShaadiCardInput } from './cards.ts'
import { CardSheet } from './CardSheet.tsx'
import { storyFileName, type ShareEnv } from './deliver.ts'
import { renderCard } from './render.ts'
import styles from './StorySheet.module.css'

export interface RishtaCardSheetProps {
  rishta: Rishta
  /** The level the ceremony celebrates. */
  level: number
  /**
   * The card the sheet opens on when both are offered. The ceremony's "Rishta card banao" opens on
   * the level card and its "Shaadi card banao" (Saat Janam) on the shaadi card; the Rishta sheet's
   * gold "Shaadi card banao" opens on the shaadi card. The label and the first card always agree.
   */
  opensOn: CardChoice
  onClose: () => void
  /** The browser's share and download unless a test passes its own. */
  env?: ShareEnv
  /** Now, for the anniversary; the clock unless a test passes its own. */
  now?: number
}

interface History {
  lifetime: Lifetime
  /** The first finished workout's start: the first date. */
  firstAt: number | null
}

/** The lifetime totals, worked out exactly as the Progress screen's Lifetime card does. */
async function readHistory(): Promise<History> {
  const [sessions, sets] = await Promise.all([
    db.sessions.where('status').equals('done').toArray(),
    db.sets.toArray(),
  ])
  const firstAt = sessions.reduce<number | null>(
    (min, s) => (min === null || s.startedAt < min ? s.startedAt : min),
    null,
  )
  return { lifetime: digest(sessions, sets).lifetime, firstAt }
}

export type CardChoice = 'shaadi' | 'level'
type Which = CardChoice

/**
 * The card from the level-up ceremony (ADR-027): the level reached, or, at Saat Janam and once a
 * year has passed since the first date, "Aashiq weds Barbell". Every number on either card is one
 * the app already shows; neither ever carries the nickname (ADR-029).
 */
export function RishtaCardSheet({
  rishta,
  level,
  opensOn,
  onClose,
  env,
  now,
}: RishtaCardSheetProps) {
  const { settings } = useApp()
  const [history, setHistory] = useState<History | 'failed' | null>(null)
  const [at] = useState(() => now ?? Date.now())
  const [which, setWhich] = useState<Which>(opensOn)

  useEffect(() => {
    let alive = true
    readHistory()
      .then((h) => {
        if (alive) setHistory(h)
      })
      .catch(() => {
        // The level card needs none of this: it is still offered.
        if (alive) setHistory('failed')
      })
    return () => {
      alive = false
    }
  }, [])

  const def = LEVELS[level - 1] ?? LEVELS[0]
  const known = history !== null && history !== 'failed' ? history : null
  const reason: ShaadiReason | null = known ? shaadiReason(level, known.firstAt, at) : null
  const card = reason !== null && which === 'shaadi' ? 'shaadi' : 'level'

  const levelInput = useMemo<RishtaCardInput>(
    () => ({
      level,
      of: LEVELS.length,
      name: def?.name ?? '',
      line: def?.line ?? '',
      dates: rishta.breakdown.find((b) => b.id === 'workout')?.count ?? 0,
      pyaar: rishta.points,
      next: level === rishta.level ? (rishta.next?.name ?? null) : (LEVELS[level]?.name ?? null),
    }),
    [level, def, rishta],
  )
  const shaadiInput = useMemo<ShaadiCardInput | null>(
    () => (known && reason ? { reason, ...shaadiFacts(known.lifetime, settings.units) } : null),
    [known, reason, settings.units],
  )

  const paint = useMemo(() => {
    if (history === null) return null // still reading: the choice is not known yet
    if (card === 'shaadi' && shaadiInput)
      return (c: HTMLCanvasElement) => renderCard(c, { kind: 'shaadi', input: shaadiInput })
    return (c: HTMLCanvasElement) => renderCard(c, { kind: 'rishta', input: levelInput })
  }, [history, card, shaadiInput, levelInput])

  // While the history is read (about 1.8 s on a slow phone) the sheet already wears the name of
  // the card its button asked for: a screen reader hears "Shaadi card", never "Rishta card" first
  // (device pass 87). Once read, the card actually offered decides.
  const shaadi = history === null ? opensOn === 'shaadi' : card === 'shaadi' && shaadiInput !== null
  const description = !shaadi
    ? `Rishta card: level ${String(levelInput.level)} of ${String(levelInput.of)}, ${levelInput.name}. ${String(levelInput.dates)} ${levelInput.dates === 1 ? 'date' : 'dates'}, ${String(levelInput.pyaar)} pyaar.`
    : shaadiInput
      ? `Shaadi card: ${SHAADI_WORDS.bride} ${SHAADI_WORDS.weds} ${SHAADI_WORDS.groom}. ${shaadiInput.dates} ${shaadiInput.datesWord} ke baad. Baraat: ${shaadiInput.baraat}.`
      : `Shaadi card: ${SHAADI_WORDS.bride} ${SHAADI_WORDS.weds} ${SHAADI_WORDS.groom}. Ban raha hai.`

  return (
    <CardSheet
      title={shaadi ? 'Shaadi card' : 'Rishta card'}
      paint={paint}
      fileName={storyFileName(at, shaadi ? 'aashiq weds barbell' : `rishta ${levelInput.name}`)}
      description={description}
      sentLine={
        shaadi
          ? 'Shaadi ka card bant gaya. Baraat taiyaar!'
          : 'Rishta card chala gaya. Ab sabko pata hai!'
      }
      onClose={onClose}
      env={env}
    >
      {reason !== null ? (
        <div className={styles.choice}>
          <Segmented<Which>
            label="Kaunsa card?"
            value={which}
            onChange={setWhich}
            options={[
              { value: 'shaadi', label: 'Shaadi card' },
              { value: 'level', label: 'Level card' },
            ]}
          />
        </div>
      ) : null}
    </CardSheet>
  )
}
