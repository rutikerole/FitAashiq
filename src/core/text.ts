// Text cleaning shared by everything that stores text and by the backup import (ADR-016): a
// string saved by the app must read back identically after an export and an import.

// C0/C1 controls (except tab/newline), bidi overrides and marks (LRM, RLM, ALM) and the
// Unicode line/paragraph separators: invisible characters that can disguise or break text.
const UNSAFE_CHARS =
  // eslint-disable-next-line no-control-regex
  /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F-\u009F\u061C\u200E\u200F\u2028\u2029‪-‮⁦-⁩]/g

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

const norm = (s: string) => s.replace(UNSAFE_CHARS, '').normalize('NFC')

/**
 * One edit of the nickname field, fitted like `fitNickname` but the way a `maxLength` would
 * behave: text already there is never cut, only what was just typed or pasted is trimmed to the
 * room left (whole visible characters), and the caret stays right after it. A plain rewrite
 * would drop the tail and jump the caret to the end (pass 40).
 */
export function fitNicknameEdit(
  prev: string,
  raw: string,
  caret: number,
): { value: string; caret: number } {
  const grown = raw.length - prev.length
  // Where the new text starts: no later than where it first differs from what was there (a
  // selection replaced by a paste), and no later than `grown` back from the caret (typing).
  let same = 0
  while (same < prev.length && same < raw.length && prev[same] === raw[same]) same += 1
  const start = Math.min(same, Math.max(0, caret - Math.max(grown, 0)), caret)
  const before = raw.slice(0, start)
  const after = raw.slice(caret)
  let typed = ''
  for (const g of graphemes(norm(raw.slice(start, caret)))) {
    if (norm(before + typed + g + after).length > NICKNAME_MAX) break
    typed += g
  }
  const value = fitNickname(before + typed + after)
  return { value, caret: Math.min(norm(before + typed).length, value.length) }
}

/** The nickname as stored: fitted, then trimmed. Idempotent; reads back the same after import. */
export function cleanNickname(s: string): string {
  return fitNickname(s).trim()
}
