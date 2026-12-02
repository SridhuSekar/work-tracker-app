import { useEffect, useRef, useState } from 'react'
import { ImagePlus, Loader2, Maximize2, Trash2, Upload, X } from 'lucide-react'
import { ImagePreviewModal } from '@/components/growth-sheet/ImagePreviewModal'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { useAuth } from '@/contexts/AuthContext'
import { useToast } from '@/contexts/ToastContext'
import {
  deleteTaskAttachment,
  fetchTaskAttachments,
  getSignedAttachmentUrls,
  uploadTaskAttachments,
  validateImageFile,
} from '@/services/attachments/attachmentsService'
import type { TaskAttachment } from '@/types/database'

interface PendingFile {
  id: string
  file: File
  previewUrl: string
}

interface TaskAttachmentsSectionProps {
  taskId: string
  allowUpload?: boolean
  allowDelete?: boolean
}

export function TaskAttachmentsSection({
  taskId,
  allowUpload = true,
  allowDelete = true,
}: TaskAttachmentsSectionProps) {
  const { user } = useAuth()
  const { showToast } = useToast()
  const fileInputRef = useRef<HTMLInputElement>(null)

  const [attachments, setAttachments] = useState<TaskAttachment[]>([])
  const [signedUrls, setSignedUrls] = useState<Record<string, string>>({})
  const [loading, setLoading] = useState(true)

  const [pendingFiles, setPendingFiles] = useState<PendingFile[]>([])
  const [uploading, setUploading] = useState(false)
  const [uploadProgress, setUploadProgress] = useState<{ done: number; total: number } | null>(
    null,
  )
  const [deletingId, setDeletingId] = useState<string | null>(null)

  const [previewImage, setPreviewImage] = useState<{ src: string; title: string } | null>(null)

  useEffect(() => {
    if (!user || !taskId) return
    let cancelled = false

    fetchTaskAttachments(taskId, user.id)
      .then(async (list) => {
        if (cancelled) return
        setAttachments(list)
        if (list.length > 0) {
          const urls = await getSignedAttachmentUrls(list.map((a) => a.file_path))
          if (!cancelled) setSignedUrls(urls)
        } else {
          setSignedUrls({})
        }
      })
      .catch((err) => {
        if (cancelled) return
        const msg = err instanceof Error ? err.message : 'Failed to load attachments'
        showToast({ title: 'Could not load attachments', description: msg, variant: 'error' })
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [user, taskId, showToast])

  useEffect(() => {
    return () => {
      for (const item of pendingFiles) {
        URL.revokeObjectURL(item.previewUrl)
      }
    }
  }, [pendingFiles])

  const handleFilesSelected = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? [])
    e.target.value = ''
    if (files.length === 0) return

    const valid: PendingFile[] = []
    for (const file of files) {
      const error = validateImageFile(file)
      if (error) {
        showToast({ title: 'Invalid file', description: error, variant: 'error' })
        continue
      }
      valid.push({
        id: crypto.randomUUID(),
        file,
        previewUrl: URL.createObjectURL(file),
      })
    }

    if (valid.length > 0) {
      setPendingFiles((prev) => [...prev, ...valid])
    }
  }

  const removePendingFile = (id: string) => {
    setPendingFiles((prev) => {
      const target = prev.find((p) => p.id === id)
      if (target) URL.revokeObjectURL(target.previewUrl)
      return prev.filter((p) => p.id !== id)
    })
  }

  const handleUploadPending = async () => {
    if (!user || pendingFiles.length === 0 || uploading) return
    setUploading(true)
    setUploadProgress({ done: 0, total: pendingFiles.length })
    try {
      const { uploaded, failed } = await uploadTaskAttachments(
        user.id,
        taskId,
        pendingFiles.map((p) => p.file),
        (done, total) => setUploadProgress({ done, total }),
      )

      if (uploaded.length > 0) {
        const newUrls = await getSignedAttachmentUrls(uploaded.map((u) => u.file_path))
        setAttachments((prev) => [...prev, ...uploaded])
        setSignedUrls((prev) => ({ ...prev, ...newUrls }))
        showToast({
          title: 'Screenshots uploaded',
          description: `${uploaded.length} file(s) uploaded.`,
          variant: 'success',
        })
      }

      if (failed.length > 0) {
        showToast({
          title: 'Some uploads failed',
          description: failed[0],
          variant: 'error',
        })
      }

      for (const item of pendingFiles) {
        URL.revokeObjectURL(item.previewUrl)
      }
      setPendingFiles([])
    } finally {
      setUploading(false)
      setUploadProgress(null)
    }
  }

  const handleDeleteUploaded = async (attachment: TaskAttachment) => {
    setDeletingId(attachment.id)
    try {
      await deleteTaskAttachment(attachment)
      setAttachments((prev) => prev.filter((a) => a.id !== attachment.id))
      showToast({ title: 'Attachment deleted', variant: 'success' })
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to delete attachment'
      showToast({ title: 'Delete failed', description: msg, variant: 'error' })
    } finally {
      setDeletingId(null)
    }
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <p className="text-xs font-medium text-muted-foreground">
          Screenshots &amp; Attachments ({attachments.length})
        </p>
        {allowUpload && (
          <>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              multiple
              className="hidden"
              onChange={handleFilesSelected}
            />
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-7 px-2.5 text-xs"
              onClick={() => fileInputRef.current?.click()}
              disabled={uploading}
            >
              <ImagePlus className="h-3.5 w-3.5" />
              <span>Select Images</span>
            </Button>
          </>
        )}
      </div>

      {/* Pending pre-upload previews */}
      {pendingFiles.length > 0 && (
        <div className="space-y-2 rounded-lg border border-dashed bg-muted/20 p-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium">
              Ready to upload ({pendingFiles.length})
            </span>
            <Button
              type="button"
              size="sm"
              className="h-7 px-2.5 text-xs"
              onClick={() => void handleUploadPending()}
              disabled={uploading}
            >
              {uploading ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Upload className="h-3.5 w-3.5" />
              )}
              <span>
                {uploading && uploadProgress
                  ? `Uploading ${uploadProgress.done}/${uploadProgress.total}...`
                  : 'Upload Now'}
              </span>
            </Button>
          </div>
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
            {pendingFiles.map((item) => (
              <div key={item.id} className="group relative overflow-hidden rounded-md border">
                <img
                  src={item.previewUrl}
                  alt={item.file.name}
                  className="h-20 w-full object-cover"
                />
                <button
                  type="button"
                  onClick={() => removePendingFile(item.id)}
                  disabled={uploading}
                  className="absolute right-1 top-1 rounded-full bg-black/70 p-1 text-white hover:bg-black"
                  aria-label={`Remove ${item.file.name}`}
                >
                  <X className="h-3 w-3" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Uploaded thumbnails */}
      {loading ? (
        <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
          <Skeleton className="h-24 w-full rounded-md" />
          <Skeleton className="h-24 w-full rounded-md" />
        </div>
      ) : attachments.length === 0 ? (
        <p className="rounded-lg border border-dashed py-4 text-center text-xs text-muted-foreground">
          No screenshots attached yet. (PNG, JPG, WEBP up to 1 MB)
        </p>
      ) : (
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          {attachments.map((att) => {
            const url = signedUrls[att.file_path]
            const isDeleting = deletingId === att.id
            return (
              <div
                key={att.id}
                className="group relative overflow-hidden rounded-lg border bg-muted/20"
              >
                {url ? (
                  <img
                    src={url}
                    alt={att.file_name}
                    loading="lazy"
                    className="h-24 w-full cursor-pointer object-cover transition-transform group-hover:scale-105"
                    onClick={() => setPreviewImage({ src: url, title: att.file_name })}
                  />
                ) : (
                  <div className="flex h-24 items-center justify-center text-xs text-muted-foreground">
                    Unavailable
                  </div>
                )}

                <div className="flex items-center justify-between gap-1 border-t bg-card px-2 py-1">
                  <span className="truncate text-[11px] text-muted-foreground">
                    {att.file_name}
                  </span>
                  <div className="flex shrink-0 items-center gap-0.5">
                    {url && (
                      <button
                        type="button"
                        onClick={() => setPreviewImage({ src: url, title: att.file_name })}
                        className="rounded p-1 text-muted-foreground hover:bg-accent hover:text-foreground"
                        aria-label={`Preview ${att.file_name}`}
                      >
                        <Maximize2 className="h-3 w-3" />
                      </button>
                    )}
                    {allowDelete && (
                      <button
                        type="button"
                        onClick={() => void handleDeleteUploaded(att)}
                        disabled={isDeleting}
                        className="rounded p-1 text-destructive hover:bg-destructive/10 disabled:opacity-50"
                        aria-label={`Delete ${att.file_name}`}
                      >
                        {isDeleting ? (
                          <Loader2 className="h-3 w-3 animate-spin" />
                        ) : (
                          <Trash2 className="h-3 w-3" />
                        )}
                      </button>
                    )}
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      )}

      <ImagePreviewModal
        open={Boolean(previewImage)}
        onOpenChange={(open) => {
          if (!open) setPreviewImage(null)
        }}
        src={previewImage?.src ?? null}
        title={previewImage?.title ?? ''}
      />
    </div>
  )
}
