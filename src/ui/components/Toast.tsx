import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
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

/** An open dialog that makes the rest of the page inert (`showModal`, or the no-modal fallback). */
function isModal(d: HTMLDialogElement): boolean {
  if (!d.open || !d.isConnected) return false
  // Without a native modal (the fallback sets `open`), an open dialog is still the one in front.
  if (typeof d.showModal !== 'function') return true
  try {
    return d.matches(':modal')
  } catch {
    return true // a browser that cannot answer: assume it is
  }
}

/**
 * Keeps the one toast region where it can be seen and heard (device pass 87). A modal <dialog>
 * (a sheet, the level-up ceremony) sits in the browser's top layer, above anything in the page,
 * and makes the rest of the page inert, hidden from screen readers too. So while one is open the
 * region lives inside the top-most one; with none, at the end of <body>. It is shown as a manual
 * popover where the browser has them: that lifts it into the top layer above the dialog it sits
 * in, free of the sheet's clipping and its opening slide, and, being inside the modal dialog, it
 * is not inert. The node is moved, never recreated, so there is only ever one live region.
 */
function followModals(region: HTMLElement): () => void {
  let stack: HTMLDialogElement[] = [] // open modal dialogs, in the order they opened
  const place = () => {
    stack = stack.filter(isModal)
    for (const d of document.querySelectorAll('dialog')) {
      if (isModal(d) && !stack.includes(d)) stack.push(d)
    }
    const home = stack.at(-1) ?? document.body
    if (region.parentNode !== home) home.append(region) // a popover moved is a popover closed
    if (typeof region.showPopover === 'function' && !region.matches(':popover-open')) {
      try {
        region.showPopover()
      } catch {
        // Not shown as a popover: still in the right dialog, drawn as an ordinary fixed box.
      }
    }
  }
  place()
  // Dialogs open and close by their `open` attribute, and many are removed while still open.
  const watch = new MutationObserver(place)
  watch.observe(document.body, {
    subtree: true,
    childList: true,
    attributes: true,
    attributeFilter: ['open'],
  })
  return () => {
    watch.disconnect()
    region.remove()
  }
}

/** Short, non-blocking messages. One aria-live region announces them to screen readers. */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([])
  // The live region itself: made once, then moved between the page and open modals.
  const [region] = useState(() => {
    const el = document.createElement('div')
    el.className = styles.region ?? ''
    el.setAttribute('role', 'status')
    el.setAttribute('aria-live', 'polite')
    // Only where popovers exist: elsewhere the attribute would hide it with nothing to show it.
    if (typeof el.showPopover === 'function') el.setAttribute('popover', 'manual')
    return el
  })
  useEffect(() => followModals(region), [region])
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
      {createPortal(
        items.map((t) => (
          <div key={t.id} className={`${styles.toast} ${t.tone === 'gold' ? styles.gold : ''}`}>
            {t.tone !== 'plain' ? (
              <Icon name={t.tone === 'gold' ? 'sparkle' : 'heart'} size={20} />
            ) : null}
            <span className={t.tone === 'love' ? styles.love : undefined}>
              <Spoken shown={t.text} spoken={t.spoken} />
            </span>
          </div>
        )),
        region,
      )}
    </ToastContext>
  )
}
