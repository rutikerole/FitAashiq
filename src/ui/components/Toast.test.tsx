import { act, render, screen } from '@testing-library/react'
import { expect, test } from 'vitest'
import { ToastProvider } from './Toast.tsx'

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
  expect(await screen.findByText(/Kuch save nahi hua \(QuotaExceededError\)/)).toBeTruthy()
})
