// The fun line's pictures (ADR-029): eleven small line drawings in the brand's pink and gold, drawn
// in code. They replaced emoji, which every phone draws differently (and some draw as a box), so
// the summary and the shared PNG now look the same everywhere. One source for both: the Summary
// renders these paths as SVG, the story card as canvas Path2D.

/** Every drawing sits on a 48 × 48 grid, stroked (never filled) with round caps and joins. */
export const FUN_ICON_GRID = 48
/** Stroke width, in grid units. */
export const FUN_ICON_STROKE = 3

export type FunIconId =
  | 'bag'
  | 'pot'
  | 'cylinder'
  | 'bike'
  | 'rickshaw'
  | 'car'
  | 'truck'
  | 'elephant'
  | 'bat'
  | 'heart'
  | 'stopwatch'

export interface FunIcon {
  /** The shape itself, in pink. */
  pink: string
  /** A detail or two, in gold. */
  gold: string
}

const circle = (cx: number, cy: number, r: number) =>
  `M${String(cx - r)} ${String(cy)}a${String(r)} ${String(r)} 0 1 0 ${String(2 * r)} 0a${String(r)} ${String(r)} 0 1 0 ${String(-2 * r)} 0`

export const FUN_ICONS: Readonly<Record<FunIconId, FunIcon>> = {
  // A packet or a sack, tied at the neck: milk, atta, chawal.
  bag: {
    pink: 'M17 13c-3 4-7 7-7 14v8a7 7 0 0 0 7 7h14a7 7 0 0 0 7-7v-8c0-7-4-10-7-14',
    gold: 'M14 13h20M19 29h10M21 34h6',
  },
  // A pressure cooker: the pot, its lid, the long handle and the whistle.
  pot: {
    pink: 'M10 23h28v11a8 8 0 0 1-8 8H18a8 8 0 0 1-8-8Z',
    gold: 'M7 23h34M38 23l7-3M24 23v-6M21 17h6M17 11c-1.5-1.5 1.5-3 0-5M31 11c-1.5-1.5 1.5-3 0-5',
  },
  // A gas cylinder: the round shoulders, the valve and the band.
  cylinder: {
    pink: 'M14 22a10 8 0 0 1 20 0v16a4 4 0 0 1-4 4H18a4 4 0 0 1-4-4Z',
    gold: 'M20 14V9h8v5M18 9h12M14 30h20',
  },
  // A two-wheeler, scooter-shaped: an Activa, a Royal Enfield.
  bike: {
    pink: `${circle(11, 35, 5)}${circle(38, 35, 5)}M5 31c0-6 4-9 10-9h7l3 9h7l4-18`,
    gold: 'M9 22h11M31 13h8',
  },
  // An auto-rickshaw: the hood, the open side and the three wheels' two you can see.
  rickshaw: {
    pink: `M8 33V21a9 9 0 0 1 9-9h11a8 8 0 0 1 8 6l5 15Z${circle(15, 36, 4)}${circle(35, 36, 4)}`,
    gold: 'M24 12v13h14M8 25h9',
  },
  // A car: Alto, Thar.
  car: {
    pink: `M5 33v-7l6-10h22l8 10h2v7Z${circle(14, 34, 4)}${circle(34, 34, 4)}`,
    gold: 'M13 24h24M21 16v8',
  },
  // A mini-truck or a digger: the load box and the cab.
  truck: {
    pink: `M4 13h22v20H4ZM26 19h9l8 8v6H26Z${circle(12, 35, 4)}${circle(35, 35, 4)}`,
    gold: 'M29 22h5l4 4h-9Z',
  },
  // An elephant, side on: back, trunk, legs; the ear in gold.
  elephant: {
    pink: 'M7 40V27c0-9 7-14 16-14h6c6 0 11 4 11 10v9c0 3 2 5 4 5M7 40h6v-6h10v6h6v-8',
    gold: 'M28 17c-4 0-7 5-5 9 2 2 6 2 7-1M35 21h.01M7 28l-3 5',
  },
  // A cricket bat and the ball: overs and innings.
  bat: {
    pink: 'M36.8 4.8 43.2 11.2 23.2 31.2 20 31 17 28 16.8 24.8Z',
    gold: `M18.5 29.5 7 41${circle(36, 37, 4)}`,
  },
  // A heart: a short session, every rep counted.
  heart: {
    pink: 'M24 41 10 27a8.5 8.5 0 0 1 12-12l2 2 2-2a8.5 8.5 0 0 1 12 12Z',
    gold: 'M39 5v7M35.5 8.5h7',
  },
  // A stopwatch: a short hold.
  stopwatch: {
    pink: circle(24, 28, 14),
    gold: 'M20 7h8M24 7v7M24 28l6-6M37 13l3-3',
  },
}
