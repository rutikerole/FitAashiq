// "Aaj tumne 2.3 Royal Enfield utha liye": a session's totals told as familiar Indian things.
// Pure and deterministic (ADR-029). Every weight is APPROXIMATE and sourced below; the UI says
// "approx" next to each line. Sources checked 2026-12-03.
import { kgToLb, type Units } from '../units.ts'
import type { FunIconId } from './icons.ts'

export interface FunObject {
  id: string
  /** As it reads after the number: "Aaj tumne 2.3 {name} utha liye". */
  name: string
  /** Feminine in Hinglish ("gaadi", "scooty"): "utha li" instead of "utha liye". */
  fem?: true
  /**
   * The thing itself, for the "approx" note: "1 Royal Enfield Classic 350 ≈ 195 kg". It follows
   * the "1", so it never starts with a number of its own (sizes go in brackets).
   */
  label: string
  /** Its picture, drawn in code (icons.ts): the same on every phone, unlike an emoji. */
  icon: FunIconId
  /** Approximate mass of one, in kg. */
  kg: number
}

/** Lightest first. Neighbours are at most 6× apart, so a count in 2–12 always exists (tested). */
export const FUN_OBJECTS: readonly FunObject[] = [
  // Whole milk is 1.027–1.033 g/mL at 20 °C (University of Guelph, Dairy Science and
  // Technology eBook, "Physical properties of milk"), so a 1 litre pouch holds ≈ 1.03 kg.
  {
    id: 'milk',
    name: 'doodh ke packet',
    label: 'doodh ka packet (1 litre)',
    icon: 'bag',
    kg: 1.03,
  },
  // Hawkins Classic CL50 (5 litre, aluminium): ≈ 1.7 kg without the carton (retail listings,
  // e.g. myg.in; the packed carton is ≈ 2.4 kg).
  {
    id: 'cooker',
    name: 'pressure cooker',
    label: 'pressure cooker (5 litre)',
    icon: 'pot',
    kg: 1.7,
  },
  // A 10 kg atta bag: the net weight printed on the pack (packaging excluded).
  { id: 'atta', name: 'atte ke bag', label: 'atte ka bag', icon: 'bag', kg: 10 },
  // A 25 kg rice bag ("bora"): the net weight printed on the bag.
  { id: 'rice', name: 'chawal ke bore', label: 'chawal ka bora', icon: 'bag', kg: 25 },
  // A full domestic LPG cylinder: 14.2 kg of gas (IndianOil, Indane) plus a steel cylinder of
  // ≈ 15.3 kg (the tare is stamped on each cylinder and varies a little) ≈ 29.5 kg.
  {
    id: 'lpg',
    name: 'bhare gas cylinder',
    label: 'bhara LPG cylinder',
    icon: 'cylinder',
    kg: 29.5,
  },
  // Honda Activa 6G: kerb weight 106 kg (Honda 2Wheelers India e-brochure).
  { id: 'activa', name: 'Activa', fem: true, label: 'Honda Activa 6G', icon: 'bike', kg: 106 },
  // Royal Enfield Classic 350: kerb weight 195 kg with 90% fuel and oil (Royal Enfield,
  // "The 2026 Classic 350" product brochure).
  {
    id: 'enfield',
    name: 'Royal Enfield',
    label: 'Royal Enfield Classic 350',
    icon: 'bike',
    kg: 195,
  },
  // Bajaj RE auto-rickshaw: kerb weight 362 kg, petrol (bajajauto.com, RE specifications; the
  // LPG, diesel and CNG versions are 377–398 kg).
  {
    id: 'auto',
    name: 'auto-rickshaw',
    label: 'Bajaj RE auto-rickshaw',
    icon: 'rickshaw',
    kg: 362,
  },
  // Maruti Suzuki Alto K10: kerb weight 769–784 kg by variant (Maruti Suzuki Alto K10
  // brochure: LX 769 kg).
  { id: 'alto', name: 'Maruti Alto', fem: true, label: 'Maruti Alto K10', icon: 'car', kg: 770 },
  // Tata Ace, India's "chhota haathi": kerb weight 865 kg, petrol (Tata Motors Ace product page).
  {
    id: 'ace',
    name: 'chhote haathi (Tata Ace)',
    label: 'Tata Ace mini-truck',
    icon: 'truck',
    kg: 865,
  },
  // Mahindra Thar (3-door): kerb weight ≈ 1,660–1,845 kg by variant (Bajaj Finserv and Cars24
  // spec listings; Mahindra does not publish one figure).
  { id: 'thar', name: 'Mahindra Thar', fem: true, label: 'Mahindra Thar', icon: 'car', kg: 1750 },
  // Adult Asian elephant: 2,750–5,420 kg (Smithsonian's National Zoo, "Asian elephant").
  { id: 'elephant', name: 'haathi', label: 'Asian elephant', icon: 'elephant', kg: 4000 },
  // JCB 3DX backhoe loader: operating weight ≈ 7,300–8,200 kg by variant (dealer listings;
  // Tractor Junction lists the 3DX Plus at 7,510 kg).
  { id: 'jcb', name: 'JCB', label: 'JCB 3DX backhoe loader', icon: 'truck', kg: 7500 },
]

/** Counts we're happy to show at all, and the ones we prefer. */
export const FUN_RANGE = { min: 1.5, max: 30 } as const
export const SWEET_RANGE = { min: 2, max: 12 } as const

/** Cricket: an over is 6 legal balls; a T20 innings is at most 20 overs (Laws of Cricket, ICC). */
export const BALLS_PER_OVER = 6
export const BALLS_PER_T20_INNINGS = 120
/** "2-minute" noodles, by the maker's own name for them. */
export const MAGGI_SEC = 120

export interface SessionTotals {
  /** Σ kg × reps over working sets with a load. */
  kg: number
  /** Σ reps over working sets. */
  reps: number
  /** Σ seconds over timed working sets. */
  sec: number
}

export type EquivalentKind = 'weight' | 'overs' | 'innings' | 'maggi' | 'reps_small' | 'time_small'

export interface Equivalent {
  kind: EquivalentKind
  /** The line's picture (icons.ts). */
  icon: FunIconId
  /** The line itself, e.g. "Aaj tumne 2.3 Royal Enfield utha liye". */
  text: string
  /** How the number was worked out, always marked approx where the weight is approximate. */
  note: string | null
  /** The fun number shown, or null for the small-session lines. */
  count: number | null
  /** Weight lines only: which object was picked. */
  objectId?: string
}

/** 1 decimal below 10 (trailing ".0" dropped), whole numbers from 10. */
export function formatCount(n: number): string {
  if (n >= 9.95) return String(Math.round(n))
  return String(Math.round(n * 10) / 10)
}

/** Small stable hash (FNV-1a, 32-bit) so a session always gets the same object. */
export function hashSeed(seed: string): number {
  let h = 0x811c9dc5
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i)
    h = Math.imul(h, 0x01000193)
  }
  return h >>> 0
}

/** One object's weight as a person reads it: "195 kg", "1.7 kg", "430 lb". */
export function approxWeight(kg: number, units: Units): string {
  const value = units === 'metric' ? kg : kgToLb(kg)
  const shown = value >= 10 ? Math.round(value) : Math.round(value * 10) / 10
  return `${shown.toLocaleString('en-IN')} ${units === 'metric' ? 'kg' : 'lb'}`
}

/**
 * The object for a volume: among those giving a count in SWEET_RANGE (else FUN_RANGE), the seed
 * picks one, so the line varies from session to session but never changes for one session.
 * Above the table's reach the heaviest object is used; below it, null.
 */
export function pickObject(
  kg: number,
  seed: string,
  objects: readonly FunObject[] = FUN_OBJECTS,
): { object: FunObject; count: number } | null {
  if (!(kg > 0) || objects.length === 0) return null
  const counted = objects.map((object) => ({ object, count: kg / object.kg }))
  const within = (lo: number, hi: number) => counted.filter((c) => c.count >= lo && c.count <= hi)
  const sweet = within(SWEET_RANGE.min, SWEET_RANGE.max)
  const pool = sweet.length > 0 ? sweet : within(FUN_RANGE.min, FUN_RANGE.max)
  if (pool.length > 0) return pool[hashSeed(seed) % pool.length] ?? null
  const heaviest = counted.reduce((a, b) => (b.object.kg > a.object.kg ? b : a))
  return heaviest.count > FUN_RANGE.max ? heaviest : null
}

/**
 * The fun line for a finished session, or null when nothing was logged.
 * Weight first (if the volume reaches the table); then reps as cricket balls; then holds as
 * Maggi minutes; then a small honest line for a short session.
 */
export function funEquivalent(
  totals: SessionTotals,
  { seed, units }: { seed: string; units: Units },
): Equivalent | null {
  const picked = pickObject(totals.kg, seed)
  if (picked) {
    const { object, count } = picked
    return {
      kind: 'weight',
      icon: object.icon,
      text: `Aaj tumne ${formatCount(count)} ${object.name} utha ${object.fem ? 'li' : 'liye'}`,
      note: `approx · 1 ${object.label} ≈ ${approxWeight(object.kg, units)}`,
      count,
      objectId: object.id,
    }
  }
  const reps = Math.max(0, Math.round(totals.reps))
  const sec = Math.max(0, Math.round(totals.sec))
  const innings = reps / BALLS_PER_T20_INNINGS
  if (innings >= FUN_RANGE.min)
    return {
      kind: 'innings',
      icon: 'bat',
      text: `Aaj tumne ${formatCount(innings)} T20 innings jitne reps maare`,
      note: `har rep ek gend · 1 innings = ${BALLS_PER_T20_INNINGS} gendein`,
      count: innings,
    }
  const overs = reps / BALLS_PER_OVER
  if (overs >= FUN_RANGE.min)
    return {
      kind: 'overs',
      icon: 'bat',
      text: `Aaj tumne ${formatCount(overs)} over ka spell daala`,
      note: `har rep ek gend · 1 over = ${BALLS_PER_OVER} gendein`,
      count: overs,
    }
  const maggi = sec / MAGGI_SEC
  if (maggi >= FUN_RANGE.min)
    return {
      kind: 'maggi',
      icon: 'pot',
      text: `Itni der tike rahe ki ${formatCount(maggi)} baar Maggi ban jaati`,
      note: `${clock(sec)} hold · 1 Maggi ≈ 2 minute (approx)`,
      count: maggi,
    }
  if (reps > 0)
    return {
      kind: 'reps_small',
      icon: 'heart',
      text: `Aaj ${reps} ${reps === 1 ? 'rep' : 'reps'}. Har ek gina gaya`,
      note: null,
      count: null,
    }
  if (sec > 0)
    return {
      kind: 'time_small',
      icon: 'stopwatch',
      text: `Aaj ${sec} second tak tike rahe. Sabar bhi pyaar hai`,
      note: null,
      count: null,
    }
  return null
}

function clock(sec: number): string {
  return `${String(Math.floor(sec / 60))}:${String(sec % 60).padStart(2, '0')}`
}
