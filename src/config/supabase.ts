import { createClient, type SupabaseClient } from '@supabase/supabase-js'

const supabaseUrl = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim()
const supabaseAnonKey = (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim()

export const ACTIVE_TENANT_STORAGE_KEY = 'growth-sheet-active-tenant'

export interface ActiveTenantConfig {
  user_email: string
  label: string
  supabase_url: string
  supabase_anon_key: string
}

export const isSupabaseConfigured = Boolean(
  supabaseUrl &&
    supabaseAnonKey &&
    !supabaseUrl.includes('your-project-id') &&
    !supabaseAnonKey.includes('your-supabase-anon'),
)

export function normalizeSupabaseUrl(url: string): string {
  return url.trim().replace(/\/+$/, '')
}

export function getActiveTenantConfig(): ActiveTenantConfig | null {
  if (typeof window === 'undefined') return null
  try {
    const raw = window.localStorage.getItem(ACTIVE_TENANT_STORAGE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as Partial<ActiveTenantConfig>
    if (!parsed.supabase_url || !parsed.supabase_anon_key || !parsed.user_email) return null
    const normalizedTenantUrl = normalizeSupabaseUrl(parsed.supabase_url)
    const normalizedPrimaryUrl = supabaseUrl ? normalizeSupabaseUrl(supabaseUrl) : ''
    if (normalizedPrimaryUrl && normalizedTenantUrl === normalizedPrimaryUrl) return null
    return {
      user_email: parsed.user_email,
      label: parsed.label ?? '',
      supabase_url: normalizedTenantUrl,
      supabase_anon_key: parsed.supabase_anon_key.trim(),
    }
  } catch {
    return null
  }
}

export function setActiveTenantConfig(config: ActiveTenantConfig): void {
  if (typeof window === 'undefined') return
  window.localStorage.setItem(
    ACTIVE_TENANT_STORAGE_KEY,
    JSON.stringify({
      ...config,
      supabase_url: normalizeSupabaseUrl(config.supabase_url),
      supabase_anon_key: config.supabase_anon_key.trim(),
    }),
  )
}

export function clearActiveTenantConfig(): void {
  if (typeof window === 'undefined') return
  window.localStorage.removeItem(ACTIVE_TENANT_STORAGE_KEY)
}

export const activeTenant = getActiveTenantConfig()
export const isUsingTenantDatabase = Boolean(activeTenant)
export const primarySupabaseUrl = supabaseUrl ? normalizeSupabaseUrl(supabaseUrl) : ''

export const registrySupabase: SupabaseClient = createClient(
  supabaseUrl || 'https://placeholder.supabase.co',
  supabaseAnonKey || 'placeholder-anon-key',
  {
    auth: {
      storageKey: 'growth-sheet-registry-auth',
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: !activeTenant,
    },
  },
)

export const supabase: SupabaseClient = activeTenant
  ? createClient(activeTenant.supabase_url, activeTenant.supabase_anon_key, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    })
  : registrySupabase

export function createTenantClient(url: string, anonKey: string): SupabaseClient {
  return createClient(normalizeSupabaseUrl(url), anonKey.trim(), {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
    },
  })
}
