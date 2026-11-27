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
}

function Figure({ view, offset, heat, pulse, pulseKey, onRegionClick, seen }: FigureProps) {
  const shapes = SHAPES[view]
  return (
    <g transform={offset ? `translate(${offset} 0)` : undefined} className={styles.figure}>
      <path className={styles.body} d={BODY} />
      <path className={styles.body} d={BODY} transform={MIRROR} />
      <path className={styles.body} d={ARM} />
      <path className={styles.body} d={ARM} transform={MIRROR} />
      {shapes.map(({ region, d }) => {
        const step = stepOf(heat, region)
        const muscle = cx(styles.muscle, STEP_CLASS[step])
        const paths = (
          <>
            {onRegionClick && SMALL.has(region) && (
              <>
                <path className={styles.hit} d={d} />
                <path className={styles.hit} d={d} transform={MIRROR} />
              </>
            )}
            <path className={muscle} d={d} data-region={region} data-step={step} />
            <path
              className={muscle}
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

export function MuscleMap({
  heat,
  view = 'both',
  size = 'md',
  highlight = [],
  onRegionClick,
  label,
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
          />
        ))}
      </svg>
      <p id={descId} className={styles.srOnly}>
        {summarise(heat, [...visible])}
      </p>
    </div>
  )
}
