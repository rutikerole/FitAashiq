import { Icon, type IconName } from './Icon.tsx'
import styles from './TabBar.module.css'

const TABS: { path: string; label: string; icon: IconName }[] = [
  { path: '/', label: 'Aaj', icon: 'heart' },
  { path: '/plan', label: 'Plan', icon: 'plan' },
  { path: '/progress', label: 'Progress', icon: 'chart' },
  { path: '/more', label: 'More', icon: 'grid' },
]

export function TabBar({ path }: { path: string }) {
  const active = (p: string) => (p === '/' ? path === '/' : path.startsWith(p))
  return (
    <nav className={styles.bar} aria-label="Main">
      {TABS.map((t) => (
        <a
          key={t.path}
          href={`#${t.path}`}
          className={styles.tab}
          aria-current={active(t.path) ? 'page' : undefined}
        >
          <Icon name={t.icon} size={22} />
          {t.label}
        </a>
      ))}
    </nav>
  )
}
