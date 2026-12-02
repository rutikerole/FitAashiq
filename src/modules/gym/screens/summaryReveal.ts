// The Summary's "end credits" (ADR-029): one pure timeline, in ms after the screen appears.
// Title → stats count up → the fun line → the body lights up region by region, in the order the
// work was done → records stamp in → the love line and the buttons. About 3–4 s; a tap skips it.
import { exercise, hasExercise } from '../../../core/engine/candidates.ts'
import type { RegionId } from '../../../core/types.ts'

export const T = {
  kicker: 0,
  title: 160,
  /** First stat tile; the others follow STAT_STAGGER apart. */
  stats: 520,
  statStagger: 90,
  /** Each number counts up for this long. */
  count: 900,
  equivalent: 1250,
  map: 1400,
  /** First region lights here; the rest are spread over at most REGION_SPAN. */
  regions: 1550,
  regionSpan: 700,
  regionStepMax: 150,
  /** After the last region, before the first stamp. */
  afterMap: 300,
  stampStagger: 200,
  /** Stamps after this many land together with the last one (a long list never drags). */
  stampsAnimated: 3,
  /** When the stamp hits the page (its keyframes' 60%). */
  stampImpact: 270,
  afterStamps: 300,
  cta: 220,
  /** The last entrance finishes, then the screen is interactive everywhere. */
  settle: 400,
  /** The map glow's fade-in (MuscleMap.module.css .rising): the reveal never ends before it. */
  glowFade: 900,
} as const

export interface RevealPlan {
  kicker: number
  title: number
  stats: number[]
  equivalent: number
  map: number
  regions: Partial<Record<RegionId, number>>
  stamps: number[]
  /** When to buzz for the records (the first stamp's impact), or null with none. */
  impact: number | null
  love: number
  cta: number
  end: number
}

/** The timeline for these regions (already in lighting order) and this many records. */
export function revealPlan(order: readonly RegionId[], prs: number): RevealPlan {
  const n = order.length
  const step = n > 1 ? Math.min(T.regionStepMax, T.regionSpan / (n - 1)) : 0
  const regions: Partial<Record<RegionId, number>> = {}
  order.forEach((r, i) => {
    regions[r] = Math.round(T.regions + i * step)
  })
  const mapEnd = n > 0 ? T.regions + (n - 1) * step : T.map
  const firstStamp = Math.round(mapEnd + T.afterMap)
  const stamps = Array.from(
    { length: prs },
    (_, i) => firstStamp + Math.min(i, T.stampsAnimated - 1) * T.stampStagger,
  )
  const lastStamp = stamps[stamps.length - 1]
  const love = lastStamp === undefined ? firstStamp : lastStamp + T.afterStamps
  const cta = love + T.cta
  return {
    kicker: T.kicker,
    title: T.title,
    stats: [0, 1, 2].map((i) => T.stats + i * T.statStagger),
    equivalent: T.equivalent,
    map: T.map,
    regions,
    stamps,
    impact: stamps.length > 0 ? firstStamp + T.stampImpact : null,
    love,
    cta,
    end: Math.max(cta + T.settle, (n > 0 ? T.regions : T.map) + T.glowFade + 50),
  }
}

export interface TimedSet {
  exerciseId: string
  doneAt: number
}

/**
 * Trained regions in the order the session first worked them (its first set's time), so the
 * body lights up the way the date went. Ties: more heat first. Regions at zero heat are left out.
 */
export function regionOrder(
  sets: readonly TimedSet[],
  heat: Partial<Record<RegionId, number>>,
): RegionId[] {
  const first = new Map<RegionId, number>()
  for (const s of [...sets].sort((a, b) => a.doneAt - b.doneAt)) {
    if (!hasExercise(s.exerciseId)) continue
    for (const r of Object.keys(exercise(s.exerciseId).targets) as RegionId[])
      if (!first.has(r)) first.set(r, s.doneAt)
  }
  return [...first.entries()]
    .filter(([r]) => (heat[r] ?? 0) > 0)
    .sort(([ra, ta], [rb, tb]) => ta - tb || (heat[rb] ?? 0) - (heat[ra] ?? 0))
    .map(([r]) => r)
}
