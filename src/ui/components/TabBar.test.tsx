import { render, screen } from '@testing-library/react'
import { expect, test } from 'vitest'
import { TabBar } from './TabBar.tsx'

const pill = (c: HTMLElement) => c.querySelector<HTMLElement>('nav > span[aria-hidden="true"]')

test('the pill sits under the current tab, and only that tab is the current page', () => {
  const { container } = render(<TabBar current="/progress" />)
  expect(pill(container)?.style.transform).toBe('translateX(200%)')
  expect(pill(container)?.dataset.on).toBe('true')
  expect(screen.getByRole('link', { name: 'Progress' }).getAttribute('aria-current')).toBe('page')
  for (const name of ['Aaj', 'Plan', 'More'])
    expect(screen.getByRole('link', { name }).hasAttribute('aria-current')).toBe(false)
})

test('the pill moves when the tab changes, and hides when no tab is lit', () => {
  const { container, rerender } = render(<TabBar current="/" />)
  expect(pill(container)?.style.transform).toBe('translateX(0%)')
  rerender(<TabBar current="/more" />)
  expect(pill(container)?.style.transform).toBe('translateX(300%)')
  rerender(<TabBar current={null} />)
  expect(pill(container)?.dataset.on).toBe('false')
  expect(container.querySelector('[aria-current]')).toBeNull()
})

test('the pill is decoration: hidden from assistive tech, never a link', () => {
  const { container } = render(<TabBar current="/plan" />)
  expect(pill(container)?.getAttribute('aria-hidden')).toBe('true')
  expect(screen.getAllByRole('link')).toHaveLength(4)
})
