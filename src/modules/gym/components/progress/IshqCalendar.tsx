import {
  memo,
  useLayoutEffect,
  useRef,
  useState,
  type FocusEvent,
  type KeyboardEvent,
  type MouseEvent,
} from 'react'
import { MONTHS, type CalendarDay, type CalendarModel } from '../../../../core/stats/calendar.ts'
import styles from './IshqCalendar.module.css'

const WEEKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']
const SHORT_DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
]
/** One column: a 20 px day and a 4 px gap, so each day is a 24 px target (WCAG 2.5.8). */
const PITCH = 24

const sets = (n: number) => `${String(n)} ${n === 1 ? 'set' : 'sets'}`

/** "Monday 30 November 2026, …": built from the day key, no Date object per cell (371 cells). */
function describe(day: CalendarDay, row: number, paused: boolean, name: string | undefined) {
  const month = MONTH_NAMES[Number(day.key.slice(5, 7)) - 1] ?? ''
  const date = `${WEEKDAYS[row] ?? ''} ${String(Number(day.key.slice(8)))} ${month} ${day.key.slice(0, 4)}`
  const parts = [date]
  if (day.today) parts.push('today')
  if (day.future) parts.push('not yet')
  else if (day.sessions === 0 && day.today) parts.push('nothing logged yet')
  else if (day.sessions === 0) parts.push(paused ? 'rest, paused week' : 'rest day')
  else {
    parts.push(sets(day.sets))
    if (day.sessions > 1) parts.push(`${String(day.sessions)} workouts`)
    if (name) parts.push(name)
    if (paused) parts.push('paused week')
  }
  return parts.join(', ')
}

function caption(day: CalendarDay, row: number, name: string | undefined) {
  const d = new Date(day.at)
  const date = `${SHORT_DAYS[row] ?? ''} ${String(d.getDate())} ${MONTHS[d.getMonth()] ?? ''}`
  if (day.future) return `${date} · abhi aana baaki hai`
  if (day.sessions === 0 && day.today) return `${date} · aaj ki date abhi baaki hai`
  if (day.sessions === 0) return `${date} · aaram ka din`
  const extra = day.sessions > 1 ? ` · ${String(day.sessions)} dates` : ''
  return `${date} · ${name ?? 'Workout'} · ${sets(day.sets)}${extra}`
}

/**
 * The Ishq Calendar: 53 weeks × 7 days of training, newest week on the right (it opens there).
 * A grid with one tab stop: arrows move by day and week, Home/End to the ends of a row,
 * PageUp/PageDown by four weeks, Enter or a tap opens that day's workout.
 */
export const IshqCalendar = memo(function IshqCalendar({
  model,
  names,
  onOpen,
  describedBy,
}: {
  model: CalendarModel
  /** Session id → workout name ("Upper A"). */
  names: ReadonlyMap<string, string>
  onOpen: (sessionId: string) => void
  describedBy?: string
}) {
  const [active, setActive] = useState(model.today)
  const scroller = useRef<HTMLDivElement>(null)
  const grid = useRef<HTMLDivElement>(null)

  // Opens on the current week.
  useLayoutEffect(() => {
    const el = scroller.current
    if (el) el.scrollLeft = el.scrollWidth
  }, [])

  const cols = model.weeks.length
  const dayAt = (col: number, row: number) => model.weeks[col]?.days[row]
  const usable = (col: number, row: number) => {
    const d = dayAt(col, row)
    return d !== undefined && !d.future
  }

  const move = (col: number, row: number) => {
    // Never onto a day still to come: clamp to today.
    if (!usable(col, row)) ({ col, row } = model.today)
    setActive({ col, row })
    grid.current
      ?.querySelector<HTMLElement>(`[data-c="${String(col)}"][data-r="${String(row)}"]`)
      ?.focus()
  }

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const { col, row } = active
    let next: { col: number; row: number }
    switch (e.key) {
      case 'ArrowRight':
        next = { col: Math.min(cols - 1, col + 1), row }
        break
      case 'ArrowLeft':
        next = { col: Math.max(0, col - 1), row }
        break
      case 'ArrowDown':
        next = row < 6 ? { col, row: row + 1 } : { col: Math.min(cols - 1, col + 1), row: 0 }
        break
      case 'ArrowUp':
        next = row > 0 ? { col, row: row - 1 } : { col: Math.max(0, col - 1), row: 6 }
        break
      case 'Home':
        next = e.ctrlKey ? { col: 0, row: 0 } : { col: 0, row }
        break
      case 'End':
        next = e.ctrlKey ? model.today : { col: cols - 1, row }
        break
      case 'PageUp':
        next = { col: Math.max(0, col - 4), row }
        break
      case 'PageDown':
        next = { col: Math.min(cols - 1, col + 4), row }
        break
      case 'Enter':
      case ' ': {
        const open = dayAt(col, row)?.open
        e.preventDefault()
        if (open) onOpen(open)
        return
      }
      default:
        return
    }
    e.preventDefault()
    move(next.col, next.row)
  }

  const onClick = (e: MouseEvent<HTMLDivElement>) => {
    const cell = (e.target as Element).closest<HTMLElement>('[data-c]')
    if (!cell) return
    const col = Number(cell.dataset.c)
    const row = Number(cell.dataset.r)
    const day = dayAt(col, row)
    if (!day || day.future) return
    setActive({ col, row })
    if (day.open) onOpen(day.open)
  }

  // Focus that arrives another way (a screen reader's virtual cursor, a tap) moves the tab stop.
  const onFocus = (e: FocusEvent<HTMLDivElement>) => {
    const cell = (e.target as Element).closest<HTMLElement>('[data-c]')
    if (!cell) return
    const col = Number(cell.dataset.c)
    const row = Number(cell.dataset.r)
    if (col !== active.col || row !== active.row) setActive({ col, row })
  }

  const shown = dayAt(active.col, active.row)
  const pausedWeeks = model.weeks.filter((w) => w.paused).length
  return (
    <div className={styles.calendar}>
      <div className={styles.frame}>
        <ol className={styles.weekdays} aria-hidden="true">
          {['M', '', 'W', '', 'F', '', ''].map((d, i) => (
            <li key={i}>{d}</li>
          ))}
        </ol>
        <div className={styles.scroller} ref={scroller}>
          <div className={styles.months} aria-hidden="true">
            {model.months.map((m) => (
              <span
                key={m.col}
                className={styles.month}
                style={{ transform: `translateX(${String(m.col * PITCH)}px)` }}
              >
                {m.label}
              </span>
            ))}
          </div>
          {/* Clicks and keys are handled once for the grid; each cell is a gridcell. */}
          {/* eslint-disable-next-line jsx-a11y-x/interactive-supports-focus */}
          <div
            ref={grid}
            role="grid"
            aria-label="Ishq calendar, last 53 weeks"
            aria-describedby={describedBy}
            className={styles.grid}
            onKeyDown={onKeyDown}
            onClick={onClick}
            onFocus={onFocus}
          >
            {Array.from({ length: 7 }, (_, row) => (
              <div role="row" key={row} className={styles.row}>
                {model.weeks.map((w, col) => {
                  const day = w.days[row]
                  if (!day) return null
                  const name = day.open ? names.get(day.open) : undefined
                  const isActive = active.col === col && active.row === row
                  return (
                    <div
                      key={w.key}
                      role="gridcell"
                      data-c={col}
                      data-r={row}
                      data-heat={day.heat}
                      data-paused={w.paused || undefined}
                      data-today={day.today || undefined}
                      data-future={day.future || undefined}
                      aria-disabled={day.future || undefined}
                      aria-current={day.today ? 'date' : undefined}
                      tabIndex={isActive ? 0 : -1}
                      className={styles.cell}
                      aria-label={describe(day, row, w.paused, name)}
                    />
                  )
                })}
              </div>
            ))}
          </div>
        </div>
      </div>
      <p className={styles.caption} aria-hidden="true">
        {shown ? caption(shown, active.row, shown.open ? names.get(shown.open) : undefined) : ''}
        {shown?.open ? <span className={styles.open}> · kholo ›</span> : null}
      </p>
      <div className={styles.legend}>
        <span className={styles.scale} aria-hidden="true">
          Kam
          {[1, 2, 3, 4, 5].map((h) => (
            <span key={h} className={styles.swatch} data-heat={h} />
          ))}
          Zyada
        </span>
        <span className={styles.legendPause} aria-hidden={pausedWeeks === 0 || undefined}>
          <span className={styles.swatch} data-heat={0} data-paused aria-hidden="true" />
          {pausedWeeks > 0
            ? `${String(pausedWeeks)} ${pausedWeeks === 1 ? 'hafta' : 'hafte'} pause · streak safe`
            : 'Pause · streak safe'}
        </span>
      </div>
    </div>
  )
})
