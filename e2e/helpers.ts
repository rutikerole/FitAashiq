import { expect, type Locator, type Page } from '@playwright/test'

export interface Guards {
  cspViolations: string[]
  foreignRequests: string[]
  pageErrors: string[]
}

// Our own origin: the local preview, or the deployed site when E2E_BASE_URL points there.
const OWN_HOSTS = ['localhost', '127.0.0.1'].concat(
  process.env.E2E_BASE_URL ? [new URL(process.env.E2E_BASE_URL).hostname] : [],
)

/** Fails the test on CSP violations, any request off our origin, or uncaught page errors. */
export function guard(page: Page): Guards {
  const g: Guards = { cspViolations: [], foreignRequests: [], pageErrors: [] }
  page.on('console', (msg) => {
    if (/Content Security Policy|Refused to/.test(msg.text())) g.cspViolations.push(msg.text())
  })
  page.on('pageerror', (err) => g.pageErrors.push(err.message))
  page.on('request', (req) => {
    const url = new URL(req.url())
    if (!OWN_HOSTS.includes(url.hostname) && url.protocol.startsWith('http'))
      g.foreignRequests.push(req.url())
  })
  return g
}

export function expectClean(g: Guards) {
  expect(g.cspViolations, 'CSP violations').toEqual([])
  expect(g.foreignRequests, 'requests to other origins').toEqual([])
  expect(g.pageErrors, 'uncaught errors').toEqual([])
}

export interface OnboardOptions {
  name?: string
  days?: string
  experience?: RegExp
  equipment?: RegExp
}

/** Walks the real onboarding UI, the way a first-time user would. */
export async function onboard(page: Page, opts: OnboardOptions = {}) {
  await page.goto('/')
  await page.getByRole('button', { name: 'Chalo, shuru karein' }).click()
  const next = page.getByRole('button', { name: 'Aage chalo' })
  const heading = (name: string) =>
    expect(page.getByRole('heading', { name, level: 1 })).toBeVisible()
  await page.getByRole('textbox', { name: 'Nickname' }).fill(opts.name ?? 'Rutu')
  await next.click() // name
  await heading('Umar kitni hai?')
  await next.click() // age (default 25)
  // Single-choice steps advance by themselves.
  await page.getByRole('radio', { name: 'Prefer not to say' }).click()
  await heading('Height aur weight')
  await next.click() // body (defaults)
  await page.getByRole('radio', { name: opts.experience ?? /Naya pyaar/ }).click()
  await heading('Goal kya hai?')
  await page.getByRole('radio', { name: /Build muscle/ }).click()
  await heading('Hafte mein kitne din?')
  await page.getByRole('radio', { name: opts.days ?? '3 days' }).click()
  await heading('Ek session kitna lamba?')
  await page.getByRole('radio', { name: '60 min' }).click()
  await heading('Kahan train karoge?')
  await page.getByRole('radio', { name: opts.equipment ?? /Full gym/ }).click()
  if (opts.equipment && !String(opts.equipment).includes('Full gym')) await next.click()
  await heading('Koi dard ya chot?')
  await page.getByRole('radio', { name: 'Nahi, sab theek' }).click()
  await heading('Ek quick health check')
  await page.getByRole('button', { name: /None of these apply/ }).click()
  await page.getByRole('button', { name: 'Mera plan banao' }).click()
  await expect(page.getByText('Rishta pakka', { exact: true })).toBeVisible()
}

/** Starts today's workout from Home, logs `sets` sets (skipping rest), and finishes it. */
export async function quickWorkout(page: Page, sets = 1, bumpWeight = false) {
  await page.goto('/#/')
  await page.getByRole('button', { name: 'Workout shuru karo' }).click()
  await expect(page.getByRole('button', { name: /Set done/ })).toBeVisible()
  for (let i = 0; i < sets; i++) {
    if (bumpWeight && i === 0) await page.getByRole('button', { name: 'Increase Weight' }).click()
    await page.getByRole('button', { name: /Set done/ }).click()
    if (bumpWeight && i === 0) {
      await page.getByRole('button', { name: 'Aage badho' }).click()
    }
    await page.getByRole('button', { name: 'Skip: end rest now' }).click()
  }
  await page.getByRole('button', { name: 'Finish', exact: true }).click()
  await sheetSettled(page)
  await page.getByRole('button', { name: 'Haan, finish karo' }).click()
  await expect(page.getByText(/Date poori hui|Hafte ka vaada poora/)).toBeVisible()
}

/**
 * A sheet ignores clicks for SHEET_GUARD_MS after it opens (the second touch of the double tap
 * that opened it): wait like a person reading it before tapping inside.
 */
export async function sheetSettled(page: Page) {
  await expect(page.getByRole('dialog').last()).toBeVisible()
  await page.waitForTimeout(400)
}

let paced = false
/**
 * Clicks like a person: for a moment after the screen changes (a sheet closes, a route or an
 * onboarding step changes) the app ignores taps as ghost taps (<html data-ghost>). A real user
 * is never that fast on purpose; the tests wait it out instead of racing it.
 */
export function humanPace(page: Page) {
  if (paced) return
  paced = true
  const proto = Object.getPrototypeOf(page.locator('html')) as {
    click: (this: Locator, ...args: unknown[]) => Promise<void>
  }
  const click = proto.click
  proto.click = async function (this: Locator, ...args: unknown[]) {
    await this.page().waitForFunction(() => !document.documentElement.hasAttribute('data-ghost'))
    return click.apply(this, args)
  }
}
