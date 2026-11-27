// @vitest-environment node
import { describe, expect, test } from 'vitest'
import { candidates } from '../engine/candidates.ts'
import { contextFrom } from '../engine/context.ts'
import { makeProfile } from '../test/fixtures.ts'
import type { EquipmentId, RegionId } from '../types.ts'
import { EXERCISES } from './exercises.ts'
import { LYING_EXERCISES } from './positions.ts'
import { REGION_IDS, REGIONS } from './regions.ts'

describe('exercise library integrity', () => {
  const ids = new Set(EXERCISES.map((e) => e.id))

  test('has a large, unique library', () => {
    expect(EXERCISES.length).toBeGreaterThanOrEqual(150)
    expect(ids.size).toBe(EXERCISES.length)
  })

  test.each(EXERCISES.map((e) => [e.id, e] as const))('%s is well-formed', (_, e) => {
    expect(e.id).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/)
    const primaries = Object.entries(e.targets).filter(([, w]) => w === 1)
    expect(primaries).toHaveLength(1)
    for (const r of Object.keys(e.targets)) expect(REGION_IDS).toContain(r)
    expect(e.repRange[0]).toBeGreaterThan(0)
    expect(e.repRange[1]).toBeGreaterThanOrEqual(e.repRange[0])
    expect(e.cues.length).toBeGreaterThanOrEqual(2)
    expect(e.mistakes.length).toBeGreaterThanOrEqual(2)
    for (const c of e.cues) expect(c.length).toBeLessThanOrEqual(60)
    for (const m of e.mistakes) expect(m.length).toBeLessThanOrEqual(70)
    if (e.easier) expect(ids.has(e.easier)).toBe(true)
    if (e.harder) expect(ids.has(e.harder)).toBe(true)
    expect(new Set(e.equipment).size).toBe(e.equipment.length)
  })

  test('every ladder climbs within one region (graduation never changes a slot’s region)', () => {
    const primary = (id: string) =>
      Object.entries(EXERCISES.find((e) => e.id === id)?.targets ?? {}).find(
        ([, w]) => w === 1,
      )?.[0]
    for (const e of EXERCISES)
      if (e.harder) expect(primary(e.harder), `${e.id} → ${e.harder}`).toBe(primary(e.id))
  })

  test('lying-exercise list only names real exercises', () => {
    for (const id of LYING_EXERCISES) expect(ids.has(id)).toBe(true)
  })

  test('region weights: every group with targets sums sensibly', () => {
    expect(REGIONS).toHaveLength(24)
    for (const r of REGIONS) expect(r.weight).toBeGreaterThanOrEqual(0)
  })

  // Coverage matrix from RESEARCH §B.3: what each equipment profile can train.
  const profiles: [string, EquipmentId[] | 'gym', number][] = [
    ['full gym', 'gym', 4],
    ['home dumbbells + bench', ['dumbbell', 'bench'], 1],
  ]
  test.each(profiles)('%s has options for every region', (_, kit, min) => {
    const ctx = contextFrom(
      makeProfile({
        experience: 'advanced',
        equipment: kit === 'gym' ? 'gym' : 'home',
        extras: kit === 'gym' ? [] : kit,
      }),
    )
    for (const r of REGION_IDS) {
      expect(candidates(r, 'accessory', ctx).length, r).toBeGreaterThanOrEqual(min)
    }
  })

  test('bodyweight + bar + band + chair covers every region', () => {
    const ctx = contextFrom(
      makeProfile({
        equipment: 'bodyweight',
        extras: ['pullup_bar', 'band', 'bench'],
        experience: 'advanced',
      }),
    )
    const missing: RegionId[] = REGION_IDS.filter(
      (r) => candidates(r, 'accessory', ctx).length === 0,
    )
    expect(missing).toEqual([])
  })

  test('every region keeps a safe option for each injured joint (full gym)', () => {
    for (const joint of ['shoulder', 'elbow', 'wrist', 'lower_back', 'hip', 'knee'] as const) {
      const ctx = contextFrom(makeProfile({ injuries: [joint], experience: 'advanced' }))
      for (const r of REGION_IDS)
        expect(candidates(r, 'accessory', ctx).length, `${joint}/${r}`).toBeGreaterThan(0)
    }
  })
})
