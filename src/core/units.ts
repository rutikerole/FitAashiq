// Canonical storage is metric (kg, cm). These helpers convert only for display and input.
export type Units = 'metric' | 'imperial'

export const KG_PER_LB = 0.45359237
export const CM_PER_IN = 2.54

export const kgToLb = (kg: number) => kg / KG_PER_LB
export const lbToKg = (lb: number) => lb * KG_PER_LB

/** Weight shown to the user, rounded to 0.1 in their unit (trailing ".0" dropped). */
export function formatWeight(kg: number, units: Units): string {
  const value = units === 'metric' ? kg : kgToLb(kg)
  return `${trim(value)} ${units === 'metric' ? 'kg' : 'lb'}`
}

/** Number in the user's unit, without the suffix. */
export function toDisplayWeight(kg: number, units: Units): number {
  return round1(units === 'metric' ? kg : kgToLb(kg))
}

export function fromDisplayWeight(value: number, units: Units): number {
  return units === 'metric' ? value : lbToKg(value)
}

/**
 * The kg for a number typed on a keypad that opened showing `previousKg`. The number shown is
 * rounded to 0.1, so confirming it unchanged must keep the exact weight: otherwise 60 kg
 * re-entered as "132.3 lb" becomes 60.01 kg (a fake PR, and a load that no longer matches).
 */
export function weightFromInput(value: number, previousKg: number | null, units: Units): number {
  if (previousKg !== null && value === toDisplayWeight(previousKg, units)) return previousKg
  return fromDisplayWeight(value, units)
}

export function cmToFeetInches(cm: number): { ft: number; inch: number } {
  const totalIn = Math.round(cm / CM_PER_IN)
  return { ft: Math.floor(totalIn / 12), inch: totalIn % 12 }
}

export function feetInchesToCm(ft: number, inch: number): number {
  return (ft * 12 + inch) * CM_PER_IN
}

export function formatHeight(cm: number, units: Units): string {
  if (units === 'metric') return `${Math.round(cm)} cm`
  const { ft, inch } = cmToFeetInches(cm)
  return `${ft}′${inch}″`
}

const round1 = (n: number) => Math.round(n * 10) / 10
const trim = (n: number) => String(round1(n))
