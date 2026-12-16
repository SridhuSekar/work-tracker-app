import { useEffect, useRef, useState } from 'react'
import { ImagePlus, Loader2, Plus, X } from 'lucide-react'
import { ProjectIcon } from '@/components/common/ProjectIcon'
import { RichTextEditor } from '@/components/growth-sheet/RichTextEditor'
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
import { useToast } from '@/contexts/ToastContext'
import { validateImageFile } from '@/services/attachments/attachmentsService'
import {
  getDefaultProject,
  getDefaultTaskLabels,
  getDefaultTaskType,
  TASK_LABEL_OPTIONS,
  type TaskInput,
} from '@/services/tasks/tasksService'
import type { DropdownOption, TaskRecord } from '@/types/database'
import { cn } from '@/utils/cn'
import { getTaskPrUrls, normalizePrUrlList } from '@/utils/prUrls'

interface PendingImage {
  id: string
  file: File
  previewUrl: string
}

const CLEAR_TASK_TYPE_VALUE = '__none__'

function extractTicketId(text: string): string | null {
  const keyMatch = text.match(/\b([A-Z][A-Z0-9]+-\d+)\b/)
  if (keyMatch) return keyMatch[1]
  const hashMatch = text.match(/(?:^|\s)(#\d+)\b/)
  return hashMatch ? hashMatch[1] : null
}

interface TaskFormDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  initialDate: string
  task?: TaskRecord | null
  statusOptions: DropdownOption[]
  taskTypeOptions: DropdownOption[]
  projectOptions: DropdownOption[]
  onSubmit: (input: TaskInput, files: File[]) => Promise<void>
}

export function TaskFormDialog({
  open,
  onOpenChange,
  initialDate,
  task,
  statusOptions,
  taskTypeOptions,
  projectOptions,
  onSubmit,
}: TaskFormDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[88vh] w-[min(92vw,72rem)] max-w-none flex-col gap-0 overflow-hidden p-0">
        <TaskFormContent
          key={task?.id ?? `new-${initialDate}`}
          initialDate={initialDate}
          task={task}
          statusOptions={statusOptions}
          taskTypeOptions={taskTypeOptions}
          projectOptions={projectOptions}
          onOpenChange={onOpenChange}
          onSubmit={onSubmit}
        />
      </DialogContent>
    </Dialog>
  )
}

function TaskFormContent({
  onOpenChange,
  initialDate,
  task,
  statusOptions,
  taskTypeOptions,
  projectOptions,
  onSubmit,
}: Omit<TaskFormDialogProps, 'open'>) {
  const { showToast } = useToast()
  const fileInputRef = useRef<HTMLInputElement>(null)

  const defaultStatus =
    statusOptions.find((o) => o.is_default)?.label ?? statusOptions[0]?.label ?? 'New'
  const storedDefaultTaskType = getDefaultTaskType()
  const defaultTaskType =
    storedDefaultTaskType !== null && storedDefaultTaskType !== '__auto__'
      ? storedDefaultTaskType
      : (taskTypeOptions.find((o) => o.is_default)?.label ?? taskTypeOptions[0]?.label ?? '')

  const [taskDate, setTaskDate] = useState(task ? task.task_date : initialDate)
  const [ticketId, setTicketId] = useState(() => {
    if (task?.ticket_id?.trim()) return task.ticket_id
    return task?.title ? (extractTicketId(task.title) ?? '') : ''
  })
  const [title, setTitle] = useState(task?.title ?? '')
  const [status, setStatus] = useState(task ? task.status : defaultStatus)
  const [taskType, setTaskType] = useState(task ? (task.task_type ?? '') : defaultTaskType)
  const [projectName, setProjectName] = useState(
    task ? (task.project_name ?? '') : (getDefaultProject() ?? ''),
  )
  const [ticketUrl, setTicketUrl] = useState(task?.ticket_url ?? '')
  const [labels, setLabels] = useState<string[]>(() =>
    task ? (task.labels ?? []) : getDefaultTaskLabels(),
  )
  const [frontendPrUrls, setFrontendPrUrls] = useState<string[]>(() => {
    const existing = task ? getTaskPrUrls(task, 'frontend') : []
    return existing.length > 0 ? existing : ['']
  })
  const [backendPrUrls, setBackendPrUrls] = useState<string[]>(() => {
    const existing = task ? getTaskPrUrls(task, 'backend') : []
    return existing.length > 0 ? existing : ['']
  })
  const [description, setDescription] = useState(task?.description ?? '')
  const [comments, setComments] = useState(task?.comments ?? '')
  const [pendingImages, setPendingImages] = useState<PendingImage[]>([])
  const [formError, setFormError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [ticketIdTouched, setTicketIdTouched] = useState(Boolean(task?.ticket_id?.trim()))

  const toggleLabel = (label: string) => {
    setLabels((prev) =>
      prev.includes(label) ? prev.filter((item) => item !== label) : [...prev, label],
    )
  }

  const handleTitleChange = (nextTitle: string) => {
    setTitle(nextTitle)
    if (!ticketIdTouched || !ticketId.trim()) {
      const extracted = extractTicketId(nextTitle)
      if (extracted) {
        setTicketId(extracted)
      }
    }
  }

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
    const cleanFrontendPrs = normalizePrUrlList(frontendPrUrls)
    const cleanBackendPrs = normalizePrUrlList(backendPrUrls)

    if (cleanFrontendPrs.some((url) => !/^https?:\/\//i.test(url))) {
      setFormError('Every Frontend PR URL must start with http:// or https://')
      return
    }
    if (cleanBackendPrs.some((url) => !/^https?:\/\//i.test(url))) {
      setFormError('Every Backend PR URL must start with http:// or https://')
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
          task_type: taskType.trim() || null,
          project_name: projectName.trim() || null,
          ticket_url: ticketUrl.trim() || null,
          labels,
          frontend_pr_url: cleanFrontendPrs[0] ?? null,
          backend_pr_url: cleanBackendPrs[0] ?? null,
          frontend_pr_urls: cleanFrontendPrs,
          backend_pr_urls: cleanBackendPrs,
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
    <>
      <DialogHeader className="shrink-0 space-y-1 border-b px-4 py-3 pr-10 sm:px-6 sm:py-4 sm:pr-12">
          <DialogTitle className="text-base sm:text-lg">{task ? 'Edit Task' : 'Add Task'}</DialogTitle>
          <DialogDescription className="text-xs sm:text-sm">
            Record ticket details, action item, status, comments, and screenshots.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={(e) => void handleSubmit(e)} className="flex min-h-0 flex-1 flex-col">
          <div className="min-h-0 flex-1 space-y-3 overflow-y-auto px-4 py-3 sm:space-y-4 sm:px-6 sm:py-4">
          {formError && (
            <div className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive">
              {formError}
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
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
                placeholder="e.g. PROJ-123"
                value={ticketId}
                onChange={(e) => {
                  setTicketIdTouched(true)
                  setTicketId(e.target.value)
                }}
              />
            </div>

            <div className="min-w-0 space-y-1.5">
              <label className="text-xs font-medium text-muted-foreground">Project</label>
              <Select
                value={projectName || CLEAR_TASK_TYPE_VALUE}
                onValueChange={(v) => setProjectName(v === CLEAR_TASK_TYPE_VALUE ? '' : v)}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select project" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={CLEAR_TASK_TYPE_VALUE}>
                    <span className="text-muted-foreground">None</span>
                  </SelectItem>
                  {projectOptions.map((opt) => (
                    <SelectItem key={opt.id} value={opt.label}>
                      <span className="inline-flex min-w-0 max-w-full items-center gap-2">
                        <ProjectIcon color={opt.color} className="h-3.5 w-3.5 shrink-0" />
                        <span className="truncate">{opt.label}</span>
                      </span>
                    </SelectItem>
                  ))}
                  {projectName && !projectOptions.some((o) => o.label === projectName) && (
                    <SelectItem value={projectName}>{projectName}</SelectItem>
                  )}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-muted-foreground">Type</label>
              <Select
                value={taskType || CLEAR_TASK_TYPE_VALUE}
                onValueChange={(v) => setTaskType(v === CLEAR_TASK_TYPE_VALUE ? '' : v)}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select type" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={CLEAR_TASK_TYPE_VALUE}>
                    <span className="text-muted-foreground">None</span>
                  </SelectItem>
                  {taskTypeOptions.map((opt) => (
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
                  {taskType && !taskTypeOptions.some((o) => o.label === taskType) && (
                    <SelectItem value={taskType}>{taskType}</SelectItem>
                  )}
                </SelectContent>
              </Select>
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
              placeholder="e.g. PROJ-123: Implement feature or bug fix"
              value={title}
              onChange={(e) => handleTitleChange(e.target.value)}
              required
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-medium text-muted-foreground">Ticket Link</label>
            <Input
              type="url"
              placeholder="https://... (Linear, Jira, GitHub, etc.)"
              value={ticketUrl}
              onChange={(e) => setTicketUrl(e.target.value)}
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-medium text-muted-foreground">
              Labels (select one or both)
            </label>
            <div className="flex flex-wrap gap-2">
              {TASK_LABEL_OPTIONS.map((label) => {
                const selected = labels.includes(label)
                return (
                  <button
                    key={label}
                    type="button"
                    onClick={() => toggleLabel(label)}
                    className={cn(
                      'inline-flex items-center rounded-full border px-3 py-1 text-xs font-medium transition-colors cursor-pointer',
                      selected
                        ? label === 'Frontend'
                          ? 'border-blue-500/40 bg-blue-500/15 text-blue-700 dark:text-blue-300'
                          : 'border-emerald-500/40 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                        : 'border-input bg-background text-muted-foreground hover:bg-accent hover:text-foreground',
                    )}
                  >
                    {label}
                  </button>
                )
              })}
            </div>
          </div>

          <div className="space-y-2 rounded-lg border bg-muted/20 p-3">
            <p className="text-xs font-medium text-muted-foreground">PR Links</p>
            <div className="grid gap-3 sm:grid-cols-2">
              {(
                [
                  {
                    label: 'Frontend PR Links',
                    urls: frontendPrUrls,
                    setUrls: setFrontendPrUrls,
                  },
                  {
                    label: 'Backend PR Links',
                    urls: backendPrUrls,
                    setUrls: setBackendPrUrls,
                  },
                ] as const
              ).map((section) => (
                <div key={section.label} className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <label className="text-xs text-muted-foreground">{section.label}</label>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="h-6 px-2 text-[11px]"
                      onClick={() => section.setUrls((prev) => [...prev, ''])}
                    >
                      <Plus className="mr-1 h-3 w-3" />
                      Add PR
                    </Button>
                  </div>
                  <div className="space-y-1.5">
                    {section.urls.map((url, idx) => (
                      <div key={idx} className="flex items-center gap-1.5">
                        <Input
                          type="url"
                          placeholder="https://... (GitHub, GitLab, Bitbucket, etc.)"
                          value={url}
                          onChange={(e) => {
                            const val = e.target.value
                            section.setUrls((prev) =>
                              prev.map((item, i) => (i === idx ? val : item)),
                            )
                          }}
                        />
                        {(section.urls.length > 1 || url.trim() !== '') && (
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 shrink-0 text-muted-foreground hover:text-destructive"
                            aria-label={`Remove PR ${idx + 1}`}
                            onClick={() =>
                              section.setUrls((prev) =>
                                prev.length > 1 ? prev.filter((_, i) => i !== idx) : [''],
                              )
                            }
                          >
                            <X className="h-3.5 w-3.5" />
                          </Button>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-medium text-muted-foreground">Work Description</label>
            <RichTextEditor
              minHeightClass="min-h-[90px]"
              placeholder="Brief summary of the task scope..."
              value={description}
              onChange={setDescription}
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-medium text-muted-foreground">
              Implementation Comments / RCA
            </label>
            <RichTextEditor
              minHeightClass="min-h-[160px]"
              placeholder="Implementation details, RCA/CA, testing notes..."
              value={comments}
              onChange={setComments}
            />
          </div>

          {/* Existing attachments when editing */}
          {task && <TaskAttachmentsSection taskId={task.id} allowUpload={false} />}

          {/* Select new screenshots to upload on save */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-xs font-medium text-muted-foreground">
                {task ? 'Add More Screenshots' : 'Screenshots (PNG, JPG, WEBP — max 1 MB)'}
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
          </div>

          <DialogFooter className="grid shrink-0 grid-cols-2 gap-2 border-t bg-muted/20 px-4 py-2.5 sm:flex sm:justify-end sm:px-6 sm:py-3">
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-8 min-w-[84px] px-3 text-xs"
              onClick={() => onOpenChange(false)}
              disabled={submitting}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              size="sm"
              className="h-8 min-w-[84px] px-3 text-xs"
              disabled={submitting}
            >
              {submitting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              <span>{task ? 'Save Changes' : 'Add Task'}</span>
            </Button>
          </DialogFooter>
        </form>
    </>
  )
}
