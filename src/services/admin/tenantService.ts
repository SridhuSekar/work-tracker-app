import { createClient } from '@supabase/supabase-js'
import { normalizeSupabaseUrl, registrySupabase } from '@/config/supabase'
import type { AccessRequest, TenantConfig } from '@/types/database'

export interface TenantConfigInput {
  id?: string
  user_email: string
  label: string
  supabase_url: string
  supabase_anon_key: string
  is_active: boolean
  notes?: string | null
  created_by?: string | null
}

export async function listTenantConfigs(): Promise<TenantConfig[]> {
  const { data, error } = await registrySupabase
    .from('tenant_configs')
    .select('*')
    .order('created_at', { ascending: false })

  if (error) throw error
  return (data ?? []) as TenantConfig[]
}

export async function createTenantConfig(input: TenantConfigInput): Promise<TenantConfig> {
  const { data, error } = await registrySupabase
    .from('tenant_configs')
    .insert({
      user_email: input.user_email.trim().toLowerCase(),
      label: input.label.trim(),
      supabase_url: normalizeSupabaseUrl(input.supabase_url),
      supabase_anon_key: input.supabase_anon_key.trim(),
      is_active: input.is_active,
      notes: input.notes?.trim() || null,
      created_by: input.created_by ?? null,
    })
    .select('*')
    .single()

  if (error) throw error
  return data as TenantConfig
}

export async function updateTenantConfig(
  id: string,
  input: Partial<TenantConfigInput>,
): Promise<TenantConfig> {
  const payload: Record<string, unknown> = {}
  if (input.user_email !== undefined) payload.user_email = input.user_email.trim().toLowerCase()
  if (input.label !== undefined) payload.label = input.label.trim()
  if (input.supabase_url !== undefined) payload.supabase_url = normalizeSupabaseUrl(input.supabase_url)
  if (input.supabase_anon_key !== undefined)
    payload.supabase_anon_key = input.supabase_anon_key.trim()
  if (input.is_active !== undefined) payload.is_active = input.is_active
  if (input.notes !== undefined) payload.notes = input.notes?.trim() || null

  const { data, error } = await registrySupabase
    .from('tenant_configs')
    .update(payload)
    .eq('id', id)
    .select('*')
    .single()

  if (error) throw error
  return data as TenantConfig
}

export async function deleteTenantConfig(id: string, userEmail?: string): Promise<void> {
  const { error: rpcError } = await registrySupabase.rpc('admin_delete_tenant_and_user', {
    p_tenant_id: id,
  })
  if (!rpcError) return

  // Fallback if admin_delete_tenant_and_user RPC is not yet applied on the primary DB
  const { error } = await registrySupabase.from('tenant_configs').delete().eq('id', id)
  if (error) throw error

  if (userEmail) {
    await registrySupabase
      .from('access_requests')
      .delete()
      .eq('user_email', userEmail.trim().toLowerCase())
  }
}

export async function listAccessRequests(): Promise<AccessRequest[]> {
  const { data, error } = await registrySupabase
    .from('access_requests')
    .select('*')
    .eq('status', 'pending')
    .order('last_requested_at', { ascending: false })

  if (error) throw error
  return (data ?? []) as AccessRequest[]
}

export async function dismissAccessRequest(id: string): Promise<void> {
  const { error } = await registrySupabase
    .from('access_requests')
    .update({ status: 'dismissed' })
    .eq('id', id)

  if (error) throw error
}

export async function testTenantConnection(
  url: string,
  anonKey: string,
): Promise<{ ok: boolean; message: string }> {
  const normalizedUrl = normalizeSupabaseUrl(url)
  const trimmedKey = anonKey.trim()

  if (!normalizedUrl.startsWith('https://') || !normalizedUrl.includes('.supabase.co')) {
    return {
      ok: false,
      message: 'Supabase URL should look like https://<project-ref>.supabase.co',
    }
  }
  if (!trimmedKey) {
    return { ok: false, message: 'Supabase Anon / Publishable key is required' }
  }

  try {
    const client = createClient(normalizedUrl, trimmedKey, {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    })
    const { error } = await client.from('profiles').select('id', { count: 'exact', head: true })
    if (error) {
      return {
        ok: false,
        message: `Connected, but schema check returned: ${error.message}. Ensure 001_schema.sql has been run on this project.`,
      }
    }
    return {
      ok: true,
      message: 'Connection verified and profiles table detected.',
    }
  } catch (err) {
    return {
      ok: false,
      message: err instanceof Error ? err.message : 'Failed to reach Supabase project',
    }
  }
}
