import { useEffect, useState } from 'react'
import type { Moment } from '../core/copy/types.ts'
import { nextCopy } from '../db/repo.ts'
import type { Profile } from '../core/types.ts'
import { useApp } from './context.ts'

/**
 * Savage roasts only for adults who chose them, and never while pregnant or unwell: "Thakaan gym
 * ke time hi kyun aati hai?" is not for someone whose tiredness is the point (ADR-010).
 */
export function savageAllowed(chosen: boolean, profile: Profile | undefined): boolean {
  if (!chosen || !profile) return false
  return profile.age >= 18 && !profile.health.pregnant && !profile.health.unwell
}

export interface CopyExtras {
  days?: number
  streak?: number
  exercise?: string
}

/** One rotating copy-bank line for this moment, picked once per mount (or when the key changes). */
export function useCopyLine(
  moment: Moment | null,
  extras: CopyExtras = {},
  key = '',
): string | null {
  const { settings, profile } = useApp()
  const [line, setLine] = useState<string | null>(null)
  const { days, streak, exercise } = extras
  useEffect(() => {
    if (!moment) return
    let alive = true
    void nextCopy(moment, {
      savage: savageAllowed(settings.savage, profile),
      sex: profile?.sex ?? 'unspecified',
      name: profile?.nickname ?? '',
      days,
      streak,
      exercise,
    })
      .then((text) => {
        if (alive) setLine(text)
      })
      .catch(() => {
        // Copy is decorative: a failed rotation write must never break a screen.
      })
    return () => {
      alive = false
    }
    // Pick once per moment/key; settings changes should not reshuffle the visible line.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [moment, key])
  return moment ? line : null
}

/** Imperative variant for events (set done, PR) where a hook can't be used. */
export function useCopyPicker() {
  const { settings, profile } = useApp()
  return (moment: Moment, extras: CopyExtras = {}) =>
    nextCopy(moment, {
      savage: savageAllowed(settings.savage, profile),
      sex: profile?.sex ?? 'unspecified',
      name: profile?.nickname ?? '',
      ...extras,
    }).catch(() => null)
}
