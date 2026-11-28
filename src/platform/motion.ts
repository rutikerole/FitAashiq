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
