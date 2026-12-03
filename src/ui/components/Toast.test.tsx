import { act, render, screen, waitFor } from '@testing-library/react'
import { expect, test } from 'vitest'
import { Sheet } from './Sheet.tsx'
import { ToastProvider } from './Toast.tsx'
import { useToast } from './toastContext.ts'

test('a failure nothing else handled is shown, with its reason', async () => {
  render(
    <ToastProvider>
      <p>app</p>
    </ToastProvider>,
  )
  act(() => {
    const reason = new Error('QuotaExceededError')
    const event = new Event('unhandledrejection') as PromiseRejectionEvent
    Object.defineProperty(event, 'reason', { value: reason })
    window.dispatchEvent(event)
  })
  expect(await screen.findByText(/Kuch galat hua \(QuotaExceededError\)/)).toBeTruthy()
})

test('a toast can be read differently from how it is shown ("kg per hand", pass 86)', async () => {
  function Shows() {
    const toast = useToast()
    return (
      <button
        type="button"
        onClick={() => {
          toast(
            'Naya PR: Floor Press · 12 kg/haath',
            'gold',
            'Naya PR: Floor Press · 12 kg per hand',
          )
        }}
      >
        go
      </button>
    )
  }
  render(
    <ToastProvider>
      <Shows />
    </ToastProvider>,
  )
  act(() => {
    screen.getByRole('button', { name: 'go' }).click()
  })
  const spoken = await screen.findByText('Naya PR: Floor Press · 12 kg per hand')
  expect(spoken.className).toBe('visually-hidden')
  expect(screen.getByRole('status').contains(spoken)).toBe(true)
  expect(screen.getByText('Naya PR: Floor Press · 12 kg/haath').getAttribute('aria-hidden')).toBe(
    'true',
  )
})

test('the one toast region lives in the top-most open modal, so it is seen and heard (pass 87)', async () => {
  // A modal <dialog> is drawn above the page and makes the rest of it inert: a region left in the
  // page would be covered and hidden from screen readers.
  let say: (text: string) => void = () => undefined
  function Grab() {
    say = useToast()
    return null
  }
  function Screen({ a, b }: { a: boolean; b: 'open' | 'gone' }) {
    return (
      <ToastProvider>
        <Grab />
        <Sheet open={a} title="Rishta ka hisaab" onClose={() => undefined}>
          {/* The card sheet on top of it, removed while open when it is done with. */}
          {b === 'open' ? (
            <Sheet open title="Shaadi card" onClose={() => undefined}>
              <p>card</p>
            </Sheet>
          ) : null}
        </Sheet>
      </ToastProvider>
    )
  }
  const view = render(<Screen a={false} b="gone" />)
  const regions = () => document.querySelectorAll('[aria-live]')
  const region = regions()[0] as HTMLElement
  expect(regions()).toHaveLength(1)
  expect(region.getAttribute('role')).toBe('status')
  expect(region.parentElement).toBe(document.body)
  const dialog = (title: string) =>
    screen.getByRole('heading', { name: title, hidden: true }).closest('dialog') as HTMLElement

  view.rerender(<Screen a b="gone" />)
  await waitFor(() => {
    expect(region.parentElement).toBe(dialog('Rishta ka hisaab'))
  })
  view.rerender(<Screen a b="open" />)
  await waitFor(() => {
    expect(region.parentElement).toBe(dialog('Shaadi card'))
  })
  act(() => {
    say('Naya version aa gaya hai. Shaadi card workout ke baad khulega.')
  })
  expect(dialog('Shaadi card').contains(screen.getByText(/Shaadi card workout ke baad/))).toBe(true)
  // The card sheet goes (removed while open): back to the sheet under it, toast and all.
  view.rerender(<Screen a b="gone" />)
  await waitFor(() => {
    expect(region.parentElement).toBe(dialog('Rishta ka hisaab'))
  })
  expect(region.textContent).toContain('Shaadi card workout ke baad')
  // That one closes (its <dialog> stays, closed): back to the page.
  const outer = dialog('Rishta ka hisaab')
  view.rerender(<Screen a={false} b="gone" />)
  await waitFor(() => {
    expect(region.parentElement).toBe(document.body)
  })
  expect(outer.isConnected).toBe(true)
  // Moved, never recreated: one live region the whole time, so nothing is lost or said twice.
  expect(regions()).toHaveLength(1)
  expect(regions()[0]).toBe(region)
  view.unmount()
  expect(regions()).toHaveLength(0)
})
