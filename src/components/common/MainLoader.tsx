import { AppLogo } from '@/components/common/AppLogo'
import { cn } from '@/utils/cn'

interface MainLoaderProps {
  label?: string
  fullScreen?: boolean
  className?: string
}

export function MainLoader({
  label = 'Loading workspace...',
  fullScreen = true,
  className,
}: MainLoaderProps) {
  return (
    <div
      role="status"
      aria-live="polite"
      className={cn(
        'flex flex-col items-center justify-center gap-5 p-6 text-foreground',
        fullScreen ? 'min-h-screen bg-background/90 backdrop-blur-sm' : 'min-h-[60vh]',
        className,
      )}
    >
      <div className="relative flex h-24 w-24 items-center justify-center">
        {/* Ambient accent glow */}
        <div className="absolute inset-0 m-auto h-28 w-28 animate-pulse rounded-full bg-primary/20 blur-xl" />

        {/* Outer rotating ring */}
        <div className="h-24 w-24 animate-spin rounded-full border-2 border-primary/15 border-t-primary" />

        {/* Inner counter-rotating dashed ring */}
        <div
          className="absolute inset-0 m-auto h-[72px] w-[72px] animate-spin rounded-full border border-dashed border-primary/35"
          style={{ animationDirection: 'reverse', animationDuration: '3s' }}
        />

        {/* Brand icon */}
        <div className="absolute inset-0 flex items-center justify-center">
          <AppLogo className="h-11 w-11" />
        </div>
      </div>

      <div className="flex flex-col items-center gap-3 text-center">
        <div className="space-y-1">
          <p className="text-xl font-bold tracking-tight sm:text-2xl">
            <span className="text-slate-600 dark:text-slate-300">Work Tracker</span>{' '}
            <span className="font-normal text-muted-foreground">—</span>{' '}
            <span className="text-primary">Growth Sheet</span>
          </p>
          <p className="text-sm font-medium text-muted-foreground">
            Track Your Work. Measure Your Progress.
          </p>
        </div>

        <div className="h-1 w-48 overflow-hidden rounded-full bg-primary/15">
          <div className="h-full w-2/5 animate-[loader-slide_1.2s_ease-in-out_infinite] rounded-full bg-primary" />
        </div>

        {label && <p className="text-xs text-muted-foreground/80">{label}</p>}
      </div>
    </div>
  )
}
