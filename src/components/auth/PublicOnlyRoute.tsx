import { Navigate, Outlet } from 'react-router-dom'
import { Skeleton } from '@/components/ui/skeleton'
import { useAuth } from '@/contexts/AuthContext'
import { getLandingPage } from '@/utils/preferences'

export function PublicOnlyRoute() {
  const { session, loading } = useAuth()

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background p-6">
        <Skeleton className="h-64 w-full max-w-md" />
      </div>
    )
  }

  if (session) {
    return <Navigate to={getLandingPage()} replace />
  }

  return <Outlet />
}
