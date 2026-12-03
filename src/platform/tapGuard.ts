/**
 * Double-tap guard for buttons that record something (a set, an effort rating). Arming it
 * starts a short window in which further taps are ignored. The clock lives here, outside
 * component code.
 */
export interface TapGuard {
  /**
   * Starts the window, or extends one already running; `onEnd` (the latest one given) runs once,
   * when the window has passed. `forMs` sets this arm's length (longer for a layout that moved on
   * its own, ADR-028). A window never ends earlier than an earlier arm said: a later, shorter arm
   * cannot cut a longer one short.
   */
  arm: (onEnd: () => void, forMs?: number) => void
  /** True while taps should be ignored. */
  active: () => boolean
}

export function createTapGuard(ms: number, now: () => number = () => performance.now()): TapGuard {
  let until = 0
  let timer: ReturnType<typeof setTimeout> | undefined
  return {
    arm(onEnd, forMs = ms) {
      until = Math.max(until, now() + forMs)
      clearTimeout(timer)
      // Timers may fire a hair before the clock says the window is over: check, and wait out
      // the remainder instead of giving up (a dropped end would leave the button stuck).
      const check = () => {
        const left = until - now()
        if (left > 0) timer = setTimeout(check, Math.ceil(left))
        else {
          timer = undefined
          onEnd()
        }
      }
      timer = setTimeout(check, Math.ceil(until - now()))
    },
    active: () => now() < until,
  }
}
