import { useLayoutEffect, useRef } from 'react'
import { prefersReducedMotion } from '../../../../platform/motion.ts'
import { shown } from './countUpMemory.ts'

const DURATION = 1100
const ease = (t: number) => 1 - (1 - t) ** 3

/**
 * A number that counts up once, written straight into the DOM each frame (no React render per
 * frame). Screen readers get the final value at once; the moving digits are hidden from them.
 * Reduced motion: the final value, no count.
 */
export function CountUp({
  id,
  value,
  format,
  className,
  speak = true,
}: {
  /** Which counter this is, for "what did it show last time". */
  id: string
  value: number
  /** Keep it stable (module scope): a new function restarts the count. */
  format: (n: number) => string
  className?: string
  /** False when the caller already gives screen readers the value in its own words. */
  speak?: boolean
}) {
  const ref = useRef<HTMLSpanElement>(null)
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const fmt = format
    const from = shown.get(id) ?? 0
    shown.set(id, value)
    if (from === value || prefersReducedMotion()) {
      el.textContent = fmt(value)
      return
    }
    el.textContent = fmt(from)
    let frame = 0
    let start: number | null = null
    let done = false
    const step = (t: number) => {
      start ??= t
      const k = Math.min(1, (t - start) / DURATION)
      el.textContent = fmt(from + (value - from) * ease(k))
      if (k < 1) frame = requestAnimationFrame(step)
      else done = true
    }
    frame = requestAnimationFrame(step)
    return () => {
      cancelAnimationFrame(frame)
      el.textContent = fmt(value)
      // Interrupted before the end (left the screen, or StrictMode's second effect run): it
      // wasn't really seen, so the next view counts again.
      if (!done) shown.set(id, from)
    }
  }, [id, value, format])
  return (
    <>
      <span ref={ref} className={className} aria-hidden="true" />
      {speak ? <span className="visually-hidden">{format(value)}</span> : null}
    </>
  )
}
