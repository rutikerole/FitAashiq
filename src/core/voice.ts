// Voice coach (ADR-028): what is said at the end of rest, and which voice says it. The line
// carries the person's nickname and workout, so only a voice that speaks on the device is ever
// used: a cloud voice would send it off the phone (the app's privacy rule, ADR-002).
import type { LoadType } from './types.ts'
import type { Units } from './units.ts'

export interface VoiceSet {
  /** Nickname; empty falls back to "Aashiq", as in the copy bank. */
  name: string
  exercise: string
  setNo: number
  /** In the person's units, as shown on the logger; null or 0 for none. */
  weight: number | null
  /** Reps, or seconds for a timed exercise. */
  value: number
  load: LoadType
  units: Units
  perSide?: boolean
  /** A dumbbell pair: the weight is each dumbbell's (perHand, ADR-030). */
  perHand?: boolean
}

import { PER_HAND } from './perHand.ts'

const plural = (n: number, one: string, many: string) => `${String(n)} ${n === 1 ? one : many}`

/** "Chalo Rutu. Leg Press, set 2. 10 kilo, 10 reps." */
export function voiceLine(s: VoiceSet): string {
  const name = s.name.trim() || 'Aashiq'
  const w = s.weight !== null && s.weight > 0 ? s.weight : null
  const weight =
    w === null
      ? null
      : (s.units === 'metric' ? `${String(w)} kilo` : plural(w, 'pound', 'pounds')) +
        (s.perHand ? PER_HAND.spoken : '')
  const amount =
    (s.load === 'time' ? plural(s.value, 'second', 'seconds') : plural(s.value, 'rep', 'reps')) +
    (s.perSide ? ' per side' : '')
  const what =
    weight === null
      ? amount
      : s.load === 'weight'
        ? `${weight}, ${amount}`
        : `${amount}, plus ${weight}`
  return `Chalo ${name}. ${s.exercise}, set ${String(s.setNo)}. ${what}.`
}

export interface VoiceInfo {
  lang: string
  name: string
  /** False for a cloud voice: the text would leave the device. */
  localService: boolean
  default?: boolean
}

const tag = (lang: string) => lang.replace('_', '-').toLowerCase()

/**
 * An on-device voice, Indian English first (it reads romanised Hinglish best), then Hindi, then
 * the device's default, then any English one, then any. Null when no on-device voice exists.
 */
export function pickVoice<V extends VoiceInfo>(voices: readonly V[]): V | null {
  const local = voices.filter((v) => v.localService)
  return (
    local.find((v) => tag(v.lang) === 'en-in') ??
    local.find((v) => tag(v.lang) === 'hi-in') ??
    local.find((v) => v.default === true) ??
    local.find((v) => tag(v.lang).startsWith('en')) ??
    local[0] ??
    null
  )
}
