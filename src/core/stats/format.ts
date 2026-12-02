// Big lifetime numbers, written the way they are said (ADR-030).

const indian = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 })
const western = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 })
const one = (n: number) => String(Math.round(n * 10) / 10)

/**
 * A large total, short: Indian grouping and lakh/crore for metric ("84,250", "4.1 lakh",
 * "1.2 crore"), thousands and millions for imperial ("84,250", "412.3K", "1.2M"). Rounded down
 * at the shown precision, so a total never reads higher than what was lifted.
 */
export function bigNumber(n: number, style: 'indian' | 'western' = 'indian'): string {
  const v = Math.max(0, n)
  const down = (x: number, unit: number) => one(Math.floor((x / unit) * 10) / 10)
  if (style === 'indian') {
    if (v >= 1e7) return `${down(v, 1e7)} crore`
    if (v >= 1e5) return `${down(v, 1e5)} lakh`
    return indian.format(Math.floor(v))
  }
  if (v >= 1e6) return `${down(v, 1e6)}M`
  if (v >= 1e5) return `${down(v, 1e3)}K`
  return western.format(Math.floor(v))
}

/** Hours trained: one decimal under 10 hours ("2.5"), whole hours after ("143"). */
export function hours(ms: number): string {
  const h = Math.max(0, ms) / 3_600_000
  return h < 10 ? one(Math.floor(h * 10) / 10) : String(Math.floor(h))
}
