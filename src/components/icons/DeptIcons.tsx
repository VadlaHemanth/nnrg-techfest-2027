import type { DeptIconKey } from '@/data/types'

interface DeptIconProps {
  dept: DeptIconKey
  className?: string
}

/**
 * Six distinct custom line icons on a 24-unit grid matching Lucide stroke weight (2px, round caps/joins).
 */
export function DeptIcon({ dept, className = 'size-6' }: DeptIconProps) {
  const common = {
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 2,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    'aria-hidden': true,
    className,
  }

  switch (dept) {
    case 'aiml':
      // Neural brain-circuit nodes
      return (
        <svg {...common}>
          <path d="M9.5 4.5a3.5 3.5 0 0 0-3.5 3.5c0 .4.07.78.2 1.13A3.5 3.5 0 0 0 5 12c0 1.07.48 2.02 1.24 2.66A3.5 3.5 0 0 0 9.5 19.5c.96 0 1.83-.39 2.46-1.02" />
          <path d="M12 4.5V19.5" />
          <circle cx="17" cy="7.5" r="2" />
          <circle cx="19" cy="12" r="2" />
          <circle cx="17" cy="16.5" r="2" />
          <path d="M12 7.5h3M12 12h5M12 16.5h3" />
        </svg>
      )
    case 'ds':
      // Scatter plot & regression curve
      return (
        <svg {...common}>
          <path d="M4 4v16h16" />
          <path d="M7 16c3-1 5-4 8-6s3-2 5-3" />
          <circle cx="8" cy="14" r="1.3" fill="currentColor" stroke="none" />
          <circle cx="11.5" cy="11.5" r="1.3" fill="currentColor" stroke="none" />
          <circle cx="15" cy="12.5" r="1.3" fill="currentColor" stroke="none" />
          <circle cx="16.5" cy="8" r="1.3" fill="currentColor" stroke="none" />
          <circle cx="19" cy="6.5" r="1.3" fill="currentColor" stroke="none" />
        </svg>
      )
    case 'cse':
      // Code brackets + cursor
      return (
        <svg {...common}>
          <path d="M8 7 3.5 12 8 17" />
          <path d="m16 7 4.5 5-4.5 5" />
          <path d="m13.5 5-3 14" />
        </svg>
      )
    case 'ece':
      // Signal chip & waveform
      return (
        <svg {...common}>
          <rect x="6" y="6" width="12" height="12" rx="2.5" />
          <path d="M9 12h1.3l1.1-2.6 1.5 5.2 1.1-2.6H15" />
          <path d="M9.5 3v3M14.5 3v3M9.5 18v3M14.5 18v3M3 9.5h3M3 14.5h3M18 9.5h3M18 14.5h3" />
        </svg>
      )
    case 'civil':
      // Structural truss bridge span
      return (
        <svg {...common}>
          <path d="M2.5 16h19" />
          <path d="M5 16v3M19 16v3" />
          <path d="M3.5 16 8 9.5h8l4.5 6.5" />
          <path d="M8 9.5v6.5M12 9.5v6.5M16 9.5v6.5" />
          <path d="m8 9.5 4 6.5 4-6.5" />
        </svg>
      )
    case 'hs':
      // Conical flask & orbital ring
      return (
        <svg {...common}>
          <path d="M10 3h4" />
          <path d="M10.5 3v5L6 16.5A2.5 2.5 0 0 0 8.2 20h7.6a2.5 2.5 0 0 0 2.2-3.5L13.5 8V3" />
          <path d="M7.5 15h9" />
          <circle cx="11" cy="17.5" r="0.8" fill="currentColor" stroke="none" />
          <circle cx="14" cy="16.8" r="0.8" fill="currentColor" stroke="none" />
        </svg>
      )
  }
}
