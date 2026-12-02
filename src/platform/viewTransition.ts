// Screen transitions (ADR-031): the View Transitions API as progressive enhancement around the
// hash router. Where it is missing, under reduced motion, or in a hidden tab, the screen changes
// at once, exactly as before. The look lives in base.css (::view-transition-*, by <html data-nav>).

import { GHOST_MS } from './ghostGuard.ts'

export type NavKind = 'push' | 'pop' | 'tab-fwd' | 'tab-back'

const TABS = ['/', '/plan', '/progress', '/more']

const bare = (path: string) => path.split('?')[0] ?? path

/** Tab roots are 0; every other screen is as deep as its path ('/plan/why' is 2). */
function depth(path: string): number {
  const p = bare(path)
  return TABS.includes(p) ? 0 : p.split('/').length - 1
}

/**
 * How a move from one path to another should look. `back` is the screen before `from` (the one
 * a back button returns to): arriving there reads as going back, whatever the depths say.
 */
export function navKind(from: string, to: string, back?: string): NavKind {
  const a = TABS.indexOf(bare(from))
  const b = TABS.indexOf(bare(to))
  if (a >= 0 && b >= 0) return b > a ? 'tab-fwd' : 'tab-back'
  if (back !== undefined && bare(to) === bare(back)) return 'pop'
  return depth(to) < depth(from) ? 'pop' : 'push'
}

interface ViewTransitionLike {
  skipTransition: () => void
  ready: Promise<unknown>
  finished: Promise<unknown>
  updateCallbackDone: Promise<unknown>
}
type StartViewTransition = (this: Document, update: () => Promise<void>) => ViewTransitionLike

/**
 * `prefersReducedMotion` (motion.ts), restated: importing that module here would pull it, and the
 * hook beside it, out of its lazy chunk into the initial bundle (~0.4 KB). motion.test.ts holds
 * the two to the same answers.
 */
export function reducedMotion(doc: Document = document): boolean {
  const mode = doc.documentElement.dataset.motion
  if (mode === 'reduced') return true
  if (mode === 'full') return false
  return (
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  )
}

/** Counts transitions started, so only the newest one clears `data-nav` (pass 77). */
let latest = 0

/** The longest a screen change waits for the browser to call back before it happens anyway. */
export const TRANSITION_FALLBACK_MS = 300

/**
 * Runs `update` (which changes the screen) inside a view transition when one can run, else at
 * once. Returns whether a transition was started. The update runs exactly once either way.
 */
export function transitionScreen(kind: NavKind, update: () => void, doc: Document = document) {
  const vt = doc as Document & { startViewTransition?: StartViewTransition }
  if (
    typeof vt.startViewTransition !== 'function' ||
    doc.visibilityState === 'hidden' ||
    reducedMotion(doc)
  ) {
    update()
    return false
  }
  let done = false
  const run = () => {
    if (done) return
    done = true
    update()
  }
  // The browser has frozen the old screen. React renders a store change in a microtask, so by the
  // next task the new screen is in the DOM, and the browser captures it then. (flushSync would
  // pull react-dom's 0.4 KB top-level module into the initial bundle for the same result.)
  const swap = () =>
    new Promise<void>((resolve) => {
      run()
      setTimeout(resolve, 0)
    })
  const root = doc.documentElement
  root.dataset.nav = kind
  const mine = ++latest
  try {
    const t = vt.startViewTransition(swap)
    // Only the newest transition clears the marker: an earlier one finishing (skipped by this
    // one) must not strip the kind this one is animating with, even when both are the same kind.
    const clear = () => {
      if (latest === mine) delete root.dataset.nav
    }
    // A transition cut short (another navigation, a hidden tab) rejects `ready`: that is not an
    // error, and must never reach the app's unhandled-rejection toast.
    t.ready.catch(() => undefined)
    t.updateCallbackDone.catch(() => undefined)
    // While a transition runs, the browser sends taps to the page root, not to the new screen. So
    // no transition outlives the ghost guard (armed as the change starts, router.ts): past it, a
    // tap is deliberate and must land. A heavy screen on a slow phone ran ~60 ms over and ate
    // taps v1 took (pass 76). Skipping only trims the last frames of a slide.
    const cap = setTimeout(() => {
      t.skipTransition()
    }, GHOST_MS)
    const end = () => {
      clearTimeout(cap)
      clear()
    }
    t.finished.then(end, end)
  } catch {
    delete root.dataset.nav
    run()
    return false
  }
  // Belt and braces: the screen never waits on the browser for longer than this.
  setTimeout(run, TRANSITION_FALLBACK_MS)
  return true
}
