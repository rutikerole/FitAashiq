import { useRef, useState } from 'react'
import { useApp } from '../../../../app/context.ts'
import type { SessionRow } from '../../../../db/db.ts'
import { Chitthi } from './Chitthi.tsx'
import { LevelUp } from './LevelUp.tsx'
import { RishtaMeter } from './RishtaMeter.tsx'
import { RishtaSheet } from './RishtaSheet.tsx'
import { markSeen, seenLevel } from './seen.ts'
import { useHistory } from './useHistory.ts'

/**
 * Everything Rishta on Home (ADR-027), loaded as one chunk after Home itself: this week's letter,
 * the meter, its breakdown sheet, and the level-up ceremony when a new level is reached.
 */
export function RishtaHome({
  done,
  deload,
  gentle,
}: {
  /** Finished sessions, as Home's stats already have them. */
  done: readonly SessionRow[]
  /** This is a deload week: the letter agrees with resting. */
  deload: boolean
  /** Back from being ill or injured, or a health or age mode: no "we miss you" letter. */
  gentle: boolean
}) {
  const { active } = useApp()
  const history = useHistory(done)
  const [sheetOpen, setSheetOpen] = useState(false)
  const [sheetUsed, setSheetUsed] = useState(false)
  // The ceremony on screen, sticky until it goes. It is marked seen only once it was seen
  // (dismissed, or its time ran out on a visible page): leaving Home under it marks nothing.
  const [ceremony, setCeremony] = useState<number | null>(null)
  const meterButton = useRef<HTMLButtonElement>(null)

  // A new level is celebrated once per device (fa:rishta-seen), never over a running workout.
  const level = history?.rishta.level ?? 1
  const due = history && !active && level > 1 && level > seenLevel(history.since) ? level : null
  const celebrate = ceremony ?? due

  return (
    <>
      {history ? (
        <Chitthi
          facts={history.facts}
          deload={deload}
          gentle={gentle}
          paused={history.paused}
          onGone={() => {
            meterButton.current?.focus()
          }}
        />
      ) : null}
      <RishtaMeter
        history={history}
        buttonRef={meterButton}
        onOpen={() => {
          setSheetUsed(true)
          setSheetOpen(true)
        }}
      />
      {history && sheetUsed ? (
        <RishtaSheet
          open={sheetOpen}
          rishta={history.rishta}
          badges={history.badges}
          onClose={() => {
            setSheetOpen(false)
          }}
          onReplay={() => {
            setSheetOpen(false)
            setCeremony(history.rishta.level)
          }}
        />
      ) : null}
      {history && celebrate !== null ? (
        <LevelUp
          rishta={history.rishta}
          level={celebrate}
          onShown={() => {
            setCeremony(celebrate)
          }}
          onDone={() => {
            markSeen(Math.max(celebrate, seenLevel(history.since)), history.since)
            setCeremony(null)
          }}
        />
      ) : null}
    </>
  )
}
