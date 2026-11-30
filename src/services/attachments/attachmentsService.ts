import { supabase } from '@/config/supabase'
import type { TaskAttachment } from '@/types/database'

export const GROWTH_SHEET_BUCKET = 'growth-sheet'
export const MAX_ATTACHMENT_BYTES = 1 * 1024 * 1024 // 1 MB
export const ALLOWED_IMAGE_TYPES = ['image/png', 'image/jpeg', 'image/webp'] as const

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
