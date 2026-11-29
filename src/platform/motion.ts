import { useSyncExternalStore } from 'react'

/** OS preference unless the user forced full motion; or the in-app setting (tokens.css). */
export function prefersReducedMotion(): boolean {
  const mode = document.documentElement.dataset.motion
  if (mode === 'reduced') return true
  if (mode === 'full') return false
  return (
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  )
}

/**
 * `prefersReducedMotion`, kept current: the in-app setting is applied by App after its screens
 * first render, and the OS setting can change at any time. A demo that read it once at mount
 * kept animating on a cold start straight onto a page (pass 45).
 */
/** One subscription for the setting and the OS preference (module scope: a new function per
 * render would make React re-subscribe on every render). */
function subscribeMotion(onChange: () => void) {
  const watch = new MutationObserver(onChange)
  watch.observe(document.documentElement, { attributes: true, attributeFilter: ['data-motion'] })
  const media =
    typeof window.matchMedia === 'function'
      ? window.matchMedia('(prefers-reduced-motion: reduce)')
      : null
  media?.addEventListener('change', onChange)
  return () => {
    watch.disconnect()
    media?.removeEventListener('change', onChange)
  }
}

export function useReducedMotion(): boolean {
  return useSyncExternalStore(subscribeMotion, prefersReducedMotion, () => false)
}
