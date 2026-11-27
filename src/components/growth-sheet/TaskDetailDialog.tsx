import { format } from 'date-fns'
import { Copy, ExternalLink, Pencil, Trash2 } from 'lucide-react'
import { StatusPill } from '@/components/growth-sheet/StatusPill'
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
import type { TaskRecord } from '@/types/database'

interface TaskDetailDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  task: TaskRecord | null
  statusColor: string
  onEdit: (task: TaskRecord) => void
  onDuplicate: (task: TaskRecord) => void
  onDelete: (task: TaskRecord) => void
}

export function TaskDetailDialog({
  open,
  onOpenChange,
  task,
  statusColor,
  onEdit,
  onDuplicate,
  onDelete,
}: TaskDetailDialogProps) {
  if (!task) return null

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <div className="flex flex-wrap items-center gap-2 pr-6">
            {task.ticket_id && (
              <span className="rounded bg-muted px-2 py-0.5 font-mono text-xs font-medium">
                {task.ticket_id}
              </span>
            )}
            <StatusPill label={task.status} color={statusColor} />
            <span className="text-xs text-muted-foreground">
              {format(new Date(`${task.task_date}T00:00:00`), 'EEE, MMM dd, yyyy')}
            </span>
          </div>
          <DialogTitle className="pt-1 text-lg leading-snug">{task.title}</DialogTitle>
          <DialogDescription className="sr-only">Task details</DialogDescription>
        </DialogHeader>

        <div className="space-y-4 text-sm">
          {task.ticket_url && (
            <div>
              <p className="text-xs font-medium text-muted-foreground">Ticket Link</p>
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

          {task.description && (
            <div>
              <p className="text-xs font-medium text-muted-foreground">Work Description</p>
              <p className="mt-1 whitespace-pre-wrap rounded-lg border bg-muted/30 p-3 text-sm">
                {task.description}
              </p>
            </div>
          )}

          {task.comments && (
            <div>
              <p className="text-xs font-medium text-muted-foreground">Comments &amp; Notes</p>
              <p className="mt-1 whitespace-pre-wrap rounded-lg border bg-muted/30 p-3 text-sm leading-relaxed">
                {task.comments}
              </p>
            </div>
          )}

          <TaskAttachmentsSection taskId={task.id} allowUpload />

          <div className="flex flex-wrap gap-4 border-t pt-3 text-xs text-muted-foreground">
            <span>Created: {format(new Date(task.created_at), 'MMM dd, yyyy HH:mm')}</span>
            <span>Updated: {format(new Date(task.updated_at), 'MMM dd, yyyy HH:mm')}</span>
          </div>
        </div>

        <DialogFooter className="gap-2 sm:justify-between">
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
          <div className="flex gap-2">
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
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
