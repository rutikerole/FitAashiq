// Performance budget gate (docs/DECISIONS.md, ADR-001 / RESEARCH §F.8).
// Reads Vite's build manifest, measures what a cold start must download, and
// exits non-zero when any budget is exceeded. Run after `vite build`.
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs'
import { join, relative, sep } from 'node:path'
import { gzipSync } from 'node:zlib'

interface Chunk {
  file: string
  isEntry?: boolean
  imports?: string[]
  css?: string[]
  assets?: string[]
}

const KB = 1024
const BUDGET = {
  initialJsGzip: 160 * KB,
  lazyChunkGzip: 60 * KB,
  initialCssGzip: 20 * KB,
  fontFiles: 2,
  fontBytes: 100 * KB,
  precacheRaw: 1.5 * KB * KB,
}

const dist = 'dist'
// Source paths must never be deployable: the build manifest belongs in dist-meta, not dist.
if (existsSync(join(dist, '.vite'))) {
  console.error('dist/.vite exists: the build manifest would be deployed (see vite.config.ts)')
  process.exit(1)
}
// Moved out of dist at build time (vite.config.ts), so a deploy can't publish source paths.
const manifest = JSON.parse(readFileSync(join(`${dist}-meta`, 'manifest.json'), 'utf8')) as Record<
  string,
  Chunk
>
const gz = (file: string) => gzipSync(readFileSync(join(dist, file))).length

// Walk the static import graph from the entry: that is the initial download.
const initial = new Set<string>()
const visit = (key: string) => {
  if (initial.has(key)) return
  initial.add(key)
  for (const dep of manifest[key]?.imports ?? []) visit(dep)
}
for (const [key, chunk] of Object.entries(manifest)) if (chunk.isEntry) visit(key)

const initialChunks = [...initial]
  .map((k) => manifest[k])
  .filter((c): c is Chunk => c !== undefined)
const initialJs = initialChunks.reduce((sum, c) => sum + gz(c.file), 0)
const initialCss = [...new Set(initialChunks.flatMap((c) => c.css ?? []))].reduce(
  (s, f) => s + gz(f),
  0,
)
const lazy = Object.entries(manifest)
  .filter(([k, c]) => !initial.has(k) && c.file.endsWith('.js'))
  .map(([, c]) => ({ file: c.file, size: gz(c.file) }))

const files: string[] = []
const walk = (dir: string) => {
  for (const name of readdirSync(dir)) {
    const full = join(dir, name)
    if (statSync(full).isDirectory()) {
      walk(full)
    } else files.push(full)
  }
}
walk(dist)
const fonts = files.filter((f) => f.endsWith('.woff2'))
const fontBytes = fonts.reduce((s, f) => s + statSync(f).size, 0)
// Files in the build that are for the host, not the phone: headers config, the service worker
// itself. Everything else ships and must be precached.
const HOST_ONLY = new Set(['_headers', 'sw.js'])
const url = (f: string) => relative(dist, f).split(sep).join('/')
const shipped = files.filter((f) => !HOST_ONLY.has(url(f)))
const precache = shipped.reduce((s, f) => s + statSync(f).size, 0)

// Workbox skips a file over its size cap, or of a type its patterns don't list, with at most a
// build warning: offline it would then be missing for good. So every shipped file, whatever its
// type, must be in the service worker's precache list.
const sw = readFileSync(join(dist, 'sw.js'), 'utf8')
const missing = shipped
  .map(url)
  .filter((u) => !sw.includes(JSON.stringify(u)) && !sw.includes(`'${u}'`))
if (missing.length > 0) {
  console.error(`not precached (offline they would be missing): ${missing.join(', ')}`)
  process.exit(1)
}

const rows: [string, number, number, (n: number) => string][] = [
  ['Initial JS (gzip)', initialJs, BUDGET.initialJsGzip, kb],
  ['Initial CSS (gzip)', initialCss, BUDGET.initialCssGzip, kb],
  ['Font files', fonts.length, BUDGET.fontFiles, String],
  ['Font bytes', fontBytes, BUDGET.fontBytes, kb],
  ['Precache (raw)', precache, BUDGET.precacheRaw, kb],
  ...lazy.map((l): [string, number, number, (n: number) => string] => [
    `Lazy ${l.file} (gzip)`,
    l.size,
    BUDGET.lazyChunkGzip,
    kb,
  ]),
]

function kb(n: number) {
  return `${(n / KB).toFixed(1)} KB`
}

let failed = false
for (const [label, value, limit, fmt] of rows) {
  const ok = value <= limit
  if (!ok) failed = true
  console.log(
    `${ok ? 'ok  ' : 'FAIL'}  ${label.padEnd(48)} ${fmt(value).padStart(10)} / ${fmt(limit)}`,
  )
}
if (failed) {
  console.error('\nPerformance budget exceeded.')
  process.exit(1)
}
