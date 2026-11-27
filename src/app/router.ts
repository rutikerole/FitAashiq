// A ~40-line hash router (ADR-013): works offline, in a TWA, and with zero server config.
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
