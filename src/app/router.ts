// A ~60-line hash router (ADR-013): works offline, in a TWA, and with zero server config.
import { useSyncExternalStore } from 'react'
import { armGhostGuard } from '../platform/ghostGuard.ts'
import { navKind, transitionScreen } from '../platform/viewTransition.ts'

const read = () => window.location.hash.replace(/^#/, '') || '/'

// One hashchange listener for every subscriber. While a screen transition captures the outgoing
// screen, the path the app renders is held at the old one for that frame (ADR-031).
const listeners = new Set<() => void>()
let held: string | null = null
let shown: string | null = null
/** Screens the person came through, to tell "back" from "forward" (look only). */
let trail: string[] = []

function notify() {
  for (const l of listeners) l()
}

function onHash() {
  const to = read()
  const from = shown
  if (from === null || from === to || held !== null) {
    held = null
    notify()
    return
  }
  // The screen under the finger is changing now, so guard now: the new screen renders only once
  // the transition has captured the old one (~2 frames), and a guard armed then left a gap in
  // which a double tap's second touch was unguarded (pass 77). App re-arms on render as well.
  armGhostGuard()
  const kind = navKind(from, to, trail.at(-1))
  if (kind === 'pop') trail.pop()
  else if (kind === 'push') trail = [...trail.slice(-19), from]
  else trail = []
  held = from
  transitionScreen(kind, () => {
    held = null
    notify()
  })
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
  shown = held ?? read()
  return shown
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
  if (
    path === '/progress' ||
    match('/progress/exercise/:id', path) ||
    match('/progress/session/:id', path)
  )
    return { title: 'Progress', tab: '/progress' }
  return { title: 'Aaj', tab: '/' }
}
