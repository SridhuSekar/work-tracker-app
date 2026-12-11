import { NavLink } from 'react-router-dom'
import {
  LayoutDashboard,
  Table2,
  FileBarChart2,
  HardDrive,
  Settings,
  ShieldCheck,
  X,
  PanelLeftClose,
} from 'lucide-react'
import { AppLogo } from '@/components/common/AppLogo'
import { AppTooltip } from '@/components/ui/tooltip'
import { useAuth } from '@/contexts/AuthContext'
import { useTheme } from '@/contexts/ThemeContext'
import { cn } from '@/utils/cn'

interface SidebarProps {
  open: boolean
  collapsed: boolean
  onClose: () => void
  onToggleCollapse: () => void
}

const baseNavItems = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/growth-sheet', label: 'Growth Sheet', icon: Table2 },
  { to: '/reports', label: 'Reports', icon: FileBarChart2 },
  { to: '/storage', label: 'Storage', icon: HardDrive },
]

export function Sidebar({ open, collapsed, onClose, onToggleCollapse }: SidebarProps) {
  const { resolvedBackground } = useTheme()
  const { isAdmin } = useAuth()
  const navItems = isAdmin
    ? [
        ...baseNavItems,
        { to: '/admin', label: 'Admin', icon: ShieldCheck },
        { to: '/settings', label: 'Settings', icon: Settings },
      ]
    : [...baseNavItems, { to: '/settings', label: 'Settings', icon: Settings }]

  return (
    <>
      <div
        className={cn(
          'fixed inset-0 z-40 bg-black/50 backdrop-blur-[1px] transition-opacity duration-300 ease-out lg:hidden',
          open ? 'pointer-events-auto opacity-100' : 'pointer-events-none opacity-0',
        )}
        onClick={onClose}
        aria-hidden="true"
      />

      <aside
        className={cn(
          'fixed inset-y-0 left-0 z-50 flex h-screen shrink-0 flex-col overflow-hidden border-r transition-[width,transform] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] will-change-[width,transform] lg:static lg:translate-x-0',
          resolvedBackground
            ? 'bg-card border-black/10 dark:border-white/12 lg:bg-transparent'
            : 'bg-card',
          open ? 'translate-x-0' : '-translate-x-full',
          collapsed ? 'w-56 lg:w-16' : 'w-56 lg:w-64',
        )}
      >
        <div
          className={cn(
            'flex h-16 shrink-0 items-center justify-between border-b px-4 transition-[padding] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]',
            resolvedBackground && 'border-black/10 dark:border-white/12',
            collapsed && 'lg:px-3.5',
          )}
        >
          <div
            className={cn(
              'flex items-center gap-2.5 overflow-hidden whitespace-nowrap transition-[max-width,opacity,margin] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]',
              collapsed ? 'lg:pointer-events-none lg:max-w-0 lg:opacity-0' : 'max-w-[180px] opacity-100',
            )}
          >
            <AppLogo className="h-9 w-9 shrink-0" />
            <div>
              <p className="text-[15px] font-bold leading-none tracking-tight text-slate-600 dark:text-slate-300">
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
                'hidden shrink-0 cursor-pointer rounded-lg text-muted-foreground transition-colors hover:bg-accent hover:text-foreground lg:inline-flex',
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

          <button
            type="button"
            onClick={onClose}
            className="rounded-md p-1.5 text-muted-foreground hover:bg-accent hover:text-foreground lg:hidden"
            aria-label="Close navigation menu"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <nav className="flex-1 space-y-1 p-2.5" aria-label="Main navigation">
          {navItems.map(({ to, label, icon: Icon }) => (
            <AppTooltip key={to} content={collapsed ? label : undefined} side="right">
              <div>
                <NavLink
                  to={to}
                  onClick={onClose}
                  className={({ isActive }) =>
                    cn(
                      'flex items-center rounded-lg px-3 py-2 text-sm font-medium transition-[color,background-color,padding,gap] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]',
                      collapsed ? 'gap-3 lg:gap-0 lg:px-3.5' : 'gap-3',
                      isActive
                        ? 'bg-primary/10 text-primary'
                        : 'text-muted-foreground hover:bg-accent hover:text-foreground',
                    )
                  }
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span
                    className={cn(
                      'truncate whitespace-nowrap transition-[max-width,opacity] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]',
                      collapsed ? 'lg:max-w-0 lg:opacity-0' : 'max-w-[160px] opacity-100',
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
            resolvedBackground && 'border-black/10 dark:border-white/12',
            collapsed ? 'p-4 lg:max-h-0 lg:border-t-transparent lg:py-0 lg:opacity-0' : 'max-h-20 p-4 opacity-100',
          )}
        >
          <p className="animate-text-shine text-xs font-medium">
            Track Your Work. Measure Your Progress.
          </p>
        </div>
      </aside>
    </>
  )
}
