import { eachDayOfInterval, endOfMonth, format, isWeekend, startOfMonth } from 'date-fns'
import type { AttendanceRecord, DropdownOption, TaskRecord } from '@/types/database'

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
