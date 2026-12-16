import { useMemo, useState } from 'react'
import { eachMonthOfInterval, format } from 'date-fns'
import { AlertCircle, ExternalLink, FileSpreadsheet, FileText, StickyNote } from 'lucide-react'
import { ProjectIcon } from '@/components/common/ProjectIcon'
import { FormattedText } from '@/components/growth-sheet/FormattedText'
import { StatusPill } from '@/components/growth-sheet/StatusPill'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { useAuth } from '@/contexts/AuthContext'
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

function PdfIncludeSwitch({
  checked,
  onToggle,
}: {
  checked: boolean
  onToggle: () => void
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={onToggle}
      className="inline-flex shrink-0 cursor-pointer items-center gap-2 rounded-lg border bg-background/70 px-2.5 py-1.5 text-xs font-medium transition-colors hover:bg-accent/60"
    >
      <span className="text-muted-foreground">Include in PDF</span>
      <span
        className={`relative inline-flex h-4 w-7 shrink-0 items-center rounded-full transition-colors duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
          checked ? 'bg-primary' : 'bg-muted-foreground/30'
        }`}
      >
        <span
          className={`inline-block h-3 w-3 rounded-full bg-white shadow-xs transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
            checked ? 'translate-x-3.5' : 'translate-x-0.5'
          }`}
        />
      </span>
    </button>
  )
}

export default function ReportsPage() {
  const { month, year, reportStartDate: startDate, reportEndDate: endDate } = useMonthContext()
  const { profile } = useAuth()
  const { theme, accentColor } = useTheme()
  const { showToast } = useToast()
  const [includeAttendanceInPdf, setIncludeAttendanceInPdf] = useState(true)
  const [includeStatusBreakdownInPdf, setIncludeStatusBreakdownInPdf] = useState(true)
  const [includeNotesInPdf, setIncludeNotesInPdf] = useState(true)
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

  const monthlyNotes = useMemo(() => {
    const notesMap = profile?.preferences?.monthly_notes
    if (!notesMap) return []
    const s = new Date(`${startDate}T00:00:00`)
    const e = new Date(`${endDate}T00:00:00`)
    if (Number.isNaN(s.getTime()) || Number.isNaN(e.getTime()) || s > e) return []

    const months = eachMonthOfInterval({ start: s, end: e })
    const collected = months.flatMap((m) => notesMap[format(m, 'yyyy-MM')] ?? [])
    return collected.sort((a, b) =>
      (b.updated_at || b.created_at).localeCompare(a.updated_at || a.created_at),
    )
  }, [profile?.preferences?.monthly_notes, startDate, endDate])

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
        monthlyNotes,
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
        taskStatusSummary,
        ticketsByType,
        monthlyNotes: includeNotesInPdf ? monthlyNotes : undefined,
        includeAttendanceInPdf,
        includeStatusBreakdownInPdf,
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
    <div className="space-y-3">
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
          <div className="grid gap-3 sm:gap-4 lg:grid-cols-2">
            {/* Monthly Attendance Summary */}
            <Card>
              <CardHeader className="flex flex-row items-start justify-between gap-3 space-y-0">
                <div className="space-y-1">
                  <CardTitle className="text-base">Monthly Attendance Summary</CardTitle>
                  <CardDescription className="text-[13px]">
                    Working days: {summary.totalWorkingDays} | Worked: {summary.daysWorked} | Leaves:{' '}
                    {summary.leaveDays} | Holidays: {summary.holidays}
                  </CardDescription>
                </div>
                <PdfIncludeSwitch
                  checked={includeAttendanceInPdf}
                  onToggle={() => setIncludeAttendanceInPdf((prev) => !prev)}
                />
              </CardHeader>
              <CardContent>
                {attendanceSummary.length === 0 ? (
                  <p className="text-sm text-muted-foreground">
                    No attendance records for {monthLabel}.
                  </p>
                ) : (
                  <div className="space-y-1.5">
                    {attendanceSummary.map((item) => (
                      <div
                        key={item.name}
                        className="flex items-center justify-between rounded-lg border px-3 py-1.5 text-sm"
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
              <CardHeader className="flex flex-row items-start justify-between gap-3 space-y-0">
                <div className="space-y-1">
                  <CardTitle className="text-base">Ticket Status Breakdown</CardTitle>
                  <CardDescription className="text-[13px]">
                    Total tickets in {monthLabel}: {uniqueTickets.length}
                  </CardDescription>
                </div>
                <PdfIncludeSwitch
                  checked={includeStatusBreakdownInPdf}
                  onToggle={() => setIncludeStatusBreakdownInPdf((prev) => !prev)}
                />
              </CardHeader>
              <CardContent>
                {taskStatusSummary.length === 0 ? (
                  <p className="text-sm text-muted-foreground">No tickets for {monthLabel}.</p>
                ) : (
                  <div className="space-y-1.5">
                    {taskStatusSummary.map((item) => (
                      <div
                        key={item.name}
                        className="flex items-center justify-between rounded-lg border px-3 py-1.5 text-sm"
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

          {monthlyNotes.length > 0 && (
            <Card>
              <CardHeader className="flex flex-row items-center justify-between gap-3 space-y-0">
                <div className="space-y-1">
                  <CardTitle className="flex items-center gap-2 text-base">
                    <StickyNote className="h-4 w-4 text-primary" />
                    <span>Monthly Notes</span>
                  </CardTitle>
                  <CardDescription className="text-[13px]">
                    {monthlyNotes.length} {monthlyNotes.length === 1 ? 'note' : 'notes'} recorded
                    for {monthLabel}
                  </CardDescription>
                </div>
                <PdfIncludeSwitch
                  checked={includeNotesInPdf}
                  onToggle={() => setIncludeNotesInPdf((prev) => !prev)}
                />
              </CardHeader>
              <CardContent className="space-y-2">
                {monthlyNotes.map((note) => (
                  <div
                    key={note.id}
                    className="rounded-xl border bg-background/60 px-3 py-2.5 text-sm"
                  >
                    <div className="mb-1.5 flex flex-wrap items-center gap-2">
                      {note.ticket_id && (
                        <span className="inline-flex items-center rounded-md border border-primary/25 bg-primary/10 px-2 py-0.5 font-mono text-[11px] font-semibold text-primary">
                          {note.ticket_id}
                        </span>
                      )}
                      <span className="text-[11px] text-muted-foreground">
                        {format(
                          new Date(note.updated_at || note.created_at),
                          'dd MMM yyyy, hh:mm a',
                        )}
                      </span>
                    </div>
                    <FormattedText
                      content={note.content}
                      className="text-xs text-foreground/95 sm:text-sm"
                    />
                  </div>
                ))}
              </CardContent>
            </Card>
          )}

          {/* Tickets Categorized by Ticket Type (Deduplicated by Ticket ID) */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Ticket Summary by Category</CardTitle>
              <CardDescription className="text-[13px]">
                Tickets grouped by type for {monthLabel}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {ticketsByType.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  No tickets recorded for {monthLabel}.
                </p>
              ) : (
                ticketsByType.map((group) => (
                  <div key={group.type} className="space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b pb-1.5">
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
                            <th className="whitespace-nowrap py-2 pr-4">Days Worked</th>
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
                              <td className="max-w-md py-2 pr-4">{row.title}</td>
                              <td className="whitespace-nowrap py-2 pr-4 text-xs">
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
                              <td className="whitespace-nowrap py-2 pr-4 text-xs text-muted-foreground">
                                {row.daysWorked} {row.daysWorked === 1 ? 'day' : 'days'}
                              </td>
                              <td className="whitespace-nowrap py-2 pr-4 text-xs text-muted-foreground">
                                {format(new Date(`${row.latestDate}T00:00:00`), 'MMM dd, yyyy')}
                              </td>
                              <td className="whitespace-nowrap py-2">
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
