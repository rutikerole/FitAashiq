import { act, renderHook } from '@testing-library/react'
import { afterEach, describe, expect, test } from 'vitest'
import { ghostGuardActive, GHOST_MS } from '../platform/ghostGuard.ts'
import { navigate, screenOf, usePath } from './router.ts'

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

type VtDoc = Record<string, unknown>

describe('usePath with screen transitions (ADR-031)', () => {
  afterEach(() => {
    delete (document as unknown as VtDoc).startViewTransition
    delete document.documentElement.dataset.nav
    window.history.replaceState(null, '', '#/')
  })

  test('without the API, the path follows the hash at once, as before', () => {
    window.history.replaceState(null, '', '#/plan')
    const { result } = renderHook(() => usePath())
    expect(result.current).toBe('/plan')
    act(() => {
      navigate('/progress', { replace: true })
    })
    expect(result.current).toBe('/progress')
    expect(document.documentElement.dataset.nav).toBeUndefined()
  })

  test('with it, the outgoing screen is held while the browser captures it, then the new one shows', async () => {
    window.history.replaceState(null, '', '#/')
    const { result } = renderHook(() => usePath())
    const pending: (() => Promise<void>)[] = []
    ;(document as unknown as VtDoc).startViewTransition = (cb: () => Promise<void>) => {
      pending.push(cb)
      return {
        skipTransition: () => undefined,
        ready: Promise.resolve(),
        updateCallbackDone: Promise.resolve(),
        finished: new Promise(() => undefined),
      }
    }
    act(() => {
      navigate('/progress', { replace: true })
    })
    expect(pending).toHaveLength(1)
    expect(document.documentElement.dataset.nav).toBe('tab-fwd')
    expect(result.current).toBe('/') // still the outgoing screen while it is captured
    await act(async () => {
      await pending[0]?.()
    })
    expect(result.current).toBe('/progress')
  })

  test('the ghost guard is on from the moment a screen change starts, not once it renders (pass 77)', async () => {
    window.history.replaceState(null, '', '#/')
    renderHook(() => usePath())
    await new Promise((r) => setTimeout(r, GHOST_MS + 20)) // nothing armed before
    expect(ghostGuardActive()).toBe(false)
    ;(document as unknown as VtDoc).startViewTransition = () => ({
      // The browser is still capturing the old screen: the new one has not rendered yet.
      skipTransition: () => undefined,
      ready: Promise.resolve(),
      updateCallbackDone: Promise.resolve(),
      finished: new Promise(() => undefined),
    })
    act(() => {
      navigate('/progress', { replace: true })
    })
    expect(ghostGuardActive()).toBe(true)
  })
})
