import { createElement, useEffect, useMemo, useRef, useState } from 'react'
import type { ExerciseDef } from '../../core/types.ts'
import { cycleSeconds, draw, paramsOf, solve, solveAt, type Item } from './rig.ts'
import styles from './ExerciseDemo.module.css'

export interface ExerciseDemoProps {
  exercise: ExerciseDef
  /** Height in px (and width for the animated view). Default 200. */
  size?: number
  /** Default true. When false, a static mid-movement pose is shown. */
  playing?: boolean
}

/** OS preference unless the user forced full motion; or the in-app setting (tokens.css). */
function prefersReducedMotion(): boolean {
  const mode = document.documentElement.dataset.motion
  if (mode === 'reduced') return true
  if (mode === 'full') return false
  return (
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  )
}

const render = (items: Item[]): React.ReactNode[] =>
  items.map((it, i) =>
    createElement(it.tag, {
      key: i,
      className: styles[it.c],
      ...(it.w > 0 ? { strokeWidth: it.w } : {}),
      ...it.a,
    }),
  )

/** Original, parametric exercise demo: one rig, key poses per movement pattern (rig.ts). */
export function ExerciseDemo({ exercise, size = 200, playing = true }: ExerciseDemoProps) {
  const { pattern, name } = exercise
  const params = useMemo(() => paramsOf(exercise), [exercise])
  const [reduced] = useState(prefersReducedMotion)
  const group = useRef<SVGGElement>(null)

  useEffect(() => {
    const el = group.current
    if (reduced || !playing || !el || typeof requestAnimationFrame !== 'function') return
    const period = cycleSeconds(pattern, params) * 1000
    let phase = 0
    let last = 0
    let raf = 0
    let visible = true
    const frame = (now: number): void => {
      phase = (phase + (now - last) / period) % 1
      last = now
      const items = draw(solve(pattern, phase, params))
      for (const [i, it] of items.entries()) {
        const node = el.children.item(i)
        if (node) for (const [k, v] of Object.entries(it.a)) node.setAttribute(k, String(v))
      }
      raf = requestAnimationFrame(frame)
    }
    const run = (): void => {
      cancelAnimationFrame(raf)
      if (visible && !document.hidden) {
        last = performance.now()
        raf = requestAnimationFrame(frame)
      }
    }
    let io: IntersectionObserver | undefined
    if (typeof IntersectionObserver === 'function') {
      io = new IntersectionObserver((entries) => {
        visible = entries.some((e) => e.isIntersecting)
        run()
      })
      io.observe(el)
    }
    document.addEventListener('visibilitychange', run)
    run()
    return () => {
      cancelAnimationFrame(raf)
      io?.disconnect()
      document.removeEventListener('visibilitychange', run)
    }
  }, [pattern, params, playing, reduced])

  if (reduced) {
    return (
      <svg
        className={styles.demo}
        viewBox="0 0 420 200"
        width={size * 2.1}
        height={size}
        role="img"
        aria-label={`Start and end positions of ${name}`}
      >
        <g data-figure="start">{render(draw(solveAt(pattern, 0, params)))}</g>
        <path className={styles.arrow} d="M200 100h18m-6-6 6 6-6 6" />
        <g data-figure="end" transform="translate(220 0)">
          {render(draw(solveAt(pattern, 1, params)))}
        </g>
      </svg>
    )
  }
  const items = draw(playing ? solve(pattern, 0, params) : solveAt(pattern, 0.5, params))
  return (
    <svg
      className={styles.demo}
      viewBox="0 0 200 200"
      width={size}
      height={size}
      role="img"
      aria-label={`Animated demo of ${name}`}
    >
      <g ref={group} data-figure="animated">
        {render(items)}
      </g>
    </svg>
  )
}
