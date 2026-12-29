import { lazy, Suspense, type ComponentType } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import { ProtectedRoute } from '@/components/auth/ProtectedRoute'
import { PublicOnlyRoute } from '@/components/auth/PublicOnlyRoute'
import { MainLoader } from '@/components/common/MainLoader'
import { useAuth } from '@/contexts/AuthContext'
import { AppLayout } from '@/layouts/AppLayout'
import AccessPendingPage from '@/pages/auth/AccessPendingPage'
import LoginPage from '@/pages/auth/LoginPage'
import { getLandingPage } from '@/utils/preferences'

function lazyWithRetry<T extends ComponentType<unknown>>(
  importer: () => Promise<{ default: T }>,
) {
  return lazy(async () => {
    const retryKey = 'growth-sheet-chunk-retried'
    try {
      const mod = await importer()
      sessionStorage.removeItem(retryKey)
      return mod
    } catch (err) {
      if (!sessionStorage.getItem(retryKey)) {
        sessionStorage.setItem(retryKey, '1')
        window.location.reload()
        return new Promise<{ default: T }>(() => {})
      }
      throw err
    }
  })
}

const DashboardPage = lazyWithRetry(() => import('@/pages/dashboard/DashboardPage'))
const GrowthSheetPage = lazyWithRetry(() => import('@/pages/growth-sheet/GrowthSheetPage'))
const NotesPage = lazyWithRetry(() => import('@/pages/notes/NotesPage'))
const ReportsPage = lazyWithRetry(() => import('@/pages/reports/ReportsPage'))
const StoragePage = lazyWithRetry(() => import('@/pages/storage/StoragePage'))
const SettingsPage = lazyWithRetry(() => import('@/pages/settings/SettingsPage'))
const AdminPage = lazyWithRetry(() => import('@/pages/admin/AdminPage'))

function PageFallback() {
  return <MainLoader label="Loading page..." />
}

function LandingRedirect() {
  const { session, profile, isAdmin, loading, accessPending } = useAuth()

  if (loading) {
    return <MainLoader label="Signing you in..." />
  }

  if (!session) {
    return <Navigate to="/login" replace />
  }

  if (accessPending) {
    return <Navigate to="/access-pending" replace />
  }

  return <Navigate to={getLandingPage(profile?.preferences?.landing_page, isAdmin)} replace />
}

export function AppRoutes() {
  return (
    <Suspense fallback={<PageFallback />}>
      <Routes>
        <Route element={<PublicOnlyRoute />}>
          <Route path="/login" element={<LoginPage />} />
        </Route>

        <Route path="/access-pending" element={<AccessPendingPage />} />

        <Route element={<ProtectedRoute />}>
          <Route element={<AppLayout />}>
            <Route path="/dashboard" element={<DashboardPage />} />
            <Route path="/growth-sheet" element={<GrowthSheetPage />} />
            <Route path="/notes" element={<NotesPage />} />
            <Route path="/reports" element={<ReportsPage />} />
            <Route path="/storage" element={<StoragePage />} />
            <Route path="/settings" element={<SettingsPage />} />
            <Route path="/admin" element={<AdminPage />} />
          </Route>
        </Route>

        <Route path="/" element={<LandingRedirect />} />
        <Route path="*" element={<LandingRedirect />} />
      </Routes>
    </Suspense>
  )
}
