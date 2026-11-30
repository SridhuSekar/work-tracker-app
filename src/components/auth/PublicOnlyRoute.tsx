import { Navigate, Outlet } from 'react-router-dom'
import { MainLoader } from '@/components/common/MainLoader'
import { useAuth } from '@/contexts/AuthContext'
import { getLandingPage } from '@/utils/preferences'

export function PublicOnlyRoute() {
  const { session, loading } = useAuth()

  if (loading) {
    return <MainLoader label="Checking session..." />
  }

  if (session) {
    return <Navigate to={getLandingPage()} replace />
  }

  return <Outlet />
}
