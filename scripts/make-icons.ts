// Rasterises public/icon.svg into the PNG icons the web manifest needs, using the
// Playwright Chrome we already depend on (no image library). Run: npm run icons
import { readFileSync } from 'node:fs'
import { chromium } from '@playwright/test'

const svg = readFileSync('public/icon.svg', 'utf8')
const browser = await chromium.launch({ channel: 'chrome' })
const page = await browser.newPage()

async function render(size: number, file: string, maskable: boolean) {
  await page.setViewportSize({ width: size, height: size })
  // Maskable icons get cropped to a circle: keep the mark inside the 80% safe zone.
  const inner = maskable
    ? `<div style="transform:scale(.72)">${svg.replace('rx="112"', 'rx="0"')}</div>`
    : svg
  await page.setContent(
    `<body style="margin:0;background:#000;display:grid;place-items:center;width:${size}px;height:${size}px">
       <div style="width:${size}px;height:${size}px">${inner}</div></body>`,
  )
  await page.locator('body').screenshot({ path: file, omitBackground: !maskable })
}

await render(192, 'public/icon-192.png', false)
await render(512, 'public/icon-512.png', false)
await render(512, 'public/icon-maskable-512.png', true)
await browser.close()
console.log('icons written')
