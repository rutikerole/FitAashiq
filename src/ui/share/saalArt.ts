// The year-in-review's pictures (ADR-034), drawn in code. One set of path data for both the
// screen (SVG) and the shared PNG (canvas Path2D), so the two always look alike.

/** The brand heart (public/icon.svg, 512 units), as story.ts and cards.ts draw it. */
export const HEART =
  'M256 440 104 292c-58-56-60-146-2-190 52-40 118-24 154 32 36-56 102-72 154-32 58 44 56 134-2 190Z'

/** A small heart on a 10-unit grid: one day on the hearts calendar. */
export const DAY_HEART =
  'M5 9 1.3 5.4C-.2 3.9 0 1.6 1.6.7 2.9 0 4.3.4 5 1.6 5.7.4 7.1 0 8.4.7 10 1.6 10.2 3.9 8.7 5.4Z'

/**
 * A trophy on a 200-unit grid: the cup, its handles (stroked), the stem and the base, and a
 * heart pressed into the cup.
 */
export const TROPHY = {
  cup: 'M52 28h96v38c0 44-22 72-48 72S52 110 52 66Z',
  handles: 'M54 44H34c-10 0-15 8-13 18 3 17 17 30 37 34M146 44h20c10 0 15 8 13 18-3 17-17 30-37 34',
  stem: 'M90 136h20l4 26H86Z',
  base: 'M62 162h76a6 6 0 0 1 6 6v12a6 6 0 0 1-6 6H62a6 6 0 0 1-6-6v-12a6 6 0 0 1 6-6Z',
  heart: 'M100 102 84 87c-6-6-6-15 0-19 5-4 12-2 16 3 4-5 11-7 16-3 6 4 6 13 0 19Z',
  shine: 'M66 40c0 24 4 44 16 60',
} as const

/** The streak's flame (Hero.tsx's "Dil ki lau"), on a 24-unit grid, and a smaller core. */
export const FLAME =
  'M12 21c4 0 7-2.8 7-6.6 0-3.4-2.6-5.5-4-8.4-1 2.3-2.4 3.2-3.6 3.2.6-2.6-.2-5-2.4-6.7C9.4 6 5 9.2 5 14.4 5 18.2 8 21 12 21Z'
export const FLAME_CORE =
  'M12 21c2.2 0 3.8-1.5 3.8-3.6 0-2-1.5-3.1-2.3-4.8-.6 1.2-1.3 1.7-2 1.7.3-1.3-.1-2.6-1.3-3.6C9 12 8.2 14 8.2 17.4 8.2 19.5 9.8 21 12 21Z'

/** A circle as path data, centred on (cx, cy). */
export const ring = (cx: number, cy: number, r: number) =>
  `M${String(cx - r)} ${String(cy)}a${String(r)} ${String(r)} 0 1 0 ${String(2 * r)} 0a${String(r)} ${String(r)} 0 1 0 ${String(-2 * r)} 0Z`

/**
 * A weight plate seen face on, on a 200-unit grid: the rim, a raised inner ring, the hub, and
 * three grip holes between them.
 */
export const PLATE = {
  rim: ring(100, 100, 96),
  inner: ring(100, 100, 70),
  hub: ring(100, 100, 24),
  hole: ring(100, 100, 9),
  grips: Array.from({ length: 3 }, (_, i) => {
    const a = (i * 120 - 90) * (Math.PI / 180)
    const x = 100 + Math.cos(a) * 47
    const y = 100 + Math.sin(a) * 47
    return ring(Math.round(x * 10) / 10, Math.round(y * 10) / 10, 11)
  }),
} as const
