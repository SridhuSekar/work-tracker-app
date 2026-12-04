import { format } from 'date-fns'
import jsPDF from 'jspdf'
import autoTable from 'jspdf-autotable'
import * as XLSX from 'xlsx'
import type { DashboardSummary, DistributionSlice } from '@/services/reports/reportUtils'
import type { AttendanceRecord, TaskRecord } from '@/types/database'
import { htmlToPlainText } from '@/utils/richText'
import type { ThemeMode } from '@/utils/themePresets'

type RgbColor = [number, number, number]

function hexToRgb(hex: string): RgbColor {
  const clean = hex.replace('#', '')
  const normalized =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean
  const parsed = Number.parseInt(normalized, 16)
  if (Number.isNaN(parsed) || normalized.length !== 6) {
    return [37, 99, 235]
  }
  return [(parsed >> 16) & 255, (parsed >> 8) & 255, parsed & 255]
}

function getContrastRgb([r, g, b]: RgbColor): RgbColor {
  const luminance = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255
  return luminance > 0.6 ? [9, 9, 11] : [255, 255, 255]
}

interface ExportPayload {
  monthLabel: string
  summary: DashboardSummary
  attendanceSummary: DistributionSlice[]
  attendanceByDate: Map<string, AttendanceRecord>
  tasks: TaskRecord[]
  theme?: ThemeMode
  accentColor?: string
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
      Project: task.project_name ?? '-',
      'Ticket ID': task.ticket_id ?? '-',
    Type: task.task_type ?? '-',
    Labels: (task.labels ?? []).join(', ') || '-',
    'Action Item': task.title,
    Status: task.status,
    'Ticket Link': task.ticket_url ?? '-',
    'Frontend PR':
      (task.frontend_pr_urls && task.frontend_pr_urls.length > 0
        ? task.frontend_pr_urls.join(', ')
        : task.frontend_pr_url) ?? '-',
    'Backend PR':
      (task.backend_pr_urls && task.backend_pr_urls.length > 0
        ? task.backend_pr_urls.join(', ')
        : task.backend_pr_url) ?? '-',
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
  const isDark = payload.theme === 'dark'
  const accentRgb = hexToRgb(payload.accentColor ?? '#2563eb')
  const accentTextRgb = getContrastRgb(accentRgb)

  const palette = isDark
    ? {
        pageBg: [15, 23, 42] as RgbColor,
        titleText: [248, 250, 252] as RgbColor,
        mutedText: [148, 163, 184] as RgbColor,
        bodyBg: [24, 34, 54] as RgbColor,
        altRowBg: [30, 41, 59] as RgbColor,
        bodyText: [226, 232, 240] as RgbColor,
        borderColor: [51, 65, 85] as RgbColor,
      }
    : {
        pageBg: [255, 255, 255] as RgbColor,
        titleText: [15, 23, 42] as RgbColor,
        mutedText: [100, 116, 139] as RgbColor,
        bodyBg: [255, 255, 255] as RgbColor,
        altRowBg: [248, 250, 252] as RgbColor,
        bodyText: [30, 41, 59] as RgbColor,
        borderColor: [226, 232, 240] as RgbColor,
      }

  const paintPageBackground = () => {
    if (!isDark) return
    const pageWidth = doc.internal.pageSize.getWidth()
    const pageHeight = doc.internal.pageSize.getHeight()
    doc.setFillColor(...palette.pageBg)
    doc.rect(0, 0, pageWidth, pageHeight, 'F')
  }

  const paintedPages = new Set<number>([1])
  paintPageBackground()

  doc.setTextColor(...palette.titleText)
  doc.setFontSize(16)
  doc.text(`Growth Sheet Report — ${payload.monthLabel}`, 14, 16)
  doc.setTextColor(...palette.mutedText)
  doc.setFontSize(10)
  doc.text(`Generated on ${format(new Date(), 'MMM dd, yyyy HH:mm')}`, 14, 22)

  const handleWillDrawPage = (data: { pageNumber: number }) => {
    if (!paintedPages.has(data.pageNumber)) {
      paintedPages.add(data.pageNumber)
      paintPageBackground()
    }
  }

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
    headStyles: {
      fillColor: accentRgb,
      textColor: accentTextRgb,
      fontStyle: 'bold',
    },
    styles: {
      fontSize: 9,
      fillColor: palette.bodyBg,
      textColor: palette.bodyText,
      lineColor: palette.borderColor,
      lineWidth: 0.2,
    },
    alternateRowStyles: { fillColor: palette.altRowBg },
    willDrawPage: handleWillDrawPage,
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
    headStyles: {
      fillColor: accentRgb,
      textColor: accentTextRgb,
      fontStyle: 'bold',
    },
    styles: {
      fontSize: 8,
      cellPadding: 2.5,
      fillColor: palette.bodyBg,
      textColor: palette.bodyText,
      lineColor: palette.borderColor,
      lineWidth: 0.2,
    },
    alternateRowStyles: { fillColor: palette.altRowBg },
    columnStyles: {
      3: { cellWidth: 75 },
      5: { cellWidth: 95 },
    },
    willDrawPage: handleWillDrawPage,
  })

  const fileSlug = payload.monthLabel.toLowerCase().replace(/\s+/g, '-')
  doc.save(`growth-sheet-${fileSlug}.pdf`)
}
