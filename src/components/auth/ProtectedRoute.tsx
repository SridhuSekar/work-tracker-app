import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { MainLoader } from '@/components/common/MainLoader'
import { useAuth } from '@/contexts/AuthContext'

export function ProtectedRoute() {
  const { session, loading, accessPending } = useAuth()
  const location = useLocation()

  if (loading) {
    return <MainLoader label="Signing you in..." />
  }

  if (!session) {
    return <Navigate to="/login" state={{ from: location }} replace />
  }

  if (accessPending) {
    return <Navigate to="/access-pending" replace />
  }

  return <Outlet />
}
