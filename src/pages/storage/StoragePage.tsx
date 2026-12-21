import { useCallback, useDeferredValue, useEffect, useMemo, useState } from 'react'
import {
  CheckSquare,
  Database,
  HardDrive,
  RefreshCw,
  Search,
  Square,
  Table2,
  Trash2,
} from 'lucide-react'
import { ConfirmDialog } from '@/components/growth-sheet/ConfirmDialog'
import { ImagePreviewModal } from '@/components/growth-sheet/ImagePreviewModal'
import { TaskDetailDialog } from '@/components/growth-sheet/TaskDetailDialog'
import { StorageFilesList } from '@/components/storage/StorageFilesList'
import { StorageSummaryCards } from '@/components/storage/StorageSummaryCards'
import { StorageTasksList } from '@/components/storage/StorageTasksList'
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
  const feUrls = task.frontend_pr_urls?.length ? task.frontend_pr_urls : [task.frontend_pr_url ?? '']
  const beUrls = task.backend_pr_urls?.length ? task.backend_pr_urls : [task.backend_pr_url ?? '']
  const text = [
    task.title,
    task.ticket_id ?? '',
    task.description ?? '',
    task.comments ?? '',
    task.ticket_url ?? '',
    ...feUrls,
    ...beUrls,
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
  const deferredQuery = useDeferredValue(searchQuery)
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
        if (paths.length === 0) {
          setSignedUrls({})
          return
        }

        try {
          const urls = await getSignedAttachmentUrls(paths)
          if (!cancelled) setSignedUrls(urls)
        } catch {
          // Non-blocking: thumbnails fall back to icon if signed URLs fail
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

    let timer: number | null = null
    const scheduleRefresh = () => {
      if (timer !== null) window.clearTimeout(timer)
      timer = window.setTimeout(() => setRefreshTick((t) => t + 1), 300)
    }

    const channel = supabase.channel(`storage-manager-${user.id}`)
    for (const table of ['task_attachments', 'tasks'] as const) {
      channel.on(
        'postgres_changes',
        { event: '*', schema: 'public', table, filter: `user_id=eq.${user.id}` },
        scheduleRefresh,
      )
    }
    channel.subscribe()

    return () => {
      if (timer !== null) window.clearTimeout(timer)
      void supabase.removeChannel(channel)
    }
  }, [user])

  const handleRefresh = useCallback(() => {
    setLoading(true)
    setRefreshTick((t) => t + 1)
  }, [])

  const filteredAttachments = useMemo(() => {
    if (activeTab !== 'files') return []
    const q = deferredQuery.trim().toLowerCase()
    const list = q
      ? attachments.filter((item) =>
          [item.file_name, item.task_title ?? '', item.project_name ?? '']
            .join(' ')
            .toLowerCase()
            .includes(q),
        )
      : attachments

    return [...list].sort((a, b) => {
      if (fileSortOrder === 'largest') return b.file_size - a.file_size
      if (fileSortOrder === 'smallest') return a.file_size - b.file_size
      if (fileSortOrder === 'oldest') return a.created_at.localeCompare(b.created_at)
      return b.created_at.localeCompare(a.created_at)
    })
  }, [activeTab, attachments, deferredQuery, fileSortOrder])

  const filteredTasks = useMemo(() => {
    if (activeTab !== 'database') return []
    const q = deferredQuery.trim().toLowerCase()
    const list = q
      ? tasks.filter((task) =>
          [task.title, task.ticket_id ?? '', task.project_name ?? '', task.status]
            .join(' ')
            .toLowerCase()
            .includes(q),
        )
      : tasks

    return [...list].sort((a, b) => {
      if (taskSortOrder === 'largest') {
        return estimateTaskContentBytes(b) - estimateTaskContentBytes(a)
      }
      if (taskSortOrder === 'oldest') return a.task_date.localeCompare(b.task_date)
      return b.task_date.localeCompare(a.task_date)
    })
  }, [activeTab, tasks, deferredQuery, taskSortOrder])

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

  const toggleSelectFile = useCallback((id: string) => {
    setSelectedFileIds((prev) => ({ ...prev, [id]: !prev[id] }))
  }, [])

  const toggleSelectTask = useCallback((id: string) => {
    setSelectedTaskIds((prev) => ({ ...prev, [id]: !prev[id] }))
  }, [])

  const toggleSelectAllFiles = useCallback(() => {
    if (allFilesSelected) {
      setSelectedFileIds({})
      return
    }
    const next: Record<string, boolean> = {}
    for (const item of filteredAttachments) next[item.id] = true
    setSelectedFileIds(next)
  }, [allFilesSelected, filteredAttachments])

  const toggleSelectAllTasks = useCallback(() => {
    if (allTasksSelected) {
      setSelectedTaskIds({})
      return
    }
    const next: Record<string, boolean> = {}
    for (const task of filteredTasks) next[task.id] = true
    setSelectedTaskIds(next)
  }, [allTasksSelected, filteredTasks])

  const getProjectColor = useCallback(
    (project: string) => getOptionColor('project', project),
    [getOptionColor],
  )
  const getStatusColor = useCallback(
    (status: string) => getOptionColor('task_status', status),
    [getOptionColor],
  )
  const handlePreview = useCallback((src: string, title: string) => {
    setPreviewImage({ src, title })
  }, [])
  const handleDeleteSingleFile = useCallback((item: AttachmentWithTask) => {
    setDeleteFilesTarget([item])
  }, [])
  const handleDeleteSingleTask = useCallback((task: TaskRecord) => {
    setDeleteTasksTarget([task])
  }, [])

  const handleConfirmDeleteFiles = async () => {
    if (!user || !deleteFilesTarget?.length) return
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
    if (!user || !deleteTasksTarget?.length) return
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

  const usedBytes = useMemo(
    () => usage?.usedBytes ?? attachments.reduce((sum, item) => sum + item.file_size, 0),
    [usage?.usedBytes, attachments],
  )
  const largestFile = useMemo(
    () =>
      attachments.reduce<AttachmentWithTask | null>(
        (max, item) => (!max || item.file_size > max.file_size ? item : max),
        null,
      ),
    [attachments],
  )
  const totalDbRows = useMemo(
    () => dbBreakdown.reduce((sum, row) => sum + row.rowCount, 0),
    [dbBreakdown],
  )
  const avgBytes = attachments.length > 0 ? Math.round(usedBytes / attachments.length) : 0

  return (
    <div className="space-y-3">
      <div className="flex items-start justify-between gap-2 sm:items-center">
        <div className="min-w-0">
          <h1 className="text-lg font-semibold tracking-tight sm:text-2xl">
            Storage &amp; DB Manager
          </h1>
          <p className="text-xs text-muted-foreground sm:text-sm">
            Inspect uploaded files and database records, and clean up space.
          </p>
        </div>

        <Button
          type="button"
          variant="outline"
          size="sm"
          className="h-8 shrink-0 px-2.5 sm:px-3"
          onClick={handleRefresh}
          disabled={loading}
          aria-label="Refresh storage stats"
        >
          <RefreshCw className={cn('h-3.5 w-3.5', loading && 'animate-spin')} />
          <span className="hidden sm:inline">Refresh</span>
        </Button>
      </div>

      {loading ? (
        <>
          <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <Skeleton key={i} className="h-[96px] w-full rounded-xl sm:h-[108px]" />
            ))}
          </div>
          <Skeleton className="h-[360px] w-full rounded-xl" />
        </>
      ) : (
        <>
          <StorageSummaryCards
            usedBytes={usedBytes}
            dbBytes={usage?.dbBytes ?? null}
            fileCount={attachments.length}
            totalDbRows={totalDbRows}
            avgBytes={avgBytes}
            largestFile={largestFile}
          />

          <Card>
            <CardHeader className="pb-3">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="relative inline-grid grid-cols-2 self-start rounded-lg border bg-background p-1">
                  <span
                    aria-hidden="true"
                    className={cn(
                      'pointer-events-none absolute inset-y-1 left-1 w-[calc(50%-0.25rem)] rounded-md bg-primary shadow-xs transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]',
                      activeTab === 'database' ? 'translate-x-full' : 'translate-x-0',
                    )}
                  />
                  <button
                    type="button"
                    onClick={() => setActiveTab('files')}
                    className={cn(
                      'relative z-10 inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors duration-200',
                      activeTab === 'files'
                        ? 'text-primary-foreground'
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
                        ? 'text-primary-foreground'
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
                        <span className="truncate">
                          {TABLE_LABELS[row.tableName] ?? row.tableName}
                        </span>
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

              {activeTab === 'files' ? (
                <StorageFilesList
                  items={filteredAttachments}
                  totalCount={attachments.length}
                  searchQuery={deferredQuery}
                  selectedIds={selectedFileIds}
                  signedUrls={signedUrls}
                  getProjectColor={getProjectColor}
                  onToggleSelect={toggleSelectFile}
                  onPreview={handlePreview}
                  onDelete={handleDeleteSingleFile}
                />
              ) : (
                <StorageTasksList
                  tasks={filteredTasks}
                  totalCount={tasks.length}
                  searchQuery={deferredQuery}
                  selectedIds={selectedTaskIds}
                  attachmentBytesByTaskId={attachmentBytesByTaskId}
                  estimateTaskBytes={estimateTaskContentBytes}
                  getStatusColor={getStatusColor}
                  getProjectColor={getProjectColor}
                  onToggleSelect={toggleSelectTask}
                  onView={setViewingTask}
                  onDelete={handleDeleteSingleTask}
                />
              )}
            </CardContent>
          </Card>
        </>
      )}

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
        onDelete={handleDeleteSingleTask}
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
