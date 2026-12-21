import { memo } from 'react'
import { CheckSquare, Eye, Square, Trash2 } from 'lucide-react'
import { HighlightText } from '@/components/common/HighlightText'
import { ProjectIcon } from '@/components/common/ProjectIcon'
import { StatusPill } from '@/components/growth-sheet/StatusPill'
import { Button } from '@/components/ui/button'
import { AppTooltip } from '@/components/ui/tooltip'
import { formatStorageBytes } from '@/services/attachments/attachmentsService'
import type { TaskRecord } from '@/types/database'
import { cn } from '@/utils/cn'

interface StorageTasksListProps {
  tasks: TaskRecord[]
  totalCount: number
  searchQuery: string
  selectedIds: Record<string, boolean>
  attachmentBytesByTaskId: Map<string, number>
  estimateTaskBytes: (task: TaskRecord) => number
  getStatusColor: (status: string) => string
  getProjectColor: (project: string) => string
  onToggleSelect: (id: string) => void
  onView: (task: TaskRecord) => void
  onDelete: (task: TaskRecord) => void
}

export const StorageTasksList = memo(function StorageTasksList({
  tasks,
  totalCount,
  searchQuery,
  selectedIds,
  attachmentBytesByTaskId,
  estimateTaskBytes,
  getStatusColor,
  getProjectColor,
  onToggleSelect,
  onView,
  onDelete,
}: StorageTasksListProps) {
  if (tasks.length === 0) {
    return (
      <div className="rounded-lg border border-dashed p-8 text-center text-sm text-muted-foreground">
        {totalCount === 0 ? 'No task records stored yet.' : 'No task records match your search.'}
      </div>
    )
  }

  return (
    <div className="divide-y rounded-lg border">
      {tasks.map((task) => {
        const isSelected = Boolean(selectedIds[task.id])
        const approxBytes =
          estimateTaskBytes(task) + (attachmentBytesByTaskId.get(task.id) ?? 0)

        return (
          <div
            key={task.id}
            className={cn(
              'flex items-center gap-2.5 px-3 py-2.5 transition-colors hover:bg-muted/30 sm:gap-3',
              isSelected && 'bg-primary/5',
            )}
          >
            <button
              type="button"
              onClick={() => onToggleSelect(task.id)}
              aria-label={`Select ${task.title}`}
              className="shrink-0 text-muted-foreground hover:text-foreground"
            >
              {isSelected ? (
                <CheckSquare className="h-4 w-4 text-primary" />
              ) : (
                <Square className="h-4 w-4" />
              )}
            </button>

            <div className="min-w-0 flex-1">
              <div className="flex min-w-0 items-center gap-2">
                <button
                  type="button"
                  onClick={() => onView(task)}
                  className="truncate text-left text-xs font-medium hover:text-primary hover:underline sm:text-sm"
                >
                  <HighlightText text={task.title} query={searchQuery} />
                </button>
                <span className="hidden shrink-0 sm:inline-flex">
                  <StatusPill label={task.status} color={getStatusColor(task.status)} />
                </span>
              </div>
              <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-muted-foreground">
                <span>{task.task_date}</span>
                {task.project_name && (
                  <span className="inline-flex items-center gap-1">
                    <ProjectIcon color={getProjectColor(task.project_name)} className="h-3 w-3" />
                    <span className="max-w-[110px] truncate">
                      <HighlightText text={task.project_name} query={searchQuery} />
                    </span>
                  </span>
                )}
                {task.ticket_id && (
                  <span className="font-mono">
                    <HighlightText text={task.ticket_id} query={searchQuery} />
                  </span>
                )}
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
              <span className="rounded-md bg-muted px-2 py-0.5 font-mono text-[11px] font-medium sm:text-xs">
                {formatStorageBytes(approxBytes)}
              </span>
              <AppTooltip content="View task details">
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="h-7 w-7"
                  onClick={() => onView(task)}
                  aria-label={`View ${task.title}`}
                >
                  <Eye className="h-3.5 w-3.5" />
                </Button>
              </AppTooltip>
              <AppTooltip content="Delete task record">
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="h-7 w-7 text-destructive hover:text-destructive"
                  onClick={() => onDelete(task)}
                  aria-label={`Delete ${task.title}`}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
              </AppTooltip>
            </div>
          </div>
        )
      })}
    </div>
  )
})
