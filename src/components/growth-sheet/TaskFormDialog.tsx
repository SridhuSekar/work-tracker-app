import { useEffect, useRef, useState } from 'react'
import { ImagePlus, Loader2, X } from 'lucide-react'
import { TaskAttachmentsSection } from '@/components/growth-sheet/TaskAttachmentsSection'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import { useToast } from '@/contexts/ToastContext'
import { validateImageFile } from '@/services/attachments/attachmentsService'
import type { TaskInput } from '@/services/tasks/tasksService'
import type { DropdownOption, TaskRecord } from '@/types/database'

interface PendingImage {
  id: string
  file: File
  previewUrl: string
}

interface TaskFormDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  initialDate: string
  task?: TaskRecord | null
  statusOptions: DropdownOption[]
  onSubmit: (input: TaskInput, files: File[]) => Promise<void>
}

export function TaskFormDialog({
  open,
  onOpenChange,
  initialDate,
  task,
  statusOptions,
  onSubmit,
}: TaskFormDialogProps) {
  const { showToast } = useToast()
  const fileInputRef = useRef<HTMLInputElement>(null)

  const defaultStatus =
    statusOptions.find((o) => o.is_default)?.label ?? statusOptions[0]?.label ?? 'New'

  const [taskDate, setTaskDate] = useState(initialDate)
  const [ticketId, setTicketId] = useState('')
  const [title, setTitle] = useState('')
  const [status, setStatus] = useState(defaultStatus)
  const [ticketUrl, setTicketUrl] = useState('')
  const [description, setDescription] = useState('')
  const [comments, setComments] = useState('')
  const [pendingImages, setPendingImages] = useState<PendingImage[]>([])
  const [formError, setFormError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    if (!open) return
    setFormError(null)
    setPendingImages([])
    if (task) {
      setTaskDate(task.task_date)
      setTicketId(task.ticket_id ?? '')
      setTitle(task.title)
      setStatus(task.status)
      setTicketUrl(task.ticket_url ?? '')
      setDescription(task.description ?? '')
      setComments(task.comments ?? '')
    } else {
      setTaskDate(initialDate)
      setTicketId('')
      setTitle('')
      setStatus(defaultStatus)
      setTicketUrl('')
      setDescription('')
      setComments('')
    }
  }, [open, task, initialDate, defaultStatus])

  useEffect(() => {
    return () => {
      for (const item of pendingImages) {
        URL.revokeObjectURL(item.previewUrl)
      }
    }
  }, [pendingImages])

  const handleSelectFiles = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? [])
    e.target.value = ''
    if (files.length === 0) return

    const next: PendingImage[] = []
    for (const file of files) {
      const err = validateImageFile(file)
      if (err) {
        showToast({ title: 'Invalid image', description: err, variant: 'error' })
        continue
      }
      next.push({
        id: crypto.randomUUID(),
        file,
        previewUrl: URL.createObjectURL(file),
      })
    }
    if (next.length > 0) {
      setPendingImages((prev) => [...prev, ...next])
    }
  }

  const removePendingImage = (id: string) => {
    setPendingImages((prev) => {
      const target = prev.find((p) => p.id === id)
      if (target) URL.revokeObjectURL(target.previewUrl)
      return prev.filter((p) => p.id !== id)
    })
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (submitting) return
    if (!title.trim()) {
      setFormError('Task title (Action Item) is required.')
      return
    }
    if (!taskDate) {
      setFormError('Task date is required.')
      return
    }
    if (ticketUrl.trim() && !/^https?:\/\//i.test(ticketUrl.trim())) {
      setFormError('Ticket URL must start with http:// or https://')
      return
    }

    setFormError(null)
    setSubmitting(true)
    try {
      await onSubmit(
        {
          task_date: taskDate,
          ticket_id: ticketId.trim() || null,
          title: title.trim(),
          status,
          ticket_url: ticketUrl.trim() || null,
          description: description.trim() || null,
          comments: comments.trim() || null,
        },
        pendingImages.map((p) => p.file),
      )
      onOpenChange(false)
    } catch {
      // Error toast is already surfaced by hook
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>{task ? 'Edit Task' : 'Add Task'}</DialogTitle>
          <DialogDescription>
            Record ticket details, action item, status, comments, and screenshots.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
          {formError && (
            <div className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive">
              {formError}
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-3">
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-muted-foreground">Date *</label>
              <Input
                type="date"
                value={taskDate}
                onChange={(e) => setTaskDate(e.target.value)}
                required
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-muted-foreground">Ticket ID</label>
              <Input
                placeholder="e.g. EQ-2639"
                value={ticketId}
                onChange={(e) => setTicketId(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-muted-foreground">Status *</label>
              <Select value={status} onValueChange={setStatus}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {statusOptions.map((opt) => (
                    <SelectItem key={opt.id} value={opt.label}>
                      <span className="inline-flex items-center gap-2">
                        <span
                          className="h-2.5 w-2.5 rounded-full"
                          style={{ backgroundColor: opt.color }}
                        />
                        {opt.label}
                      </span>
                    </SelectItem>
                  ))}
                  {!statusOptions.some((o) => o.label === status) && status && (
                    <SelectItem value={status}>{status}</SelectItem>
                  )}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-medium text-muted-foreground">
              Action Item / Task Title *
            </label>
            <Input
              placeholder="e.g. [TASK] EQ-2639: Front-end Support for..."
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-medium text-muted-foreground">Ticket Link</label>
            <Input
              type="url"
              placeholder="https://linear.app/..."
              value={ticketUrl}
              onChange={(e) => setTicketUrl(e.target.value)}
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-medium text-muted-foreground">Work Description</label>
            <Textarea
              rows={2}
              placeholder="Brief summary of the task scope..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-medium text-muted-foreground">
              Implementation Comments / RCA / PR Links
            </label>
            <Textarea
              rows={4}
              placeholder="Implementation details, RCA/CA, testing notes, PR links..."
              value={comments}
              onChange={(e) => setComments(e.target.value)}
            />
          </div>

          {/* Existing attachments when editing */}
          {task && <TaskAttachmentsSection taskId={task.id} allowUpload={false} />}

          {/* Select new screenshots to upload on save */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-xs font-medium text-muted-foreground">
                {task ? 'Add More Screenshots' : 'Screenshots (PNG, JPG, WEBP — max 5 MB)'}
              </label>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                multiple
                className="hidden"
                onChange={handleSelectFiles}
              />
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-7 px-2.5 text-xs"
                onClick={() => fileInputRef.current?.click()}
                disabled={submitting}
              >
                <ImagePlus className="h-3.5 w-3.5" />
                <span>Attach Images</span>
              </Button>
            </div>

            {pendingImages.length > 0 && (
              <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
                {pendingImages.map((img) => (
                  <div key={img.id} className="relative overflow-hidden rounded-md border">
                    <img
                      src={img.previewUrl}
                      alt={img.file.name}
                      className="h-20 w-full object-cover"
                    />
                    <button
                      type="button"
                      onClick={() => removePendingImage(img.id)}
                      disabled={submitting}
                      className="absolute right-1 top-1 rounded-full bg-black/70 p-1 text-white hover:bg-black"
                      aria-label={`Remove ${img.file.name}`}
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={submitting}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={submitting}>
              {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
              <span>{task ? 'Save Changes' : 'Add Task'}</span>
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
