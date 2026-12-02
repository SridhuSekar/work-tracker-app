import { useMemo, useState } from 'react'
import { format } from 'date-fns'
import {
  AlertCircle,
  CalendarCheck2,
  CalendarDays,
  CalendarOff,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  ListChecks,
  Palmtree,
  Sparkles,
} from 'lucide-react'
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { MonthYearSelector } from '@/components/common/MonthYearSelector'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { useMonthContext } from '@/contexts/MonthContext'
import { useDropdownOptions } from '@/hooks/useDropdownOptions'
import { useGrowthSheet } from '@/hooks/useGrowthSheet'
import {
  buildAttendanceDistribution,
  buildDailyChartData,
  buildTaskStatusDistribution,
  buildWeeklyChartData,
  buildYearlyMonthlyChartData,
  computeDashboardSummary,
  computeYearlySummary,
} from '@/services/reports/reportUtils'
import { cn } from '@/utils/cn'

const CHART_TOOLTIP_STYLE = {
  contentStyle: {
    backgroundColor: 'var(--popover)',
    color: 'var(--popover-foreground)',
    borderColor: 'var(--border)',
    borderRadius: '10px',
    fontSize: '12px',
    boxShadow: '0 8px 24px -4px rgba(0, 0, 0, 0.14)',
  },
  labelStyle: {
    fontWeight: 600,
    marginBottom: '2px',
    color: 'var(--foreground)',
  },
  itemStyle: {
    fontSize: '12px',
    padding: '1px 0',
  },
}

export default function DashboardPage() {
  const { month, year, setMonthYear } = useMonthContext()
  const [scopeMode, setScopeMode] = useState<'monthly' | 'yearly'>('monthly')
  const [trendMode, setTrendMode] = useState<'monthly' | 'weekly'>('monthly')
  const { attendanceOptions, taskStatusOptions, loading: optLoading } = useDropdownOptions()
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

  const dailyData = useMemo(() => buildDailyChartData(month, year, tasks), [month, year, tasks])
  const weeklyData = useMemo(() => buildWeeklyChartData(month, year, tasks), [month, year, tasks])
  const yearlyData = useMemo(() => buildYearlyMonthlyChartData(year, tasks), [year, tasks])
  const trendData =
    scopeMode === 'yearly' ? yearlyData : trendMode === 'weekly' ? weeklyData : dailyData

  const attendanceDist = useMemo(
    () => buildAttendanceDistribution(attendanceByDate, attendanceOptions),
    [attendanceByDate, attendanceOptions],
  )

  const taskStatusDist = useMemo(
    () => buildTaskStatusDistribution(tasks, taskStatusOptions),
    [tasks, taskStatusOptions],
  )

  const loading = sheetLoading || optLoading
  const periodLabel =
    scopeMode === 'yearly' ? `${year}` : format(new Date(year, month, 1), 'MMMM yyyy')

  const statCards = [
    { label: 'Total Working Days', value: summary.totalWorkingDays, icon: CalendarDays },
    { label: 'Days Worked', value: summary.daysWorked, icon: CalendarCheck2 },
    { label: 'Leave Days', value: summary.leaveDays, icon: CalendarOff },
    { label: 'Holidays', value: summary.holidays, icon: Palmtree },
    { label: 'Total Tasks', value: summary.totalTasks, icon: ListChecks },
    { label: 'Completed Tasks', value: summary.completedTasks, icon: CheckCircle2 },
    { label: 'In-Progress Tasks', value: summary.inProgressTasks, icon: Clock },
    { label: 'Pending Tasks', value: summary.pendingTasks, icon: Sparkles },
  ]

  const renderTrendToggle = () => {
    if (scopeMode === 'yearly') return null
    return (
      <div className="inline-flex shrink-0 rounded-md border bg-background p-0.5">
        <button
          type="button"
          onClick={() => setTrendMode('monthly')}
          className={cn(
            'rounded px-2 py-0.5 text-[11px] font-medium transition-colors cursor-pointer',
            trendMode === 'monthly'
              ? 'bg-primary text-primary-foreground'
              : 'text-muted-foreground hover:text-foreground',
          )}
        >
          Daily
        </button>
        <button
          type="button"
          onClick={() => setTrendMode('weekly')}
          className={cn(
            'rounded px-2 py-0.5 text-[11px] font-medium transition-colors cursor-pointer',
            trendMode === 'weekly'
              ? 'bg-primary text-primary-foreground'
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
            {scopeMode === 'yearly' ? 'Yearly' : 'Monthly'} overview of attendance and task progress
            for {periodLabel}.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-lg border bg-background p-0.5">
            <button
              type="button"
              onClick={() => setScopeMode('monthly')}
              className={cn(
                'rounded-md px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer',
                scopeMode === 'monthly'
                  ? 'bg-primary text-primary-foreground'
                  : 'text-muted-foreground hover:text-foreground',
              )}
            >
              Monthly
            </button>
            <button
              type="button"
              onClick={() => setScopeMode('yearly')}
              className={cn(
                'rounded-md px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer',
                scopeMode === 'yearly'
                  ? 'bg-primary text-primary-foreground'
                  : 'text-muted-foreground hover:text-foreground',
              )}
            >
              Yearly
            </button>
          </div>

          {scopeMode === 'yearly' ? (
            <div className="inline-flex items-center gap-1 rounded-lg border bg-background px-1.5 py-1">
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="h-7 w-7"
                onClick={() => setMonthYear(month, year - 1)}
                aria-label="Previous year"
              >
                <ChevronLeft className="h-4 w-4" />
              </Button>
              <span className="min-w-[56px] text-center text-sm font-medium">{year}</span>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="h-7 w-7"
                onClick={() => setMonthYear(month, year + 1)}
                aria-label="Next year"
              >
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          ) : (
            <MonthYearSelector />
          )}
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
            <Skeleton key={i} className="h-20 w-full rounded-xl sm:h-24" />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-4">
          {statCards.map(({ label, value, icon: Icon }) => (
            <Card key={label}>
              <CardContent className="flex items-center justify-between gap-2 p-3 sm:p-4">
                <div className="min-w-0">
                  <p className="truncate text-[11px] font-medium text-muted-foreground sm:text-xs">
                    {label}
                  </p>
                  <p className="mt-0.5 text-base font-bold tracking-tight sm:mt-1 sm:text-xl">
                    {value}
                  </p>
                </div>
                <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary sm:h-9 sm:w-9">
                  <Icon className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Charts */}
      {loading ? (
        <div className="grid gap-4 lg:grid-cols-2">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-80 w-full rounded-xl" />
          ))}
        </div>
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          <Card>
            <CardHeader className="flex flex-row items-start justify-between gap-2 space-y-0 pb-3">
              <div className="space-y-1">
                <CardTitle className="text-base">
                  {scopeMode === 'yearly'
                    ? 'Monthly Task Completion Trends'
                    : trendMode === 'weekly'
                      ? 'Weekly Task Completion Trends'
                      : 'Daily Task Completion Trends'}
                </CardTitle>
                <CardDescription className="text-[13px]">
                  Total vs completed tasks across {periodLabel}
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
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={trendData}>
                    <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
                    <XAxis dataKey="dayLabel" tick={{ fontSize: 11 }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                    <Tooltip {...CHART_TOOLTIP_STYLE} />
                    <Legend />
                    <Line
                      type="monotone"
                      dataKey="totalTasks"
                      name="Total Tasks"
                      stroke="#3b82f6"
                      strokeWidth={2}
                      dot={false}
                    />
                    <Line
                      type="monotone"
                      dataKey="completedTasks"
                      name="Completed"
                      stroke="#15803d"
                      strokeWidth={2}
                      dot={false}
                    />
                  </LineChart>
                </ResponsiveContainer>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">
                {scopeMode === 'yearly'
                  ? 'Yearly Attendance Distribution'
                  : 'Monthly Attendance Distribution'}
              </CardTitle>
              <CardDescription className="text-[13px]">Breakdown of recorded attendance statuses</CardDescription>
            </CardHeader>
            <CardContent className="h-72">
              {attendanceDist.length === 0 ? (
                <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
                  No attendance entries recorded for {periodLabel}.
                </div>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={attendanceDist}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={55}
                      outerRadius={88}
                      paddingAngle={3}
                    >
                      {attendanceDist.map((entry) => (
                        <Cell key={entry.name} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip {...CHART_TOOLTIP_STYLE} />
                    <Legend />
                  </PieChart>
                </ResponsiveContainer>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Task Status Distribution</CardTitle>
              <CardDescription className="text-[13px]">Tasks grouped by current status</CardDescription>
            </CardHeader>
            <CardContent className="h-72">
              {taskStatusDist.length === 0 ? (
                <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
                  No tasks recorded for {periodLabel}.
                </div>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={taskStatusDist}>
                    <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
                    <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                    <Tooltip {...CHART_TOOLTIP_STYLE} />
                    <Bar dataKey="value" name="Tasks" radius={[6, 6, 0, 0]}>
                      {taskStatusDist.map((entry) => (
                        <Cell key={entry.name} fill={entry.color} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              )}
            </CardContent>
          </Card>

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
                    ? 'Completed vs remaining tasks per month'
                    : trendMode === 'weekly'
                      ? 'Completed vs remaining tasks per week'
                      : 'Completed vs remaining tasks per day'}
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
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={trendData}>
                    <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
                    <XAxis dataKey="dayLabel" tick={{ fontSize: 11 }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                    <Tooltip {...CHART_TOOLTIP_STYLE} />
                    <Legend />
                    <Bar
                      dataKey="completedTasks"
                      name="Completed"
                      stackId="a"
                      fill="#15803d"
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
