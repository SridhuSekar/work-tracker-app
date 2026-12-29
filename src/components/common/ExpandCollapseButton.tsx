import { memo } from 'react'
import { ChevronsDownUp, ChevronsUpDown } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { cn } from '@/utils/cn'

interface ExpandCollapseButtonProps {
  expanded: boolean
  onClick: () => void
  className?: string
}

export const ExpandCollapseButton = memo(function ExpandCollapseButton({
  expanded,
  onClick,
  className,
}: ExpandCollapseButtonProps) {
  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      className={cn(
        'h-8 gap-1 px-2 text-[11px] sm:w-auto sm:gap-1.5 sm:px-3 sm:text-xs',
        className,
      )}
      onClick={onClick}
      aria-expanded={expanded}
    >
      {expanded ? (
        <ChevronsDownUp className="h-3 w-3 shrink-0 sm:h-4 sm:w-4" />
      ) : (
        <ChevronsUpDown className="h-3 w-3 shrink-0 sm:h-4 sm:w-4" />
      )}
      <span className="truncate sm:hidden">{expanded ? 'Collapse' : 'Expand'}</span>
      <span className="hidden sm:inline">{expanded ? 'Collapse All' : 'Expand All'}</span>
    </Button>
  )
})
