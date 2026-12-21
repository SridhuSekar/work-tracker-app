import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import { useTheme } from '@/contexts/ThemeContext'
import { BottomNav } from '@/layouts/BottomNav'
import { Header } from '@/layouts/Header'
import { Sidebar } from '@/layouts/Sidebar'

const SIDEBAR_COLLAPSED_KEY = 'growth-sheet-sidebar-collapsed'

export function AppLayout() {
  const { resolvedBackground } = useTheme()
  const { pathname } = useLocation()
  const mainRef = useRef<HTMLElement>(null)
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

  const handleToggleCollapse = useCallback(() => setSidebarCollapsed((prev) => !prev), [])

  return (
    <div
      className="flex h-dvh overflow-hidden bg-background text-foreground"
      style={resolvedBackground ? { background: resolvedBackground } : undefined}
    >
      <Sidebar collapsed={sidebarCollapsed} onToggleCollapse={handleToggleCollapse} />
      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        <Header />
        <main
          ref={mainRef}
          className="flex-1 overflow-x-hidden overflow-y-auto overscroll-y-contain px-3 py-3 [-webkit-overflow-scrolling:touch] sm:px-6 sm:py-4"
        >
          <div key={pathname} className="animate-page-enter min-w-0 w-full">
            <Outlet />
          </div>
          <p className="animate-text-shine mt-4 pb-1 text-center text-[11px] font-medium lg:hidden">
            Track Your Work. Measure Your Progress.
          </p>
        </main>
        <BottomNav />
      </div>
    </div>
  )
}
