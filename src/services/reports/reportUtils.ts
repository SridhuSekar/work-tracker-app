import { eachDayOfInterval, endOfMonth, format, isWeekend, startOfMonth } from 'date-fns'
import type { AttendanceRecord, DropdownOption, TaskRecord } from '@/types/database'
import { getTaskPrUrls } from '@/utils/prUrls'

export interface DashboardSummary {
  totalWorkingDays: number
  daysWorked: number
  leaveDays: number
  holidays: number
  totalTasks: number
  completedTasks: number
  inProgressTasks: number
  pendingTasks: number
  onHoldTasks: number
  blockedTasks: number
}

interface DailyChartPoint {
  date: string
  dayLabel: string
  totalTasks: number
  completedTasks: number
  inProgressTasks: number
  onHoldTasks: number
  blockedTasks: number
  otherTasks: number
}

interface WeeklyChartPoint {
  dayLabel: string
  totalTasks: number
  completedTasks: number
  inProgressTasks: number
  onHoldTasks: number
  blockedTasks: number
  otherTasks: number
}

export interface DistributionSlice {
  name: string
  value: number
  color: string
}

export interface UniqueTicketReportRow {
  key: string
  ticketId: string
  title: string
  taskType: string
  projectName: string | null
  status: string
  daysWorked: number
  firstDate: string
  latestDate: string
  labels: string[]
  ticketUrl: string | null
  frontendPrUrls: string[]
  backendPrUrls: string[]
  latestComments: string | null
}

export interface TicketTypeGroup {
  type: string
  color: string
  completedCount: number
  tickets: UniqueTicketReportRow[]
}

interface UniqueTicketStats {
  totalTickets: number
  completedTickets: number
  inProgressTickets: number
  pendingTickets: number
  onHoldTickets: number
  blockedTickets: number
  completionRate: number
}

interface ProjectSummarySlice {
  name: string
  value: number
  completed: number
  color: string
}

function isCompletedStatus(status: string): boolean {
  const s = status.trim().toLowerCase()
  return s === 'completed' || s === 'done'
}

function findOptionColor(options: DropdownOption[], label: string, fallback = '#64748b'): string {
  const target = label.toLowerCase()
  return options.find((o) => o.label.toLowerCase() === target)?.color ?? fallback
}

function countStatusBreakdown(items: ReadonlyArray<{ status: string }>) {
  let completed = 0
  let inProgress = 0
  let onHold = 0
  let blocked = 0
  let pending = 0

  for (const item of items) {
    const s = item.status.trim().toLowerCase()
    if (s === 'completed' || s === 'done') {
      completed += 1
    } else if (s === 'in progress') {
      inProgress += 1
    } else if (s === 'hold' || s === 'on hold') {
      onHold += 1
      pending += 1
    } else if (s === 'blocked') {
      blocked += 1
      pending += 1
    } else {
      pending += 1
    }
  }

  return { completed, inProgress, onHold, blocked, pending }
}

function computeSummaryForDays(
  days: Date[],
  attendanceByDate: Map<string, AttendanceRecord>,
  tasks: TaskRecord[],
): DashboardSummary {

  let weekdays = 0
  let daysWorked = 0
  let leaveDays = 0
  let holidays = 0

  for (const day of days) {
    if (!isWeekend(day)) weekdays += 1
    const dateStr = format(day, 'yyyy-MM-dd')
    const rec = attendanceByDate.get(dateStr)
    const status = rec?.status.toLowerCase() ?? ''
    if (!status) continue

    if (status.includes('worked') || status.includes('work from home') || status === 'wfh') {
      daysWorked += 1
    } else if (status.includes('leave')) {
      const isHalfDay = rec?.notes === '1st Half' || rec?.notes === '2nd Half'
      if (isHalfDay) {
        leaveDays += 0.5
        daysWorked += 0.5
      } else {
        leaveDays += 1
      }
    } else if (status.includes('holiday')) {
      holidays += 1
    }
  }

  const totalWorkingDays = Math.max(0, weekdays - holidays)
  const taskCounts = countStatusBreakdown(tasks)

  return {
    totalWorkingDays,
    daysWorked,
    leaveDays,
    holidays,
    totalTasks: tasks.length,
    completedTasks: taskCounts.completed,
    inProgressTasks: taskCounts.inProgress,
    pendingTasks: taskCounts.pending,
    onHoldTasks: taskCounts.onHold,
    blockedTasks: taskCounts.blocked,
  }
}

export function computeDashboardSummary(
  month: number,
  year: number,
  attendanceByDate: Map<string, AttendanceRecord>,
  tasks: TaskRecord[],
): DashboardSummary {
  const base = new Date(year, month, 1)
  const days = eachDayOfInterval({ start: startOfMonth(base), end: endOfMonth(base) })
  return computeSummaryForDays(days, attendanceByDate, tasks)
}

export function computeRangeSummary(
  startDate: string,
  endDate: string,
  attendanceByDate: Map<string, AttendanceRecord>,
  tasks: TaskRecord[],
): DashboardSummary {
  const start = new Date(`${startDate}T00:00:00`)
  const end = new Date(`${endDate}T00:00:00`)
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || start > end) {
    return computeSummaryForDays([], attendanceByDate, tasks)
  }
  const days = eachDayOfInterval({ start, end })
  return computeSummaryForDays(days, attendanceByDate, tasks)
}

export function computeYearlySummary(
  year: number,
  attendanceByDate: Map<string, AttendanceRecord>,
  tasks: TaskRecord[],
): DashboardSummary {
  const days = eachDayOfInterval({
    start: new Date(year, 0, 1),
    end: new Date(year, 11, 31),
  })
  return computeSummaryForDays(days, attendanceByDate, tasks)
}

interface TrendStatusCounts {
  totalTasks: number
  completedTasks: number
  inProgressTasks: number
  onHoldTasks: number
  blockedTasks: number
  otherTasks: number
}

function emptyTrendStatusCounts(): TrendStatusCounts {
  return {
    totalTasks: 0,
    completedTasks: 0,
    inProgressTasks: 0,
    onHoldTasks: 0,
    blockedTasks: 0,
    otherTasks: 0,
  }
}

function addTaskToTrendCounts(counts: TrendStatusCounts, status: string) {
  counts.totalTasks += 1
  const s = status.trim().toLowerCase()
  if (s === 'completed' || s === 'done') {
    counts.completedTasks += 1
  } else if (s === 'in progress') {
    counts.inProgressTasks += 1
  } else if (s === 'hold' || s === 'on hold') {
    counts.onHoldTasks += 1
  } else if (s === 'blocked') {
    counts.blockedTasks += 1
  } else {
    counts.otherTasks += 1
  }
}

export function buildDailyChartData(
  month: number,
  year: number,
  tasks: TaskRecord[],
): DailyChartPoint[] {
  const base = new Date(year, month, 1)
  const days = eachDayOfInterval({ start: startOfMonth(base), end: endOfMonth(base) })

  const byDate = new Map<string, TaskRecord[]>()
  for (const task of tasks) {
    const list = byDate.get(task.task_date) ?? []
    list.push(task)
    byDate.set(task.task_date, list)
  }

  return days.map((day) => {
    const dateStr = format(day, 'yyyy-MM-dd')
    const dayTasks = byDate.get(dateStr) ?? []
    const counts = emptyTrendStatusCounts()
    for (const task of dayTasks) {
      addTaskToTrendCounts(counts, task.status)
    }
    return {
      date: dateStr,
      dayLabel: format(day, 'dd'),
      ...counts,
    }
  })
}

export function buildWeeklyChartData(
  month: number,
  year: number,
  tasks: TaskRecord[],
): WeeklyChartPoint[] {
  const daily = buildDailyChartData(month, year, tasks)
  const weeks: WeeklyChartPoint[] = []

  for (let i = 0; i < daily.length; i += 7) {
    const slice = daily.slice(i, i + 7)
    const first = slice[0]
    const last = slice[slice.length - 1]
    const label =
      first.dayLabel === last.dayLabel
        ? `W${weeks.length + 1} (${first.dayLabel})`
        : `W${weeks.length + 1} (${first.dayLabel}–${last.dayLabel})`

    const counts = emptyTrendStatusCounts()
    for (const point of slice) {
      counts.totalTasks += point.totalTasks
      counts.completedTasks += point.completedTasks
      counts.inProgressTasks += point.inProgressTasks
      counts.onHoldTasks += point.onHoldTasks
      counts.blockedTasks += point.blockedTasks
      counts.otherTasks += point.otherTasks
    }
    weeks.push({ dayLabel: label, ...counts })
  }

  return weeks
}

export function buildYearlyMonthlyChartData(year: number, tasks: TaskRecord[]): WeeklyChartPoint[] {
  const months: WeeklyChartPoint[] = Array.from({ length: 12 }, (_, idx) => ({
    dayLabel: format(new Date(year, idx, 1), 'MMM'),
    ...emptyTrendStatusCounts(),
  }))

  for (const task of tasks) {
    const [y, m] = task.task_date.split('-').map(Number)
    if (y !== year || Number.isNaN(m) || m < 1 || m > 12) continue
    addTaskToTrendCounts(months[m - 1], task.status)
  }

  return months
}

export function buildAttendanceDistribution(
  attendanceByDate: Map<string, AttendanceRecord>,
  options: DropdownOption[],
): DistributionSlice[] {
  const counts = new Map<string, number>()
  for (const rec of attendanceByDate.values()) {
    const isHalfLeave =
      rec.status.toLowerCase().includes('leave') &&
      (rec.notes === '1st Half' || rec.notes === '2nd Half')
    if (isHalfLeave) {
      counts.set(rec.status, (counts.get(rec.status) ?? 0) + 0.5)
      counts.set('Worked', (counts.get('Worked') ?? 0) + 0.5)
    } else {
      counts.set(rec.status, (counts.get(rec.status) ?? 0) + 1)
    }
  }

  return Array.from(counts.entries()).map(([name, value]) => ({
    name,
    value,
    color: findOptionColor(options, name),
  }))
}

export function buildUniqueMonthlyTickets(tasks: TaskRecord[]): UniqueTicketReportRow[] {
  const sorted = [...tasks].sort((a, b) => {
    const dateCmp = a.task_date.localeCompare(b.task_date)
    if (dateCmp !== 0) return dateCmp
    return a.created_at.localeCompare(b.created_at)
  })

  const map = new Map<
    string,
    {
      row: UniqueTicketReportRow
      dates: Set<string>
      labels: Set<string>
      fePrs: Set<string>
      bePrs: Set<string>
    }
  >()

  for (const task of sorted) {
    const trimmedId = task.ticket_id?.trim() ?? ''
    const groupKey = trimmedId ? `ticket:${trimmedId.toLowerCase()}` : `task:${task.id}`
    const feUrls = getTaskPrUrls(task, 'frontend')
    const beUrls = getTaskPrUrls(task, 'backend')
    const existing = map.get(groupKey)

    if (existing) {
      existing.dates.add(task.task_date)
      for (const lbl of task.labels ?? []) existing.labels.add(lbl)
      for (const url of feUrls) existing.fePrs.add(url)
      for (const url of beUrls) existing.bePrs.add(url)

      existing.row.title = task.title
      if (task.task_type?.trim()) existing.row.taskType = task.task_type.trim()
      if (task.project_name?.trim()) existing.row.projectName = task.project_name.trim()
      existing.row.status = task.status
      existing.row.latestDate = task.task_date
      if (task.ticket_url?.trim()) existing.row.ticketUrl = task.ticket_url.trim()
      if (task.comments?.trim()) existing.row.latestComments = task.comments
      existing.row.daysWorked = existing.dates.size
      existing.row.labels = Array.from(existing.labels)
      existing.row.frontendPrUrls = Array.from(existing.fePrs)
      existing.row.backendPrUrls = Array.from(existing.bePrs)
    } else {
      const dates = new Set<string>([task.task_date])
      const labels = new Set<string>(task.labels ?? [])
      const fePrs = new Set<string>(feUrls)
      const bePrs = new Set<string>(beUrls)

      map.set(groupKey, {
        dates,
        labels,
        fePrs,
        bePrs,
        row: {
          key: groupKey,
          ticketId: trimmedId || '-',
          title: task.title,
          taskType: task.task_type?.trim() || 'Uncategorized',
          projectName: task.project_name?.trim() || null,
          status: task.status,
          daysWorked: 1,
          firstDate: task.task_date,
          latestDate: task.task_date,
          labels: Array.from(labels),
          ticketUrl: task.ticket_url?.trim() || null,
          frontendPrUrls: Array.from(fePrs),
          backendPrUrls: Array.from(bePrs),
          latestComments: task.comments ?? null,
        },
      })
    }
  }

  return Array.from(map.values())
    .map((entry) => entry.row)
    .sort((a, b) => b.latestDate.localeCompare(a.latestDate))
}

export function buildUniqueStatusDistribution(
  uniqueTickets: UniqueTicketReportRow[],
  options: DropdownOption[],
): DistributionSlice[] {
  const counts = new Map<string, number>()
  const colorByKey = new Map<string, string>()
  const labelByKey = new Map<string, string>()

  for (const opt of options) {
    const key = opt.label.toLowerCase()
    counts.set(key, 0)
    colorByKey.set(key, opt.color)
    labelByKey.set(key, opt.label)
  }

  for (const ticket of uniqueTickets) {
    const key = ticket.status.toLowerCase()
    if (!labelByKey.has(key)) {
      labelByKey.set(key, ticket.status)
      colorByKey.set(key, '#64748b')
    }
    counts.set(key, (counts.get(key) ?? 0) + 1)
  }

  return Array.from(counts.entries()).map(([key, value]) => ({
    name: labelByKey.get(key) ?? key,
    value,
    color: colorByKey.get(key) ?? '#64748b',
  }))
}

export function buildTicketsByType(
  uniqueTickets: UniqueTicketReportRow[],
  taskTypeOptions: DropdownOption[],
): TicketTypeGroup[] {
  const byType = new Map<string, UniqueTicketReportRow[]>()
  for (const ticket of uniqueTickets) {
    const list = byType.get(ticket.taskType) ?? []
    list.push(ticket)
    byType.set(ticket.taskType, list)
  }

  const orderedTypes: string[] = []
  for (const opt of taskTypeOptions) {
    const match = Array.from(byType.keys()).find(
      (k) => k.toLowerCase() === opt.label.toLowerCase(),
    )
    if (match && !orderedTypes.includes(match)) orderedTypes.push(match)
  }
  for (const key of byType.keys()) {
    if (!orderedTypes.includes(key)) orderedTypes.push(key)
  }

  return orderedTypes.map((type) => {
    const tickets = byType.get(type) ?? []
    const color = findOptionColor(taskTypeOptions, type)
    const completedCount = tickets.filter((t) => isCompletedStatus(t.status)).length

    return {
      type,
      color,
      completedCount,
      tickets,
    }
  })
}

export function computeUniqueTicketStats(
  uniqueTickets: UniqueTicketReportRow[],
): UniqueTicketStats {
  const counts = countStatusBreakdown(uniqueTickets)
  const totalTickets = uniqueTickets.length
  const completionRate = totalTickets > 0 ? Math.round((counts.completed / totalTickets) * 100) : 0

  return {
    totalTickets,
    completedTickets: counts.completed,
    inProgressTickets: counts.inProgress,
    pendingTickets: counts.pending,
    onHoldTickets: counts.onHold,
    blockedTickets: counts.blocked,
    completionRate,
  }
}

export function buildProjectDistribution(
  uniqueTickets: UniqueTicketReportRow[],
  projectOptions: DropdownOption[],
): ProjectSummarySlice[] {
  const map = new Map<string, { value: number; completed: number }>()

  for (const ticket of uniqueTickets) {
    const name = ticket.projectName?.trim() || 'Unassigned'
    const entry = map.get(name) ?? { value: 0, completed: 0 }
    entry.value += 1
    if (isCompletedStatus(ticket.status)) {
      entry.completed += 1
    }
    map.set(name, entry)
  }

  return Array.from(map.entries())
    .map(([name, counts]) => ({
      name,
      value: counts.value,
      completed: counts.completed,
      color: findOptionColor(projectOptions, name),
    }))
    .sort((a, b) => b.value - a.value)
}

interface LabelPrPoint {
  name: string
  tickets: number
  completed: number
  prs: number
}

interface LabelPrSummary {
  items: LabelPrPoint[]
  totalFrontendPrs: number
  totalBackendPrs: number
  totalPrs: number
}

export function buildLabelAndPrDistribution(
  uniqueTickets: UniqueTicketReportRow[],
): LabelPrSummary {
  const bucketMap = new Map<string, LabelPrPoint>()
  let totalFrontendPrs = 0
  let totalBackendPrs = 0

  const ensureBucket = (name: string): LabelPrPoint => {
    const existing = bucketMap.get(name)
    if (existing) return existing
    const created: LabelPrPoint = { name, tickets: 0, completed: 0, prs: 0 }
    bucketMap.set(name, created)
    return created
  }

  for (const ticket of uniqueTickets) {
    const isCompleted = isCompletedStatus(ticket.status)
    const feCount = ticket.frontendPrUrls.length
    const beCount = ticket.backendPrUrls.length
    totalFrontendPrs += feCount
    totalBackendPrs += beCount

    const labels = ticket.labels.length > 0 ? ticket.labels : ['Unlabeled']
    for (const rawLabel of labels) {
      const label = rawLabel.trim() || 'Unlabeled'
      const bucket = ensureBucket(label)
      bucket.tickets += 1
      if (isCompleted) bucket.completed += 1
      const lower = label.toLowerCase()
      if (lower === 'frontend') {
        bucket.prs += feCount
      } else if (lower === 'backend') {
        bucket.prs += beCount
      } else if (lower === 'unlabeled') {
        bucket.prs += feCount + beCount
      }
    }
  }

  const items = Array.from(bucketMap.values()).sort((a, b) => b.tickets - a.tickets)
  return {
    items,
    totalFrontendPrs,
    totalBackendPrs,
    totalPrs: totalFrontendPrs + totalBackendPrs,
  }
}
