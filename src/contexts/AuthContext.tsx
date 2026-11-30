import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import type { Session, User } from '@supabase/supabase-js'
import { isSupabaseConfigured, supabase } from '@/config/supabase'
import {
  fetchProfile,
  signInWithGoogle,
  signOutUser,
  updateProfilePreferences,
  upsertProfile,
} from '@/services/auth/authService'
import type { Profile, UserPreferences } from '@/types/database'

interface AuthContextValue {
  session: Session | null
  user: User | null
  profile: Profile | null
  loading: boolean
  authError: string | null
  loginWithGoogle: () => Promise<void>
  logout: () => Promise<void>
  refreshProfile: () => Promise<void>
  updatePreferences: (partial: Partial<UserPreferences>) => Promise<void>
  clearAuthError: () => void
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined)

function hydratePreferencesCache(prefs?: UserPreferences | null) {
  if (!prefs) return
  if (prefs.landing_page) localStorage.setItem('growth-sheet-landing-page', prefs.landing_page)
  if (prefs.date_format) localStorage.setItem('growth-sheet-date-format', prefs.date_format)
  if (prefs.default_month) localStorage.setItem('growth-sheet-default-month', prefs.default_month)
  if (prefs.default_task_type !== undefined)
    localStorage.setItem('growth-sheet-default-task-type', prefs.default_task_type)
  if (prefs.default_labels)
    localStorage.setItem('growth-sheet-default-labels', JSON.stringify(prefs.default_labels))
}

function pruneDefaultPreferences(prefs: UserPreferences): UserPreferences {
  const next: UserPreferences = { ...prefs }
  if (next.background_style === 'default' || !next.background_style) delete next.background_style
  if (next.gradient_direction === '45deg' || !next.gradient_direction)
    delete next.gradient_direction
  if (next.landing_page === '/dashboard' || !next.landing_page) delete next.landing_page
  if (next.date_format === 'MMM dd, yyyy' || !next.date_format) delete next.date_format
  if (next.default_month === 'current' || !next.default_month) delete next.default_month
  if (next.default_task_type === '__auto__' || next.default_task_type === undefined)
    delete next.default_task_type
  if (!next.default_labels || next.default_labels.length === 0) delete next.default_labels
  return next
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null)
  const [user, setUser] = useState<User | null>(null)
  const [profile, setProfile] = useState<Profile | null>(null)
  const profileRef = useRef<Profile | null>(null)
  const [loading, setLoading] = useState<boolean>(isSupabaseConfigured)
  const [authError, setAuthError] = useState<string | null>(null)

  useEffect(() => {
    profileRef.current = profile
  }, [profile])

  const syncUserProfile = useCallback(async (authUser: User) => {
    try {
      const existing = await fetchProfile(authUser.id)
      if (existing) {
        hydratePreferencesCache(existing.preferences)
        setProfile(existing)
        return
      }
      const meta = authUser.user_metadata as Record<string, string | undefined>
      const created = await upsertProfile({
        id: authUser.id,
        full_name: meta.full_name ?? meta.name ?? null,
        email: authUser.email ?? null,
        avatar_url: meta.avatar_url ?? meta.picture ?? null,
      })
      setProfile(created)
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to load user profile'
      setAuthError(message)
    }
  }, [])

  useEffect(() => {
    if (!isSupabaseConfigured) return

    let mounted = true

    supabase.auth
      .getSession()
      .then(({ data, error }) => {
        if (!mounted) return
        if (error) {
          setAuthError(error.message)
          setSession(null)
          setUser(null)
          setProfile(null)
        } else {
          setSession(data.session)
          setUser(data.session?.user ?? null)
          if (data.session?.user) {
            void syncUserProfile(data.session.user)
          }
        }
      })
      .finally(() => {
        if (mounted) setLoading(false)
      })

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, nextSession) => {
      if (!mounted) return
      setSession(nextSession)
      setUser(nextSession?.user ?? null)

      if (event === 'SIGNED_OUT') {
        setProfile(null)
      } else if (nextSession?.user) {
        void syncUserProfile(nextSession.user)
      }
    })

    return () => {
      mounted = false
      subscription.unsubscribe()
    }
  }, [syncUserProfile])

  const loginWithGoogle = async () => {
    setAuthError(null)
    try {
      await signInWithGoogle()
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Google sign-in failed'
      setAuthError(message)
      throw err
    }
  }

  const logout = async () => {
    setAuthError(null)
    try {
      await signOutUser()
      setSession(null)
      setUser(null)
      setProfile(null)
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Sign-out failed'
      setAuthError(message)
      throw err
    }
  }

  const refreshProfile = async () => {
    if (!user) return
    await syncUserProfile(user)
  }

  const updatePreferences = useCallback(
    async (partial: Partial<UserPreferences>) => {
      if (!user) return
      const merged = pruneDefaultPreferences({
        ...(profileRef.current?.preferences ?? {}),
        ...partial,
      })
      setProfile((prev) => {
        const next = prev ? { ...prev, preferences: merged } : prev
        profileRef.current = next
        return next
      })
      const updated = await updateProfilePreferences(user.id, merged)
      profileRef.current = updated
      setProfile(updated)
    },
    [user],
  )

  const clearAuthError = () => setAuthError(null)

  return (
    <AuthContext.Provider
      value={{
        session,
        user,
        profile,
        loading,
        authError,
        loginWithGoogle,
        logout,
        refreshProfile,
        updatePreferences,
        clearAuthError,
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used within an AuthProvider')
  return ctx
}
