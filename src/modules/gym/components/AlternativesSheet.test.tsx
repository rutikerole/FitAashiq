import { render, screen } from '@testing-library/react'
import { expect, test } from 'vitest'
import { REGION_IDS } from '../../../core/data/regions.ts'
import { candidates } from '../../../core/engine/candidates.ts'
import { contextFrom } from '../../../core/engine/context.ts'
import { makeProfile } from '../../../core/test/fixtures.ts'
import type { SlotRole } from '../../../core/types.ts'
import { AlternativesSheet } from './AlternativesSheet.tsx'

const ROLES: SlotRole[] = ['main', 'secondary', 'accessory']
const sheet = (
  ctx: ReturnType<typeof contextFrom>,
  region: (typeof REGION_IDS)[number],
  role: SlotRole,
  currentId: string,
) =>
  render(
    <AlternativesSheet
      open
      onClose={() => undefined}
      region={region}
      role={role}
      ctx={ctx}
      currentId={currentId}
      scopes={['always']}
      onPick={() => undefined}
    />,
  )

test('a swap with nothing else to offer says so, instead of a lone row that does nothing', () => {
  const base = makeProfile({})
  const ctx = contextFrom({
    ...base,
    health: { ...base.health, pregnant: true, clearedAt: Date.now() },
  })
  const only = REGION_IDS.flatMap((region) => ROLES.map((role) => ({ region, role }))).find(
    ({ region, role }) => candidates(region, role, ctx).length === 1,
  )
  if (!only) throw new Error('no single-option slot in pregnancy mode')
  const current = candidates(only.region, only.role, ctx)[0]?.id ?? ''
  const view = sheet(ctx, only.region, only.role, current)
  expect(screen.getByText(/Abhi koi aur option nahi/)).toBeTruthy()
  view.unmount()
  // The control: a slot with real alternatives shows no such line.
  const gym = contextFrom(makeProfile({ equipment: 'gym' }))
  sheet(gym, 'quads', 'main', candidates('quads', 'main', gym)[0]?.id ?? '')
  expect(screen.queryByText(/Abhi koi aur option nahi/)).toBeNull()
})
