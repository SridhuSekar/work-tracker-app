import { useEffect, useMemo, useRef, useState } from 'react'
import {
  eachDayOfInterval,
  endOfMonth,
  format,
  isToday,
  isWeekend,
  startOfMonth,
} from 'date-fns'
import {
  AlertCircle,
  ChevronDown,
  ChevronRight,
  Copy,
  ExternalLink,
  Eye,
  FilterX,
  GitPullRequest,
  Pencil,
  Plus,
  Search,
  Settings2,
  Trash2,
} from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { CopyLinkButton } from '@/components/common/CopyLinkButton'
import { ConfirmDialog } from '@/components/growth-sheet/ConfirmDialog'
import { StatusPill } from '@/components/growth-sheet/StatusPill'
import { TaskDetailDialog } from '@/components/growth-sheet/TaskDetailDialog'
import { TaskFormDialog } from '@/components/growth-sheet/TaskFormDialog'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { useMonthContext } from '@/contexts/MonthContext'
import { useDropdownOptions } from '@/hooks/useDropdownOptions'
import { useGrowthSheet } from '@/hooks/useGrowthSheet'
import { TASK_LABEL_OPTIONS, type TaskInput } from '@/services/tasks/tasksService'
import type { TaskRecord } from '@/types/database'
import { cn } from '@/utils/cn'
import { htmlToPlainText } from '@/utils/richText'

const CLEAR_ATTENDANCE_VALUE = '__clear__'
const ALL_STATUS_VALUE = '__all__'
const ALL_LABELS_VALUE = '__all__'
const ALL_TYPES_VALUE = '__all__'

export default function GrowthSheetPage() {
  const { month, year } = useMonthContext()
  const navigate = useNavigate()

  const {
    attendanceOptions,
    taskStatusOptions,
    taskTypeOptions,
    getOptionColor,
    loading: optionsLoading,
  } = useDropdownOptions()

  const {
    attendanceByDate,
    tasks,
    loading: sheetLoading,
    error,
    reload,
    setDateAttendance,
    addTask,
    editTask,
    removeTask,
    duplicateTask,
  } = useGrowthSheet(month, year)

  const [searchQuery, setSearchQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState(ALL_STATUS_VALUE)
  const [typeFilter, setTypeFilter] = useState(ALL_TYPES_VALUE)
  const [labelFilter, setLabelFilter] = useState(ALL_LABELS_VALUE)
  const [dateFilter, setDateFilter] = useState('')
  const [ticketFilter, setTicketFilter] = useState('')

  const [formOpen, setFormOpen] = useState(false)
  const [formDate, setFormDate] = useState(() => format(new Date(), 'yyyy-MM-dd'))
  const [editingTask, setEditingTask] = useState<TaskRecord | null>(null)

  const [viewingTask, setViewingTask] = useState<TaskRecord | null>(null)
  const [deletingTask, setDeletingTask] = useState<TaskRecord | null>(null)
  const [deleting, setDeleting] = useState(false)
  const [expandedDays, setExpandedDays] = useState<Record<string, boolean>>(() => ({
    [format(new Date(), 'yyyy-MM-dd')]: true,
  }))

  const daysInMonth = useMemo(() => {
    const base = new Date(year, month, 1)
    return eachDayOfInterval({ start: startOfMonth(base), end: endOfMonth(base) })
  }, [month, year])

  const toggleDayCollapse = (dateStr: string) => {
    setExpandedDays((prev) => ({ ...prev, [dateStr]: !prev[dateStr] }))
  }

  const allVisibleExpanded = useMemo(() => {
    if (daysInMonth.length === 0) return false
    return daysInMonth.every((day) => Boolean(expandedDays[format(day, 'yyyy-MM-dd')]))
  }, [daysInMonth, expandedDays])

  const toggleAllDays = () => {
    if (allVisibleExpanded) {
      setExpandedDays({})
      return
    }
    const next: Record<string, boolean> = {}
    for (const day of daysInMonth) {
      next[format(day, 'yyyy-MM-dd')] = true
    }
    setExpandedDays(next)
  }

  const hasActiveFilters = Boolean(
    searchQuery.trim() ||
    statusFilter !== ALL_STATUS_VALUE ||
    typeFilter !== ALL_TYPES_VALUE ||
    labelFilter !== ALL_LABELS_VALUE ||
    dateFilter ||
    ticketFilter.trim(),
  )

  const filteredTasksByDate = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    const tq = ticketFilter.trim().toLowerCase()

    const map = new Map<string, TaskRecord[]>()
    for (const task of tasks) {
      if (dateFilter && task.task_date !== dateFilter) continue
      if (statusFilter !== ALL_STATUS_VALUE && task.status !== statusFilter) continue
      if (typeFilter !== ALL_TYPES_VALUE && task.task_type !== typeFilter) continue
      if (labelFilter !== ALL_LABELS_VALUE && !(task.labels ?? []).includes(labelFilter)) continue
      if (tq && !(task.ticket_id ?? '').toLowerCase().includes(tq)) continue
      if (q) {
        const haystack = [
          task.title,
          task.ticket_id ?? '',
          task.task_type ?? '',
          task.description ?? '',
          task.comments ?? '',
          ...(task.labels ?? []),
        ]
          .join(' ')
          .toLowerCase()
        if (!haystack.includes(q)) continue
      }

      const list = map.get(task.task_date) ?? []
      list.push(task)
      map.set(task.task_date, list)
    }
    return map
  }, [tasks, searchQuery, statusFilter, typeFilter, labelFilter, dateFilter, ticketFilter])

  const visibleDays = useMemo(() => {
    if (!hasActiveFilters) return daysInMonth
    return daysInMonth.filter((day) => {
      const dateStr = format(day, 'yyyy-MM-dd')
      if (dateFilter && dateStr !== dateFilter) return false
      return (filteredTasksByDate.get(dateStr)?.length ?? 0) > 0
    })
  }, [daysInMonth, hasActiveFilters, dateFilter, filteredTasksByDate])

  const clearFilters = () => {
    setSearchQuery('')
    setStatusFilter(ALL_STATUS_VALUE)
    setTypeFilter(ALL_TYPES_VALUE)
    setLabelFilter(ALL_LABELS_VALUE)
    setDateFilter('')
    setTicketFilter('')
  }

  const openAddTask = (dateStr: string) => {
    setEditingTask(null)
    setFormDate(dateStr)
    setFormOpen(true)
  }

  const openEditTask = (task: TaskRecord) => {
    setEditingTask(task)
    setFormDate(task.task_date)
    setFormOpen(true)
  }

  const handleFormSubmit = async (input: TaskInput, files: File[]) => {
    if (editingTask) {
      await editTask(editingTask.id, input, files)
    } else {
      await addTask(input, files)
    }
  }

  const handleConfirmDelete = async () => {
    if (!deletingTask) return
    setDeleting(true)
    try {
      await removeTask(deletingTask.id)
      setDeletingTask(null)
    } finally {
      setDeleting(false)
    }
  }

  const loading = sheetLoading || optionsLoading
  const todayRowRef = useRef<HTMLDivElement>(null)
  const hasScrolledToTodayRef = useRef(false)

  useEffect(() => {
    hasScrolledToTodayRef.current = false
  }, [month, year])

  useEffect(() => {
    if (loading || hasScrolledToTodayRef.current) return
    if (todayRowRef.current) {
      hasScrolledToTodayRef.current = true
      todayRowRef.current.scrollIntoView({ behavior: 'smooth', block: 'center' })
    }
  }, [loading, month, year])

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Growth Sheet</h1>
          <p className="text-sm text-muted-foreground">
            {format(new Date(year, month, 1), 'MMMM yyyy')} — Daily attendance, action items, and
            ticket logs.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={toggleAllDays}
          >
            {allVisibleExpanded ? (
              <ChevronRight className="h-4 w-4" />
            ) : (
              <ChevronDown className="h-4 w-4" />
            )}
            <span>{allVisibleExpanded ? 'Collapse All' : 'Expand All'}</span>
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => navigate('/settings')}
          >
            <Settings2 className="h-4 w-4" />
            <span>Edit Dropdowns</span>
          </Button>
          <Button
            type="button"
            size="sm"
            onClick={() => openAddTask(format(new Date(year, month, 1), 'yyyy-MM-dd'))}
          >
            <Plus className="h-4 w-4" />
            <span>Add Task</span>
          </Button>
        </div>
      </div>

      {/* Filters Toolbar */}
      <Card>
        <CardContent className="grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-7">
          <div className="relative lg:col-span-2">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder="Search tasks, comments, descriptions..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-9"
            />
          </div>

          <Select value={typeFilter} onValueChange={setTypeFilter}>
            <SelectTrigger>
              <SelectValue placeholder="Filter by type" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL_TYPES_VALUE}>All Types</SelectItem>
              {taskTypeOptions.map((opt) => (
                <SelectItem key={opt.id} value={opt.label}>
                  <span className="inline-flex items-center gap-2">
                    <span
                      className="h-2 w-2 rounded-full"
                      style={{ backgroundColor: opt.color }}
                    />
                    {opt.label}
                  </span>
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger>
              <SelectValue placeholder="Filter by status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL_STATUS_VALUE}>All Statuses</SelectItem>
              {taskStatusOptions.map((opt) => (
                <SelectItem key={opt.id} value={opt.label}>
                  <span className="inline-flex items-center gap-2">
                    <span
                      className="h-2 w-2 rounded-full"
                      style={{ backgroundColor: opt.color }}
                    />
                    {opt.label}
                  </span>
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select value={labelFilter} onValueChange={setLabelFilter}>
            <SelectTrigger>
              <SelectValue placeholder="Filter by label" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL_LABELS_VALUE}>All Labels</SelectItem>
              {TASK_LABEL_OPTIONS.map((label) => (
                <SelectItem key={label} value={label}>
                  {label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Input
            placeholder="Filter Ticket ID (e.g. EQ-2639)"
            value={ticketFilter}
            onChange={(e) => setTicketFilter(e.target.value)}
          />

          <div className="flex items-center gap-2">
            <Input
              type="date"
              value={dateFilter}
              onChange={(e) => setDateFilter(e.target.value)}
              aria-label="Filter by date"
            />
            {hasActiveFilters && (
              <Button
                type="button"
                variant="ghost"
                size="icon"
                onClick={clearFilters}
                title="Clear filters"
                aria-label="Clear filters"
              >
                <FilterX className="h-4 w-4" />
              </Button>
            )}
          </div>
        </CardContent>
      </Card>

      {error && (
        <div className="flex items-center justify-between rounded-lg border border-destructive/40 bg-destructive/10 p-4 text-sm text-destructive">
          <div className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
          <Button type="button" variant="outline" size="sm" onClick={() => void reload()}>
            Retry
          </Button>
        </div>
      )}

      {loading ? (
        <div className="space-y-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-20 w-full rounded-xl" />
          ))}
        </div>
      ) : visibleDays.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-12 text-center">
            <p className="text-sm font-medium">No matching tasks found</p>
            <p className="mt-1 text-xs text-muted-foreground">
              Try adjusting your search or filter criteria.
            </p>
            {hasActiveFilters && (
              <Button type="button" variant="outline" size="sm" className="mt-4" onClick={clearFilters}>
                Clear Filters
              </Button>
            )}
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-2.5">
          {visibleDays.map((day) => {
            const dateStr = format(day, 'yyyy-MM-dd')
            const dayTasks = filteredTasksByDate.get(dateStr) ?? []
            const attendance = attendanceByDate.get(dateStr)
            const weekend = isWeekend(day)
            const isWeekendDefault = weekend && !attendance
            const weekendOptionColor = getOptionColor('attendance', 'Weekend')
            const highlightColor = attendance
              ? attendance.status.toLowerCase() !== 'worked'
                ? getOptionColor('attendance', attendance.status)
                : null
              : isWeekendDefault
                ? weekendOptionColor
                : null
            const today = isToday(day)
            const isCollapsed = !expandedDays[dateStr]

            return (
              <div
                key={dateStr}
                ref={today ? todayRowRef : undefined}
                style={
                  highlightColor
                    ? {
                        backgroundColor: `${highlightColor}18`,
                        borderColor: `${highlightColor}45`,
                        borderLeftColor: highlightColor,
                        borderLeftWidth: '4px',
                      }
                    : undefined
                }
                className={cn(
                  'rounded-xl border bg-card transition-colors',
                  today && 'ring-1 ring-primary/50',
                )}
              >
                {/* Date Header Row */}
                <div
                  role="button"
                  tabIndex={0}
                  onClick={() => toggleDayCollapse(dateStr)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault()
                      toggleDayCollapse(dateStr)
                    }
                  }}
                  aria-expanded={!isCollapsed}
                  className="flex cursor-pointer select-none flex-wrap items-center justify-between gap-3 rounded-xl px-4 py-2.5 transition-colors hover:bg-black/[0.03] dark:hover:bg-white/[0.04]"
                >
                  <div className="flex flex-wrap items-center gap-3">
                    <div className="inline-flex min-w-[118px] items-center gap-1.5">
                      <ChevronDown
                        className={cn(
                          'h-4 w-4 shrink-0 text-muted-foreground transition-transform duration-200',
                          isCollapsed && '-rotate-90',
                        )}
                      />
                      <span className="text-sm font-semibold">{format(day, 'MMM - dd')}</span>
                      <span className="text-xs text-muted-foreground">{format(day, 'EEE')}</span>
                    </div>

                    {/* Attendance Selector */}
                    <div onClick={(e) => e.stopPropagation()}>
                      <Select
                        value={attendance?.status ?? ''}
                        onValueChange={(val) =>
                          void setDateAttendance(
                            dateStr,
                            val === CLEAR_ATTENDANCE_VALUE ? '' : val,
                          )
                        }
                      >
                        <SelectTrigger className="h-7 w-[155px] gap-2 px-2.5 text-xs">
                          {attendance ? (
                            <span className="inline-flex items-center gap-1.5 truncate">
                              <span
                                className="h-2 w-2 shrink-0 rounded-full"
                                style={{
                                  backgroundColor: getOptionColor('attendance', attendance.status),
                                }}
                              />
                              <span className="truncate font-medium">{attendance.status}</span>
                            </span>
                          ) : (
                            <span className="text-muted-foreground">Set Attendance</span>
                          )}
                        </SelectTrigger>
                        <SelectContent>
                          {attendance && (
                            <SelectItem value={CLEAR_ATTENDANCE_VALUE}>
                              <span className="text-muted-foreground">Clear Attendance</span>
                            </SelectItem>
                          )}
                          {attendanceOptions.map((opt) => (
                            <SelectItem key={opt.id} value={opt.label}>
                              <span className="inline-flex items-center gap-2">
                                <span
                                  className="h-2 w-2 rounded-full"
                                  style={{ backgroundColor: opt.color }}
                                />
                                {opt.label}
                              </span>
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>

                    {today && (
                      <Badge variant="default" className="text-[10px]">
                        Today
                      </Badge>
                    )}

                    {weekend && !attendance && (
                      <Badge
                        variant="outline"
                        style={{
                          backgroundColor: `${weekendOptionColor}22`,
                          borderColor: `${weekendOptionColor}60`,
                          color: weekendOptionColor,
                        }}
                        className="text-[11px] font-medium"
                      >
                        Weekend
                      </Badge>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    <span className="text-xs text-muted-foreground">
                      {dayTasks.length} {dayTasks.length === 1 ? 'task' : 'tasks'}
                    </span>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="h-7 px-2 text-xs"
                      onClick={(e) => {
                        e.stopPropagation()
                        openAddTask(dateStr)
                      }}
                    >
                      <Plus className="h-3.5 w-3.5" />
                      <span>Add</span>
                    </Button>
                  </div>
                </div>

                {/* Tasks List for this Date */}
                {dayTasks.length > 0 && (
                  <div
                    className={cn(
                      'grid transition-[grid-template-rows,opacity] duration-200 ease-in-out',
                      isCollapsed ? 'grid-rows-[0fr] opacity-0' : 'grid-rows-[1fr] opacity-100',
                    )}
                  >
                    <div className="overflow-hidden">
                      <div className="divide-y border-t">
                        {dayTasks.map((task) => {
                          const statusColor = getOptionColor('task_status', task.status)
                          return (
                            <div
                              key={task.id}
                              className="flex flex-col gap-2 px-4 py-3 hover:bg-muted/30 sm:flex-row sm:items-start sm:justify-between"
                            >
                              <div className="min-w-0 flex-1 space-y-1">
                                <div className="flex flex-wrap items-center gap-2">
                                  {task.ticket_id && (
                                    <span className="rounded bg-muted px-1.5 py-0.5 font-mono text-[11px] font-medium">
                                      {task.ticket_id}
                                    </span>
                                  )}
                                  {task.task_type && (
                                    <StatusPill
                                      label={task.task_type}
                                      color={getOptionColor('task_type', task.task_type)}
                                    />
                                  )}
                                  <button
                                    type="button"
                                    onClick={() => setViewingTask(task)}
                                    className="text-left text-sm font-medium hover:text-primary hover:underline"
                                  >
                                    {task.title}
                                  </button>
                                  {(task.labels ?? []).map((label) => (
                                    <Badge
                                      key={label}
                                      variant="outline"
                                      className={cn(
                                        'text-[10px]',
                                        label === 'Frontend'
                                          ? 'border-blue-500/40 bg-blue-500/10 text-blue-700 dark:text-blue-300'
                                          : 'border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300',
                                      )}
                                    >
                                      {label}
                                    </Badge>
                                  ))}
                                  <StatusPill label={task.status} color={statusColor} />
                                </div>

                                {task.comments && (
                                  <p className="line-clamp-2 text-xs text-muted-foreground">
                                    {htmlToPlainText(task.comments)}
                                  </p>
                                )}

                                {(task.ticket_url || task.frontend_pr_url || task.backend_pr_url) && (
                                  <div className="flex flex-wrap items-center gap-3">
                                    {task.ticket_url && (
                                      <span className="inline-flex items-center gap-1">
                                        <a
                                          href={task.ticket_url}
                                          target="_blank"
                                          rel="noopener noreferrer"
                                          className="inline-flex items-center gap-1 text-xs text-primary hover:underline"
                                        >
                                          <ExternalLink className="h-3 w-3 shrink-0" />
                                          <span>Ticket Link</span>
                                        </a>
                                        <CopyLinkButton url={task.ticket_url} label="Ticket link" />
                                      </span>
                                    )}
                                    {task.frontend_pr_url && (
                                      <span className="inline-flex items-center gap-1">
                                        <a
                                          href={task.frontend_pr_url}
                                          target="_blank"
                                          rel="noopener noreferrer"
                                          className="inline-flex items-center gap-1 text-xs text-blue-600 hover:underline dark:text-blue-400"
                                        >
                                          <GitPullRequest className="h-3 w-3 shrink-0" />
                                          <span>Frontend PR</span>
                                        </a>
                                        <CopyLinkButton
                                          url={task.frontend_pr_url}
                                          label="Frontend PR link"
                                        />
                                      </span>
                                    )}
                                    {task.backend_pr_url && (
                                      <span className="inline-flex items-center gap-1">
                                        <a
                                          href={task.backend_pr_url}
                                          target="_blank"
                                          rel="noopener noreferrer"
                                          className="inline-flex items-center gap-1 text-xs text-emerald-600 hover:underline dark:text-emerald-400"
                                        >
                                          <GitPullRequest className="h-3 w-3 shrink-0" />
                                          <span>Backend PR</span>
                                        </a>
                                        <CopyLinkButton
                                          url={task.backend_pr_url}
                                          label="Backend PR link"
                                        />
                                      </span>
                                    )}
                                  </div>
                                )}
                              </div>

                              <div className="flex shrink-0 items-center gap-1 self-end sm:self-center">
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="icon"
                                  className="h-8 w-8"
                                  onClick={() => setViewingTask(task)}
                                  title="View details"
                                  aria-label="View task details"
                                >
                                  <Eye className="h-3.5 w-3.5" />
                                </Button>
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="icon"
                                  className="h-8 w-8"
                                  onClick={() => openEditTask(task)}
                                  title="Edit task"
                                  aria-label="Edit task"
                                >
                                  <Pencil className="h-3.5 w-3.5" />
                                </Button>
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="icon"
                                  className="h-8 w-8"
                                  onClick={() => void duplicateTask(task)}
                                  title="Duplicate task"
                                  aria-label="Duplicate task"
                                >
                                  <Copy className="h-3.5 w-3.5" />
                                </Button>
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="icon"
                                  className="h-8 w-8 text-destructive hover:text-destructive"
                                  onClick={() => setDeletingTask(task)}
                                  title="Delete task"
                                  aria-label="Delete task"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </Button>
                              </div>
                            </div>
                          )
                        })}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )
          })}
        </div>
      )}

      <TaskFormDialog
        open={formOpen}
        onOpenChange={setFormOpen}
        initialDate={formDate}
        task={editingTask}
        statusOptions={taskStatusOptions}
        taskTypeOptions={taskTypeOptions}
        onSubmit={handleFormSubmit}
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
        onEdit={openEditTask}
        onDuplicate={(t) => void duplicateTask(t)}
        onDelete={setDeletingTask}
      />

      <ConfirmDialog
        open={Boolean(deletingTask)}
        onOpenChange={(open) => {
          if (!open) setDeletingTask(null)
        }}
        title="Delete Task"
        description={`Are you sure you want to delete "${deletingTask?.title ?? ''}"? This action cannot be undone.`}
        loading={deleting}
        onConfirm={() => void handleConfirmDelete()}
      />
    </div>
  )
}
