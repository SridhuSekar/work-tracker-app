import { memo, useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from 'react'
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
import { AppTooltip } from '@/components/ui/tooltip'
import { CopyLinkButton } from '@/components/common/CopyLinkButton'
import { HighlightText } from '@/components/common/HighlightText'
import { ProjectIcon } from '@/components/common/ProjectIcon'
import { ConfirmDialog } from '@/components/growth-sheet/ConfirmDialog'
import { StatusPill } from '@/components/growth-sheet/StatusPill'
import { TaskDetailDialog } from '@/components/growth-sheet/TaskDetailDialog'
import { TaskFormDialog } from '@/components/growth-sheet/TaskFormDialog'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { DateRangePicker } from '@/components/ui/date-range-picker'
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
import type { AttendanceRecord, DropdownCategory, DropdownOption, TaskRecord } from '@/types/database'
import { cn } from '@/utils/cn'
import { htmlToPlainText } from '@/utils/richText'

const CLEAR_ATTENDANCE_VALUE = '__clear__'
const ALL_STATUS_VALUE = '__all__'
const ALL_LABELS_VALUE = '__all__'
const ALL_TYPES_VALUE = '__all__'
const ALL_PROJECTS_VALUE = '__all__'
const ALL_ATTENDANCE_VALUE = '__all__'
const UNSET_ATTENDANCE_VALUE = '__unset__'

export default function GrowthSheetPage() {
  const { month, year } = useMonthContext()
  const navigate = useNavigate()

  const {
    attendanceOptions,
    taskStatusOptions,
    taskTypeOptions,
    projectOptions,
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
  const deferredSearchQuery = useDeferredValue(searchQuery)
  const [statusFilter, setStatusFilter] = useState(ALL_STATUS_VALUE)
  const [typeFilter, setTypeFilter] = useState(ALL_TYPES_VALUE)
  const [projectFilter, setProjectFilter] = useState(ALL_PROJECTS_VALUE)
  const [labelFilter, setLabelFilter] = useState(ALL_LABELS_VALUE)
  const [attendanceFilter, setAttendanceFilter] = useState(ALL_ATTENDANCE_VALUE)
  const [startDateFilter, setStartDateFilter] = useState('')
  const [endDateFilter, setEndDateFilter] = useState('')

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

  const toggleDayCollapse = useCallback((dateStr: string) => {
    setExpandedDays((prev) => ({ ...prev, [dateStr]: !prev[dateStr] }))
  }, [])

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

  const plainCommentsByTaskId = useMemo(() => {
    const map = new Map<string, string>()
    for (const task of tasks) {
      if (task.comments) {
        map.set(task.id, htmlToPlainText(task.comments))
      }
    }
    return map
  }, [tasks])

  const hasTaskFilters = Boolean(
    deferredSearchQuery.trim() ||
    statusFilter !== ALL_STATUS_VALUE ||
    typeFilter !== ALL_TYPES_VALUE ||
    projectFilter !== ALL_PROJECTS_VALUE ||
    labelFilter !== ALL_LABELS_VALUE,
  )

  const hasActiveFilters = Boolean(
    hasTaskFilters ||
    attendanceFilter !== ALL_ATTENDANCE_VALUE ||
    startDateFilter ||
    endDateFilter,
  )

  const filteredTasksByDate = useMemo(() => {
    const q = deferredSearchQuery.trim().toLowerCase()

    const map = new Map<string, TaskRecord[]>()
    for (const task of tasks) {
      if (startDateFilter && task.task_date < startDateFilter) continue
      if (endDateFilter && task.task_date > endDateFilter) continue
      if (statusFilter !== ALL_STATUS_VALUE && task.status !== statusFilter) continue
      if (typeFilter !== ALL_TYPES_VALUE && task.task_type !== typeFilter) continue
      if (projectFilter !== ALL_PROJECTS_VALUE && task.project_name !== projectFilter) continue
      if (labelFilter !== ALL_LABELS_VALUE && !(task.labels ?? []).includes(labelFilter)) continue
      if (q) {
        const haystack = [
          task.title,
          task.ticket_id ?? '',
          task.task_type ?? '',
          task.project_name ?? '',
          task.description ?? '',
          plainCommentsByTaskId.get(task.id) ?? '',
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
  }, [
    tasks,
    plainCommentsByTaskId,
    deferredSearchQuery,
    statusFilter,
    typeFilter,
    projectFilter,
    labelFilter,
    startDateFilter,
    endDateFilter,
  ])

  const visibleDays = useMemo(() => {
    if (!hasActiveFilters) return daysInMonth
    return daysInMonth.filter((day) => {
      const dateStr = format(day, 'yyyy-MM-dd')
      if (startDateFilter && dateStr < startDateFilter) return false
      if (endDateFilter && dateStr > endDateFilter) return false
      if (attendanceFilter !== ALL_ATTENDANCE_VALUE) {
        const attStatus = attendanceByDate.get(dateStr)?.status ?? ''
        if (attendanceFilter === UNSET_ATTENDANCE_VALUE) {
          if (attStatus) return false
        } else if (attStatus !== attendanceFilter) {
          return false
        }
      }
      if (!hasTaskFilters) return true
      return (filteredTasksByDate.get(dateStr)?.length ?? 0) > 0
    })
  }, [
    daysInMonth,
    hasActiveFilters,
    hasTaskFilters,
    attendanceFilter,
    attendanceByDate,
    startDateFilter,
    endDateFilter,
    filteredTasksByDate,
  ])

  const clearFilters = () => {
    setSearchQuery('')
    setStatusFilter(ALL_STATUS_VALUE)
    setTypeFilter(ALL_TYPES_VALUE)
    setProjectFilter(ALL_PROJECTS_VALUE)
    setLabelFilter(ALL_LABELS_VALUE)
    setAttendanceFilter(ALL_ATTENDANCE_VALUE)
    setStartDateFilter('')
    setEndDateFilter('')
  }

  const openAddTask = useCallback((dateStr: string) => {
    setEditingTask(null)
    setFormDate(dateStr)
    setFormOpen(true)
  }, [])

  const openEditTask = useCallback((task: TaskRecord) => {
    setEditingTask(task)
    setFormDate(task.task_date)
    setFormOpen(true)
  }, [])

  const setDateAttendanceRef = useRef(setDateAttendance)
  const duplicateTaskRef = useRef(duplicateTask)

  useEffect(() => {
    setDateAttendanceRef.current = setDateAttendance
    duplicateTaskRef.current = duplicateTask
  }, [setDateAttendance, duplicateTask])

  const handleSetAttendance = useCallback(
    (dateStr: string, status: string, notes?: string | null) => {
      void setDateAttendanceRef.current(dateStr, status, notes)
    },
    [],
  )

  const handleDuplicateTask = useCallback((task: TaskRecord) => {
    void duplicateTaskRef.current(task)
  }, [])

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
    <div className="space-y-3.5">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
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
        <CardContent className="flex flex-wrap items-center gap-2 p-2.5">
          <div className="relative min-w-[180px] flex-1">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder="Search title, ticket ID, comments..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="h-8 pl-8 text-xs"
            />
          </div>

          <Select value={projectFilter} onValueChange={setProjectFilter}>
            <SelectTrigger className="h-8 w-full text-xs sm:w-[130px]">
              <SelectValue placeholder="Project" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL_PROJECTS_VALUE}>All Projects</SelectItem>
              {projectOptions.map((opt) => (
                <SelectItem key={opt.id} value={opt.label}>
                  <span className="inline-flex min-w-0 max-w-full items-center gap-2">
                    <ProjectIcon color={opt.color} className="h-3.5 w-3.5 shrink-0" />
                    <span className="truncate">{opt.label}</span>
                  </span>
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select value={typeFilter} onValueChange={setTypeFilter}>
            <SelectTrigger className="h-8 w-full text-xs sm:w-[120px]">
              <SelectValue placeholder="Type" />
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
            <SelectTrigger className="h-8 w-full text-xs sm:w-[125px]">
              <SelectValue placeholder="Status" />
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
            <SelectTrigger className="h-8 w-full text-xs sm:w-[115px]">
              <SelectValue placeholder="Label" />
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

          <Select value={attendanceFilter} onValueChange={setAttendanceFilter}>
            <SelectTrigger className="h-8 w-full text-xs sm:w-[135px]">
              <SelectValue placeholder="Attendance" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL_ATTENDANCE_VALUE}>All Attendance</SelectItem>
              <SelectItem value={UNSET_ATTENDANCE_VALUE}>Not Set</SelectItem>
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

          <div className="flex w-full items-center gap-1.5 sm:w-auto">
            <DateRangePicker
              startDate={startDateFilter}
              endDate={endDateFilter}
              defaultMonth={month}
              defaultYear={year}
              onChange={(start, end) => {
                setStartDateFilter(start)
                setEndDateFilter(end)
              }}
              className="w-full sm:w-auto"
            />
            {hasActiveFilters && (
              <AppTooltip content="Clear filters">
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8 shrink-0"
                  onClick={clearFilters}
                  aria-label="Clear filters"
                >
                  <FilterX className="h-3.5 w-3.5" />
                </Button>
              </AppTooltip>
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
        <GrowthSheetDayList
          visibleDays={visibleDays}
          filteredTasksByDate={filteredTasksByDate}
          attendanceByDate={attendanceByDate}
          expandedDays={expandedDays}
          forceExpand={hasTaskFilters}
          searchQuery={deferredSearchQuery}
          plainCommentsByTaskId={plainCommentsByTaskId}
          attendanceOptions={attendanceOptions}
          getOptionColor={getOptionColor}
          todayRowRef={todayRowRef}
          onToggleDayCollapse={toggleDayCollapse}
          onSetAttendance={handleSetAttendance}
          onOpenAddTask={openAddTask}
          onViewTask={setViewingTask}
          onEditTask={openEditTask}
          onDuplicateTask={handleDuplicateTask}
          onDeleteTask={setDeletingTask}
        />
      )}

      <TaskFormDialog
        open={formOpen}
        onOpenChange={setFormOpen}
        initialDate={formDate}
        task={editingTask}
        statusOptions={taskStatusOptions}
        taskTypeOptions={taskTypeOptions}
        projectOptions={projectOptions}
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
        projectColor={
          viewingTask?.project_name
            ? getOptionColor('project', viewingTask.project_name)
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

interface GrowthSheetDayListProps {
  visibleDays: Date[]
  filteredTasksByDate: Map<string, TaskRecord[]>
  attendanceByDate: Map<string, AttendanceRecord>
  expandedDays: Record<string, boolean>
  forceExpand: boolean
  searchQuery: string
  plainCommentsByTaskId: Map<string, string>
  attendanceOptions: DropdownOption[]
  getOptionColor: (category: DropdownCategory, label: string) => string
  todayRowRef: React.RefObject<HTMLDivElement | null>
  onToggleDayCollapse: (dateStr: string) => void
  onSetAttendance: (dateStr: string, status: string, notes?: string | null) => void
  onOpenAddTask: (dateStr: string) => void
  onViewTask: (task: TaskRecord) => void
  onEditTask: (task: TaskRecord) => void
  onDuplicateTask: (task: TaskRecord) => void
  onDeleteTask: (task: TaskRecord) => void
}

const GrowthSheetDayList = memo(function GrowthSheetDayList({
  visibleDays,
  filteredTasksByDate,
  attendanceByDate,
  expandedDays,
  forceExpand,
  searchQuery,
  plainCommentsByTaskId,
  attendanceOptions,
  getOptionColor,
  todayRowRef,
  onToggleDayCollapse,
  onSetAttendance,
  onOpenAddTask,
  onViewTask,
  onEditTask,
  onDuplicateTask,
  onDeleteTask,
}: GrowthSheetDayListProps) {
  const [expandedTasks, setExpandedTasks] = useState<Record<string, boolean>>({})

  const toggleTaskExpand = (taskId: string) => {
    setExpandedTasks((prev) => ({ ...prev, [taskId]: !prev[taskId] }))
  }

  return (
    <div className="space-y-2">
      {visibleDays.map((day) => {
        const dateStr = format(day, 'yyyy-MM-dd')
        const dayTasks = filteredTasksByDate.get(dateStr) ?? []
        const statusCounts = new Map<string, number>()
        for (const t of dayTasks) {
          statusCounts.set(t.status, (statusCounts.get(t.status) ?? 0) + 1)
        }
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
        const isCollapsed = forceExpand ? false : !expandedDays[dateStr]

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
            <div
              role="button"
              tabIndex={0}
              onClick={() => onToggleDayCollapse(dateStr)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault()
                  onToggleDayCollapse(dateStr)
                }
              }}
              aria-expanded={!isCollapsed}
              className={cn(
                'flex cursor-pointer select-none flex-wrap items-center justify-between gap-2.5 px-3.5 py-2 transition-colors hover:bg-black/[0.03] dark:hover:bg-white/[0.04]',
                isCollapsed || dayTasks.length === 0 ? 'rounded-xl' : 'rounded-t-xl',
              )}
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

                <div onClick={(e) => e.stopPropagation()}>
                  <Select
                    value={attendance?.status ?? ''}
                    onValueChange={(val) =>
                      onSetAttendance(dateStr, val === CLEAR_ATTENDANCE_VALUE ? '' : val)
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

                {attendance && attendance.status.toLowerCase().includes('leave') && (
                  <div onClick={(e) => e.stopPropagation()}>
                    <Select
                      value={attendance.notes || 'Full Day'}
                      onValueChange={(val) =>
                        onSetAttendance(
                          dateStr,
                          attendance.status,
                          val === 'Full Day' ? null : val,
                        )
                      }
                    >
                      <SelectTrigger className="h-7 w-[112px] px-2.5 text-xs">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="Full Day">Full Day</SelectItem>
                        <SelectItem value="1st Half">1st Half</SelectItem>
                        <SelectItem value="2nd Half">2nd Half</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                )}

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
                {dayTasks.length > 0 && (
                  <div className="hidden items-center gap-1.5 md:flex">
                    {Array.from(statusCounts.entries()).map(([statusLabel, count]) => {
                      const color = getOptionColor('task_status', statusLabel)
                      return (
                        <span
                          key={statusLabel}
                          className="inline-flex items-center gap-1.5 rounded-full border bg-background/60 px-2 py-0.5 text-[11px] font-medium text-muted-foreground"
                        >
                          <span
                            className="h-1.5 w-1.5 shrink-0 rounded-full"
                            style={{ backgroundColor: color }}
                          />
                          <span>
                            {count} {statusLabel}
                          </span>
                        </span>
                      )
                    })}
                  </div>
                )}
                <span className="rounded-full bg-muted/60 px-2 py-0.5 text-[11px] font-medium text-muted-foreground">
                  {dayTasks.length} {dayTasks.length === 1 ? 'task' : 'tasks'}
                </span>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="h-7 px-2 text-xs"
                  onClick={(e) => {
                    e.stopPropagation()
                    onOpenAddTask(dateStr)
                  }}
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Add</span>
                </Button>
              </div>
            </div>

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
                      const hasDetails = Boolean(
                        task.comments ||
                          task.ticket_url ||
                          task.frontend_pr_url ||
                          task.backend_pr_url,
                      )
                      const isTaskExpanded = Boolean(expandedTasks[task.id])

                      return (
                        <div
                          key={task.id}
                          className={cn(
                            'flex flex-col gap-2 px-3.5 py-2 hover:bg-muted/30 sm:flex-row sm:justify-between',
                            isTaskExpanded ? 'sm:items-start' : 'sm:items-center',
                          )}
                        >
                          <div className="min-w-0 flex-1">
                            <div className="flex min-w-0 items-center gap-2">
                              {hasDetails ? (
                                <AppTooltip
                                  content={isTaskExpanded ? 'Collapse details' : 'Expand details'}
                                >
                                  <button
                                    type="button"
                                    onClick={() => toggleTaskExpand(task.id)}
                                    aria-expanded={isTaskExpanded}
                                    aria-label={
                                      isTaskExpanded ? 'Collapse task details' : 'Expand task details'
                                    }
                                    className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
                                  >
                                    <ChevronDown
                                      className={cn(
                                        'h-3.5 w-3.5 transition-transform duration-200',
                                        !isTaskExpanded && '-rotate-90',
                                      )}
                                    />
                                  </button>
                                </AppTooltip>
                              ) : (
                                <span className="w-5 shrink-0" aria-hidden="true" />
                              )}
                              {task.project_name && (
                                <AppTooltip content={task.project_name}>
                                  <span className="inline-flex max-w-[140px] shrink-0 items-center gap-1.5 rounded-md border bg-background/70 px-2 py-0.5 text-xs font-medium text-foreground">
                                    <ProjectIcon
                                      color={getOptionColor('project', task.project_name)}
                                      className="h-3.5 w-3.5 shrink-0"
                                    />
                                    <span className="truncate">{task.project_name}</span>
                                  </span>
                                </AppTooltip>
                              )}
                              {task.task_type && (
                                <span className="shrink-0">
                                  <StatusPill
                                    label={task.task_type}
                                    color={getOptionColor('task_type', task.task_type)}
                                  />
                                </span>
                              )}
                              <AppTooltip
                                content={task.title}
                                contentClassName="max-w-[70vw] whitespace-normal break-words"
                              >
                                <button
                                  type="button"
                                  onClick={() => onViewTask(task)}
                                  className="min-w-0 flex-1 truncate text-left text-[14px] font-medium hover:text-primary hover:underline"
                                >
                                  <HighlightText text={task.title} query={searchQuery} />
                                </button>
                              </AppTooltip>
                            </div>

                            {hasDetails && (
                              <div
                                className={cn(
                                  'grid transition-[grid-template-rows,opacity] duration-200 ease-in-out',
                                  isTaskExpanded
                                    ? 'grid-rows-[1fr] opacity-100'
                                    : 'grid-rows-[0fr] opacity-0',
                                )}
                              >
                                <div className="overflow-hidden">
                                  <div className="space-y-1.5 pt-1.5 pl-7">
                                    {task.comments && (
                                      <p className="line-clamp-2 text-[13px] leading-relaxed text-muted-foreground">
                                        <HighlightText
                                          text={plainCommentsByTaskId.get(task.id) ?? ''}
                                          query={searchQuery}
                                        />
                                      </p>
                                    )}

                                    {(task.ticket_url ||
                                      task.frontend_pr_url ||
                                      task.backend_pr_url) && (
                                      <div className="flex flex-wrap items-center gap-3">
                                        {task.ticket_url && (
                                          <span className="inline-flex items-center gap-1">
                                            <a
                                              href={task.ticket_url}
                                              target="_blank"
                                              rel="noopener noreferrer"
                                              className="inline-flex items-center gap-1 text-[13px] text-primary hover:underline"
                                            >
                                              <ExternalLink className="h-3.5 w-3.5 shrink-0" />
                                              <span>Ticket Link</span>
                                            </a>
                                            <CopyLinkButton
                                              url={task.ticket_url}
                                              label="Ticket link"
                                            />
                                          </span>
                                        )}
                                        {task.frontend_pr_url && (
                                          <span className="inline-flex items-center gap-1">
                                            <a
                                              href={task.frontend_pr_url}
                                              target="_blank"
                                              rel="noopener noreferrer"
                                              className="inline-flex items-center gap-1 text-[13px] text-blue-600 hover:underline dark:text-blue-400"
                                            >
                                              <GitPullRequest className="h-3.5 w-3.5 shrink-0" />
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
                                              className="inline-flex items-center gap-1 text-[13px] text-emerald-600 hover:underline dark:text-emerald-400"
                                            >
                                              <GitPullRequest className="h-3.5 w-3.5 shrink-0" />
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
                                </div>
                              </div>
                            )}
                          </div>

                          <div className="flex shrink-0 flex-wrap items-center justify-end gap-2 self-end sm:self-center">
                            <div className="flex items-center gap-1.5">
                              {(task.labels ?? []).map((label) => (
                                <Badge
                                  key={label}
                                  variant="outline"
                                  className={cn(
                                    'shrink-0 text-[10px]',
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
                            <span className="hidden h-4 w-px bg-border sm:block" aria-hidden="true" />
                            <div className="flex items-center gap-0.5">
                              <AppTooltip content="View details">
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="icon"
                                  className="h-7 w-7"
                                  onClick={() => onViewTask(task)}
                                  aria-label="View task details"
                                >
                                  <Eye className="h-3.5 w-3.5" />
                                </Button>
                              </AppTooltip>
                              <AppTooltip content="Edit task">
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="icon"
                                  className="h-7 w-7"
                                  onClick={() => onEditTask(task)}
                                  aria-label="Edit task"
                                >
                                  <Pencil className="h-3.5 w-3.5" />
                                </Button>
                              </AppTooltip>
                              <AppTooltip content="Duplicate task">
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="icon"
                                  className="h-7 w-7"
                                  onClick={() => onDuplicateTask(task)}
                                  aria-label="Duplicate task"
                                >
                                  <Copy className="h-3.5 w-3.5" />
                                </Button>
                              </AppTooltip>
                              <AppTooltip content="Delete task">
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="icon"
                                  className="h-7 w-7 text-destructive hover:text-destructive"
                                  onClick={() => onDeleteTask(task)}
                                  aria-label="Delete task"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </Button>
                              </AppTooltip>
                            </div>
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
  )
})
