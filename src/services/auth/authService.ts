import { supabase } from '@/config/supabase'
import type { Profile, UserPreferences } from '@/types/database'

export async function signInWithGoogle() {
  const { error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: {
      redirectTo: window.location.origin,
      queryParams: {
        access_type: 'offline',
        prompt: 'select_account',
      },
    },
  })
  if (error) throw error
}

export async function signOutUser() {
  const { error } = await supabase.auth.signOut()
  if (error) throw error
}

export async function fetchProfile(userId: string): Promise<Profile | null> {
  const { data, error } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', userId)
    .maybeSingle()

  if (error) throw error
  return data
}

export async function upsertProfile(payload: {
  id: string
  full_name: string | null
  email: string | null
  avatar_url: string | null
}): Promise<Profile> {
  const { data, error } = await supabase
    .from('profiles')
    .upsert(payload, { onConflict: 'id' })
    .select('*')
    .single()

  if (error) throw error
  return data
}

export async function updateProfilePreferences(
  userId: string,
  preferences: UserPreferences,
): Promise<Profile> {
  const { data, error } = await supabase
    .from('profiles')
    .update({ preferences })
    .eq('id', userId)
    .select('*')
    .single()

  if (error) throw error
  return data
}
