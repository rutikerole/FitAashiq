import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useRef, useState, type ComponentType, type CSSProperties } from 'react'
import { cardGone } from '../../../app/chunks.ts'
import { useApp } from '../../../app/context.ts'
import { reasonOf } from '../../../app/errors.ts'
import { navigate } from '../../../app/router.ts'
import { useCopyLines, useCopyPicker } from '../../../app/useCopy.ts'
import { exercise, hasExercise } from '../../../core/engine/candidates.ts'
import { DAY_NAMES } from '../../../core/engine/split.ts'
import { funEquivalent } from '../../../core/fun/equivalents.ts'
import { Spoken } from '../../../ui/components/Spoken.tsx'
import { perHand, withHand, type Said } from '../../../core/perHand.ts'
import { GAIN_WORD, shortDate } from '../../../core/stats/duel.ts'
import { detectPR, type PR } from '../../../core/stats/pr.ts'
import { regionSets } from '../../../core/stats/volume.ts'
import type { RegionId } from '../../../core/types.ts'
import { formatWeight, toDisplayWeight, type Units } from '../../../core/units.ts'
import { db, type SessionRow, type SetRow } from '../../../db/db.ts'
import { priorWorkSets } from '../../../db/repo.ts'
import { haptic } from '../../../platform/haptics.ts'
import { useReducedMotion } from '../../../platform/motion.ts'
import { Button } from '../../../ui/components/Button.tsx'
import { Icon } from '../../../ui/components/Icon.tsx'
import { Card, Header, Kicker, Screen } from '../../../ui/components/Layout.tsx'
import { useToast } from '../../../ui/components/toastContext.ts'
import { MuscleMap } from '../../../ui/muscle-map/MuscleMap.tsx'
import { DuelButton } from '../../../ui/share/DuelButton.tsx'
import { FunIcon } from '../../../ui/share/FunIcon.tsx'
import { readSummaryDuel } from '../../../ui/share/summaryDuel.ts'
import type { StorySheetProps } from '../../../ui/share/StorySheet.tsx'
import type { StoryInput } from '../../../ui/share/story.ts'
import { formatClock, useStats } from '../hooks.ts'
import { regionOrder, revealPlan, T, type RevealPlan } from './summaryReveal.ts'
import styles from './Summary.module.css'

interface SessionPR {
  exerciseId: string
  pr: PR
}

interface SummaryData {
  session: SessionRow
  sets: SetRow[]
  prs: SessionPR[]
}

/** Workout summary: what you did, what you broke (records), what you lit up. */
/** The story card's code could not load: its message names a module URL, never shown. */
class ChunkGone extends Error {
  constructor(cause: unknown) {
    super('story card chunk failed to load', { cause })
  }
}

export function Summary({ id, review = false }: { id: string; review?: boolean }) {
  const { plan } = useApp()
  const youthNow = plan?.modes.youth === true
  const stats = useStats()
  const data = useLiveQuery(async (): Promise<SummaryData | null> => {
    const session = await db.sessions.get(id)
    if (!session) return null
    // No estimated 1RM for under-18s (ADR-010), judged by the plan the session was trained on:
    // an age edit later must not add or remove records from an old review.
    const youth = (await db.plans.get(session.planId))?.modes.youth ?? youthNow
    const sets = (await db.sets.where('sessionId').equals(id).toArray()).filter(
      (s) => s.kind === 'work',
    )
    sets.sort((a, b) => a.doneAt - b.doneAt)
    // Recompute PRs against earlier sessions (derived, never stored: ADR-003).
    const prs: SessionPR[] = []
    for (const exId of [...new Set(sets.map((s) => s.exerciseId))]) {
      if (!hasExercise(exId)) continue
      // Earlier finished sessions only, matching how the logger detects PRs.
      const earlier = (await priorWorkSets(exId, id)).filter((p) => p.doneAt < session.startedAt)
      let best: PR | null = null
      for (const s of sets.filter((x) => x.exerciseId === exId)) {
        const pr = detectPR(s, exercise(exId).load, earlier, { noEstimate: youth })
        if (pr && (!best || pr.value - pr.previous >= best.value - best.previous)) best = pr
      }
      if (best) prs.push({ exerciseId: exId, pr: best })
    }
    return { session, sets, prs }
  }, [id, youthNow])

  const weekJustKept =
    !review &&
    stats !== undefined &&
    stats.streak.thisWeek.kept &&
    stats.streak.thisWeek.done === stats.streak.thisWeek.goal
  // The very first finished workout gets its own line ("Pehli date. Yaad rahegi."), here and on
  // its card, also when it is reviewed later from history.
  const firstDate = stats !== undefined && stats.done.at(-1)?.id === id
  // The screen greets by name; the story card, which leaves the device, never does (ADR-029).
  // Picked once the stats are in, so a first date never spends a workout_done line first.
  const moment =
    review || stats === undefined
      ? null
      : firstDate
        ? 'first_date'
        : weekJustKept
          ? 'streak_kept'
          : 'workout_done'
  const lines = useCopyLines(moment, { streak: stats?.streak.current }, moment ?? '')

  if (data === undefined) return null
  if (data === null)
    return (
      <Screen label="Workout not found">
        <Header
          title="Workout not found"
          onBack={() => {
            navigate('/progress')
          }}
        />
      </Screen>
    )
  // A route change can reuse this Summary for another session, and the live query keeps the old
  // session's result until the new one arrives: wait for it rather than show stale credits.
  if (data.session.id !== id) return null
  // Keyed: the reveal's timeline and state belong to one showing of one session.
  return (
    <Credits
      key={`${data.session.id}|${String(review)}`}
      data={data}
      review={review}
      line={lines?.text ?? null}
      cardLine={lines?.nameless ?? null}
      weekJustKept={weekJustKept}
      firstDate={firstDate}
    />
  )
}

interface Stat {
  label: string
  value: number
  show: (n: number) => string
  unit?: string
}

const grouped = (n: number) => Math.round(n).toLocaleString('en-IN')

const plain = (text: string): Said => ({ shown: text, spoken: text })

/**
 * A weight record of a dumbbell pair reads "kg/haath" (read "kg per hand"; src/core/perHand.ts),
 * as on the records wall and the strength curve: the logged weight is one of the two dumbbells.
 * The story card draws the shown strings.
 */
function prText(pr: PR, units: Units, hand: boolean): Said {
  if (pr.kind === 'time') return plain(`${String(pr.value)} s`)
  if (pr.kind === 'reps' || pr.kind === 'reps_at_weight') return plain(`${String(pr.value)} reps`)
  const w = withHand(formatWeight(pr.value, units), hand)
  const tag = pr.kind === 'e1rm' ? ' e1RM' : ''
  return { shown: w.shown + tag, spoken: w.spoken + tag }
}

function before(pr: PR, units: Units, hand: boolean): Said | null {
  if (!(pr.previous > 0)) return null
  if (pr.kind === 'time') return plain(`pehle ${String(pr.previous)} s`)
  if (pr.kind === 'reps' || pr.kind === 'reps_at_weight')
    return plain(`pehle ${String(pr.previous)}`)
  const w = withHand(formatWeight(pr.previous, units), hand)
  return { shown: `pehle ${w.shown}`, spoken: `pehle ${w.spoken}` }
}

const longDate = (at: number) =>
  new Date(at).toLocaleDateString('en-IN', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  })

/** Inline delay for one staged element (a CSS custom property, set through the CSSOM). */
const at = (ms: number | undefined): CSSProperties =>
  ({ '--d': `${String(ms ?? 0)}ms` }) as CSSProperties

const cx = (...names: (string | false | undefined)[]) => names.filter(Boolean).join(' ')

/** Long enough for a slow tap's finger to lift; a deliberate second tap comes later. */
const SKIP_TAP_GUARD_MS = 600

/**
 * The summary as the end credits of the date (ADR-029). Everything is in the page from the first
 * frame (screen readers and keyboards get the final state); the staged reveal is decoration, a
 * tap or key skips it, and reduced motion never plays it.
 */
function Credits({
  data,
  review,
  line,
  cardLine,
  weekJustKept,
  firstDate,
}: {
  data: SummaryData
  review: boolean
  line: string | null
  /** `line` with no name in it, for the story card. */
  cardLine: string | null
  weekJustKept: boolean
  /** The person's first finished workout ever. */
  firstDate: boolean
}) {
  const { plan, settings } = useApp()
  const reduced = useReducedMotion()
  const toast = useToast()
  const pickLine = useCopyPicker()
  const { session, sets, prs } = data
  const units = settings.units
  // Purana Tu vs Naya Tu (ADR-035): a lift of today's that beat itself from 6+ months ago.
  const youthNow = plan?.modes.youth === true
  const duel = useLiveQuery(() => readSummaryDuel(session.id, youthNow), [session.id, youthNow])

  const duration = (session.endedAt ?? session.startedAt) - session.startedAt
  const volume = sets.reduce((sum, s) => sum + (s.kg ?? 0) * (s.reps ?? 0), 0)
  const reps = sets.reduce((sum, s) => sum + (s.reps ?? 0), 0)
  const holds = sets.reduce((sum, s) => sum + (s.sec ?? 0), 0)
  const load = regionSets(sets)
  const perSession = (r: RegionId) =>
    Math.max(1, (plan?.targets[r] ?? 4) / Math.max(1, plan?.daysPerWeek ?? 3))
  const heat: Partial<Record<RegionId, number>> = {}
  for (const [r, v] of Object.entries(load) as [RegionId, number][]) heat[r] = v / perSession(r)
  const equivalent = funEquivalent({ kg: volume, reps, sec: holds }, { seed: session.id, units })
  const unit = units === 'metric' ? 'kg' : 'lb'
  const third: Stat =
    volume > 0
      ? { label: 'Volume', value: toDisplayWeight(volume, units), show: grouped, unit }
      : reps > 0
        ? { label: 'Reps', value: reps, show: grouped }
        : holds > 0
          ? { label: 'Hold', value: holds * 1000, show: formatClock }
          : { label: 'Volume', value: 0, show: () => '—' }
  const statList: Stat[] = [
    { label: 'Time', value: duration, show: formatClock },
    { label: 'Sets', value: sets.length, show: (n) => String(Math.round(n)) },
    third,
  ]

  // The timeline is fixed when the screen appears: a live update mid-reveal never restarts it.
  const [timeline] = useState<RevealPlan>(() => revealPlan(regionOrder(sets, heat), prs.length))
  const [playing, setPlaying] = useState(!review)
  const animating = playing && !reduced
  const root = useRef<HTMLDivElement>(null)
  const buzzed = useRef(false)

  // Reduced motion keeps haptics (RESEARCH §5): the records still buzz once, on arrival.
  useEffect(() => {
    if (review || !reduced || buzzed.current || prs.length === 0) return
    buzzed.current = true
    haptic('pr')
  }, [review, reduced, prs.length])

  useEffect(() => {
    if (!animating) return
    const buzz = () => {
      if (buzzed.current || prs.length === 0) return
      buzzed.current = true
      haptic('pr')
    }
    // Skipping lands every record at once, so it buzzes then if it hasn't yet.
    const skip = () => {
      buzz()
      setPlaying(false)
    }
    // A touch's click is aimed when the finger lifts, after this pointerdown has already shown
    // the buttons: without this, a tap meant to skip could press one it never saw. The tap's own
    // click is swallowed (keyboard clicks, detail 0, never are). Local rather than the app-wide
    // ghost guard, whose import would reshuffle the shared chunks of the first download.
    const skipByTap = () => {
      const swallow = (e: MouseEvent) => {
        if (e.detail === 0) return
        e.preventDefault()
        e.stopImmediatePropagation()
        window.removeEventListener('click', swallow, true)
      }
      window.addEventListener('click', swallow, true)
      setTimeout(() => {
        window.removeEventListener('click', swallow, true)
      }, SKIP_TAP_GUARD_MS)
      skip()
    }
    const onFocus = (e: FocusEvent) => {
      // A control reached by keyboard while still hidden: show everything. (The screen's own
      // heading is focused on arrival; that is not a reason to skip.)
      if (e.target instanceof Element && e.target.closest('button, a[href]')) skip()
    }
    const timers = [
      setTimeout(() => {
        setPlaying(false)
      }, timeline.end),
    ]
    if (timeline.impact !== null) timers.push(setTimeout(buzz, timeline.impact))
    const el = root.current
    // The credits roll: while the person is hands-off, each stage that lands below the fold is
    // scrolled into view (any touch, key or wheel ends the reveal, and with it the roll).
    for (const stage of el?.querySelectorAll<HTMLElement>('[data-roll]') ?? [])
      timers.push(
        setTimeout(() => {
          if (stage.getBoundingClientRect().bottom > window.innerHeight - 8)
            stage.scrollIntoView({ behavior: 'smooth', block: 'end' })
        }, Number(stage.dataset.roll)),
      )
    const opts = { capture: true, passive: true } as const
    window.addEventListener('pointerdown', skipByTap, opts)
    window.addEventListener('keydown', skip, opts)
    window.addEventListener('wheel', skip, opts)
    el?.addEventListener('focusin', onFocus)
    return () => {
      for (const t of timers) clearTimeout(t)
      window.removeEventListener('pointerdown', skipByTap, opts)
      window.removeEventListener('keydown', skip, opts)
      window.removeEventListener('wheel', skip, opts)
      el?.removeEventListener('focusin', onFocus)
    }
  }, [animating, timeline, prs.length])

  // ---------- the story card (loaded on tap) ----------
  const [story, setStory] = useState<{
    Sheet: ComponentType<StorySheetProps>
    input: StoryInput
  } | null>(null)
  const [opening, setOpening] = useState(false)
  const title = DAY_NAMES[session.kind]
  const kicker = weekJustKept ? 'Hafte ka vaada poora' : 'Date poori hui'
  const prRows = prs.map(({ exerciseId, pr }) => {
    const e = exercise(exerciseId)
    const hand = perHand(e)
    return {
      exerciseId,
      name: e.name,
      value: prText(pr, units, hand),
      before: before(pr, units, hand),
    }
  })

  async function openStory() {
    if (opening) return
    setOpening(true)
    try {
      const [mod, love] = await Promise.all([
        import('../../../ui/share/StorySheet.tsx').catch((err: unknown) => {
          throw new ChunkGone(err)
        }),
        // Never the nickname on a card meant for a public story.
        cardLine ?? pickLine(firstDate ? 'first_date' : 'workout_done', { name: '' }),
      ])
      setStory({
        Sheet: mod.StorySheet,
        input: {
          kicker,
          title,
          date: longDate(session.startedAt),
          stats: statList.map((s) => ({
            label: s.label,
            value: s.show(s.value),
            ...(s.unit ? { unit: s.unit } : {}),
          })),
          prs: prRows.map((p) => ({ name: p.name, value: p.value.shown })),
          equivalent: equivalent
            ? { icon: equivalent.icon, text: equivalent.text, note: equivalent.note }
            : null,
          love,
          heat,
        },
      })
    } catch (err) {
      if (err instanceof ChunkGone) toast(await cardGone('Story card'), 'plain')
      else toast(`Story card nahi khula (${reasonOf(err)}). Dobara try karo.`, 'plain')
    } finally {
      setOpening(false)
    }
  }

  const describe = (input: StoryInput) =>
    `Story card: ${input.title}, ${input.date}. ${input.stats
      .map((s) => `${s.label} ${s.value}${s.unit ? ` ${s.unit}` : ''}`)
      .join(', ')}.${
      input.prs.length > 0
        ? ` ${String(input.prs.length)} naye ${input.prs.length === 1 ? 'record' : 'records'}.`
        : ''
    }`

  const StorySheet = story?.Sheet

  return (
    <Screen label="Workout summary">
      <div
        ref={root}
        className={cx(styles.credits, animating && styles.playing)}
        data-reveal={animating ? 'playing' : 'done'}
      >
        {review ? (
          <>
            <Header
              title={title}
              onBack={() => {
                window.history.back()
              }}
            />
            <Kicker>
              {new Date(session.startedAt).toLocaleString('en-IN', {
                weekday: 'short',
                day: 'numeric',
                month: 'short',
                hour: 'numeric',
                minute: '2-digit',
              })}
            </Kicker>
          </>
        ) : (
          <div className={styles.hero}>
            <div className={cx(styles.heroGlow, styles.stage)} aria-hidden="true" />
            <p className={cx(styles.kicker, styles.stage)} style={at(timeline.kicker)}>
              {kicker}
            </p>
            <h1 className={cx(styles.title, styles.stage)} style={at(timeline.title)}>
              {title}
            </h1>
            <p className={cx(styles.date, styles.stage)} style={at(timeline.title + 120)}>
              {longDate(session.startedAt)}
            </p>
          </div>
        )}

        <dl className={styles.stats}>
          {statList.map((s, i) => (
            <div key={s.label} className={styles.stage} style={at(timeline.stats[i])}>
              <dt>
                {s.label}
                {s.unit ? <span className={styles.unit}> · {s.unit}</span> : null}
              </dt>
              <dd className="num">
                <Count
                  value={s.value}
                  show={s.show}
                  delay={timeline.stats[i] ?? 0}
                  playing={animating}
                />
              </dd>
            </div>
          ))}
        </dl>

        {equivalent ? (
          <div className={cx(styles.equivalent, styles.stage)} style={at(timeline.equivalent)}>
            <span className={styles.eqIcon}>
              <FunIcon id={equivalent.icon} />
            </span>
            <p>
              <span className={styles.eqText}>{equivalent.text}</span>
              {equivalent.note ? <span className={styles.eqNote}>{equivalent.note}</span> : null}
            </p>
          </div>
        ) : null}

        <Card
          className={cx(styles.mapCard, styles.stage)}
          style={at(timeline.map)}
          data-roll={timeline.map}
        >
          <Kicker>Aaj kya jala</Kicker>
          <MuscleMap
            heat={heat}
            size="md"
            label="Muscles trained in this workout"
            glow
            revealDelays={animating ? timeline.regions : undefined}
          />
        </Card>

        {prRows.length > 0 ? (
          <Card
            className={cx(styles.prs, styles.stage)}
            style={at((timeline.stamps[0] ?? 0) - T.stampImpact)}
            data-roll={(timeline.stamps[0] ?? 0) - T.stampImpact}
          >
            <Kicker>Naye records</Kicker>
            <ul className={styles.prList}>
              {prRows.map((p, i) => (
                <li key={p.exerciseId}>
                  <span className={styles.prWhat}>
                    <span className={styles.prName}>{p.name}</span>
                    <span className={`${styles.prValue} num`}>
                      <Spoken {...p.value} />
                      {p.before ? (
                        <span className={styles.prBefore}>
                          {' · '}
                          <Spoken {...p.before} />
                        </span>
                      ) : null}
                    </span>
                  </span>
                  <span className={styles.stamp} style={at(timeline.stamps[i])} aria-hidden="true">
                    Naya record
                  </span>
                </li>
              ))}
            </ul>
          </Card>
        ) : null}

        {!review && plan?.volumeRaised?.by === session.id ? (
          <Card className={styles.stage} style={at(timeline.love)}>
            <Kicker>Naya block, zyada pyaar</Kicker>
            <p>
              You recovered well from that block, so your plan now has {plan.volumeRaised.sets} more
              working {plan.volumeRaised.sets === 1 ? 'set' : 'sets'} a week. They are already in
              your plan; see “Why this plan” for the details.
            </p>
          </Card>
        ) : null}

        {!review && (line !== null || animating) ? (
          <p
            className={cx(styles.love, styles.stage)}
            style={at(timeline.love)}
            data-roll={timeline.love}
          >
            <span className={styles.loveMark} aria-hidden="true">
              <Icon name="heart" size={20} />
            </span>
            <span>{line}</span>
          </p>
        ) : null}

        <div
          className={cx(styles.actions, styles.stage)}
          style={at(timeline.cta)}
          data-roll={timeline.cta}
        >
          <Button
            size={review ? 'lg' : 'hero'}
            variant={review ? 'secondary' : 'primary'}
            block
            aria-busy={opening}
            onClick={() => {
              void openStory()
            }}
          >
            <Icon name="upload" />
            Story share karo
          </Button>
          {!review ? (
            <Button
              variant="secondary"
              size="lg"
              block
              onClick={() => {
                navigate('/', { replace: true })
              }}
            >
              Shukriya. Ghar chalo.
            </Button>
          ) : null}
        </div>

        {duel && hasExercise(duel.exerciseId) ? (
          <Card className={styles.stage} style={at(timeline.cta)}>
            <Kicker>Purana Tu vs Naya Tu</Kicker>
            <div className={styles.actions}>
              <p>
                {exercise(duel.exerciseId).name}:{' '}
                <span className={`${styles.prValue} num`}>+{duel.duel.gain}%</span>{' '}
                {GAIN_WORD[duel.duel.metric]} than {shortDate(duel.duel.then.at)} wala tu
              </p>
              <DuelButton
                exerciseId={duel.exerciseId}
                duel={duel.duel}
                units={units}
                variant="gold"
              >
                Duel card banao
              </DuelButton>
            </div>
          </Card>
        ) : null}

        <Card>
          <Kicker>Exercises</Kicker>
          <ul className={styles.exList}>
            {/* One row per exercise actually trained, in session order: an exercise swapped out
                mid-session keeps its own sets under its own name. */}
            {session.items
              .flatMap((item) => {
                const inSlot = sets.filter((s) => s.slotId === item.slotId)
                const ids = [...new Set(inSlot.map((s) => s.exerciseId))]
                return ids.map((exerciseId) => ({
                  key: `${item.slotId}|${exerciseId}`,
                  exerciseId,
                  done: inSlot.filter((s) => s.exerciseId === exerciseId),
                }))
              })
              .map(({ key, exerciseId, done }) => {
                if (!hasExercise(exerciseId)) return null
                const e = exercise(exerciseId)
                return (
                  <li key={key}>
                    <span className={styles.exName}>{e.name}</span>
                    <span className={`${styles.exSets} num`}>
                      {done
                        .map((s) =>
                          e.load === 'time'
                            ? `${String(s.sec ?? 0)}s`
                            : e.load === 'reps'
                              ? String(s.reps ?? 0)
                              : `${String(toDisplayWeight(s.kg ?? 0, units))}×${String(s.reps ?? 0)}`,
                        )
                        .join('  ')}
                    </span>
                  </li>
                )
              })}
          </ul>
        </Card>
      </div>
      {story && StorySheet ? (
        <StorySheet
          input={story.input}
          at={session.startedAt}
          description={describe(story.input)}
          onClose={() => {
            setStory(null)
          }}
        />
      ) : null}
    </Screen>
  )
}

/**
 * A number counting up once (rAF, ease-out). The final value is in the page throughout, for
 * screen readers and layout; the moving copy on top is decorative (RESEARCH §5, number roll-ups).
 */
function Count({
  value,
  show,
  delay,
  playing,
}: {
  value: number
  show: (n: number) => string
  delay: number
  playing: boolean
}) {
  const [shown, setShown] = useState<number | null>(0)
  useEffect(() => {
    if (!playing) return
    let frame = 0
    let start: number | null = null
    const tick = (now: number) => {
      start ??= now
      const t = (now - start - delay) / T.count
      if (t >= 1) {
        setShown(null)
        return
      }
      setShown(t <= 0 ? 0 : value * (1 - (1 - t) ** 3))
      frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => {
      cancelAnimationFrame(frame)
    }
  }, [playing, value, delay])
  const counting = playing && shown !== null
  return (
    <>
      <span className={counting ? styles.pending : undefined}>{show(value)}</span>
      {counting ? (
        <span className={styles.ticker} aria-hidden="true">
          {show(shown)}
        </span>
      ) : null}
    </>
  )
}
