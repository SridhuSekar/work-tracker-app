import { useMemo, useState } from 'react'
import { format } from 'date-fns'
import {
  AlertCircle,
  CalendarCheck2,
  CalendarDays,
  CalendarOff,
  CheckCircle2,
  Clock,
  FolderKanban,
  ListChecks,
  Palmtree,
  Sparkles,
} from 'lucide-react'
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { MonthYearSelector } from '@/components/common/MonthYearSelector'
import { ProjectIcon } from '@/components/common/ProjectIcon'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { useMonthContext } from '@/contexts/MonthContext'
import { useDropdownOptions } from '@/hooks/useDropdownOptions'
import { useGrowthSheet } from '@/hooks/useGrowthSheet'
import {
  buildAttendanceDistribution,
  buildDailyChartData,
  buildProjectDistribution,
  buildTicketsByType,
  buildUniqueMonthlyTickets,
  buildUniqueStatusDistribution,
  buildWeeklyChartData,
  buildYearlyMonthlyChartData,
  computeDashboardSummary,
  computeUniqueTicketStats,
  computeYearlySummary,
} from '@/services/reports/reportUtils'
import { cn } from '@/utils/cn'

const CHART_TOOLTIP_PROPS = {
  cursor: { fill: 'var(--accent)', opacity: 0.35 },
  wrapperStyle: { zIndex: 30 },
  content: <DashboardChartTooltip />,
}

interface TrendTooltipPayloadItem {
  name?: string
  value?: number | string
  color?: string
  payload?: { date?: string; color?: string; fill?: string }
}

function DashboardChartTooltip({
  active,
  payload,
  label,
}: {
  active?: boolean
  payload?: TrendTooltipPayloadItem[]
  label?: string | number
}) {
  if (!active || !payload?.length) return null
  const nonZero = payload.filter((entry) => Number(entry.value ?? 0) > 0)
  if (nonZero.length === 0) return null

  const itemDate = payload[0]?.payload?.date
  const heading = itemDate
    ? format(new Date(`${itemDate}T00:00:00`), 'dd MMM')
    : label !== undefined && label !== ''
      ? String(label)
      : ''

  return (
    <div
      className="rounded-[10px] border border-border bg-popover px-3 py-2 text-xs text-popover-foreground"
      style={{ boxShadow: '0 8px 24px -4px rgba(0, 0, 0, 0.28)' }}
    >
      {heading && <p className="mb-1 font-semibold">{heading}</p>}
      <div className="space-y-0.5">
        {nonZero.map((entry) => {
          const dotColor = entry.color ?? entry.payload?.color ?? entry.payload?.fill
          return (
            <div key={entry.name} className="flex items-center justify-between gap-4">
              <span className="flex items-center gap-1.5">
                {dotColor && (
                  <span
                    className="h-2 w-2 rounded-full"
                    style={{ backgroundColor: dotColor }}
                  />
                )}
                <span>{entry.name}</span>
              </span>
              <span className="font-medium tabular-nums">{entry.value}</span>
            </div>
          )
        })}
      </div>
    </div>
  )
}

export default function DashboardPage() {
  const { month, year } = useMonthContext()
  const [scopeMode, setScopeMode] = useState<'monthly' | 'yearly'>('monthly')
  const [trendMode, setTrendMode] = useState<'monthly' | 'weekly'>('monthly')
  const {
    attendanceOptions,
    taskStatusOptions,
    taskTypeOptions,
    projectOptions,
    loading: optLoading,
  } = useDropdownOptions()
  const {
    attendanceByDate,
    tasks,
    loading: sheetLoading,
    error,
    reload,
  } = useGrowthSheet(
    month,
    year,
    scopeMode === 'yearly' ? `${year}-01-01` : undefined,
    scopeMode === 'yearly' ? `${year}-12-31` : undefined,
  )

  const summary = useMemo(
    () =>
      scopeMode === 'yearly'
        ? computeYearlySummary(year, attendanceByDate, tasks)
        : computeDashboardSummary(month, year, attendanceByDate, tasks),
    [scopeMode, month, year, attendanceByDate, tasks],
  )

  const uniqueTickets = useMemo(() => buildUniqueMonthlyTickets(tasks), [tasks])
  const ticketStats = useMemo(() => computeUniqueTicketStats(uniqueTickets), [uniqueTickets])

  const trendData = useMemo(() => {
    if (scopeMode === 'yearly') return buildYearlyMonthlyChartData(year, tasks)
    return trendMode === 'weekly'
      ? buildWeeklyChartData(month, year, tasks)
      : buildDailyChartData(month, year, tasks)
  }, [scopeMode, trendMode, month, year, tasks])

  const attendanceDist = useMemo(
    () => buildAttendanceDistribution(attendanceByDate, attendanceOptions),
    [attendanceByDate, attendanceOptions],
  )

  const totalAttendanceDays = useMemo(
    () => attendanceDist.reduce((sum, item) => sum + item.value, 0),
    [attendanceDist],
  )

  const ticketStatusDist = useMemo(
    () => buildUniqueStatusDistribution(uniqueTickets, taskStatusOptions),
    [uniqueTickets, taskStatusOptions],
  )

  const ticketTypeDist = useMemo(
    () =>
      buildTicketsByType(uniqueTickets, taskTypeOptions).map((group) => ({
        name: group.type,
        value: group.tickets.length,
        completed: group.completedCount,
        color: group.color,
      })),
    [uniqueTickets, taskTypeOptions],
  )

  const projectDist = useMemo(
    () => buildProjectDistribution(uniqueTickets, projectOptions),
    [uniqueTickets, projectOptions],
  )

  const loading = sheetLoading || optLoading
  const periodLabel =
    scopeMode === 'yearly' ? `${year}` : format(new Date(year, month, 1), 'MMMM yyyy')

  const attendanceRate =
    summary.totalWorkingDays > 0
      ? Math.round((summary.daysWorked / summary.totalWorkingDays) * 100)
      : 0

  const statCards = [
    {
      label: 'Total Working Days',
      value: summary.totalWorkingDays,
      sub: 'Weekdays in period',
      icon: CalendarDays,
    },
    {
      label: 'Days Worked',
      value: summary.daysWorked,
      sub: `${attendanceRate}% of working days`,
      icon: CalendarCheck2,
    },
    {
      label: 'Leave Days',
      value: summary.leaveDays,
      sub: summary.leaveDays === 1 ? '1 day recorded' : `${summary.leaveDays} days recorded`,
      icon: CalendarOff,
    },
    {
      label: 'Holidays',
      value: summary.holidays,
      sub: 'Non-working holidays',
      icon: Palmtree,
    },
    {
      label: 'Total Tickets',
      value: ticketStats.totalTickets,
      sub: `${tasks.length} daily ${tasks.length === 1 ? 'entry' : 'entries'}`,
      icon: ListChecks,
    },
    {
      label: 'Completed Tickets',
      value: ticketStats.completedTickets,
      sub: `${ticketStats.completionRate}% completion rate`,
      icon: CheckCircle2,
    },
    {
      label: 'In-Progress Tickets',
      value: ticketStats.inProgressTickets,
      sub: 'Currently active',
      icon: Clock,
    },
    {
      label: 'Pending / Blocked',
      value: ticketStats.pendingTickets,
      sub: `${ticketStats.onHoldTickets} on hold · ${ticketStats.blockedTickets} blocked`,
      icon: Sparkles,
    },
  ]

  const renderTrendToggle = () => {
    if (scopeMode === 'yearly') return null
    return (
      <div className="inline-flex shrink-0 rounded-md border bg-background p-0.5">
        <button
          type="button"
          onClick={() => setTrendMode('monthly')}
          className={cn(
            'rounded px-2 py-0.5 text-[11px] font-medium transition-all duration-200 ease-out active:scale-[0.97] cursor-pointer',
            trendMode === 'monthly'
              ? 'bg-primary text-primary-foreground shadow-xs'
              : 'text-muted-foreground hover:text-foreground',
          )}
        >
          Daily
        </button>
        <button
          type="button"
          onClick={() => setTrendMode('weekly')}
          className={cn(
            'rounded px-2 py-0.5 text-[11px] font-medium transition-all duration-200 ease-out active:scale-[0.97] cursor-pointer',
            trendMode === 'weekly'
              ? 'bg-primary text-primary-foreground shadow-xs'
              : 'text-muted-foreground hover:text-foreground',
          )}
        >
          Weekly
        </button>
      </div>
    )
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-lg font-semibold tracking-tight sm:text-2xl">Dashboard</h1>
          <p className="text-xs text-muted-foreground sm:text-sm">
            {scopeMode === 'yearly' ? 'Yearly' : 'Monthly'} attendance and ticket analytics for{' '}
            {periodLabel}.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex h-9 items-center rounded-lg border bg-background p-1">
            <button
              type="button"
              onClick={() => setScopeMode('monthly')}
              className={cn(
                'inline-flex h-full items-center rounded-md px-2.5 text-xs font-medium transition-all duration-200 ease-out active:scale-[0.97] cursor-pointer',
                scopeMode === 'monthly'
                  ? 'bg-primary text-primary-foreground shadow-xs'
                  : 'text-muted-foreground hover:text-foreground',
              )}
            >
              Monthly
            </button>
            <button
              type="button"
              onClick={() => setScopeMode('yearly')}
              className={cn(
                'inline-flex h-full items-center rounded-md px-2.5 text-xs font-medium transition-all duration-200 ease-out active:scale-[0.97] cursor-pointer',
                scopeMode === 'yearly'
                  ? 'bg-primary text-primary-foreground shadow-xs'
                  : 'text-muted-foreground hover:text-foreground',
              )}
            >
              Yearly
            </button>
          </div>

          <MonthYearSelector hideMonth={scopeMode === 'yearly'} />
        </div>
      </div>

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

      {/* Summary Cards */}
      {loading ? (
        <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <Skeleton key={i} className="h-24 w-full rounded-xl" />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-4">
          {statCards.map(({ label, value, sub, icon: Icon }) => (
            <Card key={label}>
              <CardContent className="flex items-center justify-between gap-2 p-3 sm:p-4">
                <div className="min-w-0">
                  <p className="truncate text-[11px] font-medium text-muted-foreground sm:text-xs">
                    {label}
                  </p>
                  <p className="mt-0.5 text-base font-bold tracking-tight sm:mt-1 sm:text-xl">
                    {value}
                  </p>
                  <p className="mt-0.5 truncate text-[10px] text-muted-foreground sm:text-[11px]">
                    {sub}
                  </p>
                </div>
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary sm:h-10 sm:w-10">
                  <Icon className="h-4 w-4 sm:h-5 sm:w-5" />
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Charts */}
      {loading ? (
        <div className="grid gap-4 lg:grid-cols-2">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-80 w-full rounded-xl" />
          ))}
        </div>
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {/* 1. Activity Trend Area Chart */}
          <Card>
            <CardHeader className="flex flex-row items-start justify-between gap-2 space-y-0 pb-3">
              <div className="space-y-1">
                <CardTitle className="text-base">
                  {scopeMode === 'yearly'
                    ? 'Monthly Work Activity Trend'
                    : trendMode === 'weekly'
                      ? 'Weekly Work Activity Trend'
                      : 'Daily Work Activity Trend'}
                </CardTitle>
                <CardDescription className="text-[13px]">
                  Daily logged entries vs completed across {periodLabel}
                </CardDescription>
              </div>
              {renderTrendToggle()}
            </CardHeader>
            <CardContent className="h-72">
              {tasks.length === 0 ? (
                <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
                  No tasks recorded for {periodLabel}.
                </div>
              ) : (
                <ResponsiveContainer width="100%" height="100%" debounce={220}>
                  <AreaChart data={trendData}>
                    <defs>
                      <linearGradient id="gradTotalTasks" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.28} />
                        <stop offset="95%" stopColor="#3b82f6" stopOpacity={0} />
                      </linearGradient>
                      <linearGradient id="gradCompletedTasks" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#10b981" stopOpacity={0.32} />
                        <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
                    <XAxis dataKey="dayLabel" tick={{ fontSize: 11 }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                    <Tooltip {...CHART_TOOLTIP_PROPS} />
                    <Legend />
                    <Area
                      type="monotone"
                      dataKey="totalTasks"
                      name="Entries Logged"
                      stroke="#3b82f6"
                      strokeWidth={2}
                      fillOpacity={1}
                      fill="url(#gradTotalTasks)"
                    />
                    <Area
                      type="monotone"
                      dataKey="completedTasks"
                      name="Completed"
                      stroke="#10b981"
                      strokeWidth={2}
                      fillOpacity={1}
                      fill="url(#gradCompletedTasks)"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              )}
            </CardContent>
          </Card>

          {/* 2. Attendance Distribution Donut + Breakdown */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">
                {scopeMode === 'yearly'
                  ? 'Yearly Attendance Distribution'
                  : 'Monthly Attendance Distribution'}
              </CardTitle>
              <CardDescription className="text-[13px]">
                {totalAttendanceDays} recorded {totalAttendanceDays === 1 ? 'day' : 'days'} in{' '}
                {periodLabel}
              </CardDescription>
            </CardHeader>
            <CardContent className="h-72">
              {attendanceDist.length === 0 ? (
                <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
                  No attendance entries recorded for {periodLabel}.
                </div>
              ) : (
                <div className="grid h-full grid-cols-1 items-center gap-3 sm:grid-cols-2">
                  <div className="relative h-52 sm:h-full">
                    <ResponsiveContainer width="100%" height="100%" debounce={220}>
                      <PieChart>
                        <Pie
                          data={attendanceDist}
                          dataKey="value"
                          nameKey="name"
                          cx="50%"
                          cy="50%"
                          innerRadius={52}
                          outerRadius={82}
                          paddingAngle={3}
                        >
                          {attendanceDist.map((entry) => (
                            <Cell key={entry.name} fill={entry.color} />
                          ))}
                        </Pie>
                        <Tooltip {...CHART_TOOLTIP_PROPS} />
                      </PieChart>
                    </ResponsiveContainer>
                    <div className="pointer-events-none absolute inset-0 z-0 flex flex-col items-center justify-center">
                      <span className="text-xl font-bold">{totalAttendanceDays}</span>
                      <span className="text-[11px] text-muted-foreground">Days</span>
                    </div>
                  </div>
                  <div className="space-y-2 overflow-y-auto pr-1">
                    {attendanceDist.map((item) => {
                      const pct =
                        totalAttendanceDays > 0
                          ? Math.round((item.value / totalAttendanceDays) * 100)
                          : 0
                      return (
                        <div
                          key={item.name}
                          className="flex items-center justify-between rounded-lg border px-2.5 py-1.5 text-xs"
                        >
                          <span className="inline-flex items-center gap-2 truncate">
                            <span
                              className="h-2.5 w-2.5 shrink-0 rounded-full"
                              style={{ backgroundColor: item.color }}
                            />
                            <span className="truncate font-medium">{item.name}</span>
                          </span>
                          <span className="shrink-0 text-muted-foreground">
                            <strong className="text-foreground">{item.value}</strong> ({pct}%)
                          </span>
                        </div>
                      )
                    })}
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

          {/* 3. Tickets by Status */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Tickets by Status</CardTitle>
              <CardDescription className="text-[13px]">
                {ticketStats.totalTickets}{' '}
                {ticketStats.totalTickets === 1 ? 'ticket' : 'tickets'} grouped by latest status
              </CardDescription>
            </CardHeader>
            <CardContent className="h-72">
              {uniqueTickets.length === 0 ? (
                <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
                  No tickets recorded for {periodLabel}.
                </div>
              ) : (
                <ResponsiveContainer width="100%" height="100%" debounce={220}>
                  <BarChart data={ticketStatusDist}>
                    <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
                    <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                    <Tooltip {...CHART_TOOLTIP_PROPS} />
                    <Bar dataKey="value" name="Tickets" radius={[6, 6, 0, 0]}>
                      {ticketStatusDist.map((entry) => (
                        <Cell key={entry.name} fill={entry.color} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              )}
            </CardContent>
          </Card>

          {/* 4. Tickets by Category */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Tickets by Category</CardTitle>
              <CardDescription className="text-[13px]">
                Tickets grouped by ticket type in {periodLabel}
              </CardDescription>
            </CardHeader>
            <CardContent className="h-72">
              {ticketTypeDist.length === 0 ? (
                <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
                  No tickets recorded for {periodLabel}.
                </div>
              ) : (
                <ResponsiveContainer width="100%" height="100%" debounce={220}>
                  <BarChart data={ticketTypeDist} layout="vertical" margin={{ left: 12, right: 16 }}>
                    <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
                    <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11 }} />
                    <YAxis type="category" dataKey="name" width={92} tick={{ fontSize: 11 }} />
                    <Tooltip {...CHART_TOOLTIP_PROPS} />
                    <Bar dataKey="value" name="Tickets" radius={[0, 6, 6, 0]}>
                      {ticketTypeDist.map((entry) => (
                        <Cell key={entry.name} fill={entry.color} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              )}
            </CardContent>
          </Card>

          {/* 5. Project Workload Breakdown */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2 text-base">
                <FolderKanban className="h-4 w-4 text-primary" />
                <span>Project Workload</span>
              </CardTitle>
              <CardDescription className="text-[13px]">
                Tickets and completion progress per project
              </CardDescription>
            </CardHeader>
            <CardContent className="h-72 overflow-y-auto">
              {projectDist.length === 0 ? (
                <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
                  No tickets recorded for {periodLabel}.
                </div>
              ) : (
                <div className="space-y-3">
                  {projectDist.map((proj) => {
                    const pct = proj.value > 0 ? Math.round((proj.completed / proj.value) * 100) : 0
                    return (
                      <div key={proj.name} className="space-y-1.5 rounded-lg border p-3">
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span className="inline-flex items-center gap-2 font-medium truncate">
                            <ProjectIcon color={proj.color} className="h-3.5 w-3.5 shrink-0" />
                            <span className="truncate">{proj.name}</span>
                          </span>
                          <span className="shrink-0 text-muted-foreground">
                            <strong className="text-foreground">{proj.value}</strong>{' '}
                            {proj.value === 1 ? 'ticket' : 'tickets'} · {proj.completed} done ({pct}
                            %)
                          </span>
                        </div>
                        <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
                          <div
                            className="h-full rounded-full transition-[width] duration-300"
                            style={{
                              width: `${Math.max(pct, proj.value > 0 ? 4 : 0)}%`,
                              backgroundColor: proj.color,
                            }}
                          />
                        </div>
                      </div>
                    )
                  })}
                </div>
              )}
            </CardContent>
          </Card>

          {/* 6. Productivity Overview Stacked Bar Chart */}
          <Card>
            <CardHeader className="flex flex-row items-start justify-between gap-2 space-y-0 pb-3">
              <div className="space-y-1">
                <CardTitle className="text-base">
                  {scopeMode === 'yearly'
                    ? 'Monthly Productivity Overview'
                    : trendMode === 'weekly'
                      ? 'Weekly Productivity Overview'
                      : 'Daily Productivity Overview'}
                </CardTitle>
                <CardDescription className="text-[13px]">
                  {scopeMode === 'yearly'
                    ? 'Status breakdown of entries per month'
                    : trendMode === 'weekly'
                      ? 'Status breakdown of entries per week'
                      : 'Status breakdown of entries per day'}
                </CardDescription>
              </div>
              {renderTrendToggle()}
            </CardHeader>
            <CardContent className="h-72">
              {tasks.length === 0 ? (
                <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
                  No tasks recorded for {periodLabel}.
                </div>
              ) : (
                <ResponsiveContainer width="100%" height="100%" debounce={220}>
                  <BarChart data={trendData}>
                    <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
                    <XAxis dataKey="dayLabel" tick={{ fontSize: 11 }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                    <Tooltip {...CHART_TOOLTIP_PROPS} />
                    <Legend />
                    <Bar
                      dataKey="completedTasks"
                      name="Completed"
                      stackId="a"
                      fill="#10b981"
                    />
                    <Bar
                      dataKey="inProgressTasks"
                      name="In Progress"
                      stackId="a"
                      fill="#3b82f6"
                    />
                    <Bar
                      dataKey="onHoldTasks"
                      name="Hold"
                      stackId="a"
                      fill="#f59e0b"
                    />
                    <Bar
                      dataKey="blockedTasks"
                      name="Blocked"
                      stackId="a"
                      fill="#ef4444"
                    />
                    <Bar
                      dataKey="otherTasks"
                      name="Other"
                      stackId="a"
                      fill="#94a3b8"
                      radius={[4, 4, 0, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              )}
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  )
}
