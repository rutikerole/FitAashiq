// A tiny synthesised "lub-dub" chime for the end of rest (no audio files, no network).
// Browsers only allow audio after a user gesture, so unlock() runs on the "Start workout" tap.
let ctx: AudioContext | null = null
let enabled = false

export function setSoundEnabled(on: boolean) {
  enabled = on
}

export function unlockAudio() {
  if (!enabled || typeof AudioContext === 'undefined') return
  ctx ??= new AudioContext()
  if (ctx.state === 'suspended') void ctx.resume()
}

export function chime() {
  if (!enabled || !ctx) return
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
