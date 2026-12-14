import { Suspense, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import { MainLoader } from '@/components/common/MainLoader'
import { useTheme } from '@/contexts/ThemeContext'
import { Header } from '@/layouts/Header'
import { Sidebar } from '@/layouts/Sidebar'

const SIDEBAR_COLLAPSED_KEY = 'growth-sheet-sidebar-collapsed'

export function AppLayout() {
  const { resolvedBackground } = useTheme()
  const { pathname } = useLocation()
  const mainRef = useRef<HTMLElement>(null)
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(
    () => localStorage.getItem(SIDEBAR_COLLAPSED_KEY) === 'true',
  )

  useEffect(() => {
    localStorage.setItem(SIDEBAR_COLLAPSED_KEY, String(sidebarCollapsed))
  }, [sidebarCollapsed])

  useLayoutEffect(() => {
    if (mainRef.current) {
      mainRef.current.scrollTop = 0
    }
  }, [pathname])

  const handleOpenSidebar = useCallback(() => setSidebarOpen(true), [])
  const handleCloseSidebar = useCallback(() => setSidebarOpen(false), [])
  const handleToggleCollapse = useCallback(() => setSidebarCollapsed((prev) => !prev), [])

  return (
    <div
      className="flex h-dvh overflow-hidden bg-background text-foreground"
      style={resolvedBackground ? { background: resolvedBackground } : undefined}
    >
      <Sidebar
        open={sidebarOpen}
        collapsed={sidebarCollapsed}
        onClose={handleCloseSidebar}
        onToggleCollapse={handleToggleCollapse}
      />
      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        <Header onMenuClick={handleOpenSidebar} />
        <main ref={mainRef} className="flex-1 overflow-x-hidden overflow-y-auto px-3 py-3 sm:px-6 sm:py-4">
          <Suspense fallback={<MainLoader label="Loading page..." />}>
            <div key={pathname} className="animate-page-enter min-w-0 w-full">
              <Outlet />
            </div>
          </Suspense>
        </main>
      </div>
    </div>
  )
}
