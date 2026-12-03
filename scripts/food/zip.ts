// Just enough ZIP and XLSX reading for the food build (ADR-032): the downloaded USDA archives and
// the CoFID workbook are read in place, with Node's own zlib, so the build needs no new package.
// Developer-run only; nothing here ships to the phone.
import { readFileSync } from 'node:fs'
import { inflateRawSync } from 'node:zlib'

/** Every file in a ZIP archive, by name, read lazily from the central directory. */
export function readZip(path: string): Map<string, () => Buffer> {
  const buf = readFileSync(path)
  let eocd = -1
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 65557); i--)
    if (buf.readUInt32LE(i) === 0x06054b50) {
      eocd = i
      break
    }
  if (eocd < 0) throw new Error(`${path}: not a zip archive`)
  const count = buf.readUInt16LE(eocd + 10)
  let p = buf.readUInt32LE(eocd + 16)
  const files = new Map<string, () => Buffer>()
  for (let n = 0; n < count; n++) {
    if (buf.readUInt32LE(p) !== 0x02014b50) throw new Error(`${path}: bad central directory`)
    const method = buf.readUInt16LE(p + 10)
    const size = buf.readUInt32LE(p + 20)
    const nameLen = buf.readUInt16LE(p + 28)
    const extraLen = buf.readUInt16LE(p + 30)
    const commentLen = buf.readUInt16LE(p + 32)
    const local = buf.readUInt32LE(p + 42)
    const name = buf.toString('utf8', p + 46, p + 46 + nameLen)
    files.set(name, () => {
      const start = local + 30 + buf.readUInt16LE(local + 26) + buf.readUInt16LE(local + 28)
      const data = buf.subarray(start, start + size)
      if (method === 0) return Buffer.from(data)
      if (method === 8) return inflateRawSync(data)
      throw new Error(`${name}: unsupported zip method ${method}`)
    })
    p += 46 + nameLen + extraLen + commentLen
  }
  return files
}

/** One file from an archive, found by the end of its path. */
export function zipEntry(zip: Map<string, () => Buffer>, suffix: string): string {
  for (const [name, read] of zip) if (name.endsWith(suffix)) return read().toString('utf8')
  throw new Error(`no ${suffix} in archive`)
}

/** RFC 4180 CSV, as USDA writes it (every field quoted, "" for a quote). */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = []
  let row: string[] = []
  let field = ''
  let quoted = false
  for (let i = 0; i < text.length; i++) {
    const c = text.charAt(i)
    if (quoted) {
      if (c === '"') {
        if (text[i + 1] === '"') {
          field += '"'
          i++
        } else quoted = false
      } else field += c
    } else if (c === '"') quoted = true
    else if (c === ',') {
      row.push(field)
      field = ''
    } else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++
      row.push(field)
      rows.push(row)
      row = []
      field = ''
    } else field += c
  }
  if (field !== '' || row.length) {
    row.push(field)
    rows.push(row)
  }
  return rows
}

const unescapeXml = (s: string) =>
  s
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, d: string) => String.fromCodePoint(Number(d)))
    .replace(/&amp;/g, '&')

/** Column letters to a zero-based index: A → 0, AA → 26. */
function colIndex(ref: string): number {
  let n = 0
  for (const ch of ref.replace(/\d+$/, '')) n = n * 26 + (ch.charCodeAt(0) - 64)
  return n - 1
}

/** One worksheet of an XLSX workbook, by its tab name, as rows of cell text. */
export function readSheet(path: string, sheetName: string): string[][] {
  const zip = readZip(path)
  const workbook = zipEntry(zip, 'xl/workbook.xml')
  const rels = zipEntry(zip, 'xl/_rels/workbook.xml.rels')
  const sheet = [...workbook.matchAll(/<sheet [^>]*name="([^"]*)"[^>]*r:id="([^"]*)"/g)].find(
    (m) => unescapeXml(m[1] ?? '') === sheetName,
  )
  if (!sheet) throw new Error(`${path}: no sheet "${sheetName}"`)
  const target = new RegExp(
    `Id="${sheet[2] ?? ''}"[^>]*Target="([^"]*)"|Target="([^"]*)"[^>]*Id="${sheet[2] ?? ''}"`,
  ).exec(rels)
  const file = (target?.[1] ?? target?.[2] ?? '').replace(/^\/?(xl\/)?/, 'xl/')
  const shared = [...zipEntry(zip, 'xl/sharedStrings.xml').matchAll(/<si>([\s\S]*?)<\/si>/g)].map(
    (m) =>
      unescapeXml([...(m[1] ?? '').matchAll(/<t[^>]*>([\s\S]*?)<\/t>/g)].map((t) => t[1]).join('')),
  )
  const rows: string[][] = []
  for (const r of zipEntry(zip, file).matchAll(/<row [^>]*>([\s\S]*?)<\/row>/g)) {
    const row: string[] = []
    for (const c of (r[1] ?? '').matchAll(/<c r="([A-Z]+\d+)"([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
      const attrs = c[2] ?? ''
      const inner = c[3] ?? ''
      const v = /<v>([\s\S]*?)<\/v>/.exec(inner)?.[1]
      const inline = /<t[^>]*>([\s\S]*?)<\/t>/.exec(inner)?.[1]
      let text = ''
      if (/t="s"/.test(attrs) && v !== undefined) text = shared[Number(v)] ?? ''
      else if (inline !== undefined) text = unescapeXml(inline)
      else if (v !== undefined) text = unescapeXml(v)
      row[colIndex(c[1] ?? 'A')] = text
    }
    rows.push(Array.from(row, (x: string | undefined) => x ?? ''))
  }
  return rows
}
