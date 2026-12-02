import { Navigate, Outlet } from 'react-router-dom'
import { MainLoader } from '@/components/common/MainLoader'
import { useAuth } from '@/contexts/AuthContext'
import { getLandingPage } from '@/utils/preferences'

export function PublicOnlyRoute() {
  const { session, loading, accessPending } = useAuth()

  if (loading) {
    return <MainLoader label="Checking session..." />
  }

  if (session) {
    if (accessPending) {
      return <Navigate to="/access-pending" replace />
    }
    return <Navigate to={getLandingPage()} replace />
  }

  return <Outlet />
}
