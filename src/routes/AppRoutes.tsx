import { lazy, Suspense } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import { ProtectedRoute } from '@/components/auth/ProtectedRoute'
import { PublicOnlyRoute } from '@/components/auth/PublicOnlyRoute'
import { MainLoader } from '@/components/common/MainLoader'
import { AppLayout } from '@/layouts/AppLayout'
import { getLandingPage } from '@/utils/preferences'

const LoginPage = lazy(() => import('@/pages/auth/LoginPage'))
const AccessPendingPage = lazy(() => import('@/pages/auth/AccessPendingPage'))
const DashboardPage = lazy(() => import('@/pages/dashboard/DashboardPage'))
const GrowthSheetPage = lazy(() => import('@/pages/growth-sheet/GrowthSheetPage'))
const ReportsPage = lazy(() => import('@/pages/reports/ReportsPage'))
const StoragePage = lazy(() => import('@/pages/storage/StoragePage'))
const SettingsPage = lazy(() => import('@/pages/settings/SettingsPage'))
const AdminPage = lazy(() => import('@/pages/admin/AdminPage'))

function PageFallback() {
  return <MainLoader label="Loading page..." />
}

function LandingRedirect() {
  return <Navigate to={getLandingPage()} replace />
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
