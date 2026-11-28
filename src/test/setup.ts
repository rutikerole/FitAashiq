import 'fake-indexeddb/auto'
import { cleanup } from '@testing-library/react'
import { afterEach } from 'vitest'

// jsdom does not implement scrolling; the app only uses it cosmetically.
if (typeof window !== 'undefined') {
  window.scrollTo = () => undefined
  // jsdom has no scrollIntoView; the logger keeps the current card in view with it.
  Object.defineProperty(Element.prototype, 'scrollIntoView', {
    configurable: true,
    value: () => undefined,
  })
}

afterEach(() => {
  cleanup()
})
