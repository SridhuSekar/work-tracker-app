import { format } from 'date-fns'
import jsPDF from 'jspdf'
import autoTable from 'jspdf-autotable'
import * as XLSX from 'xlsx'
import type {
  DashboardSummary,
  DistributionSlice,
  TicketTypeGroup,
  UniqueTicketReportRow,
} from '@/services/reports/reportUtils'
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
  uniqueTickets: UniqueTicketReportRow[]
  ticketsByType: TicketTypeGroup[]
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
    ['Unique Tickets', payload.uniqueTickets.length],
    [],
    ['Attendance Breakdown', 'Days'],
    ...payload.attendanceSummary.map((item) => [item.name, item.value]),
    [],
    ['Tickets by Type', 'Tickets'],
    ...payload.ticketsByType.map((group) => [group.type, group.tickets.length]),
  ]

  const summarySheet = XLSX.utils.aoa_to_sheet(summaryRows)
  XLSX.utils.book_append_sheet(workbook, summarySheet, 'Summary')

  const ticketRows = payload.ticketsByType.flatMap((group) =>
    group.tickets.map((ticket) => ({
      Type: group.type,
      'Ticket ID': ticket.ticketId,
      Project: ticket.projectName ?? '-',
      'Action Item': ticket.title,
      Status: ticket.status,
      'Days Worked': ticket.daysWorked,
      'Last Worked': ticket.latestDate,
      Labels: ticket.labels.join(', ') || '-',
      'Ticket Link': ticket.ticketUrl ?? '-',
      'Frontend PR': ticket.frontendPrUrls.join(', ') || '-',
      'Backend PR': ticket.backendPrUrls.join(', ') || '-',
      Comments: htmlToPlainText(ticket.latestComments ?? ''),
    })),
  )

  const ticketsSheet = XLSX.utils.json_to_sheet(
    ticketRows.length > 0
      ? ticketRows
      : [{ Type: '-', 'Ticket ID': '-', 'Action Item': 'No tickets recorded', Status: '-' }],
  )
  XLSX.utils.book_append_sheet(workbook, ticketsSheet, 'Tickets by Type')

  const fileSlug = payload.monthLabel.toLowerCase().replace(/\s+/g, '-')
  XLSX.writeFile(workbook, `growth-sheet-${fileSlug}.xlsx`)
}

export function exportReportToPdf(payload: ExportPayload) {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' })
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
  doc.text(`Generated on ${format(new Date(), 'dd-MM-yyyy HH:mm')}`, 14, 22)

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

  let currentY =
    ((doc as jsPDF & { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 52) + 10

  if (payload.ticketsByType.length === 0) {
    autoTable(doc, {
      startY: currentY,
      head: [['Ticket ID', 'Project', 'Action Item', 'Days', 'Last Worked', 'Status']],
      body: [['-', '-', 'No tickets recorded for this period', '-', '-', '-']],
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
      willDrawPage: handleWillDrawPage,
    })
  } else {
    const pageHeight = doc.internal.pageSize.getHeight()

    for (const group of payload.ticketsByType) {
      if (currentY > pageHeight - 32) {
        doc.addPage()
        const nextPage = doc.getNumberOfPages()
        if (!paintedPages.has(nextPage)) {
          paintedPages.add(nextPage)
          paintPageBackground()
        }
        currentY = 16
      }

      doc.setTextColor(...palette.titleText)
      doc.setFontSize(11)
      const ticketWord = group.tickets.length === 1 ? 'ticket' : 'tickets'
      doc.text(
        `${group.type} (${group.tickets.length} ${ticketWord} · ${group.completedCount} completed)`,
        14,
        currentY,
      )

      autoTable(doc, {
        startY: currentY + 3,
        head: [['Ticket ID', 'Project', 'Action Item', 'Days', 'Last Worked', 'Status']],
        body: group.tickets.map((ticket) => [
          ticket.ticketId,
          ticket.projectName ?? '-',
          ticket.title,
          String(ticket.daysWorked),
          format(new Date(`${ticket.latestDate}T00:00:00`), 'dd-MM-yyyy'),
          ticket.status,
        ]),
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
          2: { cellWidth: 115 },
        },
        willDrawPage: handleWillDrawPage,
      })

      currentY =
        ((doc as jsPDF & { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ??
          currentY + 20) + 10
    }
  }

  const fileSlug = payload.monthLabel.toLowerCase().replace(/\s+/g, '-')
  doc.save(`growth-sheet-${fileSlug}.pdf`)
}
