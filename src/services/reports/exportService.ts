import { format } from 'date-fns'
import jsPDF from 'jspdf'
import autoTable from 'jspdf-autotable'
import * as XLSX from 'xlsx'
import type { DashboardSummary, DistributionSlice } from '@/services/reports/reportUtils'
import type { AttendanceRecord, TaskRecord } from '@/types/database'
import { htmlToPlainText } from '@/utils/richText'

interface ExportPayload {
  monthLabel: string
  summary: DashboardSummary
  attendanceSummary: DistributionSlice[]
  attendanceByDate: Map<string, AttendanceRecord>
  tasks: TaskRecord[]
}

export function exportReportToExcel(payload: ExportPayload) {
  const workbook = XLSX.utils.book_new()

  const summaryRows = [
    ['Growth Sheet Monthly Report', payload.monthLabel],
    [],
    ['Metric', 'Count'],
    ['Total Working Days', payload.summary.totalWorkingDays],
    ['Days Worked', payload.summary.daysWorked],
    ['Leave Days', payload.summary.leaveDays],
    ['Holidays', payload.summary.holidays],
    ['Total Tasks', payload.summary.totalTasks],
    ['Completed Tasks', payload.summary.completedTasks],
    ['In Progress Tasks', payload.summary.inProgressTasks],
    ['On Hold Tasks', payload.summary.onHoldTasks],
    ['Blocked Tasks', payload.summary.blockedTasks],
    [],
    ['Attendance Breakdown', 'Days'],
    ...payload.attendanceSummary.map((item) => [item.name, item.value]),
  ]

  const summarySheet = XLSX.utils.aoa_to_sheet(summaryRows)
  XLSX.utils.book_append_sheet(workbook, summarySheet, 'Summary')

  const taskRows = payload.tasks.map((task) => {
    const attRec = payload.attendanceByDate.get(task.task_date)
    const attendanceLabel = attRec
      ? `${attRec.status}${attRec.notes ? ` (${attRec.notes})` : ''}`
      : '-'
    return {
      Date: task.task_date,
      Attendance: attendanceLabel,
    'Ticket ID': task.ticket_id ?? '-',
    Type: task.task_type ?? '-',
    Labels: (task.labels ?? []).join(', ') || '-',
    'Action Item': task.title,
    Status: task.status,
    'Ticket Link': task.ticket_url ?? '-',
    'Frontend PR': task.frontend_pr_url ?? '-',
    'Backend PR': task.backend_pr_url ?? '-',
      Description: htmlToPlainText(task.description ?? ''),
      Comments: htmlToPlainText(task.comments ?? ''),
    }
  })

  const tasksSheet = XLSX.utils.json_to_sheet(
    taskRows.length > 0
      ? taskRows
      : [{ Date: '-', Attendance: '-', 'Ticket ID': '-', 'Action Item': 'No tasks recorded', Status: '-' }],
  )
  XLSX.utils.book_append_sheet(workbook, tasksSheet, 'Daily Tasks')

  const fileSlug = payload.monthLabel.toLowerCase().replace(/\s+/g, '-')
  XLSX.writeFile(workbook, `growth-sheet-${fileSlug}.xlsx`)
}

export function exportReportToPdf(payload: ExportPayload) {
  const doc = new jsPDF({ orientation: 'landscape' })

  doc.setFontSize(16)
  doc.text(`Growth Sheet Report — ${payload.monthLabel}`, 14, 16)
  doc.setFontSize(10)
  doc.text(`Generated on ${format(new Date(), 'MMM dd, yyyy HH:mm')}`, 14, 22)

  autoTable(doc, {
    startY: 28,
    head: [
      [
        'Working Days',
        'Days Worked',
        'Leave Days',
        'Holidays',
        'Total Tasks',
        'Completed',
        'In Progress',
        'On Hold',
        'Blocked',
      ],
    ],
    body: [
      [
        payload.summary.totalWorkingDays,
        payload.summary.daysWorked,
        payload.summary.leaveDays,
        payload.summary.holidays,
        payload.summary.totalTasks,
        payload.summary.completedTasks,
        payload.summary.inProgressTasks,
        payload.summary.onHoldTasks,
        payload.summary.blockedTasks,
      ],
    ],
    styles: { fontSize: 9 },
  })

  const afterSummaryY =
    (doc as jsPDF & { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 52

  autoTable(doc, {
    startY: afterSummaryY + 8,
    head: [['Date', 'Attendance', 'Ticket ID', 'Action Item', 'Status', 'Comments']],
    body:
      payload.tasks.length > 0
        ? payload.tasks.map((t) => {
            const attRec = payload.attendanceByDate.get(t.task_date)
            const attLabel = attRec
              ? `${attRec.status}${attRec.notes ? ` (${attRec.notes})` : ''}`
              : '-'
            return [
              t.task_date,
              attLabel,
              t.ticket_id ?? '-',
              t.title,
              t.status,
              htmlToPlainText(t.comments ?? '').slice(0, 140),
            ]
          })
        : [['-', '-', '-', 'No tasks recorded for this month', '-', '-']],
    styles: { fontSize: 8, cellPadding: 2.5 },
    columnStyles: {
      3: { cellWidth: 75 },
      5: { cellWidth: 95 },
    },
  })

  const fileSlug = payload.monthLabel.toLowerCase().replace(/\s+/g, '-')
  doc.save(`growth-sheet-${fileSlug}.pdf`)
}
