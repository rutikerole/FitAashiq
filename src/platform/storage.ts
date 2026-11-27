// Asks the browser not to evict our IndexedDB data (RESEARCH §F.2, §G.2.8). Chrome decides
// silently from engagement/installation; we show the result honestly in Settings.
export async function requestPersistence(): Promise<boolean> {
  if (!('storage' in navigator) || !('persist' in navigator.storage)) return false
  try {
    return (await navigator.storage.persisted()) || (await navigator.storage.persist())
  } catch {
    return false
  }
}

export async function isPersisted(): Promise<boolean> {
  if (!('storage' in navigator) || !('persisted' in navigator.storage)) return false
  try {
    return await navigator.storage.persisted()
  } catch {
    return false
  }
}

/** Saves text as a file via a temporary object URL (no data: URLs; CSP-safe). */
export function downloadText(filename: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }))
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.rel = 'noopener'
  document.body.append(a)
  a.click()
  a.remove()
  setTimeout(() => {
    URL.revokeObjectURL(url)
  }, 1000)
}
