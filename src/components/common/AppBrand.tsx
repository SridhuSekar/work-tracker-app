import { memo } from 'react'
import { AppLogo } from '@/components/common/AppLogo'
import { cn } from '@/utils/cn'

interface AppBrandProps {
  className?: string
  logoClassName?: string
  textClassName?: string
}

export const AppBrand = memo(function AppBrand({
  className,
  logoClassName,
  textClassName,
}: AppBrandProps) {
  return (
    <div className={cn('flex shrink-0 items-center gap-2.5', className)}>
      <AppLogo className={cn('h-8 w-8 shrink-0 sm:h-9 sm:w-9', logoClassName)} />
      <div className={textClassName}>
        <p className="text-sm font-bold leading-none tracking-tight not-dark:text-slate-600 dark:text-slate-300 sm:text-[15px]">
          Work Tracker
        </p>
        <p className="mt-0.5 text-[11px] font-semibold leading-none text-primary sm:mt-1 sm:text-xs">
          Growth Sheet
        </p>
      </div>
    </div>
  )
})
