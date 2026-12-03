import { render, screen } from '@testing-library/react'
import { describe, expect, test } from 'vitest'
import { MIN_FILL, shownFill, SURFACE, waterline } from './heartFill.ts'
import { LiquidHeart } from './LiquidHeart.tsx'
import { RishtaMeter } from './RishtaMeter.tsx'

// Critique #10: the heart fills from the bottom by progress, by area, never less than 18 %.

describe('the heart shows progress as area', () => {
  test('never below 18 %, full at the next level, and bad input is the floor', () => {
    expect(MIN_FILL).toBe(0.18)
    expect(shownFill(0)).toBe(0.18)
    expect(shownFill(-1)).toBe(0.18)
    expect(shownFill(Number.NaN)).toBe(0.18)
    expect(shownFill(1)).toBe(1)
    expect(shownFill(2)).toBe(1)
    expect(shownFill(0.5)).toBeCloseTo(0.59)
  })

  test('the waterline rises from the tip (y 92) to the lobes (y 4), always upwards', () => {
    expect(waterline(0)).toBe(92)
    expect(waterline(1)).toBe(4)
    let last = Infinity
    for (let a = 0; a <= 1.0001; a += 0.02) {
      const y = waterline(a)
      expect(y).toBeLessThan(last)
      last = y
    }
    // Half the area sits well below half the height: the tip is narrow.
    expect(waterline(0.5)).toBeCloseTo(38.8)
  })

  test('the liquid sits at the waterline for the progress, and clear of the lobes when full', () => {
    const top = (fill: number) => {
      const { container, unmount } = render(<LiquidHeart fill={fill} level={2} size={100} />)
      const v = (container.firstElementChild as HTMLElement).style.getPropertyValue('--top')
      unmount()
      return Number.parseFloat(v)
    }
    expect(top(0)).toBeCloseTo(waterline(0.18) - SURFACE)
    expect(top(0.5)).toBeCloseTo(waterline(0.59) - SURFACE)
    expect(top(1)).toBe(-8)
  })

  test('the everyday heart waves slowly; the ceremony keeps its lively one', () => {
    const calm = render(<LiquidHeart fill={0.3} level={2} calm />)
    expect((calm.container.firstElementChild as HTMLElement).className).toMatch(/calm/)
    calm.unmount()
    const lively = render(<LiquidHeart fill={1} level={2} />)
    expect((lively.container.firstElementChild as HTMLElement).className).not.toMatch(/calm/)
  })
})

test('while the history loads, the meter shows Home’s skeleton, marked busy', () => {
  render(
    <RishtaMeter
      history={undefined}
      onOpen={() => undefined}
      placeholder={<div data-testid="skeleton" aria-hidden="true" />}
    />,
  )
  const skeleton = screen.getByTestId('skeleton')
  expect(skeleton.parentElement?.getAttribute('aria-busy')).toBe('true')
  expect(skeleton.parentElement?.textContent).toBe('Loading your Rishta')
})
