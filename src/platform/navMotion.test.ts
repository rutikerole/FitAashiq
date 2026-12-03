import { afterEach, describe, expect, test, vi } from 'vitest'
import { prefersReducedMotion } from './motion.ts'
import { navKind, reducedMotion, type NavKind } from './navMotion.ts'

afterEach(() => {
  delete document.documentElement.dataset.motion
  vi.unstubAllGlobals()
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
