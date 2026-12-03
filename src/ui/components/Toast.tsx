import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { reasonOf } from '../../app/errors.ts'
import { Icon } from './Icon.tsx'
import { Spoken } from './Spoken.tsx'
import { ToastContext, type Show, type ToastTone } from './toastContext.ts'
import styles from './Toast.module.css'

interface ToastItem {
  id: number
  text: string
  spoken: string
  tone: ToastTone
}

/** Short, non-blocking messages. One aria-live region announces them to screen readers. */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([])
  const show = useCallback<Show>((text, tone = 'love', spoken = text) => {
    const id = Date.now() + Math.random()
    setItems((list) => [...list.slice(-1), { id, text, spoken, tone }])
    setTimeout(() => {
      setItems((list) => list.filter((t) => t.id !== id))
    }, 3600)
  }, [])
  const value = useMemo(() => show, [show])
  // The backstop for every write that has no handler of its own (a rating, a rest change, a
  // setting): a failure is shown with its reason, never swallowed.
  useEffect(() => {
    const onRejection = (e: PromiseRejectionEvent) => {
      show(`Kuch galat hua (${reasonOf(e.reason)}). Please try again.`, 'plain')
    }
    window.addEventListener('unhandledrejection', onRejection)
    return () => {
      window.removeEventListener('unhandledrejection', onRejection)
    }
  }, [show])
  return (
    <ToastContext value={value}>
      {children}
      <div className={styles.region} role="status" aria-live="polite">
        {items.map((t) => (
          <div key={t.id} className={`${styles.toast} ${t.tone === 'gold' ? styles.gold : ''}`}>
            {t.tone !== 'plain' ? (
              <Icon name={t.tone === 'gold' ? 'sparkle' : 'heart'} size={20} />
            ) : null}
            <span className={t.tone === 'love' ? styles.love : undefined}>
              <Spoken shown={t.text} spoken={t.spoken} />
            </span>
          </div>
        ))}
      </div>
    </ToastContext>
  )
}
