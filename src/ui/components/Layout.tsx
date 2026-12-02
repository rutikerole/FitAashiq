import type { HTMLAttributes, ReactNode } from 'react'
import { Icon } from './Icon.tsx'
import styles from './Layout.module.css'

export function Screen({ children, label }: { children: ReactNode; label: string }) {
  return (
    <main className={styles.screen} aria-label={label}>
      {children}
    </main>
  )
}

export function Header({
  title,
  onBack,
  right,
}: {
  title: string
  onBack?: () => void
  right?: ReactNode
}) {
  return (
    <header className={styles.header}>
      {onBack ? (
        <button type="button" className={styles.back} onClick={onBack} aria-label="Back">
          <Icon name="back" />
        </button>
      ) : null}
      <h1 className={styles.headerTitle}>{title}</h1>
      {right}
    </header>
  )
}

export function Kicker({ children }: { children: ReactNode }) {
  return <p className={styles.kicker}>{children}</p>
}

export function Section({
  title,
  action,
  children,
}: {
  title: string
  action?: ReactNode
  children: ReactNode
}) {
  return (
    <section className={styles.section}>
      <div className={styles.sectionHead}>
        <h2 className={styles.sectionTitle}>{title}</h2>
        {action}
      </div>
      {children}
    </section>
  )
}

/** A surface. Other attributes (aria-busy, aria-label…) reach the element: dropping them was
 * invisible to TypeScript, which doesn't check dashed JSX names (pass 67). */
export function Card({
  children,
  className,
  ...rest
}: { children: ReactNode; className?: string } & HTMLAttributes<HTMLDivElement>) {
  return (
    <div {...rest} className={`${styles.card} ${className ?? ''}`}>
      {children}
    </div>
  )
}

/** A copy-bank line in the "love letter" serif. Rendered as plain text, always. */
export function LoveLine({ text }: { text: string | null }) {
  if (!text) return null
  return (
    <p className={styles.love}>
      <span className={styles.loveMark}>
        <Icon name="heart" size={18} />
      </span>
      <span>{text}</span>
    </p>
  )
}

export function Empty({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className={styles.empty}>
      <span className={styles.emptyMark} aria-hidden="true">
        <Icon name="heart" size={30} />
      </span>
      <h3>{title}</h3>
      {children}
    </div>
  )
}
