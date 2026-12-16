import { memo, type ComponentPropsWithoutRef, type FocusEvent, type ReactElement, type ReactNode } from 'react'
import * as TooltipPrimitive from '@radix-ui/react-tooltip'
import { cn } from '@/utils/cn'

const TooltipProvider = TooltipPrimitive.Provider
const Tooltip = TooltipPrimitive.Root
const TooltipTrigger = TooltipPrimitive.Trigger

type ContentProps = ComponentPropsWithoutRef<typeof TooltipPrimitive.Content>

interface AppTooltipProps {
  content?: ReactNode
  side?: ContentProps['side']
  align?: ContentProps['align']
  delayDuration?: number
  contentClassName?: string
  children: ReactElement
}

// Prevent Radix from auto-opening tooltips on programmatic or dialog autofocus
function preventNonHoverFocusOpen(e: FocusEvent<HTMLElement>) {
  if (!e.currentTarget.matches(':hover')) {
    e.preventDefault()
  }
}

const AppTooltip = memo(function AppTooltip({
  content,
  side = 'top',
  align = 'center',
  delayDuration,
  contentClassName,
  children,
}: AppTooltipProps) {
  if (!content) return children

  return (
    <Tooltip delayDuration={delayDuration}>
      <TooltipTrigger asChild onFocus={preventNonHoverFocusOpen}>
        {children}
      </TooltipTrigger>
      <TooltipPrimitive.Portal>
        <TooltipPrimitive.Content
          side={side}
          align={align}
          sideOffset={8}
          className={cn(
            'z-50 max-w-xs rounded-lg bg-primary/75 px-3 py-1.5 text-[12px] leading-snug font-medium text-primary-foreground backdrop-blur-md',
            'shadow-lg dark:shadow-black/50',
            'animate-in fade-in-0 zoom-in-95 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:zoom-out-95',
            contentClassName,
          )}
        >
          {content}
          <TooltipPrimitive.Arrow className="fill-primary/75" width={10} height={5} />
        </TooltipPrimitive.Content>
      </TooltipPrimitive.Portal>
    </Tooltip>
  )
})

export { AppTooltip, TooltipProvider }