import { supabase } from '@/config/supabase'
import type { TaskRecord } from '@/types/database'

export interface TaskInput {
  task_date: string
  ticket_id?: string | null
  title: string
  description?: string | null
  ticket_url?: string | null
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
  const { data, error } = await supabase
    .from('tasks')
    .insert({
      user_id: userId,
      task_date: input.task_date,
      ticket_id: input.ticket_id?.trim() || null,
      title: input.title.trim(),
      description: input.description?.trim() || null,
      ticket_url: input.ticket_url?.trim() || null,
      status: input.status,
      comments: input.comments?.trim() || null,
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
  const updates: Record<string, string | null> = {}
  if (input.task_date !== undefined) updates.task_date = input.task_date
  if (input.ticket_id !== undefined) updates.ticket_id = input.ticket_id?.trim() || null
  if (input.title !== undefined) updates.title = input.title.trim()
  if (input.description !== undefined) updates.description = input.description?.trim() || null
  if (input.ticket_url !== undefined) updates.ticket_url = input.ticket_url?.trim() || null
  if (input.status !== undefined) updates.status = input.status
  if (input.comments !== undefined) updates.comments = input.comments?.trim() || null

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
