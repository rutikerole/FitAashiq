import { useCallback, useMemo, useState, type ReactNode } from 'react'
import { Icon } from './Icon.tsx'
import { ToastContext, type Show, type ToastTone } from './toastContext.ts'
import styles from './Toast.module.css'

interface ToastItem {
  id: number
  text: string
  tone: ToastTone
}

/** Short, non-blocking messages. One aria-live region announces them to screen readers. */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([])
  const show = useCallback<Show>((text, tone = 'love') => {
    const id = Date.now() + Math.random()
    setItems((list) => [...list.slice(-1), { id, text, tone }])
    setTimeout(() => {
      setItems((list) => list.filter((t) => t.id !== id))
    }, 3600)
  }, [])
  const value = useMemo(() => show, [show])
  return (
    <ToastContext value={value}>
      {children}
      <div className={styles.region} role="status" aria-live="polite">
        {items.map((t) => (
          <div key={t.id} className={`${styles.toast} ${t.tone === 'gold' ? styles.gold : ''}`}>
            {t.tone !== 'plain' ? (
              <Icon name={t.tone === 'gold' ? 'sparkle' : 'heart'} size={20} />
            ) : null}
            <span className={t.tone === 'love' ? styles.love : undefined}>{t.text}</span>
          </div>
        ))}
      </div>
    </ToastContext>
  )
}
