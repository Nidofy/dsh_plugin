/**
 * Monochrome 1.6px stroke SVG icons matching DeepSeek Harness official sidebar & panel glyphs.
 */
interface IconProps {
  readonly size?: number
  readonly className?: string
}

const baseProps = (size: number, className?: string) => ({
  width: size,
  height: size,
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.6,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
  'aria-hidden': true as const,
  ...(className ? { className } : {}),
})

/** Official sidebar & header glyph: compute die / accelerator core. */
export function InfraLabIcon({ size = 18, className }: IconProps) {
  return (
    <svg {...baseProps(size, className)}>
      <rect x="6" y="6" width="12" height="12" rx="2.5" />
      <rect x="9.5" y="9.5" width="5" height="5" rx="1" />
      <path d="M9 3v3M15 3v3M9 18v3M15 18v3M3 9h3M3 15h3M18 9h3M18 15h3" />
    </svg>
  )
}

export function CalculatorIcon({size=16,className}:IconProps){
  return <svg {...baseProps(size,className)}><rect x="4" y="2.5" width="16" height="19" rx="3"/><path d="M7 7h10M8 11h1m4 0h1m-6 4h1m4 0h1m3-4v5"/></svg>
}
export function BookmarkIcon({size=16,className}:IconProps){
  return <svg {...baseProps(size,className)}><path d="m12 3 2.8 5.8 6.4.9-4.6 4.5 1.1 6.3-5.7-3-5.7 3 1.1-6.3-4.6-4.5 6.4-.9z"/></svg>
}

export function SearchIcon({ size = 14, className }: IconProps) {
  return (
    <svg {...baseProps(size, className)}>
      <circle cx="11" cy="11" r="6.5" />
      <path d="m16 16 4 4" />
    </svg>
  )
}

export function TopologyIcon({ size = 14, className }: IconProps) {
  return (
    <svg {...baseProps(size, className)}>
      <circle cx="6" cy="6" r="2.2" />
      <circle cx="18" cy="7" r="2.2" />
      <circle cx="12" cy="18" r="2.2" />
      <path d="M8 7.2 10.6 16M16.2 8.6 13.4 16M8.2 6.3l7.6.4" />
    </svg>
  )
}

export function BookIcon({ size = 14, className }: IconProps) {
  return (
    <svg {...baseProps(size, className)}>
      <path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H19v16H6.5A2.5 2.5 0 0 0 4 21.5V5.5Z" />
      <path d="M4 19a2.5 2.5 0 0 1 2.5-2H19" />
    </svg>
  )
}

export function LabIcon({ size = 14, className }: IconProps) {
  return (
    <svg {...baseProps(size, className)}>
      <path d="M9 3h6M10 3v5.4L5.2 17a2 2 0 0 0 1.75 3h10.1a2 2 0 0 0 1.75-3L14 8.4V3" />
      <path d="M7.5 14h9" />
    </svg>
  )
}

export function RecordsIcon({ size = 14, className }: IconProps) {
  return (
    <svg {...baseProps(size, className)}>
      <path d="M4 19.5h16" />
      <rect x="6" y="11" width="3" height="6" rx="0.8" />
      <rect x="10.5" y="7" width="3" height="10" rx="0.8" />
      <rect x="15" y="4.5" width="3" height="12.5" rx="0.8" />
    </svg>
  )
}

export function MentorIcon({ size = 14, className }: IconProps) {
  return (
    <svg {...baseProps(size, className)}>
      <path d="m12 3 1.9 4.6L18.5 9.5l-4.6 1.9L12 16l-1.9-4.6L5.5 9.5l4.6-1.9L12 3Z" />
      <path d="M18.5 16.5v3M17 18h3" />
    </svg>
  )
}

export function BellIcon({ size = 14, className }: IconProps) {
  return (
    <svg {...baseProps(size, className)}>
      <path d="M6.5 9.5a5.5 5.5 0 1 1 11 0c0 5 2 6.5 2 6.5h-15s2-1.5 2-6.5Z" />
      <path d="M10 19a2 2 0 0 0 4 0" />
    </svg>
  )
}

export function LockIcon({ size = 13, className }: IconProps) {
  return (
    <svg {...baseProps(size, className)}>
      <rect x="5.5" y="11" width="13" height="9" rx="2" />
      <path d="M8.5 11V7.5a3.5 3.5 0 0 1 7 0V11" />
    </svg>
  )
}

export function UnlockIcon({ size = 13, className }: IconProps) {
  return (
    <svg {...baseProps(size, className)}>
      <rect x="5.5" y="11" width="13" height="9" rx="2" />
      <path d="M8.5 11V7.5a3.5 3.5 0 0 1 6.7-1.4" />
    </svg>
  )
}

export function FileEditIcon({ size = 13, className }: IconProps) {
  return (
    <svg {...baseProps(size, className)}>
      <path d="M12 20h8" />
      <path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L8 18l-4 1 1-4 11.5-11.5Z" />
    </svg>
  )
}

export function RefreshIcon({ size = 13, className }: IconProps) {
  return (
    <svg {...baseProps(size, className)}>
      <path d="M20 11a8 8 0 0 0-14.5-4.6L4 8" />
      <path d="M4 4v4h4" />
      <path d="M4 13a8 8 0 0 0 14.5 4.6L20 16" />
      <path d="M20 20v-4h-4" />
    </svg>
  )
}

export function AlertIcon({ size = 14, className }: IconProps) {
  return (
    <svg {...baseProps(size, className)}>
      <path d="M12 4 2.8 19.5a1 1 0 0 0 .86 1.5h16.68a1 1 0 0 0 .86-1.5L12 4Z" />
      <path d="M12 9.5v4.5M12 17h.01" />
    </svg>
  )
}

export function NoteIcon({ size = 13, className }: IconProps) {
  return (
    <svg {...baseProps(size, className)}>
      <path d="M14.5 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8.5L14.5 3Z" />
      <path d="M14 3v6h6M8 13h8M8 17h5" />
    </svg>
  )
}

export function FastTrackIcon({ size = 13, className }: IconProps) {
  return (
    <svg {...baseProps(size, className)}>
      <path d="M13 2.5 5.5 13h5.5l-1 8.5L18.5 11H13l0-8.5Z" />
    </svg>
  )
}
