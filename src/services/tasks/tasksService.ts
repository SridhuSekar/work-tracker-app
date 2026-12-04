import { supabase } from '@/config/supabase'
import { cleanupTaskStorageObjects } from '@/services/attachments/attachmentsService'
import type { TaskRecord } from '@/types/database'
import { normalizePrUrlList } from '@/utils/prUrls'
import { compactRichText } from '@/utils/richText'

export const TASK_LABEL_OPTIONS = ['Frontend', 'Backend'] as const
export const DEFAULT_LABELS_STORAGE_KEY = 'growth-sheet-default-labels'
export const DEFAULT_TASK_TYPE_STORAGE_KEY = 'growth-sheet-default-task-type'
export const DEFAULT_PROJECT_STORAGE_KEY = 'growth-sheet-default-project'

export function getDefaultTaskType(): string | null {
  return localStorage.getItem(DEFAULT_TASK_TYPE_STORAGE_KEY)
}

export function setDefaultTaskType(taskType: string): void {
  localStorage.setItem(DEFAULT_TASK_TYPE_STORAGE_KEY, taskType)
}

export function getDefaultProject(): string | null {
  return localStorage.getItem(DEFAULT_PROJECT_STORAGE_KEY)
}

export function setDefaultProject(project: string): void {
  localStorage.setItem(DEFAULT_PROJECT_STORAGE_KEY, project)
}

export function getDefaultTaskLabels(): string[] {
  try {
    const raw = localStorage.getItem(DEFAULT_LABELS_STORAGE_KEY)
    if (!raw) return []
    const parsed: unknown = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    return parsed.filter((item): item is string => typeof item === 'string')
  } catch {
    return []
  }
}

export function setDefaultTaskLabels(labels: string[]): void {
  localStorage.setItem(DEFAULT_LABELS_STORAGE_KEY, JSON.stringify(labels))
}

export interface TaskInput {
  task_date: string
  ticket_id?: string | null
  title: string
  description?: string | null
  ticket_url?: string | null
  task_type?: string | null
  project_name?: string | null
  labels?: string[]
  frontend_pr_url?: string | null
  backend_pr_url?: string | null
  frontend_pr_urls?: string[]
  backend_pr_urls?: string[]
  status: string
  comments?: string | null
}

export async function fetchMonthlyTasks(
  userId: string,
  startDate: string,
  endDate: string,
): Promise<TaskRecord[]> {
  const { data, error } = await supabase
    .from('tasks')
    .select('*')
    .eq('user_id', userId)
    .gte('task_date', startDate)
    .lte('task_date', endDate)
    .order('task_date', { ascending: true })
    .order('created_at', { ascending: true })

  if (error) throw error
  return data ?? []
}

export async function createTask(userId: string, input: TaskInput): Promise<TaskRecord> {
  const frontendPrUrls = normalizePrUrlList(input.frontend_pr_urls, input.frontend_pr_url)
  const backendPrUrls = normalizePrUrlList(input.backend_pr_urls, input.backend_pr_url)

  const { data, error } = await supabase
    .from('tasks')
    .insert({
      user_id: userId,
      task_date: input.task_date,
      ticket_id: input.ticket_id?.trim() || null,
      title: input.title.trim(),
      description: compactRichText(input.description),
      ticket_url: input.ticket_url?.trim() || null,
      task_type: input.task_type?.trim() || null,
      project_name: input.project_name?.trim() || null,
      labels: input.labels ?? [],
      frontend_pr_url: frontendPrUrls[0] ?? null,
      backend_pr_url: backendPrUrls[0] ?? null,
      frontend_pr_urls: frontendPrUrls,
      backend_pr_urls: backendPrUrls,
      status: input.status,
      comments: compactRichText(input.comments),
    })
    .select('*')
    .single()

  if (error) throw error
  return data
}

export async function updateTask(
  taskId: string,
  userId: string,
  input: Partial<TaskInput>,
): Promise<TaskRecord> {
  const updates: Record<string, string | string[] | null> = {}
  if (input.task_date !== undefined) updates.task_date = input.task_date
  if (input.ticket_id !== undefined) updates.ticket_id = input.ticket_id?.trim() || null
  if (input.title !== undefined) updates.title = input.title.trim()
  if (input.description !== undefined) updates.description = compactRichText(input.description)
  if (input.ticket_url !== undefined) updates.ticket_url = input.ticket_url?.trim() || null
  if (input.task_type !== undefined) updates.task_type = input.task_type?.trim() || null
  if (input.project_name !== undefined) updates.project_name = input.project_name?.trim() || null
  if (input.labels !== undefined) updates.labels = input.labels
  if (input.frontend_pr_urls !== undefined || input.frontend_pr_url !== undefined) {
    const frontendPrUrls = normalizePrUrlList(input.frontend_pr_urls, input.frontend_pr_url)
    updates.frontend_pr_urls = frontendPrUrls
    updates.frontend_pr_url = frontendPrUrls[0] ?? null
  }
  if (input.backend_pr_urls !== undefined || input.backend_pr_url !== undefined) {
    const backendPrUrls = normalizePrUrlList(input.backend_pr_urls, input.backend_pr_url)
    updates.backend_pr_urls = backendPrUrls
    updates.backend_pr_url = backendPrUrls[0] ?? null
  }
  if (input.status !== undefined) updates.status = input.status
  if (input.comments !== undefined) updates.comments = compactRichText(input.comments)

  const { data, error } = await supabase
    .from('tasks')
    .update(updates)
    .eq('id', taskId)
    .eq('user_id', userId)
    .select('*')
    .single()

  if (error) throw error
  return data
}

export async function deleteTask(taskId: string, userId: string): Promise<void> {
  const { error } = await supabase
    .from('tasks')
    .delete()
    .eq('id', taskId)
    .eq('user_id', userId)

  if (error) throw error
}

export async function fetchAllUserTasks(userId: string): Promise<TaskRecord[]> {
  const { data, error } = await supabase
    .from('tasks')
    .select('*')
    .eq('user_id', userId)
    .order('task_date', { ascending: false })
    .order('created_at', { ascending: false })

  if (error) throw error
  return data ?? []
}

export async function deleteMultipleTasks(userId: string, taskIds: string[]): Promise<void> {
  if (taskIds.length === 0) return

  await Promise.all(taskIds.map((taskId) => cleanupTaskStorageObjects(taskId, userId)))

  const { error } = await supabase
    .from('tasks')
    .delete()
    .in('id', taskIds)
    .eq('user_id', userId)

  if (error) throw error
}
