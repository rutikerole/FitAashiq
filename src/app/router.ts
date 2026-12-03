// A ~60-line hash router (ADR-013): works offline, in a TWA, and with zero server config.
import { useSyncExternalStore } from 'react'
import { armGhostGuard } from '../platform/ghostGuard.ts'
import { navKind, reducedMotion, type NavKind } from '../platform/navMotion.ts'

const read = () => window.location.hash.replace(/^#/, '') || '/'

// One hashchange listener for every subscriber. The path changes at once: the new screen is the
// live screen from its first frame, and only its entrance animates (ADR-031).
const listeners = new Set<() => void>()
let shown: string | null = null
/** Screens the person came through, to tell "back" from "forward" (look only). */
let trail: string[] = []

/** How the screen now showing arrived. `seq` counts navigations; `kind` is null once it is in. */
export interface Entrance {
  readonly kind: NavKind | null
  readonly seq: number
}
let entering: Entrance = { kind: null, seq: 0 }
/** Far longer than any entrance (~200 ms) takes to start and run, even on a slow phone. */
export const ENTRANCE_KEPT_MS = 1000

function notify() {
  for (const l of listeners) l()
}

function onHash() {
  const to = read()
  const from = shown
  if (from !== null && from !== to) {
    // The screen under the finger changes now: guard now. App re-arms when the new screen has
    // rendered, so the window runs GHOST_MS from the change, as in v1 (ADR-025).
    armGhostGuard()
    const kind = navKind(from, to, trail.at(-1))
    if (kind === 'pop') trail.pop()
    else if (kind === 'push') trail = [...trail.slice(-19), from]
    else trail = []
    const mine = { kind: reducedMotion() ? null : kind, seq: entering.seq + 1 }
    entering = mine
    // App ends it when the animation does. Where none ran (no screen wrapper: onboarding before
    // a plan exists), it must not be kept for a screen that appears later without a navigation.
    setTimeout(() => {
      entranceDone(mine.seq)
    }, ENTRANCE_KEPT_MS)
  }
  notify()
}

const subscribe = (onChange: () => void) => {
  if (listeners.size === 0) window.addEventListener('hashchange', onHash)
  listeners.add(onChange)
  return () => {
    listeners.delete(onChange)
    if (listeners.size === 0) window.removeEventListener('hashchange', onHash)
  }
}

const snapshot = () => {
  shown = read()
  return shown
}

/**
 * The entrance of the screen now showing, read while rendering it (it changes, before the path
 * does, only on a navigation). Kind null: the first screen of a launch, reduced motion, or the
 * entrance has finished, so a screen swapped in without a navigation (the first plan replacing
 * onboarding) never slides.
 */
export function currentEntrance(): Entrance {
  return entering
}

/** Navigation `seq`'s screen is in: later swaps on that navigation do not animate. */
export function entranceDone(seq: number) {
  if (entering.seq === seq) entering = { kind: null, seq }
}

export function usePath(): string {
  return useSyncExternalStore(subscribe, snapshot, () => '/')
}

export function navigate(path: string, { replace = false } = {}) {
  if (replace) {
    window.history.replaceState(null, '', `#${path}`)
    window.dispatchEvent(new HashChangeEvent('hashchange'))
  } else {
    window.location.hash = path
  }
}

/** Matches '/progress/exercise/:id' style patterns; returns params or null. */
export function match(pattern: string, path: string): Record<string, string> | null {
  const p = pattern.split('/')
  const a = path.split('?')[0]?.split('/') ?? []
  if (p.length !== a.length) return null
  const params: Record<string, string> = {}
  for (const [i, seg] of p.entries()) {
    const actual = a[i] ?? ''
    if (seg.startsWith(':')) {
      try {
        params[seg.slice(1)] = decodeURIComponent(actual)
      } catch {
        return null // malformed link: treat as no match instead of crashing the app
      }
    } else if (seg !== actual) return null
  }
  return params
}

/**
 * The page title and the current tab for a path, by the same exact matching the routes use.
 * Prefix matching named "#/progressx" (which shows Home) "Progress" and lit its tab (pass 47).
 */
export function screenOf(
  path: string,
  state: { setUp: boolean; blocked: boolean } = { setUp: true, blocked: false },
): { title: string; tab: string | null } {
  // Before there is a plan every path shows onboarding; while a safety block is on, every path
  // but More and the details flow shows it (App.tsx makes the same two choices first).
  if (!state.setUp) return { title: 'Welcome', tab: null }
  if (path === '/onboarding') return { title: 'Your details', tab: null }
  if (path === '/more') return { title: 'More', tab: '/more' }
  if (state.blocked) return { title: 'Health check first', tab: null }
  if (path === '/workout') return { title: 'Workout', tab: null }
  if (match('/summary/:id', path)) return { title: 'Summary', tab: null }
  if (path === '/plan/ready') return { title: 'Your plan', tab: null }
  if (path === '/plan/why') return { title: 'Why this plan', tab: '/plan' }
  if (path === '/plan') return { title: 'Plan', tab: '/plan' }
  if (path === '/yaadein') return { title: 'Yaadein', tab: '/' }
  if (path === '/saal') return { title: 'Saal bhar ka ishq', tab: null }
  if (
    path === '/progress' ||
    match('/progress/exercise/:id', path) ||
    match('/progress/session/:id', path)
  )
    return { title: 'Progress', tab: '/progress' }
  return { title: 'Aaj', tab: '/' }
}
