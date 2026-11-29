import { useEffect, useId, useRef, type ReactNode } from 'react'
import { restoreFocus } from '../../platform/focus.ts'
import { armGhostGuard } from '../../platform/ghostGuard.ts'
import { Icon } from './Icon.tsx'
import styles from './Sheet.module.css'

/** The opener of a sheet just removed while open, for a sheet that replaces it (same commit). */
let handedOver: Element | null = null

/** Clicks inside a sheet this soon after it opened are the second touch of a double tap. */
export const SHEET_GUARD_MS = 250

/**
 * Bottom sheet on the native <dialog>: focus trapping, Esc to close, inert background and the
 * top layer come from the browser instead of hand-written code.
 */
export function Sheet({
  open,
  onClose,
  title,
  children,
  stepKey,
}: {
  open: boolean
  onClose: () => void
  title: string
  children: ReactNode
  /** Changes when the content is swapped in place (a second step): treated like a fresh open. */
  stepKey?: string | number
}) {
  const ref = useRef<HTMLDialogElement>(null)
  const titleId = useId()
  const openedAt = useRef(-Infinity)
  // Many sheets are closed by unmounting them while still open (no open → false change):
  // that, too, takes the sheet from under the finger.
  const isOpen = useRef(open)
  const opener = useRef<Element | null>(null)
  const bodyRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    isOpen.current = open
  }, [open])
  useEffect(
    () => () => {
      if (!isOpen.current) return
      armGhostGuard()
      // A native close returns focus to the opener; removing the dialog does not.
      restoreFocus(opener.current)
      // If another sheet replaces this one in the same commit (info → Swap), it opens with
      // focus on <body>: it inherits this opener instead.
      handedOver = opener.current
      queueMicrotask(() => {
        handedOver = null
      })
    },
    [],
  )

  useEffect(() => {
    const el = ref.current
    if (!el) return
    if (open && !el.open) {
      const active = document.activeElement
      opener.current =
        (active === null || active === document.body) && handedOver ? handedOver : active
      openedAt.current = performance.now()
      armGhostGuard(SHEET_GUARD_MS) // one marker (<html data-ghost>) for every guard window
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

  // A second step replaces the buttons under the finger, just like opening the sheet did.
  // Compared with the previous key, not a "first run" flag: React's StrictMode runs effects
  // twice in development, which would otherwise arm the guard on every mount.
  const lastStep = useRef(stepKey)
  useEffect(() => {
    if (lastStep.current === stepKey) return
    lastStep.current = stepKey
    openedAt.current = performance.now()
    armGhostGuard(SHEET_GUARD_MS)
    // The control that changed the step is usually gone: if focus fell to <body>, keyboard and
    // screen-reader users would lose their place. Put it on the new step's marked control
    // (data-autofocus), else its first button.
    const active = document.activeElement
    if (active === null || active === document.body) {
      const root = bodyRef.current
      const target =
        root?.querySelector<HTMLElement>('[data-autofocus]') ??
        root?.querySelector<HTMLElement>('button')
      target?.focus()
    }
  }, [stepKey])

  // A sheet opens under the finger: the second touch of the double tap that opened it must not
  // press whatever is now there (a delete link, the backdrop, an option). For SHEET_GUARD_MS
  // after opening, clicks inside the sheet are swallowed before React or the backdrop sees them.
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const onCapture = (e: MouseEvent) => {
      // Keyboard-activated clicks (detail 0) are deliberate, never a double tap's second touch.
      if (e.detail !== 0 && performance.now() - openedAt.current < SHEET_GUARD_MS) {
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
          <div ref={bodyRef} className={styles.body}>
            {children}
          </div>
        </>
      ) : null}
    </dialog>
  )
}
