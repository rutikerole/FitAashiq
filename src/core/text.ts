// Text cleaning shared by everything that stores text and by the backup import (ADR-016): a
// string saved by the app must read back identically after an export and an import.

// C0/C1 controls (except tab/newline) and bidi overrides that can disguise text.
// eslint-disable-next-line no-control-regex
const UNSAFE_CHARS = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F-\u009F‪-‮⁦-⁩]/g

/** NFC, without unsafe characters, trimmed. Idempotent. */
export function cleanText(s: string): string {
  // Stripped before normalising: a removed character between a letter and its accent would
  // otherwise leave them uncomposed, so cleaning twice would differ from cleaning once.
  return s.replace(UNSAFE_CHARS, '').normalize('NFC').trim()
}

export const NICKNAME_MAX = 30

/** Visible characters (grapheme clusters): क़ or a family emoji is one, never split. */
function graphemes(s: string): string[] {
  if (typeof Intl.Segmenter === 'function')
    return Array.from(
      new Intl.Segmenter(undefined, { granularity: 'grapheme' }).segment(s),
      (x) => x.segment,
    )
  return Array.from(s)
}

/**
 * The nickname as the input should hold it while typing: NFC, no unsafe characters, cut to
 * NICKNAME_MAX UTF-16 units between visible characters (some letters, क़ ज़ ड़ फ़…, are two units
 * once normalised). Not trimmed, so a space being typed stays. What the field shows is what
 * gets saved.
 */
export function fitNickname(s: string): string {
  const parts = graphemes(s.replace(UNSAFE_CHARS, '').normalize('NFC'))
  let out = ''
  for (const g of parts) {
    if (out.length + g.length > NICKNAME_MAX) break
    out += g
  }
  return out
}

/** The nickname as stored: fitted, then trimmed. Idempotent; reads back the same after import. */
export function cleanNickname(s: string): string {
  return fitNickname(s).trim()
}
