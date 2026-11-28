// App-wide "ghost tap" guard (ADR-025). When the screen changes under a finger (a sheet closes,
// the route changes, an onboarding step advances), the second touch of a double tap lands on
// whatever is now there: a "Set done", a tab, the next question's answer. For GHOST_MS after
// such a change, real taps anywhere are ignored. Programmatic clicks are never ghost taps.

// Every double tap measured (passes 16–28) had its second touch 40–135 ms after the first; a
// deliberate tap at 300 ms was sometimes eaten at 350. 250 ms keeps the margin and eats less.
export const GHOST_MS = 250

let until = 0
let timer: ReturnType<typeof setTimeout> | undefined

/** Call when the UI under the finger has just changed. */
export function armGhostGuard(ms = GHOST_MS, now: () => number = () => performance.now()) {
  until = Math.max(until, now() + ms)
  // Visible to tests (and styles): <html data-ghost> while taps are being ignored.
  document.documentElement.dataset.ghost = ''
  clearTimeout(timer)
  const check = () => {
    const left = until - now()
    if (left > 0) timer = setTimeout(check, Math.ceil(left))
    else delete document.documentElement.dataset.ghost
  }
  timer = setTimeout(check, ms)
}

export function ghostGuardActive(now = performance.now()): boolean {
  return now < until
}

const installedOn = new WeakSet<Document>()

/** Installs the capture-phase filter once per document. `trusted` is injectable for tests. */
export function installGhostGuard(
  doc: Document = document,
  trusted: (e: Event) => boolean = (e) => e.isTrusted,
) {
  if (installedOn.has(doc)) return
  installedOn.add(doc)
  doc.addEventListener(
    'click',
    (e) => {
      // A keyboard-activated click (detail 0) can't be a ghost tap: Enter right after a screen
      // change is deliberate.
      if (trusted(e) && (e as MouseEvent).detail !== 0 && ghostGuardActive()) {
        e.stopImmediatePropagation()
        e.preventDefault()
      }
    },
    true,
  )
}
