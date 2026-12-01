import { useState } from 'react'
import { AlertCircle, Loader2 } from 'lucide-react'
import { AppLogo } from '@/components/common/AppLogo'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { isSupabaseConfigured } from '@/config/supabase'
import { useAuth } from '@/contexts/AuthContext'

export default function LoginPage() {
  const { loginWithGoogle, authError, clearAuthError } = useAuth()
  const [submitting, setSubmitting] = useState(false)

  const handleGoogleLogin = async () => {
    clearAuthError()
    setSubmitting(true)
    try {
      await loginWithGoogle()
    } catch {
      setSubmitting(false)
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-background p-4">
      <Card className="w-full max-w-md">
        <CardHeader className="text-center">
          <div className="mx-auto mb-2 flex h-12 w-12 items-center justify-center rounded-xl bg-primary/10">
            <AppLogo className="h-9 w-9" />
          </div>
          <CardTitle className="text-xl font-bold tracking-tight">
            <span className="text-slate-600 dark:text-slate-300">Work Tracker</span>{' '}
            <span className="font-normal text-muted-foreground">—</span>{' '}
            <span className="text-primary">Growth Sheet</span>
          </CardTitle>
          <CardDescription className="animate-text-shine shine-slow text-sm font-medium">
            Track Your Work. Measure Your Progress.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {!isSupabaseConfigured && (
            <div className="rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 text-xs text-amber-700 dark:text-amber-300">
              Authentication service is not configured yet. Please check your environment
              configuration.
            </div>
          )}

          {authError && (
            <div className="flex items-start gap-2 rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-xs text-destructive">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{authError}</span>
            </div>
          )}

          <Button
            type="button"
            variant="outline"
            className="w-full gap-2.5 py-5"
            onClick={() => void handleGoogleLogin()}
            disabled={submitting || !isSupabaseConfigured}
          >
            {submitting ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <svg className="h-4 w-4" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  fill="#4285F4"
                  d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                />
                <path
                  fill="#34A853"
                  d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
                />
                <path
                  fill="#EA4335"
                  d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
                />
              </svg>
            )}
            <span>{submitting ? 'Redirecting to Google...' : 'Continue with Google'}</span>
          </Button>
        </CardContent>
      </Card>
    </div>
  )
}
