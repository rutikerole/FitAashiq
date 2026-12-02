import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { REGION_IDS } from '../../core/data/regions.ts'
import type { RegionId } from '../../core/types.ts'
import { HEAT_WORDS, MuscleMap, heatStep } from './MuscleMap.tsx'
import { BACK, FRONT } from './paths.ts'

const regionsIn = (container: HTMLElement): Set<string> =>
  new Set(
    [...container.querySelectorAll('path[data-region]')].map(
      (p) => p.getAttribute('data-region') ?? '',
    ),
  )

describe('heatStep', () => {
  it('maps ratios to the six steps at the documented boundaries', () => {
    expect(heatStep(0)).toBe(0)
    expect(heatStep(-1)).toBe(0)
    expect(heatStep(Number.NaN)).toBe(0)
    expect(heatStep(0.01)).toBe(1)
    expect(heatStep(0.2499)).toBe(1)
    expect(heatStep(0.25)).toBe(2)
    expect(heatStep(0.4999)).toBe(2)
    expect(heatStep(0.5)).toBe(3)
    expect(heatStep(0.7499)).toBe(3)
    expect(heatStep(0.75)).toBe(4)
    expect(heatStep(0.9999)).toBe(4)
    expect(heatStep(1)).toBe(5)
    expect(heatStep(3)).toBe(5)
  })

  it('has one word per step', () => {
    expect(HEAT_WORDS).toEqual(['Untouched', 'Thoda', 'Aadha', 'Kaafi', 'Almost', 'Pura pyaar'])
  })
})

describe('MuscleMap', () => {
  it('draws every region at least once across the two views', () => {
    const { container } = render(<MuscleMap heat={{}} label="Map" />)
    const drawn = regionsIn(container)
    for (const id of REGION_IDS) expect(drawn, id).toContain(id)
  })

  it('reflects heat as data-step on every path of a region', () => {
    const heat: Partial<Record<RegionId, number>> = { quads: 1.2, lats: 0.3, abs: 0.8 }
    const { container } = render(<MuscleMap heat={heat} label="Map" />)
    const steps = (id: RegionId) =>
      new Set(
        [...container.querySelectorAll(`path[data-region="${id}"]`)].map((p) =>
          p.getAttribute('data-step'),
        ),
      )
    expect(steps('quads')).toEqual(new Set(['5']))
    expect(steps('lats')).toEqual(new Set(['2']))
    expect(steps('abs')).toEqual(new Set(['4']))
    expect(steps('calves')).toEqual(new Set(['0']))
  })

  it('has an accessible name and a word summary of trained regions', () => {
    render(<MuscleMap heat={{ quads: 1, chest_mid: 0.6 }} label="Muscles trained this week" />)
    const img = screen.getByRole('img', { name: 'Muscles trained this week' })
    const desc = document.getElementById(img.getAttribute('aria-describedby') ?? '')
    expect(desc?.textContent).toBe('Quads: Pura pyaar, Chest: Kaafi. Others untouched.')
  })

  it('says when nothing is trained', () => {
    render(<MuscleMap heat={{}} label="Map" />)
    expect(screen.getByText('Nothing trained yet. All muscles untouched.')).toBeTruthy()
  })

  it('with onRegionClick, regions are focusable buttons activated by click, Enter and Space', () => {
    const onRegionClick = vi.fn()
    render(<MuscleMap heat={{ biceps: 0.4 }} label="Map" onRegionClick={onRegionClick} />)
    const biceps = screen.getByRole('button', { name: 'Biceps: Aadha' })
    expect(biceps.getAttribute('tabindex')).toBe('0')
    biceps.focus()
    expect(document.activeElement).toBe(biceps)
    fireEvent.keyDown(biceps, { key: 'Enter' })
    fireEvent.keyDown(biceps, { key: ' ' })
    fireEvent.click(biceps)
    expect(onRegionClick).toHaveBeenCalledTimes(3)
    expect(onRegionClick).toHaveBeenCalledWith('biceps')
    // One tab stop per region even when it is drawn in both views.
    expect(screen.getAllByRole('button', { name: /^Calves:/ })).toHaveLength(1)
    expect(screen.getAllByRole('button')).toHaveLength(REGION_IDS.length)
  })

  it("view='front' omits back-only regions", () => {
    const { container } = render(<MuscleMap heat={{}} view="front" label="Map" />)
    const drawn = regionsIn(container)
    const front = new Set<string>(FRONT.map((s) => s.region))
    const backOnly = BACK.map((s) => s.region).filter((r) => !front.has(r))
    expect(backOnly.length).toBeGreaterThan(0)
    for (const r of backOnly) expect(drawn).not.toContain(r)
    expect(drawn).toContain('chest_mid')
  })

  it('renders a pulse overlay only for highlighted regions', () => {
    const { container } = render(<MuscleMap heat={{}} highlight={['lats']} label="Map" />)
    const pulses = container.querySelectorAll('[data-pulse]')
    expect(pulses.length).toBeGreaterThan(0)
    for (const p of pulses) expect(p.getAttribute('data-pulse')).toBe('lats')
  })
})

describe('MuscleMap reveal and glow (opt-in)', () => {
  const heat: Partial<Record<RegionId, number>> = { quads: 1.2, lats: 0.3, chest_mid: 0.6 }

  it('without the new props, renders no reveal or glow markup (other screens are unchanged)', () => {
    const { container } = render(<MuscleMap heat={heat} label="Map" />)
    expect(container.querySelector('[data-flash]')).toBeNull()
    expect(container.querySelector('[data-glow]')).toBeNull()
    for (const p of container.querySelectorAll('path')) expect(p.getAttribute('style')).toBeNull()
    expect(container.querySelectorAll('svg')).toHaveLength(1)
  })

  it('lights each listed trained region at its own delay, over an unlit copy', () => {
    const { container } = render(
      <MuscleMap
        heat={heat}
        label="Map"
        revealDelays={{ chest_mid: 100, quads: 250, lats: 400, calves: 900 }}
      />,
    )
    const delays = (id: RegionId) =>
      new Set(
        [...container.querySelectorAll<SVGPathElement>(`path[data-region="${id}"]`)].map(
          (p) => p.style.animationDelay,
        ),
      )
    expect(delays('chest_mid')).toEqual(new Set(['100ms']))
    expect(delays('quads')).toEqual(new Set(['250ms']))
    expect(delays('lats')).toEqual(new Set(['400ms']))
    // Untrained regions never animate, even when listed.
    expect(delays('calves')).toEqual(new Set(['']))
    expect(container.querySelectorAll('[data-flash="calves"]')).toHaveLength(0)
    // A flash for each lit region, all decorative.
    expect(container.querySelectorAll('[data-flash="quads"]').length).toBeGreaterThan(0)
    for (const f of container.querySelectorAll('[data-flash]'))
      expect(f.closest('[aria-hidden="true"]')).not.toBeNull()
    // The heat steps (and so the final picture) are the same as without a reveal.
    const steps = [...container.querySelectorAll('path[data-region]')].map((p) =>
      p.getAttribute('data-step'),
    )
    const { container: plain } = render(<MuscleMap heat={heat} label="Map" />)
    expect(steps).toEqual(
      [...plain.querySelectorAll('path[data-region]')].map((p) => p.getAttribute('data-step')),
    )
  })

  it('keeps the same accessible name and word summary during a reveal', () => {
    render(<MuscleMap heat={{ quads: 1 }} label="Aaj" revealDelays={{ quads: 300 }} glow />)
    const img = screen.getByRole('img', { name: 'Aaj' })
    const desc = document.getElementById(img.getAttribute('aria-describedby') ?? '')
    expect(desc?.textContent).toBe('Quads: Pura pyaar. Others untouched.')
  })

  it('glow draws only clearly trained regions, hidden from assistive tech', () => {
    const { container } = render(<MuscleMap heat={heat} label="Map" glow />)
    const glow = container.querySelector<SVGSVGElement>('svg[data-glow]')
    expect(glow?.getAttribute('aria-hidden')).toBe('true')
    expect(glow?.querySelectorAll('path').length).toBeGreaterThan(0)
    expect(glow?.style.animationDelay).toBe('')
    const { container: revealing } = render(
      <MuscleMap heat={heat} label="Map" glow revealDelays={{ lats: 500, quads: 200 }} />,
    )
    expect(revealing.querySelector<SVGSVGElement>('svg[data-glow]')?.style.animationDelay).toBe(
      '200ms',
    )
    const { container: none } = render(<MuscleMap heat={heat} label="Map" glow revealDelays={{}} />)
    expect(none.querySelector<SVGSVGElement>('svg[data-glow]')?.style.animationDelay).toBe('')
  })

  it('a region at the lowest heat step does not glow', () => {
    const { container } = render(<MuscleMap heat={{ biceps: 0.1 }} label="Map" glow />)
    expect(container.querySelector('svg[data-glow] path')).toBeNull()
  })
})
