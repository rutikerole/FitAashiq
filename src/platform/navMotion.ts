// Screen entrances (ADR-031): how a move between screens should look. The router names the kind
// of each navigation; App marks the incoming screen's wrapper with it (<div class="stage"
// data-nav>), and base.css slides and fades that wrapper in. Only the incoming screen moves, and
// it is the live screen from its first frame: nothing is held, captured or laid over it.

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

/**
 * `prefersReducedMotion` (motion.ts), restated: importing that module here would pull it, and the
 * hook beside it, out of its lazy chunk into the initial bundle (~0.4 KB). navMotion.test.ts
 * holds the two to the same answers.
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
