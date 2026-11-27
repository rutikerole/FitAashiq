import { useSyncExternalStore } from 'react'

// Bridges the service-worker "update ready" signal (registered in main.tsx) to React, without
// importing the PWA virtual module here, so components stay testable.
let apply: (() => void) | null = null
const listeners = new Set<() => void>()

export function announceUpdate(fn: () => void) {
  apply = fn
  for (const l of listeners) l()
}

export function useUpdate(): (() => void) | null {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l)
      return () => listeners.delete(l)
    },
    () => apply,
    () => null,
  )
}
