import { cn } from '@/utils/cn'

interface StatusPillProps {
  label: string
  color: string
  className?: string
}

export function StatusPill({ label, color, className }: StatusPillProps) {
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium text-white shadow-2xs',
        className,
      )}
      style={{ backgroundColor: color }}
    >
      {label}
    </span>
  )
}
