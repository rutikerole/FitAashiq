import { render } from '@testing-library/react'
import { expect, test } from 'vitest'
import { CountUp } from './CountUp.tsx'

const plain = (v: number) => String(Math.round(v))

test('screen readers get the final value at once; the moving digits are hidden from them', () => {
  const { container } = render(<CountUp id="t-speak" value={21} format={plain} />)
  expect(container.querySelector('[aria-hidden="true"]')).not.toBeNull()
  expect(container.querySelector('.visually-hidden')?.textContent).toBe('21')
})

test('speak={false}: the caller says it in its own words, so the value is not read twice', () => {
  const { container } = render(<CountUp id="t-quiet" value={21} format={plain} speak={false} />)
  expect(container.querySelector('.visually-hidden')).toBeNull()
  expect(container.querySelector('[aria-hidden="true"]')).not.toBeNull()
})
