import { memo } from 'react'
import { format } from 'date-fns'
import { CheckSquare, Eye, FileImage, Square, Trash2 } from 'lucide-react'
import { HighlightText } from '@/components/common/HighlightText'
import { ProjectIcon } from '@/components/common/ProjectIcon'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { AppTooltip } from '@/components/ui/tooltip'
import {
  formatStorageBytes,
  type AttachmentWithTask,
} from '@/services/attachments/attachmentsService'
import { cn } from '@/utils/cn'

interface StorageFilesListProps {
  items: AttachmentWithTask[]
  totalCount: number
  searchQuery: string
  selectedIds: Record<string, boolean>
  signedUrls: Record<string, string>
  getProjectColor: (project: string) => string
  onToggleSelect: (id: string) => void
  onPreview: (src: string, title: string) => void
  onDelete: (item: AttachmentWithTask) => void
}

export const StorageFilesList = memo(function StorageFilesList({
  items,
  totalCount,
  searchQuery,
  selectedIds,
  signedUrls,
  getProjectColor,
  onToggleSelect,
  onPreview,
  onDelete,
}: StorageFilesListProps) {
  if (items.length === 0) {
    return (
      <div className="rounded-lg border border-dashed p-8 text-center text-sm text-muted-foreground">
        {totalCount === 0 ? 'No attachments uploaded yet.' : 'No attachments match your search.'}
      </div>
    )
  }

  return (
    <div className="divide-y rounded-lg border">
      {items.map((item) => {
        const isSelected = Boolean(selectedIds[item.id])
        const thumbUrl = signedUrls[item.file_path]
        const ext = item.file_type.split('/')[1]?.toUpperCase() || 'IMG'

        return (
          <div
            key={item.id}
            className={cn(
              'flex items-center gap-2.5 px-3 py-2.5 transition-colors hover:bg-muted/30 sm:gap-3',
              isSelected && 'bg-primary/5',
            )}
          >
            <button
              type="button"
              onClick={() => onToggleSelect(item.id)}
              aria-label={`Select ${item.file_name}`}
              className="shrink-0 text-muted-foreground hover:text-foreground"
            >
              {isSelected ? (
                <CheckSquare className="h-4 w-4 text-primary" />
              ) : (
                <Square className="h-4 w-4" />
              )}
            </button>

            <button
              type="button"
              onClick={() => thumbUrl && onPreview(thumbUrl, item.file_name)}
              className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-md border bg-muted/30"
              aria-label={`Preview ${item.file_name}`}
            >
              {thumbUrl ? (
                <img src={thumbUrl} alt={item.file_name} className="h-full w-full object-cover" />
              ) : (
                <FileImage className="h-4 w-4 text-muted-foreground" />
              )}
            </button>

            <div className="min-w-0 flex-1">
              <div className="flex min-w-0 items-center gap-2">
                <p className="truncate text-xs font-medium sm:text-sm">
                  <HighlightText text={item.file_name} query={searchQuery} />
                </p>
                <Badge variant="outline" className="hidden shrink-0 text-[10px] sm:inline-flex">
                  {ext}
                </Badge>
              </div>
              <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-muted-foreground">
                {item.project_name && (
                  <span className="inline-flex items-center gap-1">
                    <ProjectIcon color={getProjectColor(item.project_name)} className="h-3 w-3" />
                    <span className="max-w-[110px] truncate">
                      <HighlightText text={item.project_name} query={searchQuery} />
                    </span>
                  </span>
                )}
                {item.task_title && (
                  <span className="max-w-[240px] truncate">
                    Task: <HighlightText text={item.task_title} query={searchQuery} />
                  </span>
                )}
                <span>{format(new Date(item.created_at), 'MMM dd, yyyy')}</span>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
              <span className="rounded-md bg-muted px-2 py-0.5 font-mono text-[11px] font-medium sm:text-xs">
                {formatStorageBytes(item.file_size)}
              </span>
              {thumbUrl && (
                <AppTooltip content="Preview image">
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="h-7 w-7"
                    onClick={() => onPreview(thumbUrl, item.file_name)}
                    aria-label={`Preview ${item.file_name}`}
                  >
                    <Eye className="h-3.5 w-3.5" />
                  </Button>
                </AppTooltip>
              )}
              <AppTooltip content="Delete file">
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="h-7 w-7 text-destructive hover:text-destructive"
                  onClick={() => onDelete(item)}
                  aria-label={`Delete ${item.file_name}`}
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
