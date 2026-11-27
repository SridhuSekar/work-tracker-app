import { useMemo } from 'react'
import { format } from 'date-fns'
import {
  AlertCircle,
  CalendarCheck2,
  CalendarDays,
  CalendarOff,
  CheckCircle2,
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
  computeDashboardSummary,
} from '@/services/reports/reportUtils'

export default function DashboardPage() {
  const { month, year } = useMonthContext()
  const { attendanceOptions, taskStatusOptions, loading: optLoading } = useDropdownOptions()
  const {
    attendanceByDate,
    tasks,
    loading: sheetLoading,
    error,
    reload,
  } = useGrowthSheet(month, year)

  const summary = useMemo(
    () => computeDashboardSummary(month, year, attendanceByDate, tasks),
    [month, year, attendanceByDate, tasks],
  )

  const dailyData = useMemo(() => buildDailyChartData(month, year, tasks), [month, year, tasks])

  const attendanceDist = useMemo(
    () => buildAttendanceDistribution(attendanceByDate, attendanceOptions),
    [attendanceByDate, attendanceOptions],
  )

  const taskStatusDist = useMemo(
    () => buildTaskStatusDistribution(tasks, taskStatusOptions),
    [tasks, taskStatusOptions],
  )

  const loading = sheetLoading || optLoading
  const monthLabel = format(new Date(year, month, 1), 'MMMM yyyy')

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

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Dashboard</h1>
          <p className="text-sm text-muted-foreground">
            Monthly overview of attendance and task progress for {monthLabel}.
          </p>
        </div>
        <MonthYearSelector />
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
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <Skeleton key={i} className="h-24 w-full rounded-xl" />
          ))}
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {statCards.map(({ label, value, icon: Icon }) => (
            <Card key={label}>
              <CardContent className="flex items-center justify-between p-5">
                <div>
                  <p className="text-xs font-medium text-muted-foreground">{label}</p>
                  <p className="mt-1 text-2xl font-bold tracking-tight">{value}</p>
                </div>
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
                  <Icon className="h-5 w-5" />
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Charts */}
      {loading ? (
        <div className="grid gap-6 lg:grid-cols-2">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-80 w-full rounded-xl" />
          ))}
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle>Daily Task Completion Trends</CardTitle>
              <CardDescription>Total vs completed tasks across {monthLabel}</CardDescription>
            </CardHeader>
            <CardContent className="h-72">
              {tasks.length === 0 ? (
                <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
                  No tasks recorded for {monthLabel}.
                </div>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={dailyData}>
                    <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
                    <XAxis dataKey="dayLabel" tick={{ fontSize: 11 }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                    <Tooltip />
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
            <CardHeader>
              <CardTitle>Monthly Attendance Distribution</CardTitle>
              <CardDescription>Breakdown of recorded attendance statuses</CardDescription>
            </CardHeader>
            <CardContent className="h-72">
              {attendanceDist.length === 0 ? (
                <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
                  No attendance entries recorded for {monthLabel}.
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
                    <Tooltip />
                    <Legend />
                  </PieChart>
                </ResponsiveContainer>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Task Status Distribution</CardTitle>
              <CardDescription>Tasks grouped by current status</CardDescription>
            </CardHeader>
            <CardContent className="h-72">
              {taskStatusDist.length === 0 ? (
                <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
                  No tasks recorded for {monthLabel}.
                </div>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={taskStatusDist}>
                    <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
                    <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                    <Tooltip />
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
            <CardHeader>
              <CardTitle>Daily Productivity Overview</CardTitle>
              <CardDescription>Completed vs remaining tasks per day</CardDescription>
            </CardHeader>
            <CardContent className="h-72">
              {tasks.length === 0 ? (
                <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
                  No tasks recorded for {monthLabel}.
                </div>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={dailyData}>
                    <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
                    <XAxis dataKey="dayLabel" tick={{ fontSize: 11 }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                    <Tooltip />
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
