import { Icon, type IconName } from './Icon.tsx'
import styles from './TabBar.module.css'

const TABS: { path: string; label: string; icon: IconName }[] = [
  { path: '/', label: 'Aaj', icon: 'heart' },
  { path: '/plan', label: 'Plan', icon: 'plan' },
  { path: '/progress', label: 'Progress', icon: 'chart' },
  { path: '/more', label: 'More', icon: 'grid' },
]

/** `current`: the tab of the screen actually shown (router's `screenOf`), or null for none. */
export function TabBar({ current }: { current: string | null }) {
  const at = TABS.findIndex((t) => t.path === current)
  return (
    <nav className={styles.bar} aria-label="Main">
      {/* The lit tab's pill: one shape that slides between tabs (transform only). */}
      <span
        className={styles.pill}
        aria-hidden="true"
        data-on={at >= 0}
        style={{ transform: `translateX(${String(Math.max(at, 0) * 100)}%)` }}
      />
      {TABS.map((t) => (
        <a
          key={t.path}
          href={`#${t.path}`}
          className={styles.tab}
          aria-current={t.path === current ? 'page' : undefined}
        >
          <Icon name={t.icon} size={22} />
          {t.label}
        </a>
      ))}
    </nav>
  )
}
