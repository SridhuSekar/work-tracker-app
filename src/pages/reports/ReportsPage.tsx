import { useMemo } from 'react'
import { format } from 'date-fns'
import { AlertCircle, FileSpreadsheet, FileText } from 'lucide-react'
import { MonthYearSelector } from '@/components/common/MonthYearSelector'
import { StatusPill } from '@/components/growth-sheet/StatusPill'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { useMonthContext } from '@/contexts/MonthContext'
import { useTheme } from '@/contexts/ThemeContext'
import { useToast } from '@/contexts/ToastContext'
import { useDropdownOptions } from '@/hooks/useDropdownOptions'
import { useGrowthSheet } from '@/hooks/useGrowthSheet'
import { exportReportToExcel, exportReportToPdf } from '@/services/reports/exportService'
import {
  buildAttendanceDistribution,
  buildTaskStatusDistribution,
  buildTicketBreakdown,
  computeDashboardSummary,
} from '@/services/reports/reportUtils'

export default function ReportsPage() {
  const { month, year } = useMonthContext()
  const { theme, accentColor } = useTheme()
  const { showToast } = useToast()
  const {
    attendanceOptions,
    taskStatusOptions,
    getOptionColor,
    loading: optLoading,
  } = useDropdownOptions()
  const {
    attendanceByDate,
    tasks,
    loading: sheetLoading,
    error,
    reload,
  } = useGrowthSheet(month, year)

  const monthLabel = format(new Date(year, month, 1), 'MMMM yyyy')

  const summary = useMemo(
    () => computeDashboardSummary(month, year, attendanceByDate, tasks),
    [month, year, attendanceByDate, tasks],
  )

  const attendanceSummary = useMemo(
    () => buildAttendanceDistribution(attendanceByDate, attendanceOptions),
    [attendanceByDate, attendanceOptions],
  )

  const taskStatusSummary = useMemo(
    () => buildTaskStatusDistribution(tasks, taskStatusOptions),
    [tasks, taskStatusOptions],
  )

  const ticketBreakdown = useMemo(() => buildTicketBreakdown(tasks), [tasks])

  const handleExportExcel = () => {
    try {
      exportReportToExcel({
        monthLabel,
        summary,
        attendanceSummary,
        attendanceByDate,
        tasks,
      })
      showToast({ title: 'Excel report exported', variant: 'success' })
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Excel export failed'
      showToast({ title: 'Export failed', description: msg, variant: 'error' })
    }
  }

  const handleExportPdf = () => {
    try {
      exportReportToPdf({
        monthLabel,
        summary,
        attendanceSummary,
        attendanceByDate,
        tasks,
        theme,
        accentColor,
      })
      showToast({ title: 'PDF report exported', variant: 'success' })
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'PDF export failed'
      showToast({ title: 'Export failed', description: msg, variant: 'error' })
    }
  }

  const loading = sheetLoading || optLoading

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-lg font-semibold tracking-tight sm:text-2xl">Reports</h1>
          <p className="text-xs text-muted-foreground sm:text-sm">
            Monthly attendance, task breakdown, and Excel/PDF exports for {monthLabel}.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <MonthYearSelector />
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleExportExcel}
            disabled={loading}
          >
            <FileSpreadsheet className="h-4 w-4" />
            <span>Export Excel</span>
          </Button>
          <Button type="button" size="sm" onClick={handleExportPdf} disabled={loading}>
            <FileText className="h-4 w-4" />
            <span>Export PDF</span>
          </Button>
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

      {loading ? (
        <div className="space-y-4">
          <Skeleton className="h-40 w-full rounded-xl" />
          <Skeleton className="h-64 w-full rounded-xl" />
        </div>
      ) : (
        <>
          <div className="grid gap-6 lg:grid-cols-2">
            {/* Monthly Attendance Summary */}
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Monthly Attendance Summary</CardTitle>
                <CardDescription className="text-[13px]">
                  Working days: {summary.totalWorkingDays} | Worked: {summary.daysWorked} | Leaves:{' '}
                  {summary.leaveDays} | Holidays: {summary.holidays}
                </CardDescription>
              </CardHeader>
              <CardContent>
                {attendanceSummary.length === 0 ? (
                  <p className="text-sm text-muted-foreground">
                    No attendance records for {monthLabel}.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {attendanceSummary.map((item) => (
                      <div
                        key={item.name}
                        className="flex items-center justify-between rounded-lg border px-3 py-2 text-sm"
                      >
                        <StatusPill label={item.name} color={item.color} />
                        <span className="font-semibold">
                          {item.value} {item.value === 1 ? 'day' : 'days'}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Task Status Summary */}
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Task Status Breakdown</CardTitle>
                <CardDescription className="text-[13px]">
                  Total: {summary.totalTasks} | Completed: {summary.completedTasks} | In Progress:{' '}
                  {summary.inProgressTasks} | On Hold: {summary.onHoldTasks} | Blocked:{' '}
                  {summary.blockedTasks}
                </CardDescription>
              </CardHeader>
              <CardContent>
                {taskStatusSummary.length === 0 ? (
                  <p className="text-sm text-muted-foreground">No tasks for {monthLabel}.</p>
                ) : (
                  <div className="space-y-2">
                    {taskStatusSummary.map((item) => (
                      <div
                        key={item.name}
                        className="flex items-center justify-between rounded-lg border px-3 py-2 text-sm"
                      >
                        <StatusPill label={item.name} color={item.color} />
                        <span className="font-semibold">
                          {item.value} {item.value === 1 ? 'task' : 'tasks'}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Total Tasks by Ticket */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Tasks by Ticket ID</CardTitle>
              <CardDescription className="text-[13px]">Grouped summary of work logged per ticket</CardDescription>
            </CardHeader>
            <CardContent>
              {ticketBreakdown.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  No tasks recorded for {monthLabel}.
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="border-b text-xs uppercase text-muted-foreground">
                      <tr>
                        <th className="py-2 pr-4">Ticket ID</th>
                        <th className="py-2 pr-4">Latest Action Item</th>
                        <th className="py-2 pr-4 text-right">Completed</th>
                        <th className="py-2 text-right">Total</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y">
                      {ticketBreakdown.map((row) => (
                        <tr key={row.ticketId}>
                          <td className="py-2.5 pr-4 font-mono text-xs font-medium">
                            {row.ticketId}
                          </td>
                          <td className="max-w-md truncate py-2.5 pr-4">{row.latestTitle}</td>
                          <td className="py-2.5 pr-4 text-right">{row.completed}</td>
                          <td className="py-2.5 text-right font-semibold">{row.total}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Daily Task Breakdown */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Daily Task Breakdown</CardTitle>
              <CardDescription className="text-[13px]">Complete log for {monthLabel}</CardDescription>
            </CardHeader>
            <CardContent>
              {tasks.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  No daily tasks recorded for {monthLabel}.
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="border-b text-xs uppercase text-muted-foreground">
                      <tr>
                        <th className="py-2 pr-4">Date</th>
                        <th className="py-2 pr-4">Attendance</th>
                        <th className="py-2 pr-4">Ticket ID</th>
                        <th className="py-2 pr-4">Action Item</th>
                        <th className="py-2">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y">
                      {tasks.map((task) => {
                        const attRec = attendanceByDate.get(task.task_date)
                        const att = attRec
                          ? `${attRec.status}${attRec.notes ? ` (${attRec.notes})` : ''}`
                          : undefined
                        return (
                          <tr key={task.id}>
                            <td className="whitespace-nowrap py-2.5 pr-4 text-xs">
                              {format(new Date(`${task.task_date}T00:00:00`), 'MMM dd, yyyy')}
                            </td>
                            <td className="whitespace-nowrap py-2.5 pr-4 text-xs text-muted-foreground">
                              {att ?? '-'}
                            </td>
                            <td className="whitespace-nowrap py-2.5 pr-4 font-mono text-xs">
                              {task.ticket_id ?? '-'}
                            </td>
                            <td className="max-w-md py-2.5 pr-4">{task.title}</td>
                            <td className="whitespace-nowrap py-2.5">
                              <StatusPill
                                label={task.status}
                                color={getOptionColor('task_status', task.status)}
                              />
                            </td>
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>
        </>
      )}
    </div>
  )
}
