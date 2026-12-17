import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import type { Session, User } from '@supabase/supabase-js'
import {
  activeTenant,
  clearActiveTenantConfig,
  createTenantClient,
  isSupabaseConfigured,
  isUsingTenantDatabase,
  normalizeSupabaseUrl,
  primarySupabaseUrl,
  registrySupabase,
  setActiveTenantConfig,
  supabase,
  type ActiveTenantConfig,
} from '@/config/supabase'
import {
  fetchProfile,
  signInWithGoogle,
  signOutUser,
  updateProfilePreferences,
  upsertProfile,
} from '@/services/auth/authService'
import type { Profile, UserPreferences } from '@/types/database'

const ADMIN_EMAIL = (import.meta.env.VITE_ADMIN_EMAIL as string | undefined)?.trim().toLowerCase()

interface TenantRpcRow {
  supabase_url: string
  supabase_anon_key: string
  label: string | null
}

interface AuthContextValue {
  session: Session | null
  user: User | null
  profile: Profile | null
  isAdmin: boolean
  accessPending: boolean
  activeTenant: ActiveTenantConfig | null
  loading: boolean
  switchingTenant: boolean
  authError: string | null
  loginWithGoogle: () => Promise<void>
  logout: () => Promise<void>
  refreshProfile: () => Promise<void>
  recheckTenantAccess: () => Promise<void>
  updatePreferences: (partial: Partial<UserPreferences>) => Promise<void>
  clearAuthError: () => void
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined)

function hydratePreferencesCache(prefs?: UserPreferences | null) {
  if (!prefs) return
  if (prefs.landing_page) {
    localStorage.setItem('growth-sheet-landing-page', prefs.landing_page)
  } else {
    localStorage.removeItem('growth-sheet-landing-page')
  }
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
  const tenantCheckedUserIdRef = useRef<string | null>(null)
  const resolvedUserIdRef = useRef<string | null>(null)
  const [loading, setLoading] = useState<boolean>(isSupabaseConfigured)
  const [resolvingAccess, setResolvingAccess] = useState<boolean>(false)
  const [switchingTenant, setSwitchingTenant] = useState<boolean>(false)
  const [accessPending, setAccessPending] = useState<boolean>(false)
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

  const enforceActiveTenantAccess = useCallback(async (email?: string | null) => {
    if (!isUsingTenantDatabase || !activeTenant || !email) return true
    try {
      const { data, error } = await registrySupabase.rpc('is_tenant_active', {
        p_email: email,
        p_supabase_url: activeTenant.supabase_url,
      })
      if (!error && data === false) {
        await signOutUser().catch(() => undefined)
        clearActiveTenantConfig()
        await registrySupabase.auth.signOut().catch(() => undefined)
        tenantCheckedUserIdRef.current = null
        resolvedUserIdRef.current = null
        setSession(null)
        setUser(null)
        setProfile(null)
        window.location.replace('/login')
        return false
      }
    } catch {
      // Ignore transient network errors or missing RPC.
    }
    return true
  }, [])

  const resolveTenantAndSync = useCallback(
    async (authUser: User) => {
      setResolvingAccess(true)
      try {
        if (isUsingTenantDatabase) {
          const stillActive = await enforceActiveTenantAccess(authUser.email)
          if (!stillActive) return
        }

        if (!isUsingTenantDatabase && tenantCheckedUserIdRef.current !== authUser.id) {
          tenantCheckedUserIdRef.current = authUser.id
          try {
            const { data, error } = await registrySupabase.rpc('get_my_tenant_config')
            if (!error && Array.isArray(data) && data.length > 0) {
              const tenantRow = data[0] as TenantRpcRow
              if (
                tenantRow.supabase_url &&
                tenantRow.supabase_anon_key &&
                normalizeSupabaseUrl(tenantRow.supabase_url) !== primarySupabaseUrl
              ) {
                setSwitchingTenant(true)
                setActiveTenantConfig({
                  user_email: authUser.email ?? '',
                  label: tenantRow.label ?? '',
                  supabase_url: tenantRow.supabase_url,
                  supabase_anon_key: tenantRow.supabase_anon_key,
                })
                await registrySupabase.auth.signOut().catch(() => undefined)
                const tenantClient = createTenantClient(
                  tenantRow.supabase_url,
                  tenantRow.supabase_anon_key,
                )
                const { error: oauthErr } = await tenantClient.auth.signInWithOAuth({
                  provider: 'google',
                  options: {
                    redirectTo: window.location.origin,
                    queryParams: {
                      login_hint: authUser.email ?? '',
                    },
                  },
                })
                if (oauthErr) {
                  clearActiveTenantConfig()
                  setSwitchingTenant(false)
                  setAuthError(oauthErr.message)
                }
                return
              }
            }
          } catch {
            // Ignore if tenant_configs RPC is not yet installed; fall back below.
          }
        }

        if (!isUsingTenantDatabase) {
          try {
            const existingProfile = await fetchProfile(authUser.id)
            const isOwnerAdmin =
              Boolean(existingProfile?.is_admin) ||
              (Boolean(ADMIN_EMAIL) && authUser.email?.toLowerCase() === ADMIN_EMAIL)

            if (!isOwnerAdmin) {
              resolvedUserIdRef.current = authUser.id
              setProfile(null)
              setAccessPending(true)
              void (async () => {
                try {
                  await registrySupabase.rpc('record_access_request')
                } catch {
                  // Ignore if record_access_request RPC is not yet installed.
                }
              })()
              return
            }

            setAccessPending(false)
            if (existingProfile) {
              resolvedUserIdRef.current = authUser.id
              hydratePreferencesCache(existingProfile.preferences)
              setProfile(existingProfile)
              return
            }
          } catch (err) {
            const message = err instanceof Error ? err.message : 'Failed to verify account access'
            setAuthError(message)
            setProfile(null)
            setAccessPending(true)
            return
          }
        }

        setAccessPending(false)
        await syncUserProfile(authUser)
        resolvedUserIdRef.current = authUser.id
      } finally {
        setResolvingAccess(false)
      }
    },
    [enforceActiveTenantAccess, syncUserProfile],
  )

  useEffect(() => {
    if (!isSupabaseConfigured) return

    let mounted = true

    supabase.auth
      .getSession()
      .then(async ({ data, error }) => {
        if (!mounted) return
        if (error) {
          setAuthError(error.message)
          setSession(null)
          setUser(null)
          setProfile(null)
          setAccessPending(false)
        } else {
          setSession(data.session)
          setUser(data.session?.user ?? null)
          if (data.session?.user) {
            await resolveTenantAndSync(data.session.user)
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
      const nextUser = nextSession?.user ?? null
      setUser((prev) => (prev?.id === nextUser?.id ? prev : nextUser))

      if (event === 'SIGNED_OUT') {
        tenantCheckedUserIdRef.current = null
        resolvedUserIdRef.current = null
        setProfile(null)
        setAccessPending(false)
        setResolvingAccess(false)
      } else if (nextUser && resolvedUserIdRef.current !== nextUser.id) {
        setResolvingAccess(true)
        void resolveTenantAndSync(nextUser)
      }
    })

    return () => {
      mounted = false
      subscription.unsubscribe()
    }
  }, [resolveTenantAndSync])

  useEffect(() => {
    if (!isUsingTenantDatabase || !user?.email) return

    const checkAccess = () => {
      if (document.visibilityState === 'visible') {
        void enforceActiveTenantAccess(user.email)
      }
    }

    const intervalId = window.setInterval(() => {
      void enforceActiveTenantAccess(user.email)
    }, 60_000)

    document.addEventListener('visibilitychange', checkAccess)
    return () => {
      window.clearInterval(intervalId)
      document.removeEventListener('visibilitychange', checkAccess)
    }
  }, [enforceActiveTenantAccess, user?.email])

  const loginWithGoogle = useCallback(async () => {
    setAuthError(null)
    try {
      await signInWithGoogle()
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Google sign-in failed'
      setAuthError(message)
      throw err
    }
  }, [])

  const logout = useCallback(async () => {
    setAuthError(null)
    try {
      await signOutUser()
      tenantCheckedUserIdRef.current = null
      resolvedUserIdRef.current = null
      setSession(null)
      setUser(null)
      setProfile(null)
      setAccessPending(false)
      if (isUsingTenantDatabase) {
        clearActiveTenantConfig()
        await registrySupabase.auth.signOut().catch(() => undefined)
        window.location.replace('/login')
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Sign-out failed'
      setAuthError(message)
      throw err
    }
  }, [])

  const refreshProfile = useCallback(async () => {
    if (!user) return
    await syncUserProfile(user)
  }, [syncUserProfile, user])

  const recheckTenantAccess = useCallback(async () => {
    if (!user) return
    tenantCheckedUserIdRef.current = null
    resolvedUserIdRef.current = null
    setAuthError(null)
    await resolveTenantAndSync(user)
  }, [resolveTenantAndSync, user])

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

  const clearAuthError = useCallback(() => setAuthError(null), [])

  const isAdmin =
    !isUsingTenantDatabase &&
    (Boolean(profile?.is_admin) ||
      (Boolean(ADMIN_EMAIL) && user?.email?.toLowerCase() === ADMIN_EMAIL))

  const combinedLoading = loading || resolvingAccess || switchingTenant

  const contextValue = useMemo(
    () => ({
      session,
      user,
      profile,
      isAdmin,
      accessPending,
      activeTenant,
      loading: combinedLoading,
      switchingTenant,
      authError,
      loginWithGoogle,
      logout,
      refreshProfile,
      recheckTenantAccess,
      updatePreferences,
      clearAuthError,
    }),
    [
      session,
      user,
      profile,
      isAdmin,
      accessPending,
      combinedLoading,
      switchingTenant,
      authError,
      loginWithGoogle,
      logout,
      refreshProfile,
      recheckTenantAccess,
      updatePreferences,
      clearAuthError,
    ],
  )

  return (
    <AuthContext.Provider value={contextValue}>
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
