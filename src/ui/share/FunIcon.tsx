import { FUN_ICON_GRID, FUN_ICON_STROKE, FUN_ICONS, type FunIconId } from '../../core/fun/icons.ts'
import styles from './FunIcon.module.css'

/**
 * The fun line's picture, drawn in code (ADR-029): the same pink and gold lines on every phone,
 * where an emoji would be each phone's own drawing. Decorative: the line beside it says it all.
 */
export function FunIcon({ id, size = 44 }: { id: FunIconId; size?: number }) {
  const icon = FUN_ICONS[id]
  return (
    <svg
      className={styles.icon}
      viewBox={`0 0 ${String(FUN_ICON_GRID)} ${String(FUN_ICON_GRID)}`}
      width={size}
      height={size}
      strokeWidth={FUN_ICON_STROKE}
      aria-hidden="true"
      focusable="false"
      data-icon={id}
    >
      <path className={styles.pink} d={icon.pink} />
      <path className={styles.gold} d={icon.gold} />
    </svg>
  )
}
