import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { reasonOf } from '../../app/errors.ts'
import { Button } from '../components/Button.tsx'
import { Icon } from '../components/Icon.tsx'
import { Sheet } from '../components/Sheet.tsx'
import { useToast } from '../components/toastContext.ts'
import { browserShareEnv, canShareFile, deliver, type ShareEnv } from './deliver.ts'
import { canvasToPng } from './render.ts'
import styles from './StorySheet.module.css'

export interface CardSheetProps {
  /** The sheet's heading: "Story card", "Rishta card", "Shaadi card". */
  title: string
  /**
   * Draws the card into the canvas (renderStory, renderCard). A new function means a new card;
   * null while what the card needs is still being worked out.
   */
  paint: Paint | null
  /** The PNG's name, e.g. "fitaashiq-2026-12-03-lower-a.png". */
  fileName: string
  /** What the card shows, read out for the preview image. */
  description: string
  /** The toast once the card is shared, named for the card ("Story chali gayi…"). */
  sentLine: string
  onClose: () => void
  /** Shown above the preview (a choice between two cards). */
  children?: ReactNode
  /** The browser's share and download unless a test passes its own. */
  env?: ShareEnv
}

type Paint = (canvas: HTMLCanvasElement) => Promise<void>
type State = { kind: 'rendering' } | { kind: 'ready'; file: File } | { kind: 'failed'; why: string }

/**
 * A card, previewed before it goes anywhere (ADR-029): the person sees exactly the image they
 * share, then shares the PNG file or downloads it. Every card (the story, the Rishta level, the
 * shaadi card) goes through here. Loaded on demand, never in the app's first download.
 */
export function CardSheet({
  title,
  paint,
  fileName,
  description,
  sentLine,
  onClose,
  children,
  env,
}: CardSheetProps) {
  const canvas = useRef<HTMLCanvasElement>(null)
  // The outcome of one paint: a new card (a new `paint`) is "rendering" until its own lands.
  const [done, setDone] = useState<{ paint: Paint; state: State } | null>(null)
  const state: State = done !== null && done.paint === paint ? done.state : { kind: 'rendering' }
  const [busy, setBusy] = useState(false)
  const toast = useToast()
  const share = useMemo(() => env ?? browserShareEnv(), [env])

  useEffect(() => {
    const el = canvas.current
    if (!el || !paint) return
    let alive = true
    paint(el)
      .then(() => canvasToPng(el))
      .then((blob) => {
        if (alive)
          setDone({
            paint,
            state: { kind: 'ready', file: new File([blob], fileName, { type: 'image/png' }) },
          })
      })
      .catch((err: unknown) => {
        if (alive) setDone({ paint, state: { kind: 'failed', why: reasonOf(err) } })
      })
    return () => {
      alive = false
    }
  }, [paint, fileName])

  const file = state.kind === 'ready' ? state.file : null
  const shareable = file !== null && canShareFile(file, share)

  async function send(how: 'share' | 'download') {
    if (!file || busy) return
    setBusy(true)
    try {
      const result = await deliver(file, how, share)
      if (result.kind === 'shared') {
        toast(sentLine, 'love')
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
    <Sheet open onClose={onClose} title={title}>
      <div className={styles.wrap}>
        {children}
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
              : '1080 × 1920 PNG · phone pe hi bana, kahin upload nahi'}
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
