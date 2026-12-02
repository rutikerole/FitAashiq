// Getting the PNG out of the phone (ADR-029): Web Share Level 2 with a file when the browser can
// share one, else a plain download. Nothing is uploaded anywhere; the file goes where the person
// sends it.

export interface ShareEnv {
  canShare?: (data: ShareData) => boolean
  share?: (data: ShareData) => Promise<void>
  download: (file: File) => void
}

export type Delivery =
  | { kind: 'shared' }
  /** The person closed the share sheet: not an error, nothing else happens. */
  | { kind: 'cancelled' }
  /** Downloaded; `fallback` when sharing was tried and failed. */
  | { kind: 'downloaded'; fallback: boolean }

/** Whether this browser can share this file (Web Share Level 2). */
export function canShareFile(file: File, env: Pick<ShareEnv, 'canShare' | 'share'>): boolean {
  if (typeof env.share !== 'function' || typeof env.canShare !== 'function') return false
  try {
    return env.canShare({ files: [file] })
  } catch {
    // Older engines throw on an unknown `files` member instead of returning false.
    return false
  }
}

export async function deliver(
  file: File,
  how: 'share' | 'download',
  env: ShareEnv,
): Promise<Delivery> {
  if (how === 'share' && canShareFile(file, env) && env.share) {
    try {
      await env.share({ files: [file] })
      return { kind: 'shared' }
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return { kind: 'cancelled' }
      env.download(file)
      return { kind: 'downloaded', fallback: true }
    }
  }
  env.download(file)
  return { kind: 'downloaded', fallback: how === 'share' }
}

/** Saves a file through a temporary object URL (a download, not a navigation). */
export function downloadFile(file: File, doc: Document = document) {
  const url = URL.createObjectURL(file)
  const a = doc.createElement('a')
  a.href = url
  a.download = file.name
  a.rel = 'noopener'
  a.hidden = true
  doc.body.append(a)
  a.click()
  a.remove()
  // Long enough for a slow phone to start the download.
  setTimeout(() => {
    URL.revokeObjectURL(url)
  }, 60_000)
}

/** The browser's own share and download, for the app. */
export function browserShareEnv(nav: Navigator = navigator): ShareEnv {
  return {
    canShare: typeof nav.canShare === 'function' ? (d) => nav.canShare(d) : undefined,
    share: typeof nav.share === 'function' ? (d) => nav.share(d) : undefined,
    download: (file) => {
      downloadFile(file)
    },
  }
}

/** "fitaashiq-2026-12-03-lower-a.png", in local time. */
export function storyFileName(at: number, title: string): string {
  const d = new Date(at)
  const date = `${String(d.getFullYear())}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
  const slug = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
  return `fitaashiq-${date}${slug ? `-${slug}` : ''}.png`
}
