import { expect, test } from 'vitest'
import { screenOf } from './router.ts'

test('a mistyped link is titled and tabbed as the Home it shows, not as a near-miss', () => {
  for (const path of ['/progressx', '/morefoo', '/plan?x=1', '/plan/foo', '/progress/exercise/%zz'])
    expect(screenOf(path)).toEqual({ title: 'Aaj', tab: '/' })
  expect(screenOf('/progress/exercise/squat')).toEqual({ title: 'Progress', tab: '/progress' })
  expect(screenOf('/plan/why')).toEqual({ title: 'Why this plan', tab: '/plan' })
  expect(screenOf('/workout')).toEqual({ title: 'Workout', tab: null })
})
