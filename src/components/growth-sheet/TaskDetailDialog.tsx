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

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[88vh] w-[min(92vw,72rem)] max-w-none flex-col gap-0 overflow-hidden p-0">
        <DialogHeader className="shrink-0 border-b px-6 py-4 pr-12">
          <div className="flex flex-wrap items-center gap-2">
            {task.ticket_id && (
              <span className="rounded bg-muted px-2 py-0.5 font-mono text-xs font-medium">
                {task.ticket_id}
              </span>
            )}
            {task.project_name && (
              <span className="inline-flex items-center gap-1.5 rounded-md border bg-background/70 px-2 py-0.5 text-xs font-medium text-foreground">
                <ProjectIcon color={projectColor} className="h-3.5 w-3.5" />
                <span>{task.project_name}</span>
              </span>
            )}
            {(task.labels ?? []).map((label) => (
              <Badge
                key={label}
                variant="outline"
                className={cn(
                  'text-[11px]',
                  label === 'Frontend'
                    ? 'border-blue-500/40 bg-blue-500/10 text-blue-700 dark:text-blue-300'
                    : 'border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300',
                )}
              >
                {label}
              </Badge>
            ))}
            <StatusPill label={task.status} color={statusColor} />
            <span className="text-xs text-muted-foreground">
              {format(new Date(`${task.task_date}T00:00:00`), 'EEE, MMM dd, yyyy')}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2.5 pt-1">
            {task.task_type && <StatusPill label={task.task_type} color={taskTypeColor} />}
            <DialogTitle className="text-lg leading-snug">{task.title}</DialogTitle>
            <CopyLinkButton url={task.title} label="title" />
          </div>
          <DialogDescription className="sr-only">Task details</DialogDescription>
        </DialogHeader>

        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-6 py-4 text-sm">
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

          {(task.frontend_pr_url || task.backend_pr_url) && (
            <div className="space-y-2 rounded-lg border bg-muted/20 p-3">
              <p className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                <GitPullRequest className="h-3.5 w-3.5" />
                <span>PR Links</span>
              </p>
              <div className="grid gap-2 sm:grid-cols-2">
                {task.frontend_pr_url && (
                  <div>
                    <div className="flex items-center gap-1">
                      <p className="text-[11px] font-medium text-muted-foreground">Frontend PR</p>
                      <CopyLinkButton url={task.frontend_pr_url} label="Frontend PR link" />
                    </div>
                    <a
                      href={task.frontend_pr_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 break-all text-xs text-primary hover:underline"
                    >
                      <span>{task.frontend_pr_url}</span>
                      <ExternalLink className="h-3 w-3 shrink-0" />
                    </a>
                  </div>
                )}
                {task.backend_pr_url && (
                  <div>
                    <div className="flex items-center gap-1">
                      <p className="text-[11px] font-medium text-muted-foreground">Backend PR</p>
                      <CopyLinkButton url={task.backend_pr_url} label="Backend PR link" />
                    </div>
                    <a
                      href={task.backend_pr_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 break-all text-xs text-primary hover:underline"
                    >
                      <span>{task.backend_pr_url}</span>
                      <ExternalLink className="h-3 w-3 shrink-0" />
                    </a>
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

        <DialogFooter className="shrink-0 gap-2 border-t bg-muted/20 px-6 py-3.5 sm:justify-between">
          <Button
            type="button"
            variant="destructive"
            size="sm"
            onClick={() => {
              onOpenChange(false)
              onDelete(task)
            }}
          >
            <Trash2 className="h-4 w-4" />
            <span>Delete</span>
          </Button>
          {(onDuplicate || onEdit) && (
            <div className="flex gap-2">
              {onDuplicate && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    onOpenChange(false)
                    onDuplicate(task)
                  }}
                >
                  <Copy className="h-4 w-4" />
                  <span>Duplicate</span>
                </Button>
              )}
              {onEdit && (
                <Button
                  type="button"
                  size="sm"
                  onClick={() => {
                    onOpenChange(false)
                    onEdit(task)
                  }}
                >
                  <Pencil className="h-4 w-4" />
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
