// Text cleaning shared by everything that stores text and by the backup import (ADR-016): a
// string saved by the app must read back identically after an export and an import.

// C0/C1 controls (except tab/newline) and bidi overrides that can disguise text.
// eslint-disable-next-line no-control-regex
const UNSAFE_CHARS = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F-\u009F‪-‮⁦-⁩]/g

/** NFC, without unsafe characters, trimmed. Idempotent. */
export function cleanText(s: string): string {
  return s.normalize('NFC').replace(UNSAFE_CHARS, '').trim()
}

export const NICKNAME_MAX = 30

/**
 * A cleaned nickname within NICKNAME_MAX UTF-16 units, cut on code-point boundaries. Measured
 * after NFC: some letters (क़ ज़ ड़ फ़…) are two units once normalised, so a 30-letter name typed
 * with them would no longer fit the backup schema.
 */
export function cleanNickname(s: string): string {
  const points = Array.from(cleanText(s))
  let out = points.join('')
  while (out.length > NICKNAME_MAX) {
    points.pop()
    out = cleanText(points.join(''))
  }
  return out
}
