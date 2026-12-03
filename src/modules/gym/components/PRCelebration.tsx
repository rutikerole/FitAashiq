import { useEffect, useRef } from 'react'
import { prefersReducedMotion } from '../../../platform/motion.ts'
import { armGhostGuard } from '../../../platform/ghostGuard.ts'
import { restoreFocus } from '../../../platform/focus.ts'
import { SHEET_GUARD_MS } from '../../../ui/components/Sheet.tsx'
import { Spoken } from '../../../ui/components/Spoken.tsx'
import type { Said } from '../../../core/perHand.ts'

const said = (t: string | Said): Said => (typeof t === 'string' ? { shown: t, spoken: t } : t)
import styles from './PRCelebration.module.css'

/**
 * "Naya PR, naya pyaar" (RESEARCH §D.7a): one bloom, a burst of hearts and sparks in Ishq and
 * Sona, the number, a love line. Tap to skip; reduced motion gets a calm fade.
 */
export function PRCelebration({
  value,
  delta,
  exerciseName,
  line,
  onDone,
}: {
  /** Plain, or shown one way and read another ("12 kg/haath", read "12 kg per hand"). */
  value: string | Said
  delta: string | Said | null
  exerciseName: string
  line: string | null
  onDone: () => void
}) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const button = useRef<HTMLButtonElement>(null)
  const dialog = useRef<HTMLDialogElement>(null)
  // The parent re-renders every 250 ms during rest; keep the latest callback without
  // re-running the open/close effect (which would reopen the dialog and reset its timer).
  const done = useRef(onDone)
  useEffect(() => {
    done.current = onDone
  }, [onDone])

  useEffect(() => {
    // Native modal: focus is trapped, the page behind is inert, focus returns afterwards.
    const el = dialog.current
    // Where focus was before (usually "Set done"): it goes back there when the overlay leaves.
    const opener = document.activeElement
    if (el && typeof el.showModal === 'function' && !el.open) el.showModal()
    // The overlay appears under the finger that logged the set: its "Aage badho" must not be
    // pressed by that double tap's second touch.
    armGhostGuard(SHEET_GUARD_MS)
    button.current?.focus()
    const timer = setTimeout(() => {
      done.current()
    }, 5200)
    return () => {
      clearTimeout(timer)
      if (el?.open && typeof el.close === 'function') el.close()
      // The overlay leaves from under the finger ("Aage badho"): guard the screen beneath.
      armGhostGuard()
      restoreFocus(opener)
    }
  }, [])

  useEffect(() => {
    const el = canvas.current
    const ctx = el?.getContext('2d')
    if (!el || !ctx || prefersReducedMotion()) return
    return burst(el, ctx)
  }, [])

  return (
    <dialog
      ref={dialog}
      className={styles.overlay}
      aria-label="New personal record"
      onCancel={(e) => {
        e.preventDefault()
        onDone()
      }}
    >
      <canvas ref={canvas} className={styles.canvas} aria-hidden="true" />
      <div className={styles.bloom} aria-hidden="true" />
      <div className={styles.content}>
        <p className={styles.kicker}>Naya PR</p>
        <p className={styles.value}>
          <Spoken {...said(value)} />
        </p>
        <p className={styles.name}>{exerciseName}</p>
        {delta ? (
          <p className={styles.delta}>
            <Spoken {...said(delta)} />
          </p>
        ) : null}
        {line ? <p className={styles.line}>{line}</p> : null}
        <button ref={button} type="button" className={styles.btn} onClick={onDone}>
          Aage badho
        </button>
      </div>
    </dialog>
  )
}

interface Particle {
  x: number
  y: number
  vx: number
  vy: number
  spin: number
  angle: number
  life: number
  age: number
  size: number
  color: string
  heart: boolean
}

const HEART_PATH = 'M0 3.2-5.2-2a3 3 0 0 1 4.2-4.2L0-5.3l1-.9A3 3 0 0 1 5.2-2Z'

function burst(el: HTMLCanvasElement, ctx: CanvasRenderingContext2D): () => void {
  const HEART = new Path2D(HEART_PATH)
  const dpr = Math.min(2, window.devicePixelRatio || 1)
  const w = window.innerWidth
  const h = window.innerHeight
  el.width = w * dpr
  el.height = h * dpr
  ctx.scale(dpr, dpr)
  const css = getComputedStyle(document.documentElement)
  const palette = [
    ...Array<string>(4).fill(css.getPropertyValue('--ishq-500').trim() || '#ff3d6e'),
    ...Array<string>(4).fill(css.getPropertyValue('--sona-500').trim() || '#ffb627'),
    css.getPropertyValue('--sona-300').trim() || '#ffd27a',
    css.getPropertyValue('--gray-900').trim() || '#edeae4',
  ]
  const lowEnd = (navigator.hardwareConcurrency || 4) <= 4
  const count = lowEnd ? 28 : 64
  const particles: Particle[] = Array.from({ length: count }, (_, i) => {
    const angle = -Math.PI / 2 + (Math.random() - 0.5) * Math.PI * 1.6
    const speed = 300 + Math.random() * 600
    return {
      x: w / 2,
      y: h * 0.42,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      spin: (Math.random() - 0.5) * 12,
      angle: Math.random() * Math.PI,
      life: 0.9 + Math.random() * 0.5,
      age: 0,
      size: 1.4 + Math.random() * 1.6,
      color: palette[i % palette.length] ?? '#ff3d6e',
      heart: i % 3 !== 0,
    }
  })
  let last = performance.now()
  let frame = requestAnimationFrame(function tick(now) {
    const dt = Math.min(0.05, (now - last) / 1000)
    last = now
    ctx.clearRect(0, 0, w, h)
    let alive = 0
    for (const p of particles) {
      p.age += dt
      if (p.age > p.life) continue
      alive += 1
      p.vy += 1400 * dt
      p.vx *= 0.92 ** (dt * 60)
      p.vy *= 0.92 ** (dt * 60)
      p.x += p.vx * dt
      p.y += p.vy * dt
      p.angle += p.spin * dt
      const fade = Math.min(1, (p.life - p.age) / (p.life * 0.3))
      ctx.save()
      ctx.globalAlpha = fade
      ctx.translate(p.x, p.y)
      ctx.rotate(p.angle)
      ctx.fillStyle = p.color
      ctx.strokeStyle = p.color
      if (p.heart) {
        ctx.scale(p.size, p.size)
        ctx.fill(HEART)
      } else {
        ctx.lineWidth = 2
        ctx.beginPath()
        ctx.moveTo(-6 * p.size, 0)
        ctx.lineTo(6 * p.size, 0)
        ctx.stroke()
      }
      ctx.restore()
    }
    if (alive > 0) frame = requestAnimationFrame(tick)
  })
  return () => {
    cancelAnimationFrame(frame)
  }
}
