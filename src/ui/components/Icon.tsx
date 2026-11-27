// Original 24×24 stroke icons (drawn for FitAashiq). Decorative unless given a label.
const PATHS = {
  heart: 'M12 20.5 4.6 13.3a4.6 4.6 0 0 1 6.5-6.6l.9.9.9-.9a4.6 4.6 0 0 1 6.5 6.6Z',
  plan: 'M4 6h16M4 12h16M4 18h10',
  chart: 'M4 20V10m6 10V4m6 16v-7m4 7H3',
  grid: 'M4 4h7v7H4Zm9 0h7v7h-7ZM4 13h7v7H4Zm9 0h7v7h-7Z',
  back: 'm15 5-7 7 7 7',
  next: 'm9 5 7 7-7 7',
  close: 'M6 6l12 12M18 6 6 18',
  check: 'm5 12.5 4.5 4.5L19 7.5',
  plus: 'M12 5v14M5 12h14',
  minus: 'M5 12h14',
  swap: 'M7 4 4 7l3 3M4 7h13M17 20l3-3-3-3M20 17H7',
  info: 'M12 11v6M12 7.5v.01M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z',
  lock: 'M7 11V8a5 5 0 0 1 10 0v3M5 11h14v10H5Z',
  timer: 'M12 8v5l3 2M9 2h6M21 13a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z',
  dumbbell: 'M3 10v4M6 7v10M18 7v10M21 10v4M6 12h12',
  trash: 'M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3',
  home: 'M4 11 12 4l8 7v9h-5v-6H9v6H4Z',
  skip: 'M6 5v14l9-7ZM18 5v14',
  download: 'M12 4v11m-5-5 5 5 5-5M5 20h14',
  upload: 'M12 20V9m-5 5 5-5 5 5M5 4h14',
  flame:
    'M12 21c4 0 7-2.8 7-6.6 0-3.4-2.6-5.5-4-8.4-1 2.3-2.4 3.2-3.6 3.2.6-2.6-.2-5-2.4-6.7C9.4 6 5 9.2 5 14.4 5 18.2 8 21 12 21Z',
  bolt: 'M13 3 5 14h6l-1 7 8-11h-6Z',
  sparkle: 'M12 3v4m0 10v4M3 12h4m10 0h4M6 6l2.5 2.5M15.5 15.5 18 18M18 6l-2.5 2.5M8.5 15.5 6 18',
} as const

export type IconName = keyof typeof PATHS

export function Icon({
  name,
  size = 24,
  label,
}: {
  name: IconName
  size?: number
  label?: string
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      focusable="false"
    >
      <path d={PATHS[name]} />
    </svg>
  )
}
