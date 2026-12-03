import { act, render, screen } from '@testing-library/react'
import { expect, test } from 'vitest'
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
