/**
 * After a dialog is removed while open, focus is left on <body>: put it back on the control
 * that opened it, if that control is still on the page. Never moves focus the person placed.
 */
export function restoreFocus(opener: Element | null) {
  setTimeout(() => {
    const active = document.activeElement
    if ((active === null || active === document.body) && opener instanceof HTMLElement)
      if (opener.isConnected) opener.focus()
  }, 0)
}
