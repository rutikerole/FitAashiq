import { act, fireEvent, render } from '@testing-library/react'
import { describe, expect, test, vi } from 'vitest'
import { parseDayKey } from '../../../../core/dates.ts'
import { buildCalendar, calendarStep, type CalendarModel } from '../../../../core/stats/calendar.ts'
import { IshqCalendar } from './IshqCalendar.tsx'

function setup(today: string) {
  const model = buildCalendar({
    days: new Map(),
    now: parseDayKey(today) + 12 * 3600e3,
    paused: new Set(),
    goal: 3,
  })
  const { container } = render(<IshqCalendar model={model} names={new Map()} onOpen={vi.fn()} />)
  const grid = container.querySelector<HTMLElement>('[role=grid]')
  if (!grid) throw new Error('no grid')
  const cellAt = (col: number, row: number) => {
    const el = grid.querySelector<HTMLElement>(`[data-c="${String(col)}"][data-r="${String(row)}"]`)
    if (!el) throw new Error(`no cell ${String(col)},${String(row)}`)
    return el
  }
  /** The day key of the focused cell (it must also be the tab stop). */
  const focusedKey = (m: CalendarModel = model) => {
    const el = document.activeElement as HTMLElement
    expect(el.tabIndex).toBe(0)
    const day = m.weeks[Number(el.dataset.c)]?.days[Number(el.dataset.r)]
    if (!day) throw new Error('focus is not on a day')
    return day.key
  }
  const focus = (col: number, row: number) => {
    act(() => {
      cellAt(col, row).focus()
    })
  }
  const press = (key: string, ctrlKey = false) => {
    fireEvent.keyDown(document.activeElement as HTMLElement, { key, ctrlKey })
  }
  return { model, grid, cellAt, focusedKey, focus, press }
}

const keyAt = (m: CalendarModel, col: number, row: number) => m.weeks[col]?.days[row]?.key ?? ''

describe('Ishq calendar keys at the grid’s edges', () => {
  test('ArrowDown on today, a Sunday in the last column, stays on today', () => {
    const { model, focusedKey, focus, press } = setup('2026-11-29')
    focus(model.today.col, model.today.row)
    expect(model.today.row).toBe(6)
    press('ArrowDown')
    expect(focusedKey()).toBe('2026-11-29')
  })

  test('ArrowUp on the very first cell stays there', () => {
    const { model, focusedKey, focus, press } = setup('2026-11-29')
    focus(0, 0)
    press('ArrowUp')
    expect(focusedKey()).toBe(keyAt(model, 0, 0))
  })

  test('Ctrl+End then ArrowDown/PageDown/End/ArrowRight hold still on today', () => {
    const { model, focusedKey, focus, press } = setup('2026-12-02')
    focus(0, 3)
    press('End', true)
    expect(focusedKey()).toBe('2026-12-02')
    for (const key of ['ArrowDown', 'PageDown', 'End', 'ArrowRight']) {
      press(key)
      expect(focusedKey()).toBe('2026-12-02')
    }
    expect(model.today.col).toBe(model.weeks.length - 1)
  })
})

describe('calendarStep: every cell, every key', () => {
  const forward: [string, boolean][] = [
    ['ArrowRight', false],
    ['ArrowDown', false],
    ['End', false],
    ['End', true],
    ['PageDown', false],
  ]
  const backward: [string, boolean][] = [
    ['ArrowLeft', false],
    ['ArrowUp', false],
    ['Home', false],
    ['Home', true],
    ['PageUp', false],
  ]
  // Today on each weekday: a key that moves forward in time never lands earlier, one that
  // moves back never lands later, nothing lands on a day to come, and the ends hold still.
  for (const today of [
    '2026-11-30',
    '2026-12-01',
    '2026-12-02',
    '2026-12-03',
    '2026-12-04',
    '2026-12-05',
    '2026-12-06',
  ]) {
    test(`today ${today}`, () => {
      const model = buildCalendar({
        days: new Map(),
        now: parseDayKey(today) + 12 * 3600e3,
        paused: new Set(),
        goal: 3,
      })
      const bad: string[] = []
      model.weeks.forEach((w, col) => {
        w.days.forEach((d, row) => {
          if (d.future) return
          for (const [dir, keys] of [
            [1, forward],
            [-1, backward],
          ] as const)
            for (const [key, ctrl] of keys) {
              const next = calendarStep(model, { col, row }, key, ctrl)
              const to = next ? keyAt(model, next.col, next.row) : ''
              const name = `${d.key} ${key}${ctrl ? '+ctrl' : ''} → ${to}`
              if (to === '' || to > today) bad.push(`future/none ${name}`)
              else if (dir === 1 && to < d.key) bad.push(`back ${name}`)
              else if (dir === -1 && to > d.key) bad.push(`forward ${name}`)
            }
        })
      })
      const first = keyAt(model, 0, 0)
      for (const key of ['ArrowUp', 'ArrowLeft', 'Home', 'PageUp']) {
        const n = calendarStep(model, { col: 0, row: 0 }, key)
        if (!n || keyAt(model, n.col, n.row) !== first) bad.push(`first cell ${key} moved`)
      }
      for (const key of ['ArrowDown', 'ArrowRight', 'End', 'PageDown']) {
        const n = calendarStep(model, model.today, key)
        if (!n || keyAt(model, n.col, n.row) !== today) bad.push(`today ${key} moved`)
      }
      expect(calendarStep(model, model.today, 'x')).toBeNull()
      expect(bad).toEqual([])
    })
  }
})
