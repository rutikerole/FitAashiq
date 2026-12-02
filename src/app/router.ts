// A ~60-line hash router (ADR-013): works offline, in a TWA, and with zero server config.
import { useSyncExternalStore } from 'react'

const subscribe = (onChange: () => void) => {
  window.addEventListener('hashchange', onChange)
  return () => {
    window.removeEventListener('hashchange', onChange)
  }
}
const read = () => window.location.hash.replace(/^#/, '') || '/'

export function usePath(): string {
  return useSyncExternalStore(subscribe, read, () => '/')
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
