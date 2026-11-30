import { NavLink } from 'react-router-dom'
import {
  LayoutDashboard,
  Table2,
  FileBarChart2,
  Settings,
  X,
  ClipboardCheck,
  PanelLeftClose,
  PanelLeftOpen,
} from 'lucide-react'
import { AppTooltip } from '@/components/ui/tooltip'
import { useTheme } from '@/contexts/ThemeContext'
import { cn } from '@/utils/cn'

interface SidebarProps {
  open: boolean
  collapsed: boolean
  onClose: () => void
  onToggleCollapse: () => void
}

const navItems = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/growth-sheet', label: 'Growth Sheet', icon: Table2 },
  { to: '/reports', label: 'Reports', icon: FileBarChart2 },
  { to: '/settings', label: 'Settings', icon: Settings },
]

export function Sidebar({ open, collapsed, onClose, onToggleCollapse }: SidebarProps) {
  const { resolvedBackground } = useTheme()

  return (
    <>
      {open && (
        <div
          className="fixed inset-0 z-40 bg-black/50 lg:hidden"
          onClick={onClose}
          aria-hidden="true"
        />
      )}

      <aside
        className={cn(
          'fixed inset-y-0 left-0 z-50 flex h-screen shrink-0 flex-col overflow-hidden border-r transition-[width,transform] duration-200 lg:static lg:translate-x-0',
          resolvedBackground
            ? 'bg-card border-black/10 dark:border-white/12 lg:bg-transparent'
            : 'bg-card',
          open ? 'translate-x-0' : '-translate-x-full',
          collapsed ? 'w-64 lg:w-16' : 'w-64',
        )}
      >
        <div
          className={cn(
            'flex h-16 shrink-0 items-center border-b px-4',
            resolvedBackground && 'border-black/10 dark:border-white/12',
            collapsed ? 'lg:justify-center lg:px-2' : 'justify-between',
          )}
        >
          <div className={cn('flex items-center gap-2.5', collapsed && 'lg:hidden')}>
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground">
              <ClipboardCheck className="h-4 w-4" />
            </div>
            <div>
              <p className="text-sm font-semibold leading-none tracking-tight">Work Tracker</p>
              <p className="mt-0.5 text-[11px] text-muted-foreground">Growth Sheet</p>
            </div>
          </div>

          <AppTooltip content={collapsed ? 'Expand sidebar' : 'Collapse sidebar'} side="bottom">
            <button
              type="button"
              onClick={onToggleCollapse}
              className="hidden rounded-md p-1.5 text-muted-foreground hover:bg-accent hover:text-foreground lg:inline-flex"
              aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            >
              {collapsed ? (
                <PanelLeftOpen className="h-4 w-4" />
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
                      'flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors',
                      collapsed && 'lg:justify-center lg:px-0',
                      isActive
                        ? 'bg-primary/10 text-primary'
                        : 'text-muted-foreground hover:bg-accent hover:text-foreground',
                    )
                  }
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span className={cn('truncate', collapsed && 'lg:hidden')}>{label}</span>
                </NavLink>
              </div>
            </AppTooltip>
          ))}
        </nav>

        <div
          className={cn(
            'shrink-0 border-t p-4',
            resolvedBackground && 'border-black/10 dark:border-white/12',
            collapsed && 'lg:hidden',
          )}
        >
          <p className="text-xs text-muted-foreground">Track Your Work. Measure Your Progress.</p>
        </div>
      </aside>
    </>
  )
}
