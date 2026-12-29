export type DropdownCategory = 'attendance' | 'task_status' | 'task_type' | 'project'

export interface MonthlyNote {
  id: string
  ticket_id?: string | null
  content: string
  created_at: string
  updated_at: string
}

export interface NoteItem {
  id: string
  title: string
  content: string
  pinned?: boolean
  masked?: boolean
  collapsed?: boolean
  color?: string
  created_at: string
  updated_at: string
}

export interface UserPreferences {
  accent_color?: string
  theme?: 'light' | 'dark' | 'system'
  background_style?: string
  gradient_direction?: string
  landing_page?: string
  date_format?: string
  default_month?: 'current' | 'previous'
  default_task_type?: string
  default_project?: string
  default_labels?: string[]
  monthly_notes?: Record<string, MonthlyNote[]>
  notes?: NoteItem[]
}

export interface Profile {
  id: string
  full_name: string | null
  email: string | null
  avatar_url: string | null
  is_admin?: boolean
  preferences?: UserPreferences | null
  created_at: string
  updated_at: string
}

export interface TenantConfig {
  id: string
  user_email: string
  label: string
  supabase_url: string
  supabase_anon_key: string
  is_active: boolean
  notes: string | null
  created_by: string | null
  created_at: string
  updated_at: string
}

export interface AccessRequest {
  id: string
  user_email: string
  full_name: string | null
  avatar_url: string | null
  status: 'pending' | 'configured' | 'dismissed'
  last_requested_at: string
  created_at: string
  updated_at: string
}

export interface DropdownOption {
  id: string
  user_id: string
  category: DropdownCategory
  label: string
  color: string
  sort_order: number
  is_default: boolean
  created_at: string
  updated_at: string
}

export interface AttendanceRecord {
  id: string
  user_id: string
  attendance_date: string
  status: string
  notes: string | null
  created_at: string
  updated_at: string
}

export interface TaskRecord {
  id: string
  user_id: string
  task_date: string
  ticket_id: string | null
  title: string
  description: string | null
  ticket_url: string | null
  task_type: string | null
  project_name: string | null
  labels: string[]
  frontend_pr_url: string | null
  backend_pr_url: string | null
  frontend_pr_urls?: string[]
  backend_pr_urls?: string[]
  status: string
  comments: string | null
  created_at: string
  updated_at: string
}

export interface TaskAttachment {
  id: string
  task_id: string
  user_id: string
  file_name: string
  file_path: string
  file_type: string
  file_size: number
  created_at: string
}

export interface DefaultOptionSeed {
  category: DropdownCategory
  label: string
  color: string
  sort_order: number
  is_default: boolean
}
