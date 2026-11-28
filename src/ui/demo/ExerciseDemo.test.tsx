import { render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { EXERCISES } from '../../core/data/exercises.ts'
import type { ExerciseDef } from '../../core/types.ts'
import { ExerciseDemo } from './ExerciseDemo.tsx'

const ex = (id: string): ExerciseDef => {
  const e = EXERCISES.find((x) => x.id === id)
  if (!e) throw new Error(`missing ${id}`)
  return e
}

afterEach(() => {
  delete document.documentElement.dataset.motion
})

describe('ExerciseDemo', () => {
  it.each(['goblet-squat', 'db-lateral-raise', 'pull-up', 'plank'])(
    'renders %s as one labelled animated figure',
    (id) => {
      const e = ex(id)
      const { container } = render(<ExerciseDemo exercise={e} />)
      const img = screen.getByRole('img', { name: `Animated demo of ${e.name}` })
      expect(img.getAttribute('viewBox')).toBe('0 0 200 200')
      expect(img.getAttribute('width')).toBe('200')
      expect(container.querySelectorAll('[data-figure]')).toHaveLength(1)
      expect(container.querySelectorAll('line').length).toBeGreaterThan(14)
      expect(container.querySelector('circle')).not.toBeNull()
    },
  )

  it('renders a static pose at the requested size when not playing', () => {
    const e = ex('barbell-bench-press')
    render(<ExerciseDemo exercise={e} size={64} playing={false} />)
    expect(screen.getByRole('img', { name: `Demo pose of ${e.name}` }).getAttribute('height')).toBe(
      '64',
    )
  })

  it('is hidden from screen readers inside a control that already names the exercise', () => {
    const e = ex('barbell-bench-press')
    const { container } = render(<ExerciseDemo exercise={e} size={64} playing={false} decorative />)
    expect(screen.queryByRole('img')).toBeNull()
    expect(container.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true')
  })

  it('shows start and end positions side by side with reduced motion', () => {
    document.documentElement.dataset.motion = 'reduced'
    const e = ex('goblet-squat')
    const { container } = render(<ExerciseDemo exercise={e} />)
    screen.getByRole('img', { name: `Start and end positions of ${e.name}` })
    const figs = container.querySelectorAll('[data-figure]')
    expect([...figs].map((f) => f.getAttribute('data-figure'))).toEqual(['start', 'end'])
  })

  it('animates when the in-app setting forces full motion', () => {
    document.documentElement.dataset.motion = 'full'
    const e = ex('db-curl')
    render(<ExerciseDemo exercise={e} />)
    screen.getByRole('img', { name: `Animated demo of ${e.name}` })
  })
})
