import { supabase } from '@/config/supabase'
import type { TaskAttachment } from '@/types/database'

export const GROWTH_SHEET_BUCKET = 'growth-sheet'
export const MAX_ATTACHMENT_BYTES = 1 * 1024 * 1024 // 1 MB
export const SUPABASE_STORAGE_QUOTA_BYTES = 1024 * 1024 * 1024 // 1 GB (Supabase Free Tier)
export const SUPABASE_DB_QUOTA_BYTES = 500 * 1024 * 1024 // 500 MB (Supabase Free Tier)
export const ALLOWED_IMAGE_TYPES = ['image/png', 'image/jpeg', 'image/webp'] as const

export function formatStorageBytes(bytes: number): string {
  if (bytes <= 0) return '0 B'
  const units = ['B', 'KB', 'MB', 'GB']
  const exponent = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1)
  const value = bytes / 1024 ** exponent
  return `${value >= 100 || exponent === 0 ? value.toFixed(0) : value.toFixed(2)} ${units[exponent]}`
}

export function validateImageFile(file: File): string | null {
  if (!ALLOWED_IMAGE_TYPES.includes(file.type as (typeof ALLOWED_IMAGE_TYPES)[number])) {
    return `"${file.name}" is not a supported image type. Use PNG, JPG, JPEG, or WEBP.`
  }
  if (file.size > MAX_ATTACHMENT_BYTES) {
    return `"${file.name}" exceeds the 1 MB limit.`
  }
  return null
}

function sanitizeFileName(name: string): string {
  return name.replace(/[^a-zA-Z0-9._-]/g, '_')
}

async function compressImageIfBeneficial(file: File): Promise<File> {
  try {
    const bitmap = await createImageBitmap(file)
    const maxDim = 1920
    const scale = Math.min(1, maxDim / Math.max(bitmap.width, bitmap.height))
    const width = Math.max(1, Math.round(bitmap.width * scale))
    const height = Math.max(1, Math.round(bitmap.height * scale))

    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    const ctx = canvas.getContext('2d')
    if (!ctx) {
      bitmap.close()
      return file
    }
    ctx.drawImage(bitmap, 0, 0, width, height)
    bitmap.close()

    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, 'image/webp', 0.82),
    )
    if (!blob || blob.size >= file.size) return file

    const baseName = file.name.replace(/\.[^.]+$/, '')
    return new File([blob], `${baseName}.webp`, { type: 'image/webp' })
  } catch {
    return file
  }
}

export async function fetchTaskAttachments(
  taskId: string,
  userId: string,
): Promise<TaskAttachment[]> {
  const { data, error } = await supabase
    .from('task_attachments')
    .select('*')
    .eq('task_id', taskId)
    .eq('user_id', userId)
    .order('created_at', { ascending: true })

  if (error) throw error
  return data ?? []
}

export async function getSignedAttachmentUrls(
  filePaths: string[],
): Promise<Record<string, string>> {
  if (filePaths.length === 0) return {}

  const { data, error } = await supabase.storage
    .from(GROWTH_SHEET_BUCKET)
    .createSignedUrls(filePaths, 3600)

  if (error) throw error

  const urlMap: Record<string, string> = {}
  for (const item of data ?? []) {
    if (item.path && item.signedUrl) {
      urlMap[item.path] = item.signedUrl
    }
  }
  return urlMap
}

export async function uploadTaskAttachments(
  userId: string,
  taskId: string,
  files: File[],
  onProgress?: (completed: number, total: number) => void,
): Promise<{ uploaded: TaskAttachment[]; failed: string[] }> {
  const uploaded: TaskAttachment[] = []
  const failed: string[] = []

  for (let i = 0; i < files.length; i++) {
    const file = files[i]
    const validationError = validateImageFile(file)
    if (validationError) {
      failed.push(validationError)
      onProgress?.(i + 1, files.length)
      continue
    }

    const optimizedFile = await compressImageIfBeneficial(file)
    const uniqueName = `${Date.now()}-${i}-${sanitizeFileName(optimizedFile.name)}`
    const filePath = `${userId}/${taskId}/${uniqueName}`

    const { error: uploadError } = await supabase.storage
      .from(GROWTH_SHEET_BUCKET)
      .upload(filePath, optimizedFile, {
        contentType: optimizedFile.type,
        upsert: false,
      })

    if (uploadError) {
      failed.push(`"${file.name}": ${uploadError.message}`)
      onProgress?.(i + 1, files.length)
      continue
    }

    const { data: row, error: dbError } = await supabase
      .from('task_attachments')
      .insert({
        task_id: taskId,
        user_id: userId,
        file_name: optimizedFile.name,
        file_path: filePath,
        file_type: optimizedFile.type,
        file_size: optimizedFile.size,
      })
      .select('*')
      .single()

    if (dbError || !row) {
      // Roll back orphaned storage object if DB insert fails
      await supabase.storage.from(GROWTH_SHEET_BUCKET).remove([filePath])
      failed.push(`"${file.name}": ${dbError?.message ?? 'Failed to save metadata'}`)
    } else {
      uploaded.push(row)
    }

    onProgress?.(i + 1, files.length)
  }

  return { uploaded, failed }
}

export async function deleteTaskAttachment(attachment: TaskAttachment): Promise<void> {
  const { error: storageError } = await supabase.storage
    .from(GROWTH_SHEET_BUCKET)
    .remove([attachment.file_path])

  if (storageError) throw storageError

  const { error: dbError } = await supabase
    .from('task_attachments')
    .delete()
    .eq('id', attachment.id)
    .eq('user_id', attachment.user_id)

  if (dbError) throw dbError
}

export async function cleanupTaskStorageObjects(
  taskId: string,
  userId: string,
): Promise<void> {
  const attachments = await fetchTaskAttachments(taskId, userId)
  if (attachments.length === 0) return

  const paths = attachments.map((a) => a.file_path)
  const { error } = await supabase.storage.from(GROWTH_SHEET_BUCKET).remove(paths)
  if (error) {
    throw new Error(`Failed to clean up task attachments from storage: ${error.message}`)
  }
}

export async function fetchUserStorageUsage(
  userId: string,
): Promise<{ usedBytes: number; fileCount: number; dbBytes: number | null }> {
  const { data: rpcData, error: rpcError } = await supabase.rpc('get_user_storage_usage')
  if (!rpcError && Array.isArray(rpcData) && rpcData.length > 0) {
    const row = rpcData[0] as {
      used_bytes?: number | string | null
      file_count?: number | string | null
      db_size_bytes?: number | string | null
    }
    return {
      usedBytes: Number(row.used_bytes ?? 0),
      fileCount: Number(row.file_count ?? 0),
      dbBytes: row.db_size_bytes !== undefined && row.db_size_bytes !== null
        ? Number(row.db_size_bytes)
        : null,
    }
  }

  const { data, error } = await supabase
    .from('task_attachments')
    .select('file_size')
    .eq('user_id', userId)

  if (error) throw error

  const rows = data ?? []
  const usedBytes = rows.reduce((sum, row) => sum + (row.file_size ?? 0), 0)
  return { usedBytes, fileCount: rows.length, dbBytes: null }
}

export interface AttachmentWithTask extends TaskAttachment {
  task_title: string | null
  task_date: string | null
  project_name: string | null
}

export async function fetchAllUserAttachments(userId: string): Promise<AttachmentWithTask[]> {
  const { data, error } = await supabase
    .from('task_attachments')
    .select('*, tasks(title, task_date, project_name)')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })

  if (error) throw error

  return (data ?? []).map((row) => {
    const joined = (row as { tasks?: { title?: string; task_date?: string; project_name?: string | null } | null }).tasks
    return {
      id: row.id,
      task_id: row.task_id,
      user_id: row.user_id,
      file_name: row.file_name,
      file_path: row.file_path,
      file_type: row.file_type,
      file_size: row.file_size,
      created_at: row.created_at,
      task_title: joined?.title ?? null,
      task_date: joined?.task_date ?? null,
      project_name: joined?.project_name ?? null,
    }
  })
}

export async function deleteMultipleTaskAttachments(
  userId: string,
  attachments: TaskAttachment[],
): Promise<void> {
  if (attachments.length === 0) return

  const paths = attachments.map((a) => a.file_path)
  const { error: storageError } = await supabase.storage.from(GROWTH_SHEET_BUCKET).remove(paths)
  if (storageError) throw storageError

  const ids = attachments.map((a) => a.id)
  const { error: dbError } = await supabase
    .from('task_attachments')
    .delete()
    .in('id', ids)
    .eq('user_id', userId)

  if (dbError) throw dbError
}

export interface DbTableBreakdown {
  tableName: string
  rowCount: number
  totalBytes: number | null
}

export async function fetchDbBreakdown(userId: string): Promise<DbTableBreakdown[]> {
  const { data: rpcData, error: rpcError } = await supabase.rpc('get_user_db_breakdown')
  if (!rpcError && Array.isArray(rpcData) && rpcData.length > 0) {
    return rpcData.map((row) => {
      const typed = row as {
        table_name?: string
        row_count?: number | string | null
        total_bytes?: number | string | null
      }
      return {
        tableName: typed.table_name ?? 'unknown',
        rowCount: Number(typed.row_count ?? 0),
        totalBytes:
          typed.total_bytes !== undefined && typed.total_bytes !== null
            ? Number(typed.total_bytes)
            : null,
      }
    })
  }

  const tables = ['tasks', 'task_attachments', 'attendance', 'user_dropdown_options'] as const
  const counts = await Promise.all(
    tables.map(async (tableName) => {
      const { count } = await supabase
        .from(tableName)
        .select('id', { count: 'exact', head: true })
        .eq('user_id', userId)
      return {
        tableName,
        rowCount: count ?? 0,
        totalBytes: null,
      }
    }),
  )
  return counts
}
