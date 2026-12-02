import { afterEach, describe, expect, test, vi } from 'vitest'
import { GHOST_MS } from './ghostGuard.ts'
import { prefersReducedMotion } from './motion.ts'
import {
  navKind,
  reducedMotion,
  transitionScreen,
  TRANSITION_FALLBACK_MS,
  type NavKind,
} from './viewTransition.ts'

type Doc = Record<string, unknown>

/** A stand-in for the browser's API: records the update callback so the test decides when. */
function fakeTransitions() {
  const calls: (() => Promise<void>)[] = []
  let finish: () => void = () => undefined
  const finished = new Promise<void>((r) => {
    finish = r
  })
  ;(document as unknown as Doc).startViewTransition = (cb: () => Promise<void>) => {
    calls.push(cb)
    return {
      // A transition cut short rejects `ready`; nothing may treat that as an app error.
      skipTransition: () => undefined,
      ready: Promise.reject(new Error('skipped')),
      updateCallbackDone: Promise.resolve(),
      finished,
    }
  }
  return { calls, finish }
}

afterEach(() => {
  delete (document as unknown as Doc).startViewTransition
  delete document.documentElement.dataset.nav
  delete document.documentElement.dataset.motion
  vi.useRealTimers()
})

describe('navKind: how a move between screens should look', () => {
  test('tab to tab slides the way the tabs are laid out', () => {
    expect(navKind('/', '/progress')).toBe<NavKind>('tab-fwd')
    expect(navKind('/more', '/plan')).toBe<NavKind>('tab-back')
  })
  test('deeper screens push in, shallower ones pop out', () => {
    expect(navKind('/progress', '/progress/exercise/squat')).toBe<NavKind>('push')
    expect(navKind('/', '/yaadein')).toBe<NavKind>('push')
    expect(navKind('/', '/workout')).toBe<NavKind>('push')
    expect(navKind('/workout', '/summary/abc')).toBe<NavKind>('push')
    expect(navKind('/summary/abc', '/')).toBe<NavKind>('pop')
    expect(navKind('/plan/why', '/plan')).toBe<NavKind>('pop')
  })
  test('returning to the screen you came from reads as going back, whatever the depths', () => {
    expect(navKind('/plan/why', '/plan/ready', '/plan/ready')).toBe<NavKind>('pop')
    expect(navKind('/plan/ready', '/plan/why')).toBe<NavKind>('push')
  })
})

describe('transitionScreen', () => {
  test('without the View Transitions API the screen changes at once, exactly as before', () => {
    const update = vi.fn()
    expect(transitionScreen('push', update)).toBe(false)
    expect(update).toHaveBeenCalledTimes(1)
    expect(document.documentElement.dataset.nav).toBeUndefined()
  })

  test('reduced motion (the in-app setting) never starts one, even where it is supported', () => {
    const { calls } = fakeTransitions()
    document.documentElement.dataset.motion = 'reduced'
    const update = vi.fn()
    expect(transitionScreen('push', update)).toBe(false)
    expect(update).toHaveBeenCalledTimes(1)
    expect(calls).toHaveLength(0)
  })

  test('reduced motion (the OS setting) never starts one either', () => {
    const { calls } = fakeTransitions()
    vi.stubGlobal('matchMedia', (q: string) => ({ matches: q.includes('reduce') }))
    const update = vi.fn()
    expect(transitionScreen('tab-fwd', update)).toBe(false)
    expect(update).toHaveBeenCalledTimes(1)
    expect(calls).toHaveLength(0)
    vi.unstubAllGlobals()
  })

  test('where supported, the update runs inside the transition, once, marked with its kind', async () => {
    const { calls, finish } = fakeTransitions()
    const unhandled = vi.fn()
    window.addEventListener('unhandledrejection', unhandled)
    const update = vi.fn()
    expect(transitionScreen('pop', update)).toBe(true)
    expect(document.documentElement.dataset.nav).toBe('pop')
    expect(update).not.toHaveBeenCalled() // the browser is still capturing the old screen
    await calls[0]?.()
    expect(update).toHaveBeenCalledTimes(1)
    finish()
    await new Promise((r) => setTimeout(r, 0))
    expect(document.documentElement.dataset.nav).toBeUndefined()
    // The rejected `ready` of a skipped transition never reaches the app's error toast.
    expect(unhandled).not.toHaveBeenCalled()
    window.removeEventListener('unhandledrejection', unhandled)
  })

  test('if the browser never calls back, the screen still changes, and only once', async () => {
    vi.useFakeTimers()
    const { calls } = fakeTransitions()
    const update = vi.fn()
    transitionScreen('push', update)
    vi.advanceTimersByTime(TRANSITION_FALLBACK_MS)
    expect(update).toHaveBeenCalledTimes(1)
    vi.useRealTimers()
    await calls[0]?.() // a late callback is harmless
    expect(update).toHaveBeenCalledTimes(1)
  })

  test('if starting one throws, the screen changes at once', () => {
    ;(document as unknown as Doc).startViewTransition = () => {
      throw new Error('InvalidStateError')
    }
    const update = vi.fn()
    expect(transitionScreen('push', update)).toBe(false)
    expect(update).toHaveBeenCalledTimes(1)
    expect(document.documentElement.dataset.nav).toBeUndefined()
  })
})

test('reducedMotion gives the same answers as motion.ts prefersReducedMotion', () => {
  for (const mode of [undefined, 'reduced', 'full'] as const)
    for (const os of [false, true]) {
      if (mode) document.documentElement.dataset.motion = mode
      else delete document.documentElement.dataset.motion
      vi.stubGlobal('matchMedia', () => ({ matches: os }))
      expect(reducedMotion()).toBe(prefersReducedMotion())
      vi.unstubAllGlobals()
    }
})

test('an earlier transition finishing never strips the marker a newer one of the same kind set (pass 77)', async () => {
  vi.stubGlobal('matchMedia', () => ({ matches: false }))
  const finishes: (() => void)[] = []
  ;(document as unknown as Doc).startViewTransition = (cb: () => Promise<void>) => {
    void cb()
    return {
      skipTransition: () => undefined,
      ready: Promise.resolve(),
      updateCallbackDone: Promise.resolve(),
      finished: new Promise<void>((r) => finishes.push(r)),
    }
  }
  transitionScreen('push', () => undefined)
  transitionScreen('push', () => undefined) // skips the first, same kind
  finishes[0]?.() // the first one's finished settles while the second still runs
  await new Promise((r) => setTimeout(r, 0))
  expect(document.documentElement.dataset.nav).toBe('push')
  finishes[1]?.()
  await new Promise((r) => setTimeout(r, 0))
  expect(document.documentElement.dataset.nav).toBeUndefined()
})

test('no transition outlives the ghost guard: past it a deliberate tap must land (pass 76)', async () => {
  vi.useFakeTimers()
  vi.stubGlobal('matchMedia', () => ({ matches: false }))
  const skips: number[] = []
  let finish: () => void = () => undefined
  ;(document as unknown as Doc).startViewTransition = (cb: () => Promise<void>) => {
    void cb()
    return {
      skipTransition: () => skips.push(Date.now()),
      ready: Promise.resolve(),
      updateCallbackDone: Promise.resolve(),
      finished: new Promise<void>((r) => {
        finish = r
      }),
    }
  }
  const t0 = Date.now()
  transitionScreen('tab-fwd', () => undefined)
  vi.advanceTimersByTime(GHOST_MS - 1)
  expect(skips).toEqual([])
  vi.advanceTimersByTime(1)
  expect(skips).toEqual([t0 + GHOST_MS])
  // One that finishes in time is never skipped.
  skips.length = 0
  transitionScreen('tab-back', () => undefined)
  finish()
  await vi.advanceTimersByTimeAsync(GHOST_MS + 10)
  expect(skips).toEqual([])
})
