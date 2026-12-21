import { memo } from 'react'
import { NavLink } from 'react-router-dom'
import { useAuth } from '@/contexts/AuthContext'
import { useTheme } from '@/contexts/ThemeContext'
import { getNavItems } from '@/layouts/navItems'
import { cn } from '@/utils/cn'

export const BottomNav = memo(function BottomNav() {
  const { isAdmin } = useAuth()
  const { resolvedBackground } = useTheme()
  const navItems = getNavItems(isAdmin)

  return (
    <nav
      aria-label="Mobile navigation"
      className={cn(
        'z-30 shrink-0 border-t pb-[env(safe-area-inset-bottom)] lg:hidden',
        resolvedBackground
          ? 'not-dark:border-black/10 not-dark:bg-white/75 backdrop-blur-md dark:border-white/12 dark:bg-black/50'
          : 'bg-card/95 backdrop-blur supports-backdrop-filter:bg-card/85',
      )}
    >
      <div
        className="mx-auto grid h-15 max-w-2xl items-center px-1"
        style={{ gridTemplateColumns: `repeat(${navItems.length}, minmax(0, 1fr))` }}
      >
        {navItems.map(({ to, label, mobileLabel, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            aria-label={label}
            className={({ isActive }) =>
              cn(
                'group flex h-full touch-manipulation flex-col items-center justify-center gap-0.5 px-1 text-[10px] font-medium transition-transform duration-150 active:scale-95 sm:text-[11px]',
                isActive ? 'text-primary' : 'text-muted-foreground hover:text-foreground',
              )
            }
          >
            {({ isActive }) => (
              <>
                <span
                  className={cn(
                    'flex h-7 w-11 items-center justify-center rounded-full transition-colors duration-200',
                    isActive ? 'bg-primary/15 text-primary' : 'group-hover:bg-accent/60',
                  )}
                >
                  <Icon className={cn('h-[18px] w-[18px]', isActive && 'stroke-[2.25]')} />
                </span>
                <span className="max-w-full truncate leading-none">{mobileLabel}</span>
              </>
            )}
          </NavLink>
        ))}
      </div>
    </nav>
  )
})
