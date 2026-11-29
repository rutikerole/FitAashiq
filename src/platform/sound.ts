// A tiny synthesised "lub-dub" chime for the end of rest (no audio files, no network).
// Browsers only allow audio after a user gesture, and suspend it again when the app goes to the
// background (iOS). So every gesture unlocks or resumes it while sound is on: a workout resumed
// after a reload, or sound switched on mid-session, still chimes.
let ctx: AudioContext | null = null
let enabled = false

export function setSoundEnabled(on: boolean) {
  enabled = on
}

/** A refused resume is the browser's autoplay policy, not a failure to report: no chime yet. */
function resume(c: AudioContext) {
  if (c.state !== 'running') c.resume().catch(() => undefined)
}

export function unlockAudio() {
  if (!enabled || typeof AudioContext === 'undefined') return
  ctx ??= new AudioContext()
  resume(ctx)
}

const installedOn = new WeakSet<Document>()

/**
 * Every tap or key press unlocks (or resumes) audio while sound is on. Once per document. Only
 * events that count as user activation: a touch's pointerdown does not (HTML spec), so iOS
 * would refuse it; pointerup, touchend, click and keydown do.
 */
export function installAudioUnlock(doc: Document = document) {
  if (installedOn.has(doc)) return
  installedOn.add(doc)
  for (const type of ['pointerup', 'touchend', 'click', 'keydown'] as const)
    doc.addEventListener(type, unlockAudio, { capture: true, passive: true })
}

export function chime() {
  if (!enabled || !ctx) return
  resume(ctx) // a context the OS suspended in the background
  const now = ctx.currentTime
  for (const [offset, freq] of [
    [0, 523.25],
    [0.14, 659.25],
  ] as const) {
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.type = 'sine'
    osc.frequency.value = freq
    gain.gain.setValueAtTime(0.0001, now + offset)
    gain.gain.exponentialRampToValueAtTime(0.25, now + offset + 0.02)
    gain.gain.exponentialRampToValueAtTime(0.0001, now + offset + 0.35)
    osc.connect(gain).connect(ctx.destination)
    osc.start(now + offset)
    osc.stop(now + offset + 0.4)
  }
}
