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

// The new version has taken over: every open window must reload onto it, but never one in the
// middle of a workout (ADR-016). The plugin would reload them all at once; App reloads only
// when no workout is active, so a window with a workout reloads after it ends.
let reloadPending = false
const reloadListeners = new Set<() => void>()

export function requestReload() {
  reloadPending = true
  for (const l of reloadListeners) l()
}

export function useReloadPending(): boolean {
  return useSyncExternalStore(
    (l) => {
      reloadListeners.add(l)
      return () => reloadListeners.delete(l)
    },
    () => reloadPending,
    () => false,
  )
}

/** Reloads the page onto the new version (a seam, so tests can watch it). */
export function reloadPage() {
  window.location.reload()
}

/** The pending reload is being done now (App, once no workout is active). */
export function clearPendingReload() {
  reloadPending = false
  for (const l of reloadListeners) l()
}
