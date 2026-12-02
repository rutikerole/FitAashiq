import type { ReactNode } from 'react'
import type { BadgeId } from '../../../../core/engine/yaadein.ts'
import styles from './Emblem.module.css'

// Every emblem is drawn here, in code (V2 brief: no downloaded art). A medal (rosette, ring and
// disc, ribbons once earned) around a glyph drawn on a 24-unit grid.

const HEART = 'M12 20 4.6 12.8a4.4 4.4 0 0 1 6.3-6.2l1.1 1.1 1.1-1.1a4.4 4.4 0 0 1 6.3 6.2Z'
const small = (x: number, y: number, s: number) =>
  `M${String(x)} ${String(y + 3 * s)}l${String(-3.2 * s)}-${String(3.1 * s)}a${String(1.9 * s)} ${String(1.9 * s)} 0 0 1 ${String(2.7 * s)}-${String(2.7 * s)}l${String(0.5 * s)} ${String(0.5 * s)} ${String(0.5 * s)}-${String(0.5 * s)}a${String(1.9 * s)} ${String(1.9 * s)} 0 0 1 ${String(2.7 * s)} ${String(2.7 * s)}Z`

/** A wavy rosette edge around the medal. */
const ROSETTE = (() => {
  const n = 16
  const pt = (r: number, a: number) =>
    `${(32 + r * Math.cos(a)).toFixed(2)} ${(30 + r * Math.sin(a)).toFixed(2)}`
  let d = `M${pt(26.5, 0)}`
  for (let i = 0; i < n; i++) {
    const a1 = ((i + 0.5) / n) * 2 * Math.PI
    const a2 = ((i + 1) / n) * 2 * Math.PI
    d += `Q${pt(31, a1)} ${pt(26.5, a2)}`
  }
  return `${d}Z`
})()

const text = (t: string, size: number, y = 15.5) => (
  <text x="12" y={y} textAnchor="middle" fontSize={size} className={styles.num}>
    {t}
  </text>
)

const GLYPHS: Record<BadgeId, ReactNode> = {
  'pehla-pyaar': (
    <>
      <path className={styles.fill} d={HEART} />
      <path d="M19 2.5v3.5M17.25 4.25h3.5" />
    </>
  ),
  'das-mulaqatein': (
    <>
      {text('10', 10, 12)}
      <path className={styles.fill} d={small(12, 15.4, 0.75)} />
    </>
  ),
  'half-century': (
    <>
      {text('50', 9.5, 15.8)}
      <path d="M6.4 7c-2.8 3.8-2.8 8.8.8 12.4M5.4 9.4 3 8M4.5 13 2 12.6M5.1 16.6l-2.3.9M17.6 7c2.8 3.8 2.8 8.8-.8 12.4M18.6 9.4 21 8M19.5 13l2.5-.4M18.9 16.6l2.3.9" />
    </>
  ),
  century: (
    <>
      {text('100', 7, 15.6)}
      <path d="M6.4 7c-2.8 3.8-2.8 8.8.8 12.4M5.4 9.4 3 8M4.5 13 2 12.6M5.1 16.6l-2.3.9M17.6 7c2.8 3.8 2.8 8.8-.8 12.4M18.6 9.4 21 8M19.5 13l2.5-.4M18.9 16.6l2.3.9" />
      <path
        className={styles.fill}
        d="m12 2 1 2 2.2.3-1.6 1.5.4 2.2-2-1-2 1 .4-2.2L8.8 4.3 11 4Z"
      />
    </>
  ),
  'sau-sets': <path d="M5.5 19.5h13M7 15.5h10M8.5 11.5h7M10 7.5h4M12 3.5v1" />,
  'hazaar-sets': (
    <>
      {text('1K', 11, 13.5)}
      <path d="M6 17.5h12M8 20h8" />
    </>
  ),
  'das-hazaar-reps': (
    <>
      <path d="M18.5 8A8 8 0 1 0 20 12" />
      <path d="M19 3.5V8h-4.5" />
      {text('10K', 6.5, 14.3)}
    </>
  ),
  'das-tonne': (
    <>
      {text('10T', 9, 13)}
      <path d="M3 18h18M5.5 15.5v5M18.5 15.5v5M7.5 16.5v3M16.5 16.5v3" />
    </>
  ),
  'sau-tonne': (
    <>
      <path d="M8.6 9.2a3.4 3.4 0 0 1 6.8 0" />
      <path className={styles.fill} d="M12 6.8a7.4 7.4 0 1 0 .01 0Z" />
      {text('100T', 4.7, 15.9)}
    </>
  ),
  'pehla-record': (
    <>
      <path className={styles.fill} d="M8 3.5h8V9a4 4 0 0 1-8 0Z" />
      <path d="M8 5.5H5.5a2.8 2.8 0 0 0 2.8 4M16 5.5h2.5a2.8 2.8 0 0 1-2.8 4M12 13v3.5M8.5 20.5h7M9.5 16.5h5v4h-5Z" />
    </>
  ),
  'records-ki-baarish': (
    <>
      <path d="M7 13.5a3.8 3.8 0 0 1 .4-7.6 5 5 0 0 1 9.5 1.6 3 3 0 0 1-.4 6Z" />
      <path className={styles.fill} d={small(7.5, 16, 0.6)} />
      <path className={styles.fill} d={small(12, 18, 0.6)} />
      <path className={styles.fill} d={small(16.5, 16, 0.6)} />
    </>
  ),
  'vaada-nibhaya': (
    <>
      <path className={styles.fill} d={HEART} />
      <path className={styles.ink} d="m8.8 11.6 2.2 2.2 4.2-4.3" />
    </>
  ),
  'mahina-saath': (
    <>
      <path d="M4.5 6h15v14h-15ZM4.5 10h15M9 3.5V7M15 3.5V7" />
      {text('4', 7.5, 17.8)}
    </>
  ),
  'teen-mahine': (
    <>
      <path d="M4.5 6h15v14h-15ZM4.5 10h15M9 3.5V7M15 3.5V7" />
      {text('12', 7, 17.8)}
    </>
  ),
  'saal-bhar': (
    <>
      <circle cx="12" cy="15" r="5.5" />
      <path className={styles.fill} d="M9.5 6.5 12 3.5l2.5 3L12 9.5Z" />
    </>
  ),
  wapsi: (
    <>
      <path d="M9 5 4.5 9.5 9 14" />
      <path d="M4.5 9.5H14a5 5 0 0 1 0 10h-3" />
      <path className={styles.fill} d={small(18.6, 3.2, 0.55)} />
    </>
  ),
  'subah-ka-tara': (
    <>
      <path d="M3.5 18.5h17M7 18.5a5 5 0 0 1 10 0M12 9v2.2M6.4 12.3l1.5 1.5M17.6 12.3l-1.5 1.5" />
      <path className={styles.fill} d="m19 2.5.7 1.6 1.6.7-1.6.7L19 7.1l-.7-1.6-1.6-.7 1.6-.7Z" />
    </>
  ),
  'raat-ka-raja': (
    <>
      <path className={styles.fill} d="M14.5 4a8.2 8.2 0 1 0 5.5 13.6A7 7 0 0 1 14.5 4Z" />
      <path d="M19 4v2.4M17.8 5.2h2.4M21 10v1.6M20.2 10.8h1.6" />
    </>
  ),
  'saat-din': (
    <>
      {Array.from({ length: 7 }, (_, i) => {
        const a = -Math.PI / 2 + (i / 7) * 2 * Math.PI
        return (
          <circle
            key={i}
            className={i === 6 ? styles.fill : undefined}
            cx={(12 + 8 * Math.cos(a)).toFixed(2)}
            cy={(12.5 + 8 * Math.sin(a)).toFixed(2)}
            r="1.6"
          />
        )
      })}
      {text('7', 8, 15.4)}
    </>
  ),
  'leg-day': (
    <>
      <circle className={styles.fill} cx="12" cy="4.4" r="1.9" />
      <path d="M4 8h16M5.5 6v4M18.5 6v4M12 8v5M12 13l-4.6 2.6.6 4.6M12 13l4.6 2.6-.6 4.6" />
    </>
  ),
  'sir-se-pair': (
    <>
      <circle className={styles.fill} cx="10" cy="4.8" r="2.3" />
      <path d="M10 8.5v6.5M6 10.5h8M10 15l-3 5.5M10 15l3 5.5M19.5 4v16.5M17.5 6l2-2 2 2M17.5 18.5l2 2 2-2" />
    </>
  ),
  'deload-gyaani': (
    <>
      <path
        className={styles.fill}
        d="M12 18.5c-4.6 0-7.5-2.6-7.8-5.8 3 0 5.8 1.2 7.8 3.8 2-2.6 4.8-3.8 7.8-3.8-.3 3.2-3.2 5.8-7.8 5.8Z"
      />
      <path d="M12 16c-2-2.2-2.6-5.3-1.6-9 .7.6 1.2 1.3 1.6 2 .4-.7.9-1.4 1.6-2 1 3.7.4 6.8-1.6 9Z" />
    </>
  ),
  'ghar-ka-pyaar': (
    <>
      <path d="M4 11.5 12 4.5l8 7V20H4Z" />
      <path className={styles.fill} d={small(12, 12.5, 0.85)} />
    </>
  ),
}

/** The medal for one badge. Decorative: its name and line are always written beside it. */
export function Emblem({
  id,
  unlocked,
  size = 72,
}: {
  id: BadgeId
  unlocked: boolean
  size?: number
}) {
  return (
    <svg
      className={`${styles.medal} ${unlocked ? styles.won : styles.locked}`}
      width={size}
      height={size}
      viewBox="0 0 64 64"
      aria-hidden="true"
      focusable="false"
    >
      {unlocked ? (
        <g className={styles.ribbons}>
          <path d="M25 44 18 63l5.6-3 3.8 4.6L33 47Z" />
          <path className={styles.ribbonB} d="M39 44l7 19-5.6-3-3.8 4.6L31 47Z" />
        </g>
      ) : null}
      <path className={styles.rosette} d={ROSETTE} />
      <circle className={styles.ring} cx="32" cy="30" r="23.5" />
      <circle className={styles.disc} cx="32" cy="30" r="21" />
      <ellipse
        className={styles.shine}
        cx="25"
        cy="21"
        rx="9"
        ry="5"
        transform="rotate(-30 25 21)"
      />
      <g className={styles.glyph} transform="translate(17 15) scale(1.25)">
        {GLYPHS[id]}
      </g>
      {unlocked ? null : (
        <g className={styles.lock} transform="translate(43 41)">
          <circle cx="8" cy="8" r="8.5" />
          <path d="M5.2 7.6V6.2a2.8 2.8 0 0 1 5.6 0v1.4M4.3 7.6h7.4v5H4.3Z" />
        </g>
      )}
    </svg>
  )
}
