import { COPY } from '../data/copy.ts'
import type { Sex } from '../types.ts'
import type { CopyLine, Moment } from './types.ts'

export interface CopyContext {
  savage: boolean
  sex: Sex
  /** Nickname; falls back to "Aashiq". */
  name: string
  days?: number
  streak?: number
  exercise?: string
  /** Pregnancy, a light start, an injury, under 18 or 50+, a deload, back from being ill. */
  gentle?: boolean
}

const TOKEN = /\{(name|days|streak|exercise)\}/g
const GENDER = /\{g:([^|}]*)\|([^}]*)\}/g

const byMoment = new Map<Moment, CopyLine[]>()
for (const line of COPY) {
  const list = byMoment.get(line.m) ?? []
  list.push(line)
  byMoment.set(line.m, list)
}

/** Lines that can be shown for this moment and person right now. */
export function eligible(moment: Moment, ctx: CopyContext): CopyLine[] {
  return (byMoment.get(moment) ?? []).filter((line) => {
    if (line.savage && !ctx.savage) return false
    if (line.push && ctx.gentle === true) return false
    if (line.t.includes('{g:') && ctx.sex === 'unspecified') return false
    for (const [, token] of line.t.matchAll(TOKEN)) {
      if (token !== 'name' && ctx[token as 'days' | 'streak' | 'exercise'] === undefined)
        return false
    }
    return true
  })
}

/** Plain-text substitution only: the result is rendered as a text node, never as HTML. */
export function render(text: string, ctx: CopyContext): string {
  return text
    .replace(GENDER, (_, masc: string, fem: string) => (ctx.sex === 'female' ? fem : masc))
    .replace(TOKEN, (_, token: string) => {
      if (token === 'name') return ctx.name.trim() || 'Aashiq'
      const value = ctx[token as 'days' | 'streak' | 'exercise']
      return value === undefined ? '' : String(value)
    })
}

/** How many recent lines to avoid repeating for a moment with n eligible lines. */
export function windowSize(n: number): number {
  return Math.min(8, Math.floor(n / 2))
}

/**
 * Picks a line that wasn't shown recently (ADR-020). `rand` in [0, 1) makes it testable.
 * Returns the line, its rendered text and the updated recent-ids list to persist.
 */
export function pickLine(
  moment: Moment,
  ctx: CopyContext,
  recent: readonly string[],
  rand: number,
): { line: CopyLine; text: string; recent: string[] } | null {
  const pool = eligible(moment, ctx)
  if (pool.length === 0) return null
  const avoid = new Set(recent.slice(-windowSize(pool.length)))
  const fresh = pool.filter((l) => !avoid.has(l.id))
  const from = fresh.length > 0 ? fresh : pool
  const line = from[Math.min(from.length - 1, Math.floor(rand * from.length))]
  if (!line) return null
  const nextRecent = [...recent.filter((id) => id !== line.id), line.id].slice(-8)
  return { line, text: render(line.t, ctx), recent: nextRecent }
}
