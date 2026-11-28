import { useEffect, useId, useRef, type ReactNode } from 'react'
import { armGhostGuard } from '../../platform/ghostGuard.ts'
import { Icon } from './Icon.tsx'
import styles from './Sheet.module.css'

/** Clicks inside a sheet this soon after it opened are the second touch of a double tap. */
export const SHEET_GUARD_MS = 350

/**
 * Bottom sheet on the native <dialog>: focus trapping, Esc to close, inert background and the
 * top layer come from the browser instead of hand-written code.
 */
export function Sheet({
  open,
  onClose,
  title,
  children,
}: {
  open: boolean
  onClose: () => void
  title: string
  children: ReactNode
}) {
  const ref = useRef<HTMLDialogElement>(null)
  const titleId = useId()
  const openedAt = useRef(-Infinity)

  useEffect(() => {
    const el = ref.current
    if (!el) return
    if (open && !el.open) {
      openedAt.current = performance.now()
      if (typeof el.showModal === 'function') el.showModal()
      else el.setAttribute('open', '')
    } else if (!open && el.open) {
      // The sheet vanishes from under the finger: its double tap's second touch must not
      // land on the screen beneath (a "Set done", a tab, a card).
      armGhostGuard()
      if (typeof el.close === 'function') el.close()
      else el.removeAttribute('open')
    }
  }, [open])

  // A sheet opens under the finger: the second touch of the double tap that opened it must not
  // press whatever is now there (a delete link, the backdrop, an option). For SHEET_GUARD_MS
  // after opening, clicks inside the sheet are swallowed before React or the backdrop sees them.
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const onCapture = (e: MouseEvent) => {
      if (performance.now() - openedAt.current < SHEET_GUARD_MS) {
        e.stopImmediatePropagation()
        e.preventDefault()
      }
    }
    el.addEventListener('click', onCapture, true)
    return () => {
      el.removeEventListener('click', onCapture, true)
    }
  }, [])

  // Tapping the backdrop closes the sheet (a pointer convenience; Esc and the close button
  // cover keyboard and screen-reader users).
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const onClick = (e: MouseEvent) => {
      if (e.target === el) onClose()
    }
    el.addEventListener('click', onClick)
    return () => {
      el.removeEventListener('click', onClick)
    }
  }, [onClose])

  return (
    <dialog
      ref={ref}
      className={styles.dialog}
      aria-labelledby={titleId}
      onCancel={(e) => {
        e.preventDefault()
        onClose()
      }}
    >
      {open ? (
        <>
          <div className={styles.head}>
            <h2 id={titleId} className={styles.title}>
              {title}
            </h2>
            <button type="button" onClick={onClose} aria-label="Close" className={styles.close}>
              <Icon name="close" />
            </button>
          </div>
          <div className={styles.body}>{children}</div>
        </>
      ) : null}
    </dialog>
  )
}
