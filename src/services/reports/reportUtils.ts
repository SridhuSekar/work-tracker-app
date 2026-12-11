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

export interface DailyChartPoint {
  date: string
  dayLabel: string
  totalTasks: number
  completedTasks: number
  otherTasks: number
}

export interface WeeklyChartPoint {
  dayLabel: string
  totalTasks: number
  completedTasks: number
  otherTasks: number
}

export interface DistributionSlice {
  name: string
  value: number
  color: string
}

export interface TicketSummaryRow {
  ticketId: string
  total: number
  completed: number
  latestTitle: string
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

  let completedTasks = 0
  let inProgressTasks = 0
  let onHoldTasks = 0
  let blockedTasks = 0
  let pendingTasks = 0

  for (const task of tasks) {
    const s = task.status.toLowerCase()
    if (s === 'completed' || s === 'done') {
      completedTasks += 1
    } else if (s === 'in progress') {
      inProgressTasks += 1
    } else if (s === 'hold' || s === 'on hold') {
      onHoldTasks += 1
      pendingTasks += 1
    } else if (s === 'blocked') {
      blockedTasks += 1
      pendingTasks += 1
    } else {
      pendingTasks += 1
    }
  }

  return {
    totalWorkingDays,
    daysWorked,
    leaveDays,
    holidays,
    totalTasks: tasks.length,
    completedTasks,
    inProgressTasks,
    pendingTasks,
    onHoldTasks,
    blockedTasks,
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
    const completed = dayTasks.filter((t) => t.status.toLowerCase() === 'completed').length
    return {
      date: dateStr,
      dayLabel: format(day, 'dd'),
      totalTasks: dayTasks.length,
      completedTasks: completed,
      otherTasks: dayTasks.length - completed,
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

    let totalTasks = 0
    let completedTasks = 0
    let otherTasks = 0
    for (const point of slice) {
      totalTasks += point.totalTasks
      completedTasks += point.completedTasks
      otherTasks += point.otherTasks
    }
    weeks.push({ dayLabel: label, totalTasks, completedTasks, otherTasks })
  }

  return weeks
}

export function buildYearlyMonthlyChartData(year: number, tasks: TaskRecord[]): WeeklyChartPoint[] {
  const months = Array.from({ length: 12 }, (_, idx) => ({
    dayLabel: format(new Date(year, idx, 1), 'MMM'),
    totalTasks: 0,
    completedTasks: 0,
    otherTasks: 0,
  }))

  for (const task of tasks) {
    const [y, m] = task.task_date.split('-').map(Number)
    if (y !== year || Number.isNaN(m) || m < 1 || m > 12) continue
    const bucket = months[m - 1]
    bucket.totalTasks += 1
    if (task.status.toLowerCase() === 'completed') {
      bucket.completedTasks += 1
    } else {
      bucket.otherTasks += 1
    }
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

  return Array.from(counts.entries()).map(([name, value]) => {
    const color =
      options.find((o) => o.label.toLowerCase() === name.toLowerCase())?.color ?? '#64748b'
    return { name, value, color }
  })
}

export function buildTaskStatusDistribution(
  tasks: TaskRecord[],
  options: DropdownOption[],
): DistributionSlice[] {
  const counts = new Map<string, number>()
  for (const task of tasks) {
    counts.set(task.status, (counts.get(task.status) ?? 0) + 1)
  }

  return Array.from(counts.entries()).map(([name, value]) => {
    const color =
      options.find((o) => o.label.toLowerCase() === name.toLowerCase())?.color ?? '#64748b'
    return { name, value, color }
  })
}

export function buildTicketBreakdown(tasks: TaskRecord[]): TicketSummaryRow[] {
  const map = new Map<string, TicketSummaryRow>()

  for (const task of tasks) {
    const key = task.ticket_id?.trim() || 'No Ticket ID'
    const existing = map.get(key)
    const isCompleted = task.status.toLowerCase() === 'completed'
    if (existing) {
      existing.total += 1
      if (isCompleted) existing.completed += 1
    } else {
      map.set(key, {
        ticketId: key,
        total: 1,
        completed: isCompleted ? 1 : 0,
        latestTitle: task.title,
      })
    }
  }

  return Array.from(map.values()).sort((a, b) => b.total - a.total)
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
  for (const ticket of uniqueTickets) {
    counts.set(ticket.status, (counts.get(ticket.status) ?? 0) + 1)
  }

  return Array.from(counts.entries()).map(([name, value]) => {
    const color =
      options.find((o) => o.label.toLowerCase() === name.toLowerCase())?.color ?? '#64748b'
    return { name, value, color }
  })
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
    const color =
      taskTypeOptions.find((o) => o.label.toLowerCase() === type.toLowerCase())?.color ?? '#64748b'
    const completedCount = tickets.filter((t) => {
      const s = t.status.toLowerCase()
      return s === 'completed' || s === 'done'
    }).length

    return {
      type,
      color,
      completedCount,
      tickets,
    }
  })
}
