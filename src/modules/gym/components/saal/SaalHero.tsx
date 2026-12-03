import { useId, type CSSProperties } from 'react'
import { DAY_HEART, FLAME, FLAME_CORE, HEART, PLATE, TROPHY } from '../../../../ui/share/saalArt.ts'
import type { SaalHero as Hero } from '../../../../ui/share/saalCards.ts'
import { FunIcon } from '../../../../ui/share/FunIcon.tsx'
import { INK, MARK_BARS } from '../../../../ui/share/story.ts'
import { MuscleMap } from '../../../../ui/muscle-map/MuscleMap.tsx'
import styles from './SaalHero.module.css'

const delay = (i: number): CSSProperties => ({ '--i': String(i) }) as CSSProperties

/**
 * A card's picture, drawn in code from the same path data as its PNG (saalArt.ts). Decorative:
 * the card's own words say everything it shows.
 */
export function SaalHero({ hero, words }: { hero: Hero; words: string }) {
  const id = useId()
  const g = (name: string) => `${id}-${name}`
  switch (hero.kind) {
    case 'heart':
      return (
        <svg
          className={`${styles.art} ${styles.beat}`}
          viewBox="-64 -64 640 640"
          aria-hidden="true"
        >
          <defs>
            <linearGradient
              id={g('pink')}
              x1="0"
              y1="90"
              x2="0"
              y2="440"
              gradientUnits="userSpaceOnUse"
            >
              <stop offset="0" stopColor={INK.ishqSoft} />
              <stop offset="0.45" stopColor={INK.ishq} />
              <stop offset="1" stopColor={INK.ishqDeep} />
            </linearGradient>
          </defs>
          <circle className={styles.ringGold} cx="256" cy="256" r="300" />
          <circle className={styles.ringPink} cx="256" cy="256" r="262" />
          <path className={styles.glowPink} d={HEART} fill={`url(#${g('pink')})`} />
          <text className={styles.heartWords} x="256" y="300" textAnchor="middle">
            {words}
          </text>
        </svg>
      )
    case 'calendar': {
      // Twelve month blocks, seven hearts to a line: three to a row on a phone, where the PNG
      // (wider than it is tall) has four.
      const cols = 3
      const rows = Math.ceil(hero.months.length / cols)
      const blockW = 70
      const blockH = 15 + 50
      const W = cols * blockW + (cols - 1) * 9
      const H = rows * blockH + (rows - 1) * 7
      return (
        <svg
          className={`${styles.art} ${styles.calendar}`}
          viewBox={`0 0 ${String(W)} ${String(H)}`}
          aria-hidden="true"
        >
          {hero.months.map((m, i) => {
            const bx = (i % cols) * (blockW + 9)
            const by = Math.floor(i / cols) * (blockH + 7)
            return (
              <g key={m.label} className={styles.heartRow} style={delay(i)}>
                <text className={styles.monthLabel} x={bx + 1} y={by + 10}>
                  {m.label.toUpperCase()}
                </text>
                {m.days.map((heat, d) =>
                  heat === null ? null : (
                    <path
                      key={d}
                      d={DAY_HEART}
                      data-heat={heat}
                      transform={`translate(${String(bx + (d % 7) * 10 + 0.8)} ${String(by + 15 + Math.floor(d / 7) * 10 + 0.8)}) scale(0.84)`}
                    />
                  ),
                )}
              </g>
            )
          })}
        </svg>
      )
    }
    case 'plate':
      return (
        <svg className={`${styles.art} ${styles.spin}`} viewBox="0 0 200 200" aria-hidden="true">
          <defs>
            <linearGradient
              id={g('rim')}
              x1="30"
              y1="10"
              x2="170"
              y2="190"
              gradientUnits="userSpaceOnUse"
            >
              <stop offset="0" stopColor={INK.ishq} />
              <stop offset="0.55" stopColor={INK.ishqDeep} />
              <stop offset="1" stopColor="#5a0f24" />
            </linearGradient>
            <linearGradient id={g('gold')} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor="#a86f12" />
              <stop offset="0.45" stopColor="#fff4d8" />
              <stop offset="1" stopColor={INK.sona} />
            </linearGradient>
          </defs>
          <path
            className={styles.glowPink}
            d={PLATE.rim}
            fill={`url(#${g('rim')})`}
            stroke={INK.sona}
            strokeWidth="1.5"
          />
          <path
            d={PLATE.inner}
            fill="rgb(0 0 0 / 0.22)"
            stroke="rgb(255 210 122 / 0.55)"
            strokeWidth="1"
          />
          {PLATE.grips.map((d) => (
            <path key={d} d={d} fill={INK.bg} />
          ))}
          <path d={PLATE.hub} fill={`url(#${g('gold')})`} />
          <path d={PLATE.hole} fill={INK.bg} />
          <text
            className={styles.plateWord}
            x="100"
            y="22"
            textAnchor="middle"
            dominantBaseline="middle"
          >
            ISHQ
          </text>
          <text
            className={styles.plateWordSmall}
            x="100"
            y="183"
            textAnchor="middle"
            dominantBaseline="middle"
          >
            AASHIQ
          </text>
        </svg>
      )
    case 'icon':
      return (
        <div className={`${styles.iconHalo} ${styles.float}`} aria-hidden="true">
          <FunIcon id={hero.icon} size={132} />
        </div>
      )
    case 'mark':
      return (
        <svg
          className={`${styles.art} ${styles.beat}`}
          viewBox="-64 -64 640 640"
          aria-hidden="true"
        >
          <circle className={styles.ringGold} cx="256" cy="256" r="300" />
          <circle className={styles.ringPink} cx="256" cy="256" r="256" />
          <g transform="translate(64 70) scale(0.75)">
            <path className={styles.glowPink} d={HEART} fill={INK.ishq} />
            {MARK_BARS.map(([x, y, w, h, r]) => (
              <rect
                key={`${String(x)}-${String(y)}`}
                x={x}
                y={y}
                width={w}
                height={h}
                rx={r}
                fill={INK.bg}
              />
            ))}
          </g>
        </svg>
      )
    case 'months': {
      const n = hero.bars.length
      const max = Math.max(1, ...hero.bars.map((b) => b.dates))
      return (
        <svg
          className={`${styles.art} ${styles.months}`}
          viewBox={`0 0 ${String(n * 24)} 200`}
          aria-hidden="true"
        >
          {hero.bars.map((b, i) => {
            const h = Math.max(3, (b.dates / max) * 150)
            return (
              <g key={i} className={styles.bar} style={delay(i)}>
                <rect
                  x={i * 24 + 5}
                  y={178 - h}
                  width="14"
                  height={h}
                  rx="4"
                  data-best={b.best || undefined}
                  data-empty={b.dates === 0 || undefined}
                />
                {b.best ? (
                  <text className={styles.barValue} x={i * 24 + 12} y={170 - h} textAnchor="middle">
                    {b.dates}
                  </text>
                ) : null}
                <text
                  className={styles.barLabel}
                  data-best={b.best || undefined}
                  x={i * 24 + 12}
                  y="195"
                  textAnchor="middle"
                >
                  {b.label}
                </text>
              </g>
            )
          })}
        </svg>
      )
    }
    case 'flame':
      return (
        <svg className={`${styles.art} ${styles.flicker}`} viewBox="0 0 24 24" aria-hidden="true">
          <defs>
            <linearGradient
              id={g('flame')}
              x1="0"
              y1="3"
              x2="0"
              y2="21"
              gradientUnits="userSpaceOnUse"
            >
              <stop offset="0" stopColor={INK.sona} />
              <stop offset="0.5" stopColor={INK.ishq} />
              <stop offset="1" stopColor={INK.ishqDeep} />
            </linearGradient>
            <linearGradient
              id={g('core')}
              x1="0"
              y1="10"
              x2="0"
              y2="21"
              gradientUnits="userSpaceOnUse"
            >
              <stop offset="0" stopColor="#fff4d8" />
              <stop offset="1" stopColor={INK.sona} />
            </linearGradient>
          </defs>
          <path className={styles.glowPink} d={FLAME} fill={`url(#${g('flame')})`} />
          <path d={FLAME_CORE} fill={`url(#${g('core')})`} />
        </svg>
      )
    case 'trophy':
      return (
        <svg className={`${styles.art} ${styles.float}`} viewBox="0 0 200 200" aria-hidden="true">
          <defs>
            <linearGradient
              id={g('foil')}
              x1="52"
              y1="28"
              x2="148"
              y2="186"
              gradientUnits="userSpaceOnUse"
            >
              <stop offset="0" stopColor="#a86f12" />
              <stop offset="0.3" stopColor={INK.sonaSoft} />
              <stop offset="0.45" stopColor="#fff4d8" />
              <stop offset="0.6" stopColor={INK.sona} />
              <stop offset="1" stopColor="#e6a01a" />
            </linearGradient>
          </defs>
          <path
            d={TROPHY.handles}
            fill="none"
            stroke={`url(#${g('foil')})`}
            strokeWidth="9"
            strokeLinecap="round"
          />
          <g className={styles.glowGold} fill={`url(#${g('foil')})`}>
            <path d={TROPHY.cup} />
            <path d={TROPHY.stem} />
            <path d={TROPHY.base} />
          </g>
          <path d={TROPHY.heart} fill={INK.ishqDeep} />
          <path
            d={TROPHY.shine}
            fill="none"
            stroke="rgb(255 255 255 / 0.55)"
            strokeWidth="5"
            strokeLinecap="round"
          />
        </svg>
      )
    case 'body':
      return (
        <div className={styles.body} aria-hidden="true">
          <MuscleMap heat={hero.heat} size="lg" label="Saal bhar ki body" glow />
        </div>
      )
    case 'rishta': {
      const top = hero.level >= hero.of
      return (
        <div className={styles.rishta} aria-hidden="true">
          <svg className={`${styles.art} ${styles.beat}`} viewBox="0 0 512 512">
            <defs>
              <linearGradient
                id={g('r')}
                x1="0"
                y1="90"
                x2="0"
                y2="440"
                gradientUnits="userSpaceOnUse"
              >
                <stop offset="0" stopColor={top ? INK.sonaSoft : INK.ishqSoft} />
                <stop offset="0.5" stopColor={top ? INK.sona : INK.ishq} />
                <stop offset="1" stopColor={top ? '#e6a01a' : INK.ishqDeep} />
              </linearGradient>
            </defs>
            <path
              className={top ? styles.glowGold : styles.glowPink}
              d={HEART}
              fill={`url(#${g('r')})`}
            />
            <text
              className={styles.numeral}
              data-top={top || undefined}
              x="256"
              y="330"
              textAnchor="middle"
            >
              {hero.level}
            </text>
          </svg>
          <ol className={styles.pips}>
            {Array.from({ length: hero.of }, (_, i) => (
              <li
                key={i}
                data-state={i + 1 < hero.level ? 'past' : i + 1 === hero.level ? 'now' : 'next'}
              />
            ))}
          </ol>
        </div>
      )
    }
    case 'recap':
      return (
        <dl className={styles.recap} aria-hidden="true">
          {hero.rows.map((r, i) => (
            <div key={r.label} className={styles.recapRow} style={delay(i)}>
              <dt>{r.label}</dt>
              <dd className="num" data-first={i === 0 || undefined}>
                {r.value}
              </dd>
            </div>
          ))}
        </dl>
      )
  }
}
