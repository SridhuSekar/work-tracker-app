import { memo, useLayoutEffect, useRef } from 'react'
import { PanelLeftClose } from 'lucide-react'
import { NavLink, useLocation } from 'react-router-dom'
import { AppLogo } from '@/components/common/AppLogo'
import { AppTooltip } from '@/components/ui/tooltip'
import { useAuth } from '@/contexts/AuthContext'
import { useTheme } from '@/contexts/ThemeContext'
import { getNavItems } from '@/layouts/navItems'
import { cn } from '@/utils/cn'

interface SidebarProps {
  collapsed: boolean
  onToggleCollapse: () => void
}

export const Sidebar = memo(function Sidebar({ collapsed, onToggleCollapse }: SidebarProps) {
  const { resolvedBackground } = useTheme()
  const { isAdmin } = useAuth()
  const { pathname } = useLocation()
  const navRef = useRef<HTMLElement>(null)
  const indicatorRef = useRef<HTMLDivElement>(null)
  const hasPositionedRef = useRef(false)
  const navItems = getNavItems(isAdmin)

  useLayoutEffect(() => {
    const nav = navRef.current
    const indicatorEl = indicatorRef.current
    if (!nav || !indicatorEl) return

    const activeLink = nav.querySelector<HTMLElement>('[aria-current="page"]')
    if (!activeLink) {
      indicatorEl.style.opacity = '0'
      return
    }

    const itemEl = activeLink.parentElement
    const top = itemEl ? itemEl.offsetTop : activeLink.offsetTop
    const height = activeLink.offsetHeight

    if (!hasPositionedRef.current) {
      indicatorEl.style.transition = 'none'
      indicatorEl.style.height = `${height}px`
      indicatorEl.style.transform = `translateY(${top}px)`
      indicatorEl.style.opacity = '1'
      void indicatorEl.offsetHeight
      indicatorEl.style.transition = ''
      hasPositionedRef.current = true
      return
    }

    indicatorEl.style.height = `${height}px`
    indicatorEl.style.transform = `translateY(${top}px)`
    indicatorEl.style.opacity = '1'
  }, [pathname, collapsed, isAdmin])

  return (
    <aside
      className={cn(
        'hidden h-dvh shrink-0 flex-col overflow-hidden border-r transition-[width] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] will-change-[width] lg:flex',
        resolvedBackground
          ? 'not-dark:border-black/10 bg-transparent dark:border-white/12'
          : 'bg-card',
        collapsed ? 'w-16' : 'w-64',
      )}
    >
      <div
        className={cn(
          'flex h-16 shrink-0 items-center justify-between border-b px-4 transition-[padding] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]',
          resolvedBackground && 'not-dark:border-black/10 dark:border-white/12',
          collapsed && 'px-3.5',
        )}
      >
        <div
          className={cn(
            'flex items-center gap-2.5 overflow-hidden whitespace-nowrap transition-[max-width,opacity,margin] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]',
            collapsed ? 'pointer-events-none max-w-0 opacity-0' : 'max-w-45 opacity-100',
          )}
        >
          <AppLogo className="h-9 w-9 shrink-0" />
          <div>
            <p className="text-[15px] font-bold leading-none tracking-tight not-dark:text-slate-600 dark:text-slate-300">
              Work Tracker
            </p>
            <p className="mt-1 text-xs font-semibold leading-none text-primary">Growth Sheet</p>
          </div>
        </div>

        <AppTooltip content={collapsed ? 'Expand sidebar' : 'Collapse sidebar'} side="bottom">
          <button
            type="button"
            onClick={onToggleCollapse}
            className={cn(
              'inline-flex shrink-0 cursor-pointer rounded-lg text-muted-foreground transition-colors hover:bg-accent hover:text-foreground',
              collapsed ? 'mx-auto p-1' : 'p-1.5',
            )}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {collapsed ? (
              <AppLogo className="h-7 w-7" />
            ) : (
              <PanelLeftClose className="h-4 w-4" />
            )}
          </button>
        </AppTooltip>
      </div>

      <nav ref={navRef} className="relative flex-1 space-y-1 p-2.5" aria-label="Main navigation">
        <div
          ref={indicatorRef}
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-2.5 top-0 rounded-lg bg-primary/10 opacity-0 transition-[transform,height,opacity] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]"
        />
        {navItems.map(({ to, label, icon: Icon }) => (
          <AppTooltip key={to} content={collapsed ? label : undefined} side="right">
            <div>
              <NavLink
                to={to}
                className={({ isActive }) =>
                  cn(
                    'relative z-10 flex items-center rounded-lg px-3 py-2 text-sm font-medium transition-[color,background-color,transform,padding,gap] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-[0.98]',
                    collapsed ? 'gap-0 px-3.5' : 'gap-3',
                    isActive
                      ? 'text-primary'
                      : 'text-muted-foreground hover:bg-accent/60 hover:text-foreground',
                  )
                }
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span
                  className={cn(
                    'truncate whitespace-nowrap transition-[max-width,opacity] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]',
                    collapsed ? 'max-w-0 opacity-0' : 'max-w-40 opacity-100',
                  )}
                >
                  {label}
                </span>
              </NavLink>
            </div>
          </AppTooltip>
        ))}
      </nav>

      <div
        className={cn(
          'shrink-0 overflow-hidden whitespace-nowrap border-t transition-[max-height,opacity,padding,border-color] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]',
          resolvedBackground && 'not-dark:border-black/10 dark:border-white/12',
          collapsed ? 'max-h-0 border-t-transparent py-0 opacity-0' : 'max-h-20 px-3 py-3.5 opacity-100',
        )}
      >
        <p className="animate-text-shine whitespace-nowrap text-[11px] font-medium">
          Track Your Work. Measure Your Progress.
        </p>
      </div>
    </aside>
  )
})
