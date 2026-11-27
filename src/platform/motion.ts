/** True when animations should be minimal: in-app setting first, then the OS preference. */
export function prefersReducedMotion(): boolean {
  const forced = document.documentElement.dataset.motion
  if (forced === 'reduced') return true
  if (forced === 'full') return false
  return (
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  )
}
