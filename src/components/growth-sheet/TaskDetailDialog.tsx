import { format } from 'date-fns'
import { Copy, ExternalLink, GitPullRequest, Pencil, Trash2 } from 'lucide-react'
import { CopyLinkButton } from '@/components/common/CopyLinkButton'
import { ProjectIcon } from '@/components/common/ProjectIcon'
import { FormattedText } from '@/components/growth-sheet/FormattedText'
import { StatusPill } from '@/components/growth-sheet/StatusPill'
import { TaskAttachmentsSection } from '@/components/growth-sheet/TaskAttachmentsSection'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import type { TaskRecord } from '@/types/database'
import { cn } from '@/utils/cn'
import { getTaskPrUrls } from '@/utils/prUrls'

interface TaskDetailDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  task: TaskRecord | null
  statusColor: string
  taskTypeColor?: string
  projectColor?: string
  onEdit?: (task: TaskRecord) => void
  onDuplicate?: (task: TaskRecord) => void
  onDelete: (task: TaskRecord) => void
}

export function TaskDetailDialog({
  open,
  onOpenChange,
  task,
  statusColor,
  taskTypeColor = '#64748b',
  projectColor = '#64748b',
  onEdit,
  onDuplicate,
  onDelete,
}: TaskDetailDialogProps) {
  if (!task) return null

  const frontendPrs = getTaskPrUrls(task, 'frontend')
  const backendPrs = getTaskPrUrls(task, 'backend')

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[90vh] w-[min(94vw,72rem)] max-w-none flex-col gap-0 overflow-hidden p-0">
        <DialogHeader className="shrink-0 space-y-2 border-b px-4 py-3 pr-10 sm:px-6 sm:py-4 sm:pr-12">
          <div className="flex items-start gap-1.5">
            <DialogTitle className="text-[15px] leading-snug sm:text-lg">
              {task.title}
            </DialogTitle>
            <span className="mt-0.5 shrink-0">
              <CopyLinkButton url={task.title} label="title" />
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {task.ticket_id && (
              <span className="rounded bg-muted px-1.5 py-0.5 font-mono text-[11px] font-medium sm:px-2 sm:text-xs">
                {task.ticket_id}
              </span>
            )}
            {task.project_name && (
              <span className="inline-flex items-center gap-1 rounded-md border bg-background/70 px-1.5 py-0.5 text-[11px] font-medium text-foreground sm:gap-1.5 sm:px-2 sm:text-xs">
                <ProjectIcon color={projectColor} className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
                <span>{task.project_name}</span>
              </span>
            )}
            {task.task_type && (
              <StatusPill
                label={task.task_type}
                color={taskTypeColor}
                className="px-2 py-0.5 text-[11px] sm:px-2.5 sm:text-xs"
              />
            )}
            {(task.labels ?? []).map((label) => (
              <Badge
                key={label}
                variant="outline"
                className={cn(
                  'px-2 py-0 text-[11px]',
                  label === 'Frontend'
                    ? 'border-blue-500/40 bg-blue-500/10 text-blue-700 dark:text-blue-300'
                    : 'border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300',
                )}
              >
                {label}
              </Badge>
            ))}
            <StatusPill
              label={task.status}
              color={statusColor}
              className="px-2 py-0.5 text-[11px] sm:px-2.5 sm:text-xs"
            />
            <span className="text-[11px] text-muted-foreground sm:text-xs">
              {format(new Date(`${task.task_date}T00:00:00`), 'EEE, MMM dd, yyyy')}
            </span>
          </div>
          <DialogDescription className="sr-only">Task details</DialogDescription>
        </DialogHeader>

        <div className="min-h-0 flex-1 space-y-3.5 overflow-y-auto px-4 py-3 text-sm sm:space-y-4 sm:px-6 sm:py-4">
          {task.ticket_url && (
            <div>
              <div className="flex items-center gap-1">
                <p className="text-xs font-medium text-muted-foreground">Ticket Link</p>
                <CopyLinkButton url={task.ticket_url} label="Ticket link" />
              </div>
              <a
                href={task.ticket_url}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-0.5 inline-flex items-center gap-1.5 break-all text-primary hover:underline"
              >
                <span>{task.ticket_url}</span>
                <ExternalLink className="h-3.5 w-3.5 shrink-0" />
              </a>
            </div>
          )}

          {(frontendPrs.length > 0 || backendPrs.length > 0) && (
            <div className="space-y-2 rounded-lg border bg-muted/20 p-3">
              <p className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                <GitPullRequest className="h-3.5 w-3.5" />
                <span>PR Links</span>
              </p>
              <div className="grid gap-3 sm:grid-cols-2">
                {frontendPrs.length > 0 && (
                  <div className="space-y-2">
                    {frontendPrs.map((prUrl, idx) => {
                      const prLabel =
                        frontendPrs.length > 1 ? `Frontend PR #${idx + 1}` : 'Frontend PR'
                      return (
                        <div key={`${prUrl}-${idx}`}>
                          <div className="flex items-center gap-1">
                            <p className="text-[11px] font-medium text-muted-foreground">
                              {prLabel}
                            </p>
                            <CopyLinkButton url={prUrl} label={`${prLabel} link`} />
                          </div>
                          <a
                            href={prUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 break-all text-xs text-primary hover:underline"
                          >
                            <span>{prUrl}</span>
                            <ExternalLink className="h-3 w-3 shrink-0" />
                          </a>
                        </div>
                      )
                    })}
                  </div>
                )}
                {backendPrs.length > 0 && (
                  <div className="space-y-2">
                    {backendPrs.map((prUrl, idx) => {
                      const prLabel =
                        backendPrs.length > 1 ? `Backend PR #${idx + 1}` : 'Backend PR'
                      return (
                        <div key={`${prUrl}-${idx}`}>
                          <div className="flex items-center gap-1">
                            <p className="text-[11px] font-medium text-muted-foreground">
                              {prLabel}
                            </p>
                            <CopyLinkButton url={prUrl} label={`${prLabel} link`} />
                          </div>
                          <a
                            href={prUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 break-all text-xs text-primary hover:underline"
                          >
                            <span>{prUrl}</span>
                            <ExternalLink className="h-3 w-3 shrink-0" />
                          </a>
                        </div>
                      )
                    })}
                  </div>
                )}
              </div>
            </div>
          )}

          {task.description && (
            <div>
              <p className="text-xs font-medium text-muted-foreground">Work Description</p>
              <FormattedText
                content={task.description}
                className="mt-1 rounded-lg border bg-muted/30 p-3 text-sm"
              />
            </div>
          )}

          {task.comments && (
            <div>
              <p className="text-xs font-medium text-muted-foreground">Comments &amp; Notes</p>
              <FormattedText
                content={task.comments}
                className="mt-1 rounded-lg border bg-muted/30 p-3 text-sm"
              />
            </div>
          )}

          <TaskAttachmentsSection taskId={task.id} allowUpload={false} allowDelete={false} />

          <div className="flex flex-wrap gap-4 border-t pt-3 text-xs text-muted-foreground">
            <span>Created: {format(new Date(task.created_at), 'MMM dd, yyyy HH:mm')}</span>
            <span>Updated: {format(new Date(task.updated_at), 'MMM dd, yyyy HH:mm')}</span>
          </div>
        </div>

        <DialogFooter className="shrink-0 flex-row items-center justify-between gap-2 border-t bg-muted/20 px-4 py-2.5 sm:px-6 sm:py-3.5">
          <Button
            type="button"
            variant="destructive"
            size="sm"
            className="h-8 px-2.5 text-xs sm:h-9 sm:px-3 sm:text-sm"
            onClick={() => {
              onOpenChange(false)
              onDelete(task)
            }}
          >
            <Trash2 className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
            <span>Delete</span>
          </Button>
          {(onDuplicate || onEdit) && (
            <div className="flex items-center gap-2">
              {onDuplicate && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="h-8 px-2.5 text-xs sm:h-9 sm:px-3 sm:text-sm"
                  onClick={() => {
                    onOpenChange(false)
                    onDuplicate(task)
                  }}
                >
                  <Copy className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                  <span>Duplicate</span>
                </Button>
              )}
              {onEdit && (
                <Button
                  type="button"
                  size="sm"
                  className="h-8 px-2.5 text-xs sm:h-9 sm:px-3 sm:text-sm"
                  onClick={() => {
                    onOpenChange(false)
                    onEdit(task)
                  }}
                >
                  <Pencil className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                  <span>Edit</span>
                </Button>
              )}
            </div>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
