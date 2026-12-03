import { existsSync, mkdirSync, readFileSync, renameSync, rmSync } from 'node:fs'
import { join, resolve } from 'node:path'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'
import { defineConfig, type Plugin } from 'vitest/config'

/**
 * Vite's build manifest lists source file paths: it is for the budget check, not for the phone.
 * Moved out of the output folder (to `<outDir>-meta/`) so a deploy of `dist` can't publish it.
 */
function buildManifestOutOfDist(): Plugin {
  let outDir = 'dist'
  return {
    name: 'fitaashiq-build-manifest-out-of-dist',
    apply: 'build',
    configResolved(config) {
      outDir = resolve(config.root, config.build.outDir)
    },
    closeBundle() {
      const from = join(outDir, '.vite', 'manifest.json')
      if (!existsSync(from)) return
      const meta = `${outDir}-meta`
      mkdirSync(meta, { recursive: true })
      renameSync(from, join(meta, 'manifest.json'))
      rmSync(join(outDir, '.vite'), { recursive: true, force: true })
    },
  }
}

// Strict CSP, injected only into the production HTML: the dev server needs an
// inline React-refresh preamble that this policy would (correctly) block. ADR-016.
const CSP = [
  "default-src 'none'",
  "script-src 'self'",
  "style-src 'self'",
  "img-src 'self'",
  "font-src 'self'",
  "connect-src 'self'",
  "manifest-src 'self'",
  "worker-src 'self'",
  "media-src 'self'",
  "object-src 'none'",
  "base-uri 'none'",
  "form-action 'none'",
].join('; ')

function cspMeta(): Plugin {
  return {
    name: 'fitaashiq-csp-meta',
    apply: 'build',
    transformIndexHtml: {
      order: 'post',
      handler: (html) =>
        html.replace(
          '<meta charset="UTF-8" />',
          `<meta charset="UTF-8" />\n    <meta http-equiv="Content-Security-Policy" content="${CSP}" />`,
        ),
    },
  }
}

/** The app's version, from package.json alone: shown in More's About card. */
const { version } = JSON.parse(
  readFileSync(new URL('./package.json', import.meta.url), 'utf8'),
) as {
  version: string
}

export default defineConfig({
  define: { __APP_VERSION__: JSON.stringify(version) },
  plugins: [
    react(),
    cspMeta(),
    buildManifestOutOfDist(),
    VitePWA({
      strategies: 'injectManifest',
      srcDir: 'src',
      filename: 'sw.ts',
      registerType: 'prompt',
      injectRegister: false,
      manifest: false,
      injectManifest: {
        // .txt: the licences in public/licenses/ must be readable offline too.
        globPatterns: ['**/*.{js,css,html,svg,png,woff2,webmanifest,txt}'],
        maximumFileSizeToCacheInBytes: 400 * 1024,
      },
      devOptions: { enabled: false },
    }),
  ],
  build: {
    target: 'es2022',
    manifest: true,
    assetsInlineLimit: 0,
    sourcemap: false,
  },
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    include: ['src/**/*.test.{ts,tsx}', 'scripts/**/*.test.ts'],
    restoreMocks: true,
    coverage: {
      provider: 'v8',
      include: ['src/core/**/*.ts'],
      exclude: ['src/core/data/**', 'src/core/**/*.test.ts'],
      thresholds: { lines: 90, functions: 90, branches: 85, statements: 90 },
    },
  },
})
