import { useEffect, useMemo, useState } from 'react'
import { format } from 'date-fns'
import {
  CheckSquare,
  Database,
  Eye,
  FileImage,
  HardDrive,
  RefreshCw,
  Search,
  Square,
  Table2,
  Trash2,
} from 'lucide-react'
import { ProjectIcon } from '@/components/common/ProjectIcon'
import { ConfirmDialog } from '@/components/growth-sheet/ConfirmDialog'
import { ImagePreviewModal } from '@/components/growth-sheet/ImagePreviewModal'
import { StatusPill } from '@/components/growth-sheet/StatusPill'
import { TaskDetailDialog } from '@/components/growth-sheet/TaskDetailDialog'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { AppTooltip } from '@/components/ui/tooltip'
import { supabase } from '@/config/supabase'
import { useAuth } from '@/contexts/AuthContext'
import { useToast } from '@/contexts/ToastContext'
import { useDropdownOptions } from '@/hooks/useDropdownOptions'
import {
  deleteMultipleTaskAttachments,
  deleteTaskAttachment,
  fetchAllUserAttachments,
  fetchDbBreakdown,
  fetchUserStorageUsage,
  formatStorageBytes,
  getSignedAttachmentUrls,
  SUPABASE_DB_QUOTA_BYTES,
  SUPABASE_STORAGE_QUOTA_BYTES,
  type AttachmentWithTask,
  type DbTableBreakdown,
} from '@/services/attachments/attachmentsService'
import { deleteMultipleTasks, fetchAllUserTasks } from '@/services/tasks/tasksService'
import type { TaskRecord } from '@/types/database'
import { cn } from '@/utils/cn'

type ManagerTab = 'files' | 'database'
type FileSortOrder = 'largest' | 'smallest' | 'newest' | 'oldest'
type TaskSortOrder = 'largest' | 'oldest' | 'newest'

const TABLE_LABELS: Record<string, string> = {
  tasks: 'Tasks',
  task_attachments: 'Attachments',
  attendance: 'Attendance',
  user_dropdown_options: 'Dropdown Options',
}

function estimateTaskContentBytes(task: TaskRecord): number {
  const text = [
    task.title,
    task.ticket_id ?? '',
    task.description ?? '',
    task.comments ?? '',
    task.ticket_url ?? '',
    ...(task.frontend_pr_urls && task.frontend_pr_urls.length > 0
      ? task.frontend_pr_urls
      : [task.frontend_pr_url ?? '']),
    ...(task.backend_pr_urls && task.backend_pr_urls.length > 0
      ? task.backend_pr_urls
      : [task.backend_pr_url ?? '']),
  ].join('')
  return new Blob([text]).size
}

export default function StoragePage() {
  const { user } = useAuth()
  const { showToast } = useToast()
  const { getOptionColor } = useDropdownOptions()

  const [activeTab, setActiveTab] = useState<ManagerTab>('files')
  const [attachments, setAttachments] = useState<AttachmentWithTask[]>([])
  const [tasks, setTasks] = useState<TaskRecord[]>([])
  const [dbBreakdown, setDbBreakdown] = useState<DbTableBreakdown[]>([])
  const [signedUrls, setSignedUrls] = useState<Record<string, string>>({})
  const [usage, setUsage] = useState<{
    usedBytes: number
    fileCount: number
    dbBytes: number | null
  } | null>(null)
  const [loading, setLoading] = useState<boolean>(Boolean(user))
  const [refreshTick, setRefreshTick] = useState(0)

  const [searchQuery, setSearchQuery] = useState('')
  const [fileSortOrder, setFileSortOrder] = useState<FileSortOrder>('largest')
  const [taskSortOrder, setTaskSortOrder] = useState<TaskSortOrder>('largest')
  const [selectedFileIds, setSelectedFileIds] = useState<Record<string, boolean>>({})
  const [selectedTaskIds, setSelectedTaskIds] = useState<Record<string, boolean>>({})

  const [previewImage, setPreviewImage] = useState<{ src: string; title: string } | null>(null)
  const [viewingTask, setViewingTask] = useState<TaskRecord | null>(null)
  const [deleteFilesTarget, setDeleteFilesTarget] = useState<AttachmentWithTask[] | null>(null)
  const [deleteTasksTarget, setDeleteTasksTarget] = useState<TaskRecord[] | null>(null)
  const [deleting, setDeleting] = useState(false)

  useEffect(() => {
    if (!user) return
    let cancelled = false

    Promise.all([
      fetchAllUserAttachments(user.id),
      fetchAllUserTasks(user.id),
      fetchUserStorageUsage(user.id),
      fetchDbBreakdown(user.id),
    ])
      .then(async ([files, allTasks, usageStats, breakdown]) => {
        if (cancelled) return
        setAttachments(files)
        setTasks(allTasks)
        setUsage(usageStats)
        setDbBreakdown(breakdown)

        const paths = files.map((f) => f.file_path)
        if (paths.length > 0) {
          try {
            const urls = await getSignedAttachmentUrls(paths)
            if (!cancelled) setSignedUrls(urls)
          } catch {
            // Non-blocking: thumbnails fall back to icon if signed URLs fail
          }
        } else {
          setSignedUrls({})
        }
      })
      .catch((err) => {
        if (!cancelled) {
          const msg = err instanceof Error ? err.message : 'Failed to load storage data'
          showToast({ title: 'Could not load storage', description: msg, variant: 'error' })
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [user, refreshTick, showToast])

  useEffect(() => {
    if (!user) return

    const channel = supabase.channel(`storage-manager-${user.id}`)
    for (const table of ['task_attachments', 'tasks'] as const) {
      channel.on(
        'postgres_changes',
        { event: '*', schema: 'public', table, filter: `user_id=eq.${user.id}` },
        () => setRefreshTick((t) => t + 1),
      )
    }
    channel.subscribe()

    return () => {
      void supabase.removeChannel(channel)
    }
  }, [user])

  const handleRefresh = () => {
    setLoading(true)
    setRefreshTick((t) => t + 1)
  }

  const filteredAttachments = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    const list = attachments.filter((item) => {
      if (!q) return true
      const haystack = [item.file_name, item.task_title ?? '', item.project_name ?? '']
        .join(' ')
        .toLowerCase()
      return haystack.includes(q)
    })

    return [...list].sort((a, b) => {
      if (fileSortOrder === 'largest') return b.file_size - a.file_size
      if (fileSortOrder === 'smallest') return a.file_size - b.file_size
      if (fileSortOrder === 'oldest') {
        return new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
      }
      return new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
    })
  }, [attachments, searchQuery, fileSortOrder])

  const filteredTasks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    const list = tasks.filter((task) => {
      if (!q) return true
      const haystack = [task.title, task.ticket_id ?? '', task.project_name ?? '', task.status]
        .join(' ')
        .toLowerCase()
      return haystack.includes(q)
    })

    return [...list].sort((a, b) => {
      if (taskSortOrder === 'largest') {
        return estimateTaskContentBytes(b) - estimateTaskContentBytes(a)
      }
      if (taskSortOrder === 'oldest') return a.task_date.localeCompare(b.task_date)
      return b.task_date.localeCompare(a.task_date)
    })
  }, [tasks, searchQuery, taskSortOrder])

  const selectedFiles = useMemo(
    () => filteredAttachments.filter((item) => selectedFileIds[item.id]),
    [filteredAttachments, selectedFileIds],
  )

  const selectedFileBytes = useMemo(
    () => selectedFiles.reduce((sum, item) => sum + item.file_size, 0),
    [selectedFiles],
  )

  const attachmentBytesByTaskId = useMemo(() => {
    const map = new Map<string, number>()
    for (const item of attachments) {
      map.set(item.task_id, (map.get(item.task_id) ?? 0) + item.file_size)
    }
    return map
  }, [attachments])

  const selectedTasks = useMemo(
    () => filteredTasks.filter((task) => selectedTaskIds[task.id]),
    [filteredTasks, selectedTaskIds],
  )

  const selectedTaskBytes = useMemo(
    () =>
      selectedTasks.reduce(
        (sum, task) =>
          sum + estimateTaskContentBytes(task) + (attachmentBytesByTaskId.get(task.id) ?? 0),
        0,
      ),
    [selectedTasks, attachmentBytesByTaskId],
  )

  const allFilesSelected =
    filteredAttachments.length > 0 && selectedFiles.length === filteredAttachments.length
  const allTasksSelected =
    filteredTasks.length > 0 && selectedTasks.length === filteredTasks.length

  const toggleSelectAllFiles = () => {
    if (allFilesSelected) {
      setSelectedFileIds({})
      return
    }
    const next: Record<string, boolean> = {}
    for (const item of filteredAttachments) next[item.id] = true
    setSelectedFileIds(next)
  }

  const toggleSelectAllTasks = () => {
    if (allTasksSelected) {
      setSelectedTaskIds({})
      return
    }
    const next: Record<string, boolean> = {}
    for (const task of filteredTasks) next[task.id] = true
    setSelectedTaskIds(next)
  }

  const handleConfirmDeleteFiles = async () => {
    if (!user || !deleteFilesTarget || deleteFilesTarget.length === 0) return
    setDeleting(true)
    try {
      if (deleteFilesTarget.length === 1) {
        await deleteTaskAttachment(deleteFilesTarget[0])
      } else {
        await deleteMultipleTaskAttachments(user.id, deleteFilesTarget)
      }
      const deletedSet = new Set(deleteFilesTarget.map((d) => d.id))
      setSelectedFileIds((prev) => {
        const next = { ...prev }
        for (const id of deletedSet) delete next[id]
        return next
      })
      showToast({
        title:
          deleteFilesTarget.length === 1
            ? 'File deleted'
            : `${deleteFilesTarget.length} files deleted`,
        variant: 'success',
      })
      setDeleteFilesTarget(null)
      setRefreshTick((t) => t + 1)
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to delete file(s)'
      showToast({ title: 'Delete failed', description: msg, variant: 'error' })
    } finally {
      setDeleting(false)
    }
  }

  const handleConfirmDeleteTasks = async () => {
    if (!user || !deleteTasksTarget || deleteTasksTarget.length === 0) return
    setDeleting(true)
    try {
      const ids = deleteTasksTarget.map((t) => t.id)
      await deleteMultipleTasks(user.id, ids)
      const deletedSet = new Set(ids)
      setSelectedTaskIds((prev) => {
        const next = { ...prev }
        for (const id of deletedSet) delete next[id]
        return next
      })
      showToast({
        title:
          deleteTasksTarget.length === 1
            ? 'Task record deleted'
            : `${deleteTasksTarget.length} task records deleted`,
        variant: 'success',
      })
      setDeleteTasksTarget(null)
      setRefreshTick((t) => t + 1)
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to delete task record(s)'
      showToast({ title: 'Delete failed', description: msg, variant: 'error' })
    } finally {
      setDeleting(false)
    }
  }

  const usedBytes =
    usage?.usedBytes ?? attachments.reduce((sum, item) => sum + item.file_size, 0)
  const storagePct = Math.min(100, (usedBytes / SUPABASE_STORAGE_QUOTA_BYTES) * 100)
  const dbBytes = usage?.dbBytes ?? null
  const dbPct =
    dbBytes !== null ? Math.min(100, (dbBytes / SUPABASE_DB_QUOTA_BYTES) * 100) : 0
  const largestFile = useMemo(
    () =>
      attachments.reduce<AttachmentWithTask | null>(
        (max, item) => (!max || item.file_size > max.file_size ? item : max),
        null,
      ),
    [attachments],
  )
  const avgBytes = attachments.length > 0 ? Math.round(usedBytes / attachments.length) : 0
  const totalDbRows = useMemo(
    () => dbBreakdown.reduce((sum, row) => sum + row.rowCount, 0),
    [dbBreakdown],
  )

  return (
    <div className="space-y-3">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-lg font-semibold tracking-tight sm:text-2xl">Storage &amp; DB Manager</h1>
          <p className="text-xs text-muted-foreground sm:text-sm">
            Inspect uploaded files and database records, and clean up space.
          </p>
        </div>

        <Button
          type="button"
          variant="outline"
          size="sm"
          className="h-8 self-start sm:self-auto"
          onClick={handleRefresh}
          disabled={loading}
        >
          <RefreshCw className={cn('h-3.5 w-3.5', loading && 'animate-spin')} />
          <span>Refresh</span>
        </Button>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <Card>
          <CardContent className="space-y-2 p-3 sm:p-4">
            <div className="flex items-center justify-between gap-2">
              <p className="text-[11px] font-medium text-muted-foreground sm:text-xs">
                File Storage
              </p>
              <HardDrive className="h-4 w-4 shrink-0 text-primary" />
            </div>
            <p className="text-base font-bold tracking-tight sm:text-xl">
              {formatStorageBytes(usedBytes)}
            </p>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
              <div
                className={cn(
                  'h-full rounded-full transition-[width] duration-300',
                  storagePct >= 95
                    ? 'bg-destructive'
                    : storagePct >= 80
                      ? 'bg-amber-500'
                      : 'bg-primary',
                )}
                style={{ width: `${usedBytes > 0 ? Math.max(2, storagePct) : 0}%` }}
              />
            </div>
            <p className="text-[11px] text-muted-foreground">
              {formatStorageBytes(Math.max(0, SUPABASE_STORAGE_QUOTA_BYTES - usedBytes))} free of 1 GB
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="space-y-2 p-3 sm:p-4">
            <div className="flex items-center justify-between gap-2">
              <p className="text-[11px] font-medium text-muted-foreground sm:text-xs">
                Database Size
              </p>
              <Database className="h-4 w-4 shrink-0 text-primary" />
            </div>
            <p className="text-base font-bold tracking-tight sm:text-xl">
              {dbBytes !== null ? formatStorageBytes(dbBytes) : '—'}
            </p>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
              <div
                className={cn(
                  'h-full rounded-full transition-[width] duration-300',
                  dbPct >= 95 ? 'bg-destructive' : dbPct >= 80 ? 'bg-amber-500' : 'bg-primary',
                )}
                style={{ width: `${dbBytes !== null && dbBytes > 0 ? Math.max(2, dbPct) : 0}%` }}
              />
            </div>
            <p className="text-[11px] text-muted-foreground">
              {dbBytes !== null
                ? `${formatStorageBytes(Math.max(0, SUPABASE_DB_QUOTA_BYTES - dbBytes))} free of 500 MB`
                : 'Sync pending'}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="space-y-1 p-3 sm:p-4">
            <p className="text-[11px] font-medium text-muted-foreground sm:text-xs">
              Files &amp; Records
            </p>
            <p className="text-base font-bold tracking-tight sm:text-xl">
              {attachments.length} / {totalDbRows}
            </p>
            <p className="text-[11px] text-muted-foreground">
              Avg {formatStorageBytes(avgBytes)} / file
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="space-y-1 p-3 sm:p-4">
            <p className="text-[11px] font-medium text-muted-foreground sm:text-xs">
              Largest File
            </p>
            <p className="text-base font-bold tracking-tight sm:text-xl">
              {largestFile ? formatStorageBytes(largestFile.file_size) : '0 B'}
            </p>
            <p className="truncate text-[11px] text-muted-foreground">
              {largestFile ? largestFile.file_name : 'No files uploaded'}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Main Manager Card with Files / Database Tabs */}
      <Card>
        <CardHeader className="pb-3">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="relative inline-grid grid-cols-2 self-start rounded-lg border bg-muted/30 p-0.5">
              <span
                aria-hidden="true"
                className={cn(
                  'pointer-events-none absolute inset-y-0.5 left-0.5 w-[calc(50%-2px)] rounded-md bg-background shadow-xs transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]',
                  activeTab === 'database' ? 'translate-x-full' : 'translate-x-0',
                )}
              />
              <button
                type="button"
                onClick={() => setActiveTab('files')}
                className={cn(
                  'relative z-10 inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors duration-200',
                  activeTab === 'files'
                    ? 'text-foreground'
                    : 'text-muted-foreground hover:text-foreground',
                )}
              >
                <HardDrive className="h-3.5 w-3.5" />
                <span>Files ({attachments.length})</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('database')}
                className={cn(
                  'relative z-10 inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors duration-200',
                  activeTab === 'database'
                    ? 'text-foreground'
                    : 'text-muted-foreground hover:text-foreground',
                )}
              >
                <Database className="h-3.5 w-3.5" />
                <span>Database ({tasks.length})</span>
              </button>
            </div>

            {activeTab === 'files' && selectedFiles.length > 0 && (
              <Button
                type="button"
                variant="destructive"
                size="sm"
                className="h-8 self-start text-xs sm:self-auto"
                onClick={() => setDeleteFilesTarget(selectedFiles)}
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>
                  Delete {selectedFiles.length} ({formatStorageBytes(selectedFileBytes)})
                </span>
              </Button>
            )}

            {activeTab === 'database' && selectedTasks.length > 0 && (
              <Button
                type="button"
                variant="destructive"
                size="sm"
                className="h-8 self-start text-xs sm:self-auto"
                onClick={() => setDeleteTasksTarget(selectedTasks)}
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>
                  Delete {selectedTasks.length} ({formatStorageBytes(selectedTaskBytes)})
                </span>
              </Button>
            )}
          </div>
          <CardDescription className="pt-1 text-xs sm:text-[13px]">
            {activeTab === 'files'
              ? 'Spot and remove large or unused screenshots from file storage.'
              : 'Inspect table usage and remove old or large task records from the database.'}
          </CardDescription>
        </CardHeader>

        <CardContent className="space-y-3">
          {activeTab === 'database' && dbBreakdown.length > 0 && (
            <div className="grid grid-cols-2 gap-2.5 lg:grid-cols-4">
              {dbBreakdown.map((row) => (
                <div key={row.tableName} className="rounded-lg border bg-muted/20 px-3 py-2">
                  <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                    <Table2 className="h-3 w-3 shrink-0" />
                    <span className="truncate">{TABLE_LABELS[row.tableName] ?? row.tableName}</span>
                  </div>
                  <div className="mt-1 flex items-baseline justify-between gap-2">
                    <span className="text-sm font-semibold">{row.rowCount} rows</span>
                    {row.totalBytes !== null && (
                      <span className="font-mono text-[11px] text-muted-foreground">
                        {formatStorageBytes(row.totalBytes)}
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}

          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
              <Input
                placeholder={
                  activeTab === 'files'
                    ? 'Search file name, task title, or project...'
                    : 'Search task title, ticket ID, project, or status...'
                }
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="h-8 pl-8 text-xs"
              />
            </div>

            <div className="flex items-center gap-2">
              {activeTab === 'files' ? (
                <Select
                  value={fileSortOrder}
                  onValueChange={(v) => setFileSortOrder(v as FileSortOrder)}
                >
                  <SelectTrigger className="h-8 w-full text-xs sm:w-[155px]">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="largest">Largest First</SelectItem>
                    <SelectItem value="smallest">Smallest First</SelectItem>
                    <SelectItem value="newest">Newest First</SelectItem>
                    <SelectItem value="oldest">Oldest First</SelectItem>
                  </SelectContent>
                </Select>
              ) : (
                <Select
                  value={taskSortOrder}
                  onValueChange={(v) => setTaskSortOrder(v as TaskSortOrder)}
                >
                  <SelectTrigger className="h-8 w-full text-xs sm:w-[155px]">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="largest">Largest Content</SelectItem>
                    <SelectItem value="newest">Newest First</SelectItem>
                    <SelectItem value="oldest">Oldest First</SelectItem>
                  </SelectContent>
                </Select>
              )}

              {activeTab === 'files' && filteredAttachments.length > 0 && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="h-8 shrink-0 gap-1.5 px-2.5 text-xs"
                  onClick={toggleSelectAllFiles}
                >
                  {allFilesSelected ? (
                    <CheckSquare className="h-3.5 w-3.5 text-primary" />
                  ) : (
                    <Square className="h-3.5 w-3.5" />
                  )}
                  <span>{allFilesSelected ? 'Clear' : 'Select All'}</span>
                </Button>
              )}

              {activeTab === 'database' && filteredTasks.length > 0 && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="h-8 shrink-0 gap-1.5 px-2.5 text-xs"
                  onClick={toggleSelectAllTasks}
                >
                  {allTasksSelected ? (
                    <CheckSquare className="h-3.5 w-3.5 text-primary" />
                  ) : (
                    <Square className="h-3.5 w-3.5" />
                  )}
                  <span>{allTasksSelected ? 'Clear' : 'Select All'}</span>
                </Button>
              )}
            </div>
          </div>

          {loading ? (
            <div className="space-y-2">
              <Skeleton className="h-14 w-full rounded-lg" />
              <Skeleton className="h-14 w-full rounded-lg" />
              <Skeleton className="h-14 w-full rounded-lg" />
            </div>
          ) : activeTab === 'files' ? (
            filteredAttachments.length === 0 ? (
              <div className="rounded-lg border border-dashed p-8 text-center text-sm text-muted-foreground">
                {attachments.length === 0
                  ? 'No attachments uploaded yet.'
                  : 'No attachments match your search.'}
              </div>
            ) : (
              <div className="divide-y rounded-lg border">
                {filteredAttachments.map((item) => {
                  const isSelected = Boolean(selectedFileIds[item.id])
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
                        onClick={() =>
                          setSelectedFileIds((prev) => ({ ...prev, [item.id]: !prev[item.id] }))
                        }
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
                        onClick={() =>
                          thumbUrl && setPreviewImage({ src: thumbUrl, title: item.file_name })
                        }
                        className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-md border bg-muted/30"
                        aria-label={`Preview ${item.file_name}`}
                      >
                        {thumbUrl ? (
                          <img
                            src={thumbUrl}
                            alt={item.file_name}
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <FileImage className="h-4 w-4 text-muted-foreground" />
                        )}
                      </button>

                      <div className="min-w-0 flex-1">
                        <div className="flex min-w-0 items-center gap-2">
                          <p className="truncate text-xs font-medium sm:text-sm">{item.file_name}</p>
                          <Badge
                            variant="outline"
                            className="hidden shrink-0 text-[10px] sm:inline-flex"
                          >
                            {ext}
                          </Badge>
                        </div>
                        <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-muted-foreground">
                          {item.project_name && (
                            <span className="inline-flex items-center gap-1">
                              <ProjectIcon
                                color={getOptionColor('project', item.project_name)}
                                className="h-3 w-3"
                              />
                              <span className="max-w-[110px] truncate">{item.project_name}</span>
                            </span>
                          )}
                          {item.task_title && (
                            <span className="max-w-[240px] truncate">Task: {item.task_title}</span>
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
                              onClick={() =>
                                setPreviewImage({ src: thumbUrl, title: item.file_name })
                              }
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
                            onClick={() => setDeleteFilesTarget([item])}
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
          ) : filteredTasks.length === 0 ? (
            <div className="rounded-lg border border-dashed p-8 text-center text-sm text-muted-foreground">
              {tasks.length === 0
                ? 'No task records stored yet.'
                : 'No task records match your search.'}
            </div>
          ) : (
            <div className="divide-y rounded-lg border">
              {filteredTasks.map((task) => {
                const isSelected = Boolean(selectedTaskIds[task.id])
                const approxBytes =
                  estimateTaskContentBytes(task) + (attachmentBytesByTaskId.get(task.id) ?? 0)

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
                      onClick={() =>
                        setSelectedTaskIds((prev) => ({ ...prev, [task.id]: !prev[task.id] }))
                      }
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
                          onClick={() => setViewingTask(task)}
                          className="truncate text-left text-xs font-medium hover:text-primary hover:underline sm:text-sm"
                        >
                          {task.title}
                        </button>
                        <span className="hidden shrink-0 sm:inline-flex">
                          <StatusPill
                            label={task.status}
                            color={getOptionColor('task_status', task.status)}
                          />
                        </span>
                      </div>
                      <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-muted-foreground">
                        <span>{task.task_date}</span>
                        {task.project_name && (
                          <span className="inline-flex items-center gap-1">
                            <ProjectIcon
                              color={getOptionColor('project', task.project_name)}
                              className="h-3 w-3"
                            />
                            <span className="max-w-[110px] truncate">{task.project_name}</span>
                          </span>
                        )}
                        {task.ticket_id && <span className="font-mono">{task.ticket_id}</span>}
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
                          onClick={() => setViewingTask(task)}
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
                          onClick={() => setDeleteTasksTarget([task])}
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
          )}
        </CardContent>
      </Card>

      <ImagePreviewModal
        open={Boolean(previewImage)}
        onOpenChange={(open) => {
          if (!open) setPreviewImage(null)
        }}
        src={previewImage?.src ?? null}
        title={previewImage?.title ?? ''}
      />

      <TaskDetailDialog
        open={Boolean(viewingTask)}
        onOpenChange={(open) => {
          if (!open) setViewingTask(null)
        }}
        task={viewingTask}
        statusColor={
          viewingTask ? getOptionColor('task_status', viewingTask.status) : '#64748b'
        }
        taskTypeColor={
          viewingTask?.task_type
            ? getOptionColor('task_type', viewingTask.task_type)
            : '#64748b'
        }
        projectColor={
          viewingTask?.project_name
            ? getOptionColor('project', viewingTask.project_name)
            : '#64748b'
        }
        onDelete={(t) => setDeleteTasksTarget([t])}
      />

      <ConfirmDialog
        open={Boolean(deleteFilesTarget)}
        onOpenChange={(open) => {
          if (!open) setDeleteFilesTarget(null)
        }}
        title={
          deleteFilesTarget && deleteFilesTarget.length > 1
            ? `Delete ${deleteFilesTarget.length} Files`
            : 'Delete File'
        }
        description={
          deleteFilesTarget && deleteFilesTarget.length > 1
            ? `Are you sure you want to permanently delete ${deleteFilesTarget.length} selected files (${formatStorageBytes(
              deleteFilesTarget.reduce((s, d) => s + d.file_size, 0),
            )}) from storage and database?`
            : `Are you sure you want to permanently delete "${deleteFilesTarget?.[0]?.file_name ?? ''}" from storage and database?`
        }
        loading={deleting}
        onConfirm={() => void handleConfirmDeleteFiles()}
      />

      <ConfirmDialog
        open={Boolean(deleteTasksTarget)}
        onOpenChange={(open) => {
          if (!open) setDeleteTasksTarget(null)
        }}
        title={
          deleteTasksTarget && deleteTasksTarget.length > 1
            ? `Delete ${deleteTasksTarget.length} Task Records`
            : 'Delete Task Record'
        }
        description={
          deleteTasksTarget && deleteTasksTarget.length > 1
            ? `Are you sure you want to permanently delete ${deleteTasksTarget.length} selected task records (${formatStorageBytes(
              deleteTasksTarget.reduce(
                (s, t) =>
                  s + estimateTaskContentBytes(t) + (attachmentBytesByTaskId.get(t.id) ?? 0),
                0,
              ),
            )}) and any attached screenshots?`
            : `Are you sure you want to permanently delete "${deleteTasksTarget?.[0]?.title ?? ''}" and any attached screenshots?`
        }
        loading={deleting}
        onConfirm={() => void handleConfirmDeleteTasks()}
      />
    </div>
  )
}
