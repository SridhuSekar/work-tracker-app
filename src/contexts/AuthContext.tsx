import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react'
import type { Session, User } from '@supabase/supabase-js'
import { isSupabaseConfigured, supabase } from '@/config/supabase'
import {
  fetchProfile,
  signInWithGoogle,
  signOutUser,
  upsertProfile,
} from '@/services/auth/authService'
import type { Profile } from '@/types/database'

interface AuthContextValue {
  session: Session | null
  user: User | null
  profile: Profile | null
  loading: boolean
  authError: string | null
  loginWithGoogle: () => Promise<void>
  logout: () => Promise<void>
  refreshProfile: () => Promise<void>
  clearAuthError: () => void
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null)
  const [user, setUser] = useState<User | null>(null)
  const [profile, setProfile] = useState<Profile | null>(null)
  const [loading, setLoading] = useState<boolean>(isSupabaseConfigured)
  const [authError, setAuthError] = useState<string | null>(null)

  const syncUserProfile = useCallback(async (authUser: User) => {
    try {
      const existing = await fetchProfile(authUser.id)
      if (existing) {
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
    if (!isSupabaseConfigured) {
      setLoading(false)
      return
    }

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
