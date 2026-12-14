import { memo } from 'react'
import { ChevronDown } from 'lucide-react'
import { cn } from '@/utils/cn'

interface StatusPillProps {
  label: string
  color: string
  className?: string
  showChevron?: boolean
}

export const StatusPill = memo(function StatusPill({
  label,
  color,
  className,
  showChevron = false,
}: StatusPillProps) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium text-white shadow-2xs',
        className,
      )}
      style={{ backgroundColor: color }}
    >
      <span>{label}</span>
      {showChevron && <ChevronDown className="h-3 w-3 shrink-0 opacity-90" />}
    </span>
  )
})
