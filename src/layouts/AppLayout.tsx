import { useEffect, useState } from 'react'
import { Outlet } from 'react-router-dom'
import { useTheme } from '@/contexts/ThemeContext'
import { Header } from '@/layouts/Header'
import { Sidebar } from '@/layouts/Sidebar'

const SIDEBAR_COLLAPSED_KEY = 'growth-sheet-sidebar-collapsed'

export function AppLayout() {
  const { resolvedBackground } = useTheme()
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(
    () => localStorage.getItem(SIDEBAR_COLLAPSED_KEY) === 'true',
  )

  useEffect(() => {
    localStorage.setItem(SIDEBAR_COLLAPSED_KEY, String(sidebarCollapsed))
  }, [sidebarCollapsed])

  return (
    <div
      className="flex h-dvh overflow-hidden bg-background text-foreground"
      style={resolvedBackground ? { background: resolvedBackground } : undefined}
    >
      <Sidebar
        open={sidebarOpen}
        collapsed={sidebarCollapsed}
        onClose={() => setSidebarOpen(false)}
        onToggleCollapse={() => setSidebarCollapsed((prev) => !prev)}
      />
      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        <Header onMenuClick={() => setSidebarOpen(true)} />
        <main className="flex-1 overflow-x-hidden overflow-y-auto px-3 py-3 sm:px-6 sm:py-4">
          <div className="min-w-0 w-full">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  )
}
