// Supersets for short sessions (ADR-025, RESEARCH §A.7 and §13.8): two non-competing exercises
// done back to back, then one rest. Pure and deterministic; the generator and the logger share it.
import type {
  EquipmentBase,
  EquipmentId,
  ExerciseDef,
  ExerciseType,
  RegionId,
  SlotRole,
} from '../types.ts'
import type { EngineContext } from './context.ts'

/** Muscles that work together. Two exercises from the same zone compete and are never paired. */
type Zone = 'push' | 'pull' | 'delts' | 'legs' | 'calves' | 'core'

const ZONE: Record<RegionId, Zone> = {
  chest_upper: 'push',
  chest_mid: 'push',
  chest_lower: 'push',
  delt_front: 'push',
  triceps_long: 'push',
  triceps_short: 'push',
  lats: 'pull',
  upper_back: 'pull',
  traps: 'pull',
  delt_rear: 'pull',
  biceps: 'pull',
  brachialis: 'pull',
  forearms: 'pull',
  delt_side: 'delts',
  quads: 'legs',
  hamstrings_hip: 'legs',
  hamstrings_knee: 'legs',
  glute_max: 'legs',
  glute_med: 'legs',
  adductors: 'legs',
  // Back extensions load the same posterior chain as hinges and leg curls.
  lower_back: 'legs',
  calves: 'calves',
  abs: 'core',
  obliques: 'core',
}

/** Partners that suit each other best: antagonists first (Robbins 2010, RESEARCH §A.7). */
const PREFERRED: Partial<Record<Zone, Zone>> = { push: 'pull', pull: 'push' }

/** Sessions this short or shorter use supersets. */
export const SUPERSET_MAX_MINUTES = 45

export interface PairableSlot {
  region: RegionId
  role: SlotRole
  type: ExerciseType
  /** Needs weights (dumbbells, a bar, a stack). Defaults to "loaded unless bodyweight/timed". */
  loaded?: boolean
}

const WEIGHTS: ReadonlySet<EquipmentId> = new Set([
  'barbell',
  'dumbbell',
  'kettlebell',
  'cable',
  'machine',
])

/** A farmer carry is timed but needs dumbbells: what matters at home is the kit, not the type. */
export function needsWeights(e: Pick<ExerciseDef, 'equipment'>): boolean {
  return e.equipment.some((q) => WEIGHTS.has(q))
}

/**
 * Supersets are a time tool, so they are only used when time is short. They are off for
 * pregnancy and 65+ (keep the heart rate and the walking between stations calm) and never
 * include a heavy main lift, which keeps its full rest.
 */
export function supersetsAllowed(ctx: Pick<EngineContext, 'minutes' | 'modes'>): boolean {
  return ctx.minutes <= SUPERSET_MAX_MINUTES && !ctx.modes.pregnancy && !ctx.modes.senior
}

export function pairable(s: PairableSlot): boolean {
  return s.role !== 'main' && s.type !== 'heavy'
}

const UNLOADED: ReadonlySet<ExerciseType> = new Set(['bodyweight', 'timed'])

/**
 * Whether a pair can actually be run back to back with this kit.
 * - Gym: two loaded compounds would each need their own station (a barbell bench and a
 *   bent-over row, a pulldown and a hip thrust), held at once on a busy floor. At least one half
 *   is quick to set up: isolation, bodyweight or timed.
 * - Home: most people own one set of (adjustable) dumbbells, so two loaded halves would mean
 *   re-plating every round. At least one half is unloaded: bodyweight or timed.
 */
export function practical(a: PairableSlot, b: PairableSlot, base: EquipmentBase = 'gym'): boolean {
  const unloaded = (s: PairableSlot) => (s.loaded === undefined ? UNLOADED.has(s.type) : !s.loaded)
  if (base === 'home') return unloaded(a) || unloaded(b)
  return a.type !== 'compound' || b.type !== 'compound'
}

export function competes(a: RegionId, b: RegionId): boolean {
  return ZONE[a] === ZONE[b]
}

/**
 * Greedy, order-preserving pairing. Each slot, in session order, takes the first later free
 * slot from its preferred zone, or else the first later free slot that does not compete.
 * Returns index pairs [first, second] into `slots`.
 */
export function pairUp(
  slots: readonly PairableSlot[],
  base: EquipmentBase = 'gym',
): [number, number][] {
  const taken = new Set<number>()
  const pairs: [number, number][] = []
  slots.forEach((a, i) => {
    if (taken.has(i) || !pairable(a)) return
    const free = slots
      .map((b, j) => ({ b, j }))
      .filter(
        ({ b, j }) =>
          j > i &&
          !taken.has(j) &&
          pairable(b) &&
          !competes(a.region, b.region) &&
          practical(a, b, base),
      )
    const want = PREFERRED[ZONE[a.region]]
    const partner = free.find(({ b }) => ZONE[b.region] === want) ?? free[0]
    if (!partner) return
    taken.add(i)
    taken.add(partner.j)
    pairs.push([i, partner.j])
  })
  return pairs
}

/** Labels for the pairs in a session: A, B, C… */
export function pairLabel(n: number): string {
  return String.fromCharCode(65 + n)
}

export interface FlowItem {
  slotId: string
  superset?: string
  restSec: number
  /** Work sets done, including the one just logged. */
  done: number
  planned: number
}

/**
 * What happens after a set (ADR-025): in a superset, go straight to the partner while it is
 * behind; once both have done the round, rest the longer of the two rests, then start the next
 * round on whichever is behind. Outside a superset, or once the partner is finished, rest as
 * prescribed. `next` is the slot to focus, or null to carry on in session order.
 */
export function afterSet(
  items: readonly FlowItem[],
  slotId: string,
): { restSec: number; next: string | null } {
  const me = items.find((i) => i.slotId === slotId)
  if (!me) throw new Error(`afterSet: unknown slot ${slotId}`)
  const partner =
    me.superset === undefined
      ? undefined
      : items.find((i) => i.superset === me.superset && i.slotId !== slotId)
  if (!partner || partner.done >= partner.planned) return { restSec: me.restSec, next: null }
  if (partner.done < me.done) return { restSec: 0, next: partner.slotId }
  const meOpen = me.done < me.planned
  return {
    restSec: Math.max(me.restSec, partner.restSec),
    next: meOpen && me.done < partner.done ? me.slotId : partner.slotId,
  }
}

/** "A1" / "A2": the item's label and its place in the pair, by session order. */
export function supersetTag(
  items: readonly { slotId: string; superset?: string }[],
  slotId: string,
): string | null {
  const me = items.find((i) => i.slotId === slotId)
  if (me?.superset === undefined) return null
  const first = items.find((i) => i.superset === me.superset)
  return `${me.superset}${first?.slotId === slotId ? '1' : '2'}`
}

/** A pair only stands when both halves are in the session; a lone half trains as straight sets. */
export function withoutHalfPairs<T extends { superset?: string }>(items: readonly T[]): T[] {
  return items.map((item) => {
    if (item.superset === undefined) return item
    if (items.filter((i) => i.superset === item.superset).length === 2) return item
    const { superset: _drop, ...rest } = item
    return rest as T
  })
}
