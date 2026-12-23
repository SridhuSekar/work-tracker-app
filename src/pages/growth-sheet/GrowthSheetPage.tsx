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
  Check,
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
  SlidersHorizontal,
  StickyNote,
  Trash2,
} from 'lucide-react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { AppTooltip } from '@/components/ui/tooltip'
import { CopyLinkButton } from '@/components/common/CopyLinkButton'
import { HighlightText } from '@/components/common/HighlightText'
import { ProjectIcon } from '@/components/common/ProjectIcon'
import { ConfirmDialog } from '@/components/growth-sheet/ConfirmDialog'
import { MonthlyNotesDialog } from '@/components/growth-sheet/MonthlyNotesDialog'
import { StatusPill } from '@/components/growth-sheet/StatusPill'
import { TaskDetailDialog } from '@/components/growth-sheet/TaskDetailDialog'
import { TaskFormDialog } from '@/components/growth-sheet/TaskFormDialog'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { DateRangePicker } from '@/components/ui/date-range-picker'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { useAuth } from '@/contexts/AuthContext'
import { useMonthContext } from '@/contexts/MonthContext'
import { useToast } from '@/contexts/ToastContext'
import { useDropdownOptions } from '@/hooks/useDropdownOptions'
import { useGrowthSheet } from '@/hooks/useGrowthSheet'
import { TASK_LABEL_OPTIONS, type TaskInput } from '@/services/tasks/tasksService'
import type {
  AttendanceRecord,
  DropdownCategory,
  DropdownOption,
  MonthlyNote,
  TaskRecord,
} from '@/types/database'
import { cn } from '@/utils/cn'
import { getTaskPrUrls } from '@/utils/prUrls'
import { htmlToPlainText } from '@/utils/richText'

const CLEAR_ATTENDANCE_VALUE = '__clear__'
const ALL_STATUS_VALUE = '__all__'
const ALL_LABELS_VALUE = '__all__'
const ALL_TYPES_VALUE = '__all__'
const ALL_PROJECTS_VALUE = '__all__'
const ALL_ATTENDANCE_VALUE = '__all__'
const UNSET_ATTENDANCE_VALUE = '__unset__'

export default function GrowthSheetPage() {
  const { month, year, setMonthYear } = useMonthContext()
  const { profile, updatePreferences } = useAuth()
  const { showToast } = useToast()
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()

  const {
    attendanceOptions,
    taskStatusOptions,
    taskTypeOptions,
    projectOptions,
    getOptionColor,
    loading: optionsLoading,
  } = useDropdownOptions()

  const [searchQuery, setSearchQuery] = useState('')
  const deferredSearchQuery = useDeferredValue(searchQuery)
  const [statusFilter, setStatusFilter] = useState(ALL_STATUS_VALUE)
  const [typeFilter, setTypeFilter] = useState(ALL_TYPES_VALUE)
  const [projectFilter, setProjectFilter] = useState(ALL_PROJECTS_VALUE)
  const [labelFilter, setLabelFilter] = useState(ALL_LABELS_VALUE)
  const [attendanceFilter, setAttendanceFilter] = useState(ALL_ATTENDANCE_VALUE)
  const [startDateFilter, setStartDateFilter] = useState('')
  const [endDateFilter, setEndDateFilter] = useState('')
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false)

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
  } = useGrowthSheet(
    month,
    year,
    startDateFilter || undefined,
    endDateFilter || undefined,
  )

  const [formOpen, setFormOpen] = useState(() => searchParams.get('action') === 'add-task')
  const [formDate, setFormDate] = useState(() => format(new Date(), 'yyyy-MM-dd'))
  const [editingTask, setEditingTask] = useState<TaskRecord | null>(null)

  useEffect(() => {
    if (searchParams.get('action') !== 'add-task') return
    const now = new Date()
    if (now.getMonth() !== month || now.getFullYear() !== year) {
      setMonthYear(now.getMonth(), now.getFullYear())
    }
    setSearchParams({}, { replace: true })
  }, [month, searchParams, setMonthYear, setSearchParams, year])

  const [viewingTask, setViewingTask] = useState<TaskRecord | null>(null)
  const [deletingTask, setDeletingTask] = useState<TaskRecord | null>(null)
  const [deleting, setDeleting] = useState(false)
  const [notesOpen, setNotesOpen] = useState(false)
  const [expandedDays, setExpandedDays] = useState<Record<string, boolean>>(() => ({
    [format(new Date(), 'yyyy-MM-dd')]: true,
  }))

  const activeMonthDate = useMemo(() => new Date(year, month, 1), [year, month])
  const activeMonthKey = useMemo(() => format(activeMonthDate, 'yyyy-MM'), [activeMonthDate])
  const activeMonthLabel = useMemo(() => format(activeMonthDate, 'MMMM yyyy'), [activeMonthDate])
  const monthNotes = useMemo(
    () => profile?.preferences?.monthly_notes?.[activeMonthKey] ?? [],
    [profile?.preferences?.monthly_notes, activeMonthKey],
  )

  const handleSaveMonthNote = useCallback(
    async ({ id, ticketId, content }: { id?: string; ticketId: string; content: string }) => {
      const nowIso = new Date().toISOString()
      const existingMap = { ...(profile?.preferences?.monthly_notes ?? {}) }
      const currentList = existingMap[activeMonthKey] ?? []

      const nextList: MonthlyNote[] = id
        ? currentList.map((item) =>
          item.id === id
            ? { ...item, ticket_id: ticketId || null, content, updated_at: nowIso }
            : item,
        )
        : [
          {
            id: crypto.randomUUID(),
            ticket_id: ticketId || null,
            content,
            created_at: nowIso,
            updated_at: nowIso,
          },
          ...currentList,
        ]

      existingMap[activeMonthKey] = nextList
      try {
        await updatePreferences({ monthly_notes: existingMap })
        showToast({ title: id ? 'Note updated' : 'Note added', variant: 'success' })
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Failed to save note'
        showToast({ title: 'Could not save note', description: msg, variant: 'error' })
        throw err
      }
    },
    [activeMonthKey, profile?.preferences?.monthly_notes, showToast, updatePreferences],
  )

  const handleDeleteMonthNote = useCallback(
    async (id: string) => {
      const existingMap = { ...(profile?.preferences?.monthly_notes ?? {}) }
      const nextList = (existingMap[activeMonthKey] ?? []).filter((item) => item.id !== id)
      if (nextList.length === 0) {
        delete existingMap[activeMonthKey]
      } else {
        existingMap[activeMonthKey] = nextList
      }
      try {
        await updatePreferences({ monthly_notes: existingMap })
        showToast({ title: 'Note deleted', variant: 'info' })
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Failed to delete note'
        showToast({ title: 'Could not delete note', description: msg, variant: 'error' })
        throw err
      }
    },
    [activeMonthKey, profile?.preferences?.monthly_notes, showToast, updatePreferences],
  )

  const daysInMonth = useMemo(() => {
    if (startDateFilter && endDateFilter) {
      const start = new Date(`${startDateFilter}T00:00:00`)
      const end = new Date(`${endDateFilter}T00:00:00`)
      if (!Number.isNaN(start.getTime()) && !Number.isNaN(end.getTime()) && start <= end) {
        return eachDayOfInterval({ start, end })
      }
    }
    const base = new Date(year, month, 1)
    return eachDayOfInterval({ start: startOfMonth(base), end: endOfMonth(base) })
  }, [month, year, startDateFilter, endDateFilter])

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

  const hasNonSearchFilters = Boolean(
    statusFilter !== ALL_STATUS_VALUE ||
    typeFilter !== ALL_TYPES_VALUE ||
    projectFilter !== ALL_PROJECTS_VALUE ||
    labelFilter !== ALL_LABELS_VALUE ||
    attendanceFilter !== ALL_ATTENDANCE_VALUE ||
    startDateFilter ||
    endDateFilter,
  )

  const hasActiveFilters = Boolean(deferredSearchQuery.trim() || hasNonSearchFilters)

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
  const editTaskRef = useRef(editTask)

  useEffect(() => {
    setDateAttendanceRef.current = setDateAttendance
    duplicateTaskRef.current = duplicateTask
    editTaskRef.current = editTask
  }, [setDateAttendance, duplicateTask, editTask])

  const handleSetAttendance = useCallback(
    (dateStr: string, status: string, notes?: string | null) => {
      void setDateAttendanceRef.current(dateStr, status, notes)
    },
    [],
  )

  const handleDuplicateTask = useCallback((task: TaskRecord) => {
    void duplicateTaskRef.current(task)
  }, [])

  const handleUpdateTaskStatus = useCallback((taskId: string, status: string) => {
    void editTaskRef.current(taskId, { status })
  }, [])

  const handleUpdateTaskProject = useCallback((taskId: string, projectName: string | null) => {
    void editTaskRef.current(taskId, { project_name: projectName })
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
    <div className="space-y-3">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-lg font-semibold tracking-tight sm:text-2xl">Growth Sheet</h1>
          <p className="text-xs text-muted-foreground sm:text-sm">
            {startDateFilter && endDateFilter
              ? `${format(new Date(`${startDateFilter}T00:00:00`), 'MMM dd, yyyy')} – ${format(
                new Date(`${endDateFilter}T00:00:00`),
                'MMM dd, yyyy',
              )}`
              : format(new Date(year, month, 1), 'MMMM yyyy')}{' '}
            — Daily attendance, action items, and ticket logs.
          </p>
        </div>

        <div className="grid grid-cols-3 gap-1.5 sm:flex sm:flex-wrap sm:items-center sm:gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-8 w-full gap-1 px-1.5 text-[11px] sm:w-auto sm:gap-1.5 sm:px-3 sm:text-xs"
            onClick={toggleAllDays}
          >
            {allVisibleExpanded ? (
              <ChevronRight className="h-3 w-3 shrink-0 sm:h-4 sm:w-4" />
            ) : (
              <ChevronDown className="h-3 w-3 shrink-0 sm:h-4 sm:w-4" />
            )}
            <span className="truncate sm:hidden">{allVisibleExpanded ? 'Collapse' : 'Expand'}</span>
            <span className="hidden sm:inline">
              {allVisibleExpanded ? 'Collapse All' : 'Expand All'}
            </span>
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-8 w-full gap-1 px-1.5 text-[11px] sm:w-auto sm:gap-1.5 sm:px-3 sm:text-xs"
            onClick={() => setNotesOpen(true)}
          >
            <StickyNote className="h-3 w-3 shrink-0 sm:h-4 sm:w-4" />
            <span className="truncate">Notes</span>
            {monthNotes.length > 0 && (
              <span className="shrink-0 rounded-full bg-primary/15 px-1 py-0 text-[10px] font-semibold text-primary sm:px-1.5">
                {monthNotes.length}
              </span>
            )}
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="hidden h-8 shrink-0 gap-1.5 px-3 text-xs sm:inline-flex"
            onClick={() => navigate('/settings')}
          >
            <Settings2 className="h-4 w-4" />
            <span>Edit Dropdowns</span>
          </Button>
          <Button
            type="button"
            size="sm"
            className="h-8 w-full gap-1 px-1.5 text-[11px] sm:w-auto sm:gap-1.5 sm:px-3 sm:text-xs"
            onClick={() => openAddTask(format(new Date(year, month, 1), 'yyyy-MM-dd'))}
          >
            <Plus className="h-3 w-3 shrink-0 sm:h-4 sm:w-4" />
            <span className="truncate">Add Task</span>
          </Button>
        </div>
      </div>

      {/* Filters Toolbar */}
      <Card>
        <CardContent className="flex flex-col gap-0 p-2.5 lg:flex-row lg:flex-wrap lg:items-center lg:gap-2">
          <div className="flex w-full items-center gap-2 lg:min-w-[180px] lg:flex-1">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
              <Input
                placeholder="Search title, ticket ID, comments..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="h-8 pl-8 text-xs"
              />
            </div>
            <AppTooltip content={mobileFiltersOpen ? 'Hide filters' : 'Show filters'}>
              <Button
                type="button"
                variant={mobileFiltersOpen || hasNonSearchFilters ? 'secondary' : 'outline'}
                size="icon"
                className="relative h-8 w-8 shrink-0 lg:hidden"
                onClick={() => setMobileFiltersOpen((prev) => !prev)}
                aria-expanded={mobileFiltersOpen}
                aria-label={mobileFiltersOpen ? 'Hide filters' : 'Show filters'}
              >
                <SlidersHorizontal className="h-3.5 w-3.5" />
                {hasNonSearchFilters && (
                  <span className="absolute right-1 top-1 h-1.5 w-1.5 rounded-full bg-primary" />
                )}
              </Button>
            </AppTooltip>
          </div>

          <div
            className={cn(
              'grid w-full transition-[grid-template-rows,opacity] duration-200 ease-in-out lg:block lg:w-auto lg:opacity-100',
              mobileFiltersOpen ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0',
            )}
          >
            <div
              className={cn(
                mobileFiltersOpen ? 'overflow-visible' : 'overflow-hidden',
                'lg:overflow-visible',
              )}
            >
              <div className="grid w-full grid-cols-2 gap-2 pt-2 sm:grid-cols-3 lg:flex lg:w-auto lg:flex-wrap lg:items-center lg:pt-0">
                <Select value={projectFilter} onValueChange={setProjectFilter}>
                  <SelectTrigger className="h-8 w-full text-xs lg:w-[130px]">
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
                  <SelectTrigger className="h-8 w-full text-xs lg:w-[120px]">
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
                  <SelectTrigger className="h-8 w-full text-xs lg:w-[125px]">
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
                  <SelectTrigger className="h-8 w-full text-xs lg:w-[115px]">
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
                  <SelectTrigger className="h-8 w-full text-xs lg:w-[135px]">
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
              </div>
            </div>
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
          taskStatusOptions={taskStatusOptions}
          projectOptions={projectOptions}
          getOptionColor={getOptionColor}
          todayRowRef={todayRowRef}
          onToggleDayCollapse={toggleDayCollapse}
          onSetAttendance={handleSetAttendance}
          onOpenAddTask={openAddTask}
          onViewTask={setViewingTask}
          onEditTask={openEditTask}
          onDuplicateTask={handleDuplicateTask}
          onUpdateTaskStatus={handleUpdateTaskStatus}
          onUpdateTaskProject={handleUpdateTaskProject}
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

      <MonthlyNotesDialog
        open={notesOpen}
        onOpenChange={setNotesOpen}
        monthLabel={activeMonthLabel}
        notes={monthNotes}
        onSaveNote={handleSaveMonthNote}
        onDeleteNote={handleDeleteMonthNote}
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
  taskStatusOptions: DropdownOption[]
  projectOptions: DropdownOption[]
  getOptionColor: (category: DropdownCategory, label: string) => string
  todayRowRef: React.RefObject<HTMLDivElement | null>
  onToggleDayCollapse: (dateStr: string) => void
  onSetAttendance: (dateStr: string, status: string, notes?: string | null) => void
  onOpenAddTask: (dateStr: string) => void
  onViewTask: (task: TaskRecord) => void
  onEditTask: (task: TaskRecord) => void
  onDuplicateTask: (task: TaskRecord) => void
  onUpdateTaskStatus: (taskId: string, status: string) => void
  onUpdateTaskProject: (taskId: string, projectName: string | null) => void
  onDeleteTask: (task: TaskRecord) => void
}

function TaskStatusMenu({
  task,
  statusColor,
  taskStatusOptions,
  onUpdateTaskStatus,
}: {
  task: TaskRecord
  statusColor: string
  taskStatusOptions: DropdownOption[]
  onUpdateTaskStatus: (taskId: string, status: string) => void
}) {
  if (taskStatusOptions.length === 0) {
    return <StatusPill label={task.status} color={statusColor} />
  }

  return (
    <DropdownMenu>
      <AppTooltip content="Click to change status">
        <DropdownMenuTrigger asChild>
          <button
            type="button"
            onClick={(e) => e.stopPropagation()}
            className="inline-flex cursor-pointer items-center justify-center rounded-full transition-transform active:scale-[0.97] focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            aria-label={`Change status (${task.status})`}
          >
            <StatusPill
              label={task.status}
              color={statusColor}
              showChevron
              className="cursor-pointer transition-all hover:brightness-110 hover:ring-2 hover:ring-primary/30"
            />
          </button>
        </DropdownMenuTrigger>
      </AppTooltip>
      <DropdownMenuContent align="end" onClick={(e) => e.stopPropagation()}>
        {taskStatusOptions.map((opt) => {
          const isCurrent = opt.label === task.status
          return (
            <DropdownMenuItem
              key={opt.id}
              onClick={() => {
                if (!isCurrent) onUpdateTaskStatus(task.id, opt.label)
              }}
              className="flex items-center justify-between gap-2 text-xs"
            >
              <span className="inline-flex items-center gap-2">
                <span
                  className="h-2 w-2 shrink-0 rounded-full"
                  style={{ backgroundColor: opt.color }}
                />
                <span>{opt.label}</span>
              </span>
              {isCurrent && <Check className="h-3.5 w-3.5 text-primary" />}
            </DropdownMenuItem>
          )
        })}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

function TaskProjectMenu({
  task,
  projectColor,
  projectOptions,
  onUpdateTaskProject,
}: {
  task: TaskRecord
  projectColor: string
  projectOptions: DropdownOption[]
  onUpdateTaskProject: (taskId: string, projectName: string | null) => void
}) {
  if (!task.project_name) return null

  if (projectOptions.length === 0) {
    return (
      <span className="hidden max-w-[140px] shrink-0 items-center gap-1.5 rounded-md border bg-background/70 px-2 py-0.5 text-xs font-medium text-foreground sm:inline-flex">
        <ProjectIcon color={projectColor} className="h-3.5 w-3.5 shrink-0" />
        <span className="truncate">{task.project_name}</span>
      </span>
    )
  }

  return (
    <DropdownMenu>
      <AppTooltip content={`${task.project_name} (Click to change project)`}>
        <DropdownMenuTrigger asChild>
          <button
            type="button"
            onClick={(e) => e.stopPropagation()}
            className="hidden max-w-[155px] shrink-0 cursor-pointer items-center gap-1.5 rounded-md border bg-background/70 px-2 py-0.5 text-xs font-medium text-foreground transition-colors hover:bg-accent focus:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:inline-flex"
            aria-label={`Change project (${task.project_name})`}
          >
            <ProjectIcon color={projectColor} className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">{task.project_name}</span>
            <ChevronDown className="h-3 w-3 shrink-0 text-muted-foreground" />
          </button>
        </DropdownMenuTrigger>
      </AppTooltip>
      <DropdownMenuContent align="start" onClick={(e) => e.stopPropagation()}>
        {projectOptions.map((opt) => {
          const isCurrent = opt.label === task.project_name
          return (
            <DropdownMenuItem
              key={opt.id}
              onClick={() => {
                if (!isCurrent) onUpdateTaskProject(task.id, opt.label)
              }}
              className="flex items-center justify-between gap-2 text-xs"
            >
              <span className="inline-flex items-center gap-2">
                <ProjectIcon color={opt.color} className="h-3.5 w-3.5 shrink-0" />
                <span>{opt.label}</span>
              </span>
              {isCurrent && <Check className="h-3.5 w-3.5 text-primary" />}
            </DropdownMenuItem>
          )
        })}
      </DropdownMenuContent>
    </DropdownMenu>
  )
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
  taskStatusOptions,
  projectOptions,
  getOptionColor,
  todayRowRef,
  onToggleDayCollapse,
  onSetAttendance,
  onOpenAddTask,
  onViewTask,
  onEditTask,
  onDuplicateTask,
  onUpdateTaskStatus,
  onUpdateTaskProject,
  onDeleteTask,
}: GrowthSheetDayListProps) {
  const [expandedTasks, setExpandedTasks] = useState<Record<string, boolean>>({})

  const toggleTaskExpand = (taskId: string) => {
    setExpandedTasks((prev) => ({ ...prev, [taskId]: !prev[taskId] }))
  }

  const weekendOptionColor = getOptionColor('attendance', 'Weekend')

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
        const attStatusLower = attendance?.status.trim().toLowerCase() ?? ''
        const showTaskCountChip =
          dayTasks.length > 0 ||
          attStatusLower === 'worked' ||
          attStatusLower === 'work from home'
        const weekend = isWeekend(day)
        const isWeekendDefault = weekend && !attendance
        const highlightColor = attendance
          ? attStatusLower !== 'worked'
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
                'flex cursor-pointer select-none flex-nowrap items-center justify-between gap-1.5 px-2.5 py-2 transition-colors hover:bg-black/3 dark:hover:bg-white/4 sm:gap-2.5 sm:px-3.5',
                isCollapsed || dayTasks.length === 0 ? 'rounded-xl' : 'rounded-t-xl',
              )}
            >
              <div className="flex min-w-0 flex-1 items-center gap-1.5 sm:gap-3">
                <div className="inline-flex min-w-[78px] shrink-0 items-center gap-1 sm:min-w-[118px] sm:gap-1.5">
                  <ChevronDown
                    className={cn(
                      'h-3.5 w-3.5 shrink-0 text-muted-foreground transition-transform duration-200 sm:h-4 sm:w-4',
                      isCollapsed && '-rotate-90',
                    )}
                  />
                  <span className="text-xs font-semibold sm:text-sm">{format(day, 'MMM - dd')}</span>
                  <span className="text-[11px] text-muted-foreground sm:text-xs">
                    {format(day, 'EEE')}
                  </span>
                </div>

                <div className="min-w-0" onClick={(e) => e.stopPropagation()}>
                  <Select
                    value={attendance?.status ?? ''}
                    onValueChange={(val) =>
                      onSetAttendance(dateStr, val === CLEAR_ATTENDANCE_VALUE ? '' : val)
                    }
                  >
                    <SelectTrigger className="h-7 w-[96px] gap-1 px-2 text-[11px] sm:w-[155px] sm:gap-2 sm:px-2.5 sm:text-xs">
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
                        <span className="truncate text-muted-foreground">
                          <span
                            className="sm:hidden"
                            style={weekend ? { color: weekendOptionColor } : undefined}
                          >
                            {weekend ? 'Weekend' : 'Attendance'}
                          </span>
                          <span className="hidden sm:inline">Set Attendance</span>
                        </span>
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
                      <SelectTrigger className="h-7 w-[78px] gap-1 px-1.5 text-[11px] sm:w-[112px] sm:px-2.5 sm:text-xs">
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
                  <Badge variant="default" className="hidden text-[10px] sm:inline-flex">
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
                    className="hidden text-[11px] font-medium sm:inline-flex"
                  >
                    Weekend
                  </Badge>
                )}
              </div>

              <div className="ml-auto flex shrink-0 items-center gap-1 sm:gap-2">
                {dayTasks.length > 0 && (
                  <div className="hidden items-center gap-1.5 md:flex">
                    {Array.from(statusCounts.entries()).map(([statusLabel, count]) => {
                      const color = getOptionColor('task_status', statusLabel)
                      return (
                        <span
                          key={statusLabel}
                          className="inline-flex w-[104px] items-center justify-center gap-1.5 rounded-full border bg-background/60 px-2 py-0.5 text-[11px] font-medium tabular-nums text-muted-foreground"
                        >
                          <span
                            className="h-1.5 w-1.5 shrink-0 rounded-full"
                            style={{ backgroundColor: color }}
                          />
                          <span className="truncate">
                            {count} {statusLabel}
                          </span>
                        </span>
                      )
                    })}
                  </div>
                )}
                {showTaskCountChip && (
                  <span className="inline-flex w-6 items-center justify-center rounded-full bg-muted/60 py-0.5 text-[10px] font-medium tabular-nums text-muted-foreground sm:w-[62px] sm:text-[11px]">
                    <span>{dayTasks.length}</span>
                    <span className="hidden sm:inline">
                      &nbsp;{dayTasks.length === 1 ? 'task' : 'tasks'}
                    </span>
                  </span>
                )}
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="h-7 w-7 p-0 text-xs sm:w-auto sm:px-2"
                  aria-label="Add task"
                  onClick={(e) => {
                    e.stopPropagation()
                    onOpenAddTask(dateStr)
                  }}
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Add</span>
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
                      const frontendPrs = getTaskPrUrls(task, 'frontend')
                      const backendPrs = getTaskPrUrls(task, 'backend')
                      const hasDetails = Boolean(
                        task.comments ||
                        task.ticket_url ||
                        frontendPrs.length > 0 ||
                        backendPrs.length > 0,
                      )
                      const isTaskExpanded = Boolean(expandedTasks[task.id])

                      return (
                        <div
                          key={task.id}
                          onClick={() => {
                            if (hasDetails) toggleTaskExpand(task.id)
                          }}
                          className={cn(
                            'flex flex-col gap-2 px-3.5 py-2 hover:bg-muted/30 sm:flex-row sm:justify-between',
                            hasDetails && 'cursor-pointer',
                            isTaskExpanded ? 'sm:items-start' : 'sm:items-center',
                          )}
                        >
                          <div className="min-w-0 flex-1">
                            <div
                              className={cn(
                                'flex min-w-0 gap-2',
                                isTaskExpanded
                                  ? 'flex-wrap items-center sm:flex-nowrap sm:items-start'
                                  : 'items-center',
                              )}
                            >
                              <AppTooltip
                                content={isTaskExpanded ? 'Collapse details' : 'Expand details'}
                              >
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation()
                                    toggleTaskExpand(task.id)
                                  }}
                                  aria-expanded={isTaskExpanded}
                                  aria-label={
                                    isTaskExpanded ? 'Collapse task details' : 'Expand task details'
                                  }
                                  className={cn(
                                    'inline-flex h-5 w-5 shrink-0 items-center justify-center rounded text-muted-foreground transition-colors hover:bg-accent hover:text-foreground',
                                    !hasDetails && 'sm:invisible sm:pointer-events-none',
                                  )}
                                >
                                  <ChevronDown
                                    className={cn(
                                      'h-3.5 w-3.5 transition-transform duration-200',
                                      !isTaskExpanded && '-rotate-90',
                                    )}
                                  />
                                </button>
                              </AppTooltip>
                              {task.project_name && (
                                <TaskProjectMenu
                                  task={task}
                                  projectColor={getOptionColor('project', task.project_name)}
                                  projectOptions={projectOptions}
                                  onUpdateTaskProject={onUpdateTaskProject}
                                />
                              )}
                              {task.task_type && (
                                <>
                                  <AppTooltip content={task.task_type} delayDuration={150}>
                                    <button
                                      type="button"
                                      onClick={(e) => e.stopPropagation()}
                                      className={cn(
                                        'inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full sm:hidden',
                                        isTaskExpanded && 'hidden',
                                      )}
                                      aria-label={`Task type: ${task.task_type}`}
                                    >
                                      <span
                                        className="h-2.5 w-2.5 rounded-full"
                                        style={{
                                          backgroundColor: getOptionColor('task_type', task.task_type),
                                        }}
                                      />
                                    </button>
                                  </AppTooltip>
                                  <span
                                    className={cn(
                                      'shrink-0',
                                      isTaskExpanded ? 'inline-flex' : 'hidden sm:inline-flex',
                                    )}
                                  >
                                    <StatusPill
                                      label={task.task_type}
                                      color={getOptionColor('task_type', task.task_type)}
                                    />
                                  </span>
                                </>
                              )}
                              <div
                                className={cn(
                                  'flex min-w-0 gap-1.5',
                                  isTaskExpanded
                                    ? 'order-3 basis-full items-start pl-1 pt-0.5 sm:order-none sm:basis-auto sm:flex-1 sm:pl-0 sm:pt-0'
                                    : 'flex-1 items-center',
                                )}
                              >
                                <AppTooltip
                                  content={isTaskExpanded ? undefined : task.title}
                                  contentClassName="max-w-[70vw] whitespace-normal wrap-break-word"
                                >
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation()
                                      onViewTask(task)
                                    }}
                                    className={cn(
                                      'max-w-full cursor-pointer text-left text-[13px] font-medium hover:text-primary hover:underline sm:text-[14px]',
                                      isTaskExpanded
                                        ? 'whitespace-normal wrap-break-word leading-snug'
                                        : 'truncate',
                                    )}
                                  >
                                    <HighlightText text={task.title} query={searchQuery} />
                                  </button>
                                </AppTooltip>
                                {isTaskExpanded && (
                                  <span className="mt-0.5 shrink-0 opacity-70 transition-opacity hover:opacity-100">
                                    <CopyLinkButton url={task.title} label="title" />
                                  </span>
                                )}
                              </div>
                              <span
                                className={cn(
                                  'shrink-0 sm:hidden',
                                  isTaskExpanded && 'order-2 ml-auto',
                                )}
                              >
                                <TaskStatusMenu
                                  task={task}
                                  statusColor={statusColor}
                                  taskStatusOptions={taskStatusOptions}
                                  onUpdateTaskStatus={onUpdateTaskStatus}
                                />
                              </span>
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
                                <div className="overflow-hidden" onClick={(e) => e.stopPropagation()}>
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
                                      frontendPrs.length > 0 ||
                                      backendPrs.length > 0) && (
                                        <div className="flex flex-wrap items-center gap-3">
                                          {task.ticket_url && (
                                            <span className="inline-flex items-center gap-1">
                                              <AppTooltip
                                                content={task.ticket_url}
                                                contentClassName="max-w-[70vw] whitespace-normal break-all"
                                              >
                                                <a
                                                  href={task.ticket_url}
                                                  target="_blank"
                                                  rel="noopener noreferrer"
                                                  className="inline-flex items-center gap-1 text-[13px] text-primary hover:underline"
                                                >
                                                  <ExternalLink className="h-3.5 w-3.5 shrink-0" />
                                                  <span>Ticket Link</span>
                                                </a>
                                              </AppTooltip>
                                              <CopyLinkButton
                                                url={task.ticket_url}
                                                label="Ticket link"
                                              />
                                            </span>
                                          )}
                                          {frontendPrs.map((prUrl, idx) => {
                                            const prLabel =
                                              frontendPrs.length > 1
                                                ? `Frontend PR #${idx + 1}`
                                                : 'Frontend PR'
                                            return (
                                              <span
                                                key={`fe-${prUrl}-${idx}`}
                                                className="inline-flex items-center gap-1"
                                              >
                                                <AppTooltip
                                                  content={prUrl}
                                                  contentClassName="max-w-[70vw] whitespace-normal break-all"
                                                >
                                                  <a
                                                    href={prUrl}
                                                    target="_blank"
                                                    rel="noopener noreferrer"
                                                    className="inline-flex items-center gap-1 text-[13px] text-blue-600 hover:underline dark:text-blue-400"
                                                  >
                                                    <GitPullRequest className="h-3.5 w-3.5 shrink-0" />
                                                    <span>{prLabel}</span>
                                                  </a>
                                                </AppTooltip>
                                                <CopyLinkButton
                                                  url={prUrl}
                                                  label={`${prLabel} link`}
                                                />
                                              </span>
                                            )
                                          })}
                                          {backendPrs.map((prUrl, idx) => {
                                            const prLabel =
                                              backendPrs.length > 1
                                                ? `Backend PR #${idx + 1}`
                                                : 'Backend PR'
                                            return (
                                              <span
                                                key={`be-${prUrl}-${idx}`}
                                                className="inline-flex items-center gap-1"
                                              >
                                                <AppTooltip
                                                  content={prUrl}
                                                  contentClassName="max-w-[70vw] whitespace-normal break-all"
                                                >
                                                  <a
                                                    href={prUrl}
                                                    target="_blank"
                                                    rel="noopener noreferrer"
                                                    className="inline-flex items-center gap-1 text-[13px] text-emerald-600 hover:underline dark:text-emerald-400"
                                                  >
                                                    <GitPullRequest className="h-3.5 w-3.5 shrink-0" />
                                                    <span>{prLabel}</span>
                                                  </a>
                                                </AppTooltip>
                                                <CopyLinkButton
                                                  url={prUrl}
                                                  label={`${prLabel} link`}
                                                />
                                              </span>
                                            )
                                          })}
                                        </div>
                                      )}
                                  </div>
                                </div>
                              </div>
                            )}
                          </div>

                          <div
                            className={cn(
                              'w-full shrink-0 flex-wrap items-center justify-between gap-2 pl-7 sm:flex sm:w-auto sm:justify-end sm:self-center sm:pl-0',
                              isTaskExpanded ? 'flex' : 'hidden',
                            )}
                          >
                            <div className="flex flex-wrap items-center gap-1.5">
                              {task.project_name && (
                                <AppTooltip content={task.project_name}>
                                  <span className="inline-flex max-w-[120px] shrink-0 items-center gap-1 rounded-md border bg-background/70 px-1.5 py-0.5 text-[11px] font-medium text-foreground sm:hidden">
                                    <ProjectIcon
                                      color={getOptionColor('project', task.project_name)}
                                      className="h-3 w-3 shrink-0"
                                    />
                                    <span className="truncate">{task.project_name}</span>
                                  </span>
                                </AppTooltip>
                              )}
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
                              <span className="hidden sm:inline-flex">
                                <TaskStatusMenu
                                  task={task}
                                  statusColor={statusColor}
                                  taskStatusOptions={taskStatusOptions}
                                  onUpdateTaskStatus={onUpdateTaskStatus}
                                />
                              </span>
                            </div>
                            <span className="hidden h-4 w-px bg-border sm:block" aria-hidden="true" />
                            <div
                              className="ml-auto flex items-center gap-0.5 sm:ml-0"
                              onClick={(e) => e.stopPropagation()}
                            >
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
