import { act, renderHook } from '@testing-library/react'
import { afterEach, describe, expect, test, vi } from 'vitest'
import { ghostGuardActive, GHOST_MS } from '../platform/ghostGuard.ts'
import { currentEntrance, navigate, screenOf, usePath } from './router.ts'

test('a mistyped link is titled and tabbed as the Home it shows, not as a near-miss', () => {
  for (const path of ['/progressx', '/morefoo', '/plan?x=1', '/plan/foo', '/progress/exercise/%zz'])
    expect(screenOf(path)).toEqual({ title: 'Aaj', tab: '/' })
  expect(screenOf('/progress/exercise/squat')).toEqual({ title: 'Progress', tab: '/progress' })
  expect(screenOf('/plan/why')).toEqual({ title: 'Why this plan', tab: '/plan' })
  expect(screenOf('/workout')).toEqual({ title: 'Workout', tab: null })
})

test('the title and tab follow what App shows first: onboarding before a plan, then a safety block', () => {
  expect(screenOf('/progress', { setUp: false, blocked: false })).toEqual({
    title: 'Welcome',
    tab: null,
  })
  expect(screenOf('/plan', { setUp: true, blocked: true })).toEqual({
    title: 'Health check first',
    tab: null,
  })
  expect(screenOf('/more', { setUp: true, blocked: true })).toEqual({ title: 'More', tab: '/more' })
})

describe('usePath and screen entrances (ADR-031)', () => {
  afterEach(() => {
    delete (document as unknown as Record<string, unknown>).startViewTransition
    delete document.documentElement.dataset.motion
    vi.unstubAllGlobals()
    window.history.replaceState(null, '', '#/')
  })

  test('the path follows the hash at once: nothing holds the outgoing screen', () => {
    vi.stubGlobal('matchMedia', () => ({ matches: false }))
    // A browser with the View Transitions API (one that never calls back): it is not used. While
    // one runs, taps go to the page root and are lost (pass 78).
    const startViewTransition = vi.fn(() => ({
      skipTransition: () => undefined,
      ready: new Promise(() => undefined),
      updateCallbackDone: new Promise(() => undefined),
      finished: new Promise(() => undefined),
    }))
    Object.assign(document, { startViewTransition })
    window.history.replaceState(null, '', '#/plan')
    const { result } = renderHook(() => usePath())
    expect(result.current).toBe('/plan')
    act(() => {
      navigate('/progress', { replace: true })
    })
    expect(result.current).toBe('/progress')
    act(() => {
      navigate('/progress/exercise/squat', { replace: true })
    })
    expect(result.current).toBe('/progress/exercise/squat')
    expect(startViewTransition).not.toHaveBeenCalled()
  })

  test('each navigation names its entrance, once; the first screen of a launch has none', async () => {
    vi.stubGlobal('matchMedia', () => ({ matches: false }))
    window.history.replaceState(null, '', '#/')
    vi.resetModules() // a fresh launch
    const { currentEntrance, entranceDone, navigate, usePath } = await import('./router.ts')
    const { result } = renderHook(() => ({ path: usePath(), entrance: currentEntrance() }))
    expect(result.current.entrance.kind).toBeNull()
    const first = result.current.entrance.seq
    act(() => {
      navigate('/progress', { replace: true })
    })
    expect(result.current.path).toBe('/progress')
    expect(result.current.entrance).toEqual({ kind: 'tab-fwd', seq: first + 1 })
    act(() => {
      navigate('/progress/exercise/squat', { replace: true })
    })
    expect(result.current.entrance).toEqual({ kind: 'push', seq: first + 2 })
    // The screen is in: a later swap without a navigation (the same seq) does not slide.
    entranceDone(currentEntrance().seq)
    expect(currentEntrance()).toEqual({ kind: null, seq: first + 2 })
    act(() => {
      navigate('/progress', { replace: true })
    })
    expect(result.current.entrance).toEqual({ kind: 'pop', seq: first + 3 })
  })

  test('under reduced motion (the in-app setting or the OS) a navigation has no entrance', () => {
    vi.stubGlobal('matchMedia', () => ({ matches: false }))
    document.documentElement.dataset.motion = 'reduced'
    window.history.replaceState(null, '', '#/')
    const { result } = renderHook(() => ({ path: usePath(), entrance: currentEntrance() }))
    act(() => {
      navigate('/more', { replace: true })
    })
    expect(result.current.path).toBe('/more')
    expect(result.current.entrance.kind).toBeNull()
    delete document.documentElement.dataset.motion
    vi.stubGlobal('matchMedia', (q: string) => ({ matches: q.includes('reduce') }))
    act(() => {
      navigate('/plan', { replace: true })
    })
    expect(result.current.entrance.kind).toBeNull()
    // The app set to full motion overrides the OS.
    document.documentElement.dataset.motion = 'full'
    act(() => {
      navigate('/progress', { replace: true })
    })
    expect(result.current.entrance.kind).toBe('tab-fwd')
  })

  test('the ghost guard is on from the moment a screen change starts (pass 77)', async () => {
    window.history.replaceState(null, '', '#/')
    renderHook(() => usePath())
    await new Promise((r) => setTimeout(r, GHOST_MS + 20)) // nothing armed before
    expect(ghostGuardActive()).toBe(false)
    act(() => {
      navigate('/progress', { replace: true })
    })
    expect(ghostGuardActive()).toBe(true)
  })
})
