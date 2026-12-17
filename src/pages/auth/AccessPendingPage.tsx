import { useState } from 'react'
import { Clock, Loader2, LogOut, RefreshCw, ShieldAlert } from 'lucide-react'
import { Navigate } from 'react-router-dom'
import { AppLogo } from '@/components/common/AppLogo'
import { MainLoader } from '@/components/common/MainLoader'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { useAuth } from '@/contexts/AuthContext'
import { getLandingPage } from '@/utils/preferences'

export default function AccessPendingPage() {
  const {
    session,
    user,
    profile,
    isAdmin,
    loading,
    accessPending,
    authError,
    recheckTenantAccess,
    logout,
  } = useAuth()
  const [checking, setChecking] = useState(false)
  const [signingOut, setSigningOut] = useState(false)

  if (loading) {
    return <MainLoader label="Checking account access..." />
  }

  if (!session) {
    return <Navigate to="/login" replace />
  }

  if (!accessPending) {
    return <Navigate to={getLandingPage(profile?.preferences?.landing_page, isAdmin)} replace />
  }

  const handleRecheck = async () => {
    setChecking(true)
    try {
      await recheckTenantAccess()
    } finally {
      setChecking(false)
    }
  }

  const handleLogout = async () => {
    setSigningOut(true)
    try {
      await logout()
    } finally {
      setSigningOut(false)
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-background p-4">
      <Card className="w-full max-w-md border shadow-lg">
        <CardHeader className="space-y-3 text-center">
          <div className="mx-auto flex items-center justify-center gap-2.5">
            <AppLogo className="h-9 w-9" />
            <span className="text-lg font-bold tracking-tight">Growth Sheet</span>
          </div>

          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-amber-500/10 text-amber-600 dark:text-amber-400">
            <Clock className="h-6 w-6" />
          </div>

          <CardTitle className="text-xl">Account Configuration Pending</CardTitle>
          <CardDescription>
            Your Google account{' '}
            <span className="font-medium text-foreground">{user?.email}</span> has not been
            configured with a workspace database yet.
          </CardDescription>
        </CardHeader>

        <CardContent className="space-y-4">
          <div className="flex items-start gap-2.5 rounded-lg border bg-muted/40 p-3 text-xs text-muted-foreground">
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
            <p>
              Please contact the administrator to configure your dedicated database. No workspace
              profile or application data has been created yet.
            </p>
          </div>

          {authError && (
            <div className="rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-xs text-destructive">
              {authError}
            </div>
          )}

          <div className="flex flex-col gap-2">
            <Button onClick={handleRecheck} disabled={checking || signingOut} className="w-full">
              {checking ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : (
                <RefreshCw className="mr-2 h-4 w-4" />
              )}
              Check Access Again
            </Button>

            <Button
              variant="outline"
              onClick={handleLogout}
              disabled={checking || signingOut}
              className="w-full"
            >
              {signingOut ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : (
                <LogOut className="mr-2 h-4 w-4" />
              )}
              Sign Out &amp; Use Another Account
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
