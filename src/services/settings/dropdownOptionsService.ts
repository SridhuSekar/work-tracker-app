import { supabase } from '@/config/supabase'
import type { DefaultOptionSeed, DropdownCategory, DropdownOption } from '@/types/database'

export const DEFAULT_DROPDOWN_OPTIONS: DefaultOptionSeed[] = [
  { category: 'attendance', label: 'Worked', color: '#3b82f6', sort_order: 1, is_default: true },
  { category: 'attendance', label: 'Work From Home', color: '#1d4ed8', sort_order: 2, is_default: false },
  { category: 'attendance', label: 'Sick Leave', color: '#f97316', sort_order: 3, is_default: false },
  { category: 'attendance', label: 'Casual Leave', color: '#ef4444', sort_order: 4, is_default: false },
  { category: 'attendance', label: 'Earned Leave', color: '#eab308', sort_order: 5, is_default: false },
  { category: 'attendance', label: 'Public Holiday', color: '#a855f7', sort_order: 6, is_default: false },
  { category: 'attendance', label: 'Weekend', color: '#64748b', sort_order: 7, is_default: false },
  { category: 'task_status', label: 'New', color: '#ef4444', sort_order: 1, is_default: true },
  { category: 'task_status', label: 'In Progress', color: '#22c55e', sort_order: 2, is_default: false },
  { category: 'task_status', label: 'Completed', color: '#15803d', sort_order: 3, is_default: false },
  { category: 'task_status', label: 'Hold', color: '#eab308', sort_order: 4, is_default: false },
  { category: 'task_status', label: 'Blocked', color: '#b91c1c', sort_order: 5, is_default: false },
  { category: 'task_type', label: 'Task', color: '#2563eb', sort_order: 1, is_default: true },
  { category: 'task_type', label: 'Improvement', color: '#0ea5e9', sort_order: 2, is_default: false },
  { category: 'task_type', label: 'Bug', color: '#ef4444', sort_order: 3, is_default: false },
  { category: 'task_type', label: 'Feature', color: '#8b5cf6', sort_order: 4, is_default: false },
  { category: 'task_type', label: 'Sub Task', color: '#14b8a6', sort_order: 5, is_default: false },
]

export async function fetchDropdownOptions(userId: string): Promise<DropdownOption[]> {
  const { data, error } = await supabase
    .from('user_dropdown_options')
    .select('*')
    .eq('user_id', userId)
    .order('sort_order', { ascending: true })
    .order('created_at', { ascending: true })

  if (error) throw error
  return data ?? []
}

export async function ensureDefaultDropdownOptions(userId: string): Promise<DropdownOption[]> {
  const existing = await fetchDropdownOptions(userId)
  const existingCategories = new Set(existing.map((o) => o.category))

  const missingDefaults = DEFAULT_DROPDOWN_OPTIONS.filter(
    (item) => !existingCategories.has(item.category),
  )

  if (missingDefaults.length === 0) return existing

  const rows = missingDefaults.map((item) => ({
    user_id: userId,
    ...item,
  }))

  const { data, error } = await supabase
    .from('user_dropdown_options')
    .upsert(rows, { onConflict: 'user_id,category,label' })
    .select('*')

  if (error) throw error
  return [...existing, ...(data ?? [])].sort((a, b) => a.sort_order - b.sort_order)
}

export async function createDropdownOption(
  userId: string,
  payload: {
    category: DropdownCategory
    label: string
    color: string
    sort_order: number
  },
): Promise<DropdownOption> {
  const { data, error } = await supabase
    .from('user_dropdown_options')
    .insert({
      user_id: userId,
      category: payload.category,
      label: payload.label.trim(),
      color: payload.color,
      sort_order: payload.sort_order,
      is_default: false,
    })
    .select('*')
    .single()

  if (error) throw error
  return data
}

export async function updateDropdownOption(
  id: string,
  userId: string,
  payload: Partial<Pick<DropdownOption, 'label' | 'color' | 'sort_order'>>,
): Promise<DropdownOption> {
  const updates: Partial<Pick<DropdownOption, 'label' | 'color' | 'sort_order'>> = {}
  if (payload.label !== undefined) updates.label = payload.label.trim()
  if (payload.color !== undefined) updates.color = payload.color
  if (payload.sort_order !== undefined) updates.sort_order = payload.sort_order

  const { data, error } = await supabase
    .from('user_dropdown_options')
    .update(updates)
    .eq('id', id)
    .eq('user_id', userId)
    .select('*')
    .single()

  if (error) throw error
  return data
}

export async function deleteDropdownOption(id: string, userId: string): Promise<void> {
  const { error } = await supabase
    .from('user_dropdown_options')
    .delete()
    .eq('id', id)
    .eq('user_id', userId)

  if (error) throw error
}
