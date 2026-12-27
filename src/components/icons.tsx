import type { ReactNode } from 'react'

export type IconName =
  | 'arrowLeft'
  | 'book'
  | 'bookmark'
  | 'chevronLeft'
  | 'chevronRight'
  | 'clock'
  | 'close'
  | 'columns'
  | 'compass'
  | 'file'
  | 'folder'
  | 'grid'
  | 'home'
  | 'layers'
  | 'map'
  | 'menu'
  | 'panel'
  | 'pin'
  | 'search'
  | 'shield'
  | 'star'
  | 'terminal'

const PATHS: Record<IconName, readonly string[]> = {
  arrowLeft: ['M19 12H5', 'm11 6-6 6 6 6'],
  book: ['M4 5.5A2.5 2.5 0 0 1 6.5 3H20v15H6.5A2.5 2.5 0 0 0 4 20.5z', 'M4 20.5A2.5 2.5 0 0 1 6.5 18H20'],
  bookmark: ['M6 3h12v18l-6-4-6 4z'],
  chevronLeft: ['m15 5-7 7 7 7'],
  chevronRight: ['m9 5 7 7-7 7'],
  clock: ['M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18Z', 'M12 7v5l3 2'],
  close: ['M6 6l12 12', 'M18 6 6 18'],
  columns: ['M4 5h16v14H4z', 'M9 5v14', 'M15 5v14'],
  compass: ['M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18Z', 'm15.5 8.5-2 5-5 2 2-5z'],
  file: ['M6 3h7l5 5v13H6z', 'M13 3v5h5', 'M9 13h6', 'M9 17h4'],
  folder: ['M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z'],
  grid: ['M4 4h6v6H4z', 'M14 4h6v6h-6z', 'M4 14h6v6H4z', 'M14 14h6v6h-6z'],
  home: ['m3 11 9-8 9 8', 'M5 10v10h14V10'],
  layers: ['M12 4 3 9l9 5 9-5-9-5Z', 'm3 13 9 5 9-5', 'm3 17 9 5 9-5'],
  map: ['M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2z', 'M9 4v14', 'M15 6v14'],
  menu: ['M4 7h16', 'M4 12h16', 'M4 17h16'],
  panel: ['M4 5h16v14H4z', 'M9 5v14'],
  pin: ['M9 3h6l1 7 3 3H5l3-3z', 'M12 13v8'],
  search: ['M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14Z', 'm16 16 5 5'],
  shield: ['M12 3 5 6v5c0 4.5 3 8 7 10 4-2 7-5.5 7-10V6z'],
  star: ['m12 2.8 2.9 5.9 6.5.9-4.7 4.6 1.1 6.5L12 17.7l-5.8 3 1.1-6.5L2.6 9.6l6.5-.9z'],
  terminal: ['M4 5h16v14H4z', 'm7 9 3 3-3 3', 'M13 15h4'],
}

export interface IconProps {
  name: IconName
  size?: number
  filled?: boolean
  strokeWidth?: number
  className?: string
}

export function Icon({ name, size = 18, filled = false, strokeWidth = 1.7, className }: IconProps): ReactNode {
  return (
    <svg
      className={className}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill={filled ? 'currentColor' : 'none'}
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {PATHS[name].map((d) => (
        <path key={d} d={d} />
      ))}
    </svg>
  )
}
