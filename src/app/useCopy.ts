import { useEffect, useState } from 'react'
import type { Moment } from '../core/copy/types.ts'
import { nextCopy, nextCopyLine } from '../db/repo.ts'
import { contextFrom } from '../core/engine/context.ts'
import type { Profile } from '../core/types.ts'
import { useApp } from './context.ts'

/**
 * Savage roasts only for adults who chose them, and never while pregnant, unwell or on a light
 * start for a health reason: "Thakaan gym ke time hi kyun aati hai?" is not for someone whose
 * tiredness is the point (ADR-010).
 */
export function savageAllowed(chosen: boolean, profile: Profile | undefined): boolean {
  if (!chosen || !profile) return false
  const m = contextFrom(profile).modes
  return profile.age >= 18 && !m.pregnancy && !m.conservative && !profile.health.unwell
}

/** Lines that push hard are never for these people (CopyLine.push). */
export function gentleFor(profile: Profile | undefined): boolean {
  if (!profile) return false
  const m = contextFrom(profile).modes
  return (
    m.pregnancy ||
    m.conservative ||
    m.youth ||
    m.older ||
    profile.injuries.length > 0 ||
    profile.health.unwell
  )
}

export interface CopyExtras {
  days?: number
  streak?: number
  exercise?: string
  /** The moment itself calls for gentle lines (a deload, back from being ill). */
  gentle?: boolean
  /** In place of the nickname: '' for words that leave the device ("Aashiq" is used). */
  name?: string
}

/** One rotating copy-bank line for this moment, picked once per mount (or when the key changes). */
export function useCopyLine(
  moment: Moment | null,
  extras: CopyExtras = {},
  key = '',
): string | null {
  return useCopyLines(moment, extras, key)?.text ?? null
}

/** useCopyLine, plus the same line with no name in it (for the story card: nextCopyLine). */
export function useCopyLines(
  moment: Moment | null,
  extras: CopyExtras = {},
  key = '',
): { text: string; nameless: string } | null {
  const { settings, profile } = useApp()
  const [line, setLine] = useState<{ text: string; nameless: string } | null>(null)
  const { days, streak, exercise, gentle } = extras
  useEffect(() => {
    if (!moment) return
    let alive = true
    const care = gentle === true || gentleFor(profile)
    void nextCopyLine(moment, {
      // Savage stays the person's choice (health rules aside), except in a moment that itself
      // calls for care.
      savage: gentle !== true && savageAllowed(settings.savage, profile),
      gentle: care,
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
  return (moment: Moment, { gentle, ...extras }: CopyExtras = {}) => {
    const care = gentle === true || gentleFor(profile)
    return nextCopy(moment, {
      // Savage stays the person's choice (health rules aside), except in a moment that itself
      // calls for care.
      savage: gentle !== true && savageAllowed(settings.savage, profile),
      gentle: care,
      sex: profile?.sex ?? 'unspecified',
      name: profile?.nickname ?? '',
      ...extras,
    }).catch(() => null)
  }
}
