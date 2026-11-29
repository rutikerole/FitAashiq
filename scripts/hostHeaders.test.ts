// @vitest-environment node
// The security headers ship twice: public/_headers (Netlify / Cloudflare Pages) and vercel.json
// (Vercel ignores _headers). They must say the same thing, or one host is quietly less safe.
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { expect, test } from 'vitest'

const root = fileURLToPath(new URL('..', import.meta.url))

function fromHeadersFile(): Record<string, Record<string, string>> {
  const out: Record<string, Record<string, string>> = {}
  let path = ''
  for (const line of readFileSync(`${root}public/_headers`, 'utf8').split('\n')) {
    if (line.trim() === '' || line.startsWith('#')) continue
    if (!line.startsWith(' ')) {
      path = line.trim()
      out[path] = {}
      continue
    }
    const at = line.indexOf(':')
    const target = out[path]
    if (target) target[line.slice(0, at).trim()] = line.slice(at + 1).trim()
  }
  return out
}

interface VercelConfig {
  headers: { source: string; headers: { key: string; value: string }[] }[]
}

function fromVercel(source: string): Record<string, string> {
  const config = JSON.parse(readFileSync(`${root}vercel.json`, 'utf8')) as VercelConfig
  const rule = config.headers.find((h) => h.source === source)
  return Object.fromEntries((rule?.headers ?? []).map((h) => [h.key, h.value]))
}

test('vercel.json sends exactly the security headers public/_headers does', () => {
  const file = fromHeadersFile()
  expect(Object.keys(file['/*'] ?? {}).length).toBeGreaterThan(5)
  expect(fromVercel('/(.*)')).toEqual(file['/*'])
})

test('the service worker is never cached on either host', () => {
  expect(fromHeadersFile()['/sw.js']).toEqual({ 'Cache-Control': 'no-cache' })
  expect(fromVercel('/sw.js')).toEqual({ 'Cache-Control': 'no-cache' })
})
