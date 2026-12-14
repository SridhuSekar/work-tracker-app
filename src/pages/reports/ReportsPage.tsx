import { useMemo } from 'react'
import { format } from 'date-fns'
import { AlertCircle, ExternalLink, FileSpreadsheet, FileText } from 'lucide-react'
import { ProjectIcon } from '@/components/common/ProjectIcon'
import { StatusPill } from '@/components/growth-sheet/StatusPill'
import { Badge } from '@/components/ui/badge'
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
  buildTicketsByType,
  buildUniqueMonthlyTickets,
  buildUniqueStatusDistribution,
  computeRangeSummary,
} from '@/services/reports/reportUtils'

export default function ReportsPage() {
  const { month, year, reportStartDate: startDate, reportEndDate: endDate } = useMonthContext()
  const { theme, accentColor } = useTheme()
  const { showToast } = useToast()
  const {
    attendanceOptions,
    taskStatusOptions,
    taskTypeOptions,
    getOptionColor,
    loading: optLoading,
  } = useDropdownOptions()
  const {
    attendanceByDate,
    tasks,
    loading: sheetLoading,
    error,
    reload,
  } = useGrowthSheet(month, year, startDate, endDate)

  const monthLabel = `${format(new Date(`${startDate}T00:00:00`), 'MMM dd, yyyy')} – ${format(new Date(`${endDate}T00:00:00`), 'MMM dd, yyyy')}`

  const summary = useMemo(
    () => computeRangeSummary(startDate, endDate, attendanceByDate, tasks),
    [startDate, endDate, attendanceByDate, tasks],
  )

  const attendanceSummary = useMemo(
    () => buildAttendanceDistribution(attendanceByDate, attendanceOptions),
    [attendanceByDate, attendanceOptions],
  )

  const uniqueTickets = useMemo(() => buildUniqueMonthlyTickets(tasks), [tasks])

  const taskStatusSummary = useMemo(
    () =>
      buildUniqueStatusDistribution(uniqueTickets, taskStatusOptions).filter(
        (item) => item.value > 0,
      ),
    [uniqueTickets, taskStatusOptions],
  )

  const ticketsByType = useMemo(
    () => buildTicketsByType(uniqueTickets, taskTypeOptions),
    [uniqueTickets, taskTypeOptions],
  )

  const handleExportExcel = async () => {
    try {
      await exportReportToExcel({
        monthLabel,
        summary,
        attendanceSummary,
        attendanceByDate,
        tasks,
        uniqueTickets,
        ticketsByType,
      })
      showToast({ title: 'Excel report exported', variant: 'success' })
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Excel export failed'
      showToast({ title: 'Export failed', description: msg, variant: 'error' })
    }
  }

  const handleExportPdf = async () => {
    try {
      await exportReportToPdf({
        monthLabel,
        summary,
        attendanceSummary,
        attendanceByDate,
        tasks,
        uniqueTickets,
        ticketsByType,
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
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void handleExportExcel()}
            disabled={loading}
          >
            <FileSpreadsheet className="h-4 w-4" />
            <span>Export Excel</span>
          </Button>
          <Button type="button" size="sm" onClick={() => void handleExportPdf()} disabled={loading}>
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

            {/* Task Status Summary (Unique Tickets) */}
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Ticket Status Breakdown</CardTitle>
                <CardDescription className="text-[13px]">
                  Unique tickets in {monthLabel}: {uniqueTickets.length}
                </CardDescription>
              </CardHeader>
              <CardContent>
                {taskStatusSummary.length === 0 ? (
                  <p className="text-sm text-muted-foreground">No tickets for {monthLabel}.</p>
                ) : (
                  <div className="space-y-2">
                    {taskStatusSummary.map((item) => (
                      <div
                        key={item.name}
                        className="flex items-center justify-between rounded-lg border px-3 py-2 text-sm"
                      >
                        <StatusPill label={item.name} color={item.color} />
                        <span className="font-semibold">
                          {item.value} {item.value === 1 ? 'ticket' : 'tickets'}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Tickets Categorized by Ticket Type (Deduplicated by Ticket ID) */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Ticket Summary by Category</CardTitle>
              <CardDescription className="text-[13px]">
                Unique tickets grouped by type for {monthLabel}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              {ticketsByType.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  No tickets recorded for {monthLabel}.
                </p>
              ) : (
                ticketsByType.map((group) => (
                  <div key={group.type} className="space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b pb-2">
                      <div className="flex items-center gap-2">
                        <StatusPill label={group.type} color={group.color} />
                        <Badge variant="secondary">
                          {group.tickets.length}{' '}
                          {group.tickets.length === 1 ? 'ticket' : 'tickets'}
                        </Badge>
                      </div>
                      <span className="text-xs text-muted-foreground">
                        {group.completedCount} completed
                      </span>
                    </div>

                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-sm">
                        <thead className="border-b text-xs uppercase text-muted-foreground">
                          <tr>
                            <th className="py-2 pr-4">Ticket ID</th>
                            <th className="py-2 pr-4">Action Item</th>
                            <th className="py-2 pr-4">Project</th>
                            <th className="py-2 pr-4 text-right">Days</th>
                            <th className="py-2 pr-4">Last Worked</th>
                            <th className="py-2">Status</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y">
                          {group.tickets.map((row) => (
                            <tr key={row.key}>
                              <td className="whitespace-nowrap py-2.5 pr-4 font-mono text-xs font-medium">
                                {row.ticketUrl ? (
                                  <a
                                    href={row.ticketUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center gap-1 text-primary hover:underline"
                                  >
                                    <span>{row.ticketId}</span>
                                    <ExternalLink className="h-3 w-3 shrink-0" />
                                  </a>
                                ) : (
                                  row.ticketId
                                )}
                              </td>
                              <td className="max-w-md py-2.5 pr-4">{row.title}</td>
                              <td className="whitespace-nowrap py-2.5 pr-4 text-xs">
                                {row.projectName ? (
                                  <span className="inline-flex items-center gap-1.5">
                                    <ProjectIcon
                                      color={getOptionColor('project', row.projectName)}
                                      className="h-3.5 w-3.5 shrink-0"
                                    />
                                    <span>{row.projectName}</span>
                                  </span>
                                ) : (
                                  <span className="text-muted-foreground">-</span>
                                )}
                              </td>
                              <td className="whitespace-nowrap py-2.5 pr-4 text-right text-xs text-muted-foreground">
                                {row.daysWorked} {row.daysWorked === 1 ? 'day' : 'days'}
                              </td>
                              <td className="whitespace-nowrap py-2.5 pr-4 text-xs text-muted-foreground">
                                {format(new Date(`${row.latestDate}T00:00:00`), 'MMM dd, yyyy')}
                              </td>
                              <td className="whitespace-nowrap py-2.5">
                                <StatusPill
                                  label={row.status}
                                  color={getOptionColor('task_status', row.status)}
                                />
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </>
      )}
    </div>
  )
}
