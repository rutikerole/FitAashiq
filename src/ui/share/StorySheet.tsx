import { useEffect, useMemo, useRef, useState } from 'react'
import { reasonOf } from '../../app/errors.ts'
import { Button } from '../components/Button.tsx'
import { Icon } from '../components/Icon.tsx'
import { Sheet } from '../components/Sheet.tsx'
import { useToast } from '../components/toastContext.ts'
import { browserShareEnv, canShareFile, deliver, storyFileName, type ShareEnv } from './deliver.ts'
import { canvasToPng, renderStory } from './render.ts'
import type { StoryInput } from './story.ts'
import styles from './StorySheet.module.css'

export interface StorySheetProps {
  input: StoryInput
  /** When the session started: names the file ("fitaashiq-2026-12-03-lower-a.png"). */
  at: number
  /** What the card shows, read out for the preview image. */
  description: string
  onClose: () => void
  /** The browser's share and download unless a test passes its own. */
  env?: ShareEnv
}

type State = { kind: 'rendering' } | { kind: 'ready'; file: File } | { kind: 'failed'; why: string }

/**
 * The story card, previewed before it goes anywhere (ADR-029): the person sees exactly the image
 * they share. Loaded on demand from the Summary, so none of this is in the app's first download.
 */
export function StorySheet({ input, at, description, onClose, env }: StorySheetProps) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const [state, setState] = useState<State>({ kind: 'rendering' })
  const [busy, setBusy] = useState(false)
  const toast = useToast()
  const share = useMemo(() => env ?? browserShareEnv(), [env])

  useEffect(() => {
    const el = canvas.current
    if (!el) return
    let alive = true
    const fileName = storyFileName(at, input.title)
    renderStory(el, input)
      .then(() => canvasToPng(el))
      .then((blob) => {
        if (alive)
          setState({ kind: 'ready', file: new File([blob], fileName, { type: 'image/png' }) })
      })
      .catch((err: unknown) => {
        if (alive) setState({ kind: 'failed', why: reasonOf(err) })
      })
    return () => {
      alive = false
    }
  }, [input, at])

  const file = state.kind === 'ready' ? state.file : null
  const shareable = file !== null && canShareFile(file, share)

  async function send(how: 'share' | 'download') {
    if (!file || busy) return
    setBusy(true)
    try {
      const result = await deliver(file, how, share)
      if (result.kind === 'shared') {
        toast('Story chali gayi. Pyaar phailao!', 'love')
        onClose()
      } else if (result.kind === 'downloaded') {
        toast(
          result.fallback
            ? 'Share nahi ho paaya, isliye PNG download kar diya.'
            : 'PNG download ho gaya.',
          'plain',
        )
      }
    } finally {
      setBusy(false)
    }
  }

  return (
    <Sheet open onClose={onClose} title="Story card">
      <div className={styles.wrap}>
        <div
          className={styles.frame}
          data-ready={state.kind === 'ready' ? '' : undefined}
          role="img"
          aria-label={description}
        >
          <canvas
            ref={canvas}
            className={styles.preview}
            width={1080}
            height={1920}
            aria-hidden="true"
          />
        </div>
        <p className={styles.status} role="status">
          {state.kind === 'rendering'
            ? 'Card ban raha hai…'
            : state.kind === 'failed'
              ? `Card nahi ban paaya (${state.why}). Band karke dobara try karo.`
              : '1080 × 1920 PNG. Phone pe hi bana, kahin upload nahi hua.'}
        </p>
        <div className={styles.actions}>
          {shareable || file === null ? (
            <Button
              size="hero"
              block
              aria-disabled={file === null || busy}
              onClick={() => {
                void send('share')
              }}
            >
              <Icon name="upload" />
              Share karo
            </Button>
          ) : null}
          <Button
            variant={shareable || file === null ? 'secondary' : 'primary'}
            size={shareable || file === null ? 'lg' : 'hero'}
            block
            aria-disabled={file === null || busy}
            onClick={() => {
              void send('download')
            }}
          >
            <Icon name="download" />
            PNG download karo
          </Button>
        </div>
      </div>
    </Sheet>
  )
}
