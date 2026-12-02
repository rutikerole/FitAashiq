import { useId, type KeyboardEvent } from 'react'
import { region as regionInfo } from '../../core/data/regions.ts'
import type { RegionId } from '../../core/types.ts'
import { HEAT_WORDS, heatStep, type HeatStep } from './heat.ts'
import { ARM, BACK, BODY, FRONT, type MuscleShape } from './paths.ts'
import styles from './MuscleMap.module.css'

// Public API re-export; the helpers live in heat.ts so Fast Refresh still works for this file.
// eslint-disable-next-line react-refresh/only-export-components
export { HEAT_WORDS, heatStep, type HeatStep } from './heat.ts'

export interface MuscleMapProps {
  /** Intensity per region: weekly load ÷ weekly target (0 = untouched, ≥1 = full). Missing = 0. */
  heat: Partial<Record<RegionId, number>>
  /** Default 'both' (front and back side by side). */
  view?: 'front' | 'back' | 'both'
  /** sm ≈ 56px tall mini-map for cards; md ≈ 220px; lg fills the width (max ~420px tall). */
  size?: 'sm' | 'md' | 'lg'
  /** Regions to pulse briefly (e.g. just trained). */
  highlight?: readonly RegionId[]
  /** When given, regions become keyboard-focusable buttons. */
  onRegionClick?: (region: RegionId) => void
  /** Accessible name, e.g. "Muscles trained this week". */
  label: string
  /**
   * Staged reveal: milliseconds after mount at which each listed trained region lights up, with
   * a brief glow. Unlisted regions show at once. Under reduced motion the CSS shows the final map.
   */
  revealDelays?: Partial<Record<RegionId, number>>
  /** A soft decorative glow over trained regions (a blurred copy, faded in with the reveal). */
  glow?: boolean
}

const VIEW_W = 200
const VIEW_H = 440
const GAP = 16
/** Mirrors a left-half path onto the right half (x → 200 − x). */
const MIRROR = `matrix(-1 0 0 1 ${VIEW_W} 0)`
/** Small regions get an enlarged invisible hit stroke when interactive. */
const SMALL: ReadonlySet<RegionId> = new Set([
  'chest_upper',
  'chest_mid',
  'chest_lower',
  'delt_front',
  'delt_side',
  'delt_rear',
  'traps',
  'biceps',
  'brachialis',
  'forearms',
  'triceps_long',
  'triceps_short',
  'obliques',
  'adductors',
  'glute_med',
  'calves',
])

const STEP_CLASS: readonly string[] = [
  styles.s0 ?? '',
  styles.s1 ?? '',
  styles.s2 ?? '',
  styles.s3 ?? '',
  styles.s4 ?? '',
  styles.s5 ?? '',
]
const SIZE_CLASS = { sm: styles.sm, md: styles.md, lg: styles.lg } as const

const cx = (...names: (string | false | undefined)[]): string => names.filter(Boolean).join(' ')

type ViewName = 'front' | 'back'
const SHAPES: Record<ViewName, readonly MuscleShape[]> = { front: FRONT, back: BACK }

function stepOf(heat: MuscleMapProps['heat'], id: RegionId): HeatStep {
  return heatStep(heat[id] ?? 0)
}

/** Plain-language summary: trained regions (hottest first) with their heat word. */
function summarise(heat: MuscleMapProps['heat'], regions: readonly RegionId[]): string {
  const trained = regions
    .map((id) => ({ id, ratio: heat[id] ?? 0 }))
    .filter((r) => heatStep(r.ratio) > 0)
    .sort((a, b) => b.ratio - a.ratio)
  if (trained.length === 0) return 'Nothing trained yet. All muscles untouched.'
  const list = trained
    .map((r) => `${regionInfo(r.id).label}: ${HEAT_WORDS[heatStep(r.ratio)] ?? ''}`)
    .join(', ')
  return trained.length < regions.length ? `${list}. Others untouched.` : `${list}.`
}

interface FigureProps {
  view: ViewName
  offset: number
  heat: MuscleMapProps['heat']
  pulse: ReadonlySet<RegionId>
  pulseKey: string
  onRegionClick: ((region: RegionId) => void) | undefined
  /** Regions already reachable by keyboard in an earlier view (no second tab stop). */
  seen: ReadonlySet<RegionId>
  reveal: MuscleMapProps['revealDelays']
}

/** A region's reveal delay, when it is trained and listed. */
const delayOf = (reveal: MuscleMapProps['revealDelays'], id: RegionId, step: HeatStep) =>
  step > 0 ? reveal?.[id] : undefined

function Figure({ view, offset, heat, pulse, pulseKey, onRegionClick, seen, reveal }: FigureProps) {
  const shapes = SHAPES[view]
  return (
    <g transform={offset ? `translate(${offset} 0)` : undefined} className={styles.figure}>
      <path className={styles.body} d={BODY} />
      <path className={styles.body} d={BODY} transform={MIRROR} />
      <path className={styles.body} d={ARM} />
      <path className={styles.body} d={ARM} transform={MIRROR} />
      {shapes.map(({ region, d }) => {
        const step = stepOf(heat, region)
        const delay = delayOf(reveal, region, step)
        const muscle = cx(styles.muscle, STEP_CLASS[step], delay !== undefined && styles.lit)
        const lit = delay === undefined ? undefined : { animationDelay: `${String(delay)}ms` }
        const paths = (
          <>
            {onRegionClick && SMALL.has(region) && (
              <>
                <path className={styles.hit} d={d} />
                <path className={styles.hit} d={d} transform={MIRROR} />
              </>
            )}
            {lit && (
              <>
                <path className={cx(styles.muscle, styles.s0)} d={d} />
                <path className={cx(styles.muscle, styles.s0)} d={d} transform={MIRROR} />
              </>
            )}
            <path className={muscle} style={lit} d={d} data-region={region} data-step={step} />
            <path
              className={muscle}
              style={lit}
              d={d}
              transform={MIRROR}
              data-region={region}
              data-step={step}
            />
          </>
        )
        if (!onRegionClick) return <g key={region}>{paths}</g>
        const duplicate = seen.has(region)
        const activate = () => {
          onRegionClick(region)
        }
        const onKeyDown = (e: KeyboardEvent<SVGGElement>) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault()
            activate()
          }
        }
        return (
          <g
            key={region}
            role="button"
            className={styles.region}
            tabIndex={duplicate ? -1 : 0}
            aria-hidden={duplicate ? true : undefined}
            aria-label={`${regionInfo(region).label}: ${HEAT_WORDS[step] ?? ''}`}
            onClick={activate}
            onKeyDown={onKeyDown}
          >
            {paths}
          </g>
        )
      })}
      {reveal && (
        <g className={styles.pulses} aria-hidden="true">
          {shapes.map(({ region, d }) => {
            const delay = delayOf(reveal, region, stepOf(heat, region))
            if (delay === undefined) return null
            const style = { animationDelay: `${String(delay)}ms` }
            return (
              <g key={region}>
                <path className={styles.flash} style={style} d={d} data-flash={region} />
                <path className={styles.flash} style={style} d={d} transform={MIRROR} />
              </g>
            )
          })}
        </g>
      )}
      <g key={pulseKey} className={styles.pulses} aria-hidden="true">
        {shapes
          .filter((s) => pulse.has(s.region))
          .map(({ region, d }) => (
            <g key={region}>
              <path className={styles.pulse} d={d} data-pulse={region} />
              <path className={styles.pulse} d={d} transform={MIRROR} data-pulse={region} />
            </g>
          ))}
      </g>
    </g>
  )
}

const firstDelay = (delays: Partial<Record<RegionId, number>>): number | undefined => {
  const all = Object.values(delays)
  return all.length > 0 ? Math.min(...all) : undefined
}

/** Trained regions only, blurred by CSS: the glow layer (decorative, never interactive). */
function Glow({
  views,
  heat,
  first,
}: {
  views: readonly ViewName[]
  heat: MuscleMapProps['heat']
  first: number | undefined
}) {
  const width = views.length * VIEW_W + (views.length - 1) * GAP
  return (
    <svg
      className={cx(styles.glow, first !== undefined && styles.rising)}
      style={first === undefined ? undefined : { animationDelay: `${String(first)}ms` }}
      viewBox={`0 0 ${String(width)} ${String(VIEW_H)}`}
      aria-hidden="true"
      data-glow=""
    >
      {views.map((v, i) => (
        <g key={v} transform={i ? `translate(${String(i * (VIEW_W + GAP))} 0)` : undefined}>
          {SHAPES[v].map(({ region, d }) => {
            const step = stepOf(heat, region)
            if (step < 2) return null
            const fill = STEP_CLASS[step]
            return (
              <g key={region} className={fill}>
                <path d={d} />
                <path d={d} transform={MIRROR} />
              </g>
            )
          })}
        </g>
      ))}
    </svg>
  )
}

export function MuscleMap({
  heat,
  view = 'both',
  size = 'md',
  highlight = [],
  onRegionClick,
  label,
  revealDelays,
  glow = false,
}: MuscleMapProps) {
  const id = useId()
  const titleId = `${id}-title`
  const descId = `${id}-desc`
  const views: readonly ViewName[] = view === 'both' ? ['front', 'back'] : [view]
  const visible = new Set<RegionId>()
  for (const v of views) for (const s of SHAPES[v]) visible.add(s.region)
  const pulse = new Set(highlight)
  const pulseKey = highlight.join(',')
  const width = views.length * VIEW_W + (views.length - 1) * GAP

  const seenBefore: ReadonlySet<RegionId>[] = []
  const acc = new Set<RegionId>()
  for (const v of views) {
    seenBefore.push(new Set(acc))
    for (const s of SHAPES[v]) acc.add(s.region)
  }

  return (
    <div className={cx(styles.root, SIZE_CLASS[size])}>
      {glow && (
        <Glow
          views={views}
          heat={heat}
          first={revealDelays ? firstDelay(revealDelays) : undefined}
        />
      )}
      <svg
        className={styles.svg}
        viewBox={`0 0 ${width} ${VIEW_H}`}
        role={onRegionClick ? 'group' : 'img'}
        aria-labelledby={titleId}
        aria-describedby={descId}
        data-view={view}
      >
        <title id={titleId}>{label}</title>
        {views.map((v, i) => (
          <Figure
            key={v}
            view={v}
            offset={i * (VIEW_W + GAP)}
            heat={heat}
            pulse={pulse}
            pulseKey={pulseKey}
            onRegionClick={onRegionClick}
            seen={seenBefore[i] ?? new Set()}
            reveal={revealDelays}
          />
        ))}
      </svg>
      <p id={descId} className={styles.srOnly}>
        {summarise(heat, [...visible])}
      </p>
    </div>
  )
}
