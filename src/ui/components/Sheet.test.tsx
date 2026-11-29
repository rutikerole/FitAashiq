import { fireEvent, render, screen } from '@testing-library/react'
import { StrictMode } from 'react'
import { afterEach, expect, test, vi } from 'vitest'
import { ghostGuardActive } from '../../platform/ghostGuard.ts'
import { Sheet, SHEET_GUARD_MS } from './Sheet.tsx'

afterEach(() => {
  vi.restoreAllMocks()
})

test('clicks inside a sheet right after it opens are the double tap that opened it', () => {
  let t = 1000
  vi.spyOn(performance, 'now').mockImplementation(() => t)
  const onDelete = vi.fn()
  const onClose = vi.fn()
  render(
    <Sheet open title="Finish?" onClose={onClose}>
      <button type="button" onClick={onDelete}>
        Delete
      </button>
    </Sheet>,
  )
  const del = screen.getByRole('button', { name: 'Delete', hidden: true })
  t += 80 // the second touch of the double tap (a pointer click: detail 1)
  fireEvent.click(del, { detail: 1 })
  fireEvent.click(del.closest('dialog') as HTMLElement, { detail: 1 }) // ...or the backdrop
  expect(onDelete).not.toHaveBeenCalled()
  expect(onClose).not.toHaveBeenCalled()
  // A keyboard Enter (detail 0) inside the window is deliberate, never a ghost tap.
  fireEvent.click(del, { detail: 0 })
  expect(onDelete).toHaveBeenCalledTimes(1)
  t += SHEET_GUARD_MS // a deliberate tap, after reading
  fireEvent.click(del, { detail: 1 })
  expect(onDelete).toHaveBeenCalledTimes(2)
})

test('a second step swapped in place is guarded like a fresh open', () => {
  let t = 90_000
  vi.spyOn(performance, 'now').mockImplementation(() => t)
  const onGo = vi.fn()
  const view = render(
    <Sheet open title="Kya hua?" stepKey="reasons" onClose={() => undefined}>
      <button type="button">Party thi</button>
    </Sheet>,
  )
  t += 1000 // the reasons have been read; the person picks one
  view.rerender(
    <Sheet open title="Kya hua?" stepKey="party" onClose={() => undefined}>
      <button type="button" onClick={onGo}>
        Chhoti si date
      </button>
    </Sheet>,
  )
  t += 80 // the second touch of the double tap lands on the follow-up button
  fireEvent.click(screen.getByRole('button', { name: 'Chhoti si date', hidden: true }), {
    detail: 1,
  })
  expect(onGo).not.toHaveBeenCalled()
})

test('a sheet closed by unmounting it while open still arms the app-wide ghost guard', () => {
  // The guard's window is module state: start well after any window earlier tests opened.
  let t = 1e9
  vi.spyOn(performance, 'now').mockImplementation(() => t)
  const view = render(
    <Sheet open title="Edit set" onClose={() => undefined}>
      <p>edit</p>
    </Sheet>,
  )
  t += 1000
  expect(ghostGuardActive()).toBe(false)
  view.unmount() // e.g. "Delete set": the parent stops rendering the sheet
  expect(ghostGuardActive()).toBe(true)
})

test('under StrictMode a closed sheet does not arm the guard on mount (effects run twice)', () => {
  let t = 2e9
  vi.spyOn(performance, 'now').mockImplementation(() => t)
  t += 10_000 // well clear of any window an earlier test opened
  render(
    <StrictMode>
      <Sheet open={false} title="Closed" onClose={() => undefined}>
        <p>x</p>
      </Sheet>
    </StrictMode>,
  )
  expect(ghostGuardActive()).toBe(false)
})

test('a sheet removed while open gives focus back to the control that opened it', async () => {
  const opener = document.createElement('button')
  opener.textContent = 'Swap'
  document.body.append(opener)
  opener.focus()
  const view = render(
    <Sheet open title="Options" onClose={() => undefined}>
      <button type="button">Sirf aaj</button>
    </Sheet>,
  )
  screen.getByRole('button', { name: 'Sirf aaj', hidden: true }).focus()
  view.unmount() // the parent stops rendering it: focus is left on <body>
  await new Promise((r) => setTimeout(r, 10))
  expect(document.activeElement).toBe(opener)
  opener.remove()
})

test('a second step that replaces the focused control puts focus on the new step', () => {
  const view = render(
    <Sheet open title="Finish?" stepKey="finish" onClose={() => undefined}>
      <button type="button">Haan, finish karo</button>
      <button key="link" type="button">
        Discard this workout…
      </button>
    </Sheet>,
  )
  screen.getByRole('button', { name: 'Discard this workout…', hidden: true }).focus()
  // The link is replaced by the red button: the focused node leaves the document.
  view.rerender(
    <Sheet open title="Finish?" stepKey="discard" onClose={() => undefined}>
      <button type="button">Haan, finish karo</button>
      <button key="delete" type="button" data-autofocus>
        Haan, 2 sets delete karo
      </button>
    </Sheet>,
  )
  expect(document.activeElement).toBe(
    screen.getByRole('button', { name: 'Haan, 2 sets delete karo', hidden: true }),
  )
})

test('a sheet that replaces another (info → Swap) gives focus back to the first opener', async () => {
  function Screen({ step }: { step: 'none' | 'info' | 'swap' }) {
    return (
      <>
        <button type="button">Leg Press</button>
        {step === 'info' ? (
          <Sheet open title="Leg Press" onClose={() => undefined}>
            <button type="button">Swap</button>
          </Sheet>
        ) : null}
        {step === 'swap' ? (
          <Sheet open title="Swap" onClose={() => undefined}>
            <button type="button">Goblet Squat</button>
          </Sheet>
        ) : null}
      </>
    )
  }
  const tick = () => new Promise((r) => setTimeout(r, 0))
  const view = render(<Screen step="none" />)
  const card = screen.getByRole('button', { name: 'Leg Press' })
  card.focus()
  view.rerender(<Screen step="info" />)
  screen.getByRole('button', { name: 'Swap', hidden: true }).focus() // showModal moves focus in
  view.rerender(<Screen step="swap" />) // one commit: info removed, swap opened
  screen.getByRole('button', { name: 'Goblet Squat', hidden: true }).focus()
  await tick()
  view.rerender(<Screen step="none" />) // an option picked: the swap sheet is removed
  await tick()
  expect(document.activeElement).toBe(card)
})
