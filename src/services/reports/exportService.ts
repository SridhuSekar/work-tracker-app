import { format } from 'date-fns'
import type { jsPDF as JsPdfType } from 'jspdf'
import {
  computeUniqueTicketStats,
  type DashboardSummary,
  type DistributionSlice,
  type TicketTypeGroup,
  type UniqueTicketReportRow,
} from '@/services/reports/reportUtils'
import type { AttendanceRecord, MonthlyNote, TaskRecord } from '@/types/database'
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

function parseCssColorToRgb(raw: string | null | undefined): RgbColor | null {
  if (!raw) return null
  const trimmed = raw.trim()
  if (trimmed.startsWith('#')) {
    const clean = trimmed.slice(1)
    if (/^[0-9a-f]{3}$/i.test(clean) || /^[0-9a-f]{6}$/i.test(clean)) {
      return hexToRgb(trimmed)
    }
    return null
  }
  const rgbMatch = trimmed.match(/^rgba?\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})/i)
  if (rgbMatch) {
    return [
      Math.min(255, Number(rgbMatch[1])),
      Math.min(255, Number(rgbMatch[2])),
      Math.min(255, Number(rgbMatch[3])),
    ]
  }
  return null
}

interface PdfStyledSegment {
  text: string
  bold: boolean
  italic: boolean
  color: RgbColor | null
}

function parseHtmlToStyledLines(html: string): PdfStyledSegment[][] {
  const trimmed = html.trim()
  if (!trimmed) return []

  if (!/<[a-z][\s\S]*>/i.test(trimmed)) {
    return trimmed
      .replace(/&nbsp;/gi, ' ')
      .split(/\r?\n/)
      .map((line) => [{ text: line, bold: false, italic: false, color: null }])
  }

  const parsed = new DOMParser().parseFromString(trimmed, 'text/html')
  const lines: PdfStyledSegment[][] = [[]]

  const pushBreak = () => {
    if (lines[lines.length - 1].length > 0) {
      lines.push([])
    }
  }

  const walk = (node: Node, state: { bold: boolean; italic: boolean; color: RgbColor | null }) => {
    if (node.nodeType === Node.TEXT_NODE) {
      const text = (node.textContent ?? '').replace(/\u00a0/g, ' ')
      if (text) {
        lines[lines.length - 1].push({ text, ...state })
      }
      return
    }
    if (node.nodeType !== Node.ELEMENT_NODE) return

    const el = node as Element
    const tag = el.tagName.toLowerCase()
    if (tag === 'br') {
      lines.push([])
      return
    }

    const style = el.getAttribute('style') ?? ''
    const nextState = {
      bold: state.bold || tag === 'strong' || tag === 'b' || /font-weight\s*:\s*(bold|[6-9]00)/i.test(style),
      italic: state.italic || tag === 'em' || tag === 'i' || /font-style\s*:\s*italic/i.test(style),
      color:
        parseCssColorToRgb(
          (tag === 'font' ? el.getAttribute('color') : null) ??
            style.match(/(?:^|;)\s*color\s*:\s*([^;]+)/i)?.[1],
        ) ?? state.color,
    }

    const isBlock = tag === 'p' || tag === 'div' || tag === 'li' || tag === 'blockquote'
    if (isBlock && lines[lines.length - 1].length > 0) {
      pushBreak()
    }
    if (tag === 'li') {
      lines[lines.length - 1].push({ text: '• ', ...nextState })
    }

    for (const child of Array.from(el.childNodes)) {
      walk(child, nextState)
    }

    if (isBlock) {
      pushBreak()
    }
  }

  for (const child of Array.from(parsed.body.childNodes)) {
    walk(child, { bold: false, italic: false, color: null })
  }

  while (lines.length > 0 && lines[lines.length - 1].length === 0) {
    lines.pop()
  }
  return lines
}

function wrapStyledLines(
  doc: JsPdfType,
  rawLines: PdfStyledSegment[][],
  maxWidth: number,
): PdfStyledSegment[][] {
  const wrapped: PdfStyledSegment[][] = []

  for (const line of rawLines) {
    if (line.length === 0) {
      wrapped.push([])
      continue
    }

    let currentLine: PdfStyledSegment[] = []
    let currentX = 0

    for (const seg of line) {
      const fontStyle =
        seg.bold && seg.italic ? 'bolditalic' : seg.bold ? 'bold' : seg.italic ? 'italic' : 'normal'
      doc.setFont('helvetica', fontStyle)
      const tokens = seg.text.split(/(\s+)/)

      for (const token of tokens) {
        if (!token) continue
        const tokenWidth = doc.getTextWidth(token)
        if (currentX > 0 && currentX + tokenWidth > maxWidth && token.trim() !== '') {
          wrapped.push(currentLine)
          currentLine = []
          currentX = 0
        }
        if (currentX === 0 && token.trim() === '') continue
        currentLine.push({ ...seg, text: token })
        currentX += tokenWidth
      }
    }

    if (currentLine.length > 0) {
      wrapped.push(currentLine)
    }
  }

  return wrapped.length > 0 ? wrapped : [[{ text: '-', bold: false, italic: false, color: null }]]
}

interface ExportPayload {
  monthLabel: string
  summary: DashboardSummary
  attendanceSummary: DistributionSlice[]
  attendanceByDate: Map<string, AttendanceRecord>
  tasks: TaskRecord[]
  uniqueTickets: UniqueTicketReportRow[]
  taskStatusSummary?: DistributionSlice[]
  ticketsByType: TicketTypeGroup[]
  monthlyNotes?: MonthlyNote[]
  includeAttendanceInPdf?: boolean
  includeStatusBreakdownInPdf?: boolean
  theme?: ThemeMode
  accentColor?: string
}

export async function exportReportToExcel(payload: ExportPayload) {
  const XLSX = await import('xlsx')
  const workbook = XLSX.utils.book_new()

  const summaryRows = [
    ['Growth Sheet Monthly Report', payload.monthLabel],
    [],
    ['Metric', 'Count'],
    ['Total Working Days', payload.summary.totalWorkingDays],
    ['Days Worked', payload.summary.daysWorked],
    ['Leave Days', payload.summary.leaveDays],
    ['Holidays', payload.summary.holidays],
    ['Total Tickets', payload.uniqueTickets.length],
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

  if (payload.monthlyNotes && payload.monthlyNotes.length > 0) {
    const noteRows = payload.monthlyNotes.map((note) => ({
      'Ticket ID': note.ticket_id ?? '-',
      Note: htmlToPlainText(note.content),
      'Updated At': format(new Date(note.updated_at || note.created_at), 'dd-MM-yyyy HH:mm'),
    }))
    const notesSheet = XLSX.utils.json_to_sheet(noteRows)
    XLSX.utils.book_append_sheet(workbook, notesSheet, 'Monthly Notes')
  }

  const fileSlug = payload.monthLabel.toLowerCase().replace(/\s+/g, '-')
  XLSX.writeFile(workbook, `growth-sheet-${fileSlug}.xlsx`)
}

export async function exportReportToPdf(payload: ExportPayload) {
  const [{ default: jsPDF }, { default: autoTable }] = await Promise.all([
    import('jspdf'),
    import('jspdf-autotable'),
  ])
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

  const baseTableTheme = (fontSize: number, cellPadding?: number) => ({
    headStyles: {
      fillColor: accentRgb,
      textColor: accentTextRgb,
      fontStyle: 'bold' as const,
    },
    styles: {
      fontSize,
      ...(cellPadding !== undefined ? { cellPadding } : {}),
      fillColor: palette.bodyBg,
      textColor: palette.bodyText,
      lineColor: palette.borderColor,
      lineWidth: 0.2,
    },
    alternateRowStyles: { fillColor: palette.altRowBg },
    willDrawPage: handleWillDrawPage,
  })

  const pageWidth = doc.internal.pageSize.getWidth()
  const pageHeight = doc.internal.pageSize.getHeight()
  const marginX = 14
  let currentY = 30

  const ensurePageSpace = (neededHeight: number) => {
    if (currentY + neededHeight > pageHeight - 12) {
      doc.addPage()
      const nextPage = doc.getNumberOfPages()
      if (!paintedPages.has(nextPage)) {
        paintedPages.add(nextPage)
        paintPageBackground()
      }
      currentY = 16
    }
  }

  const getLastAutoTableFinalY = (fallback: number) =>
    (doc as JsPdfType & { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? fallback

  const includeAttendance = payload.includeAttendanceInPdf ?? true
  const includeStatusBreakdown = payload.includeStatusBreakdownInPdf ?? true

  // 1 & 2. Monthly Attendance Summary & Ticket Status Breakdown (side-by-side when both enabled)
  if (includeAttendance || includeStatusBreakdown) {
    const bothEnabled = includeAttendance && includeStatusBreakdown
    const halfGap = 6
    const halfWidth = (pageWidth - marginX * 2 - halfGap) / 2
    const topY = currentY
    let attEndY = topY
    let statusEndY = topY

    if (includeAttendance) {
      const leftX = marginX
      const rightMargin = bothEnabled ? pageWidth - (leftX + halfWidth) : marginX

      doc.setFont('helvetica', 'bold')
      doc.setTextColor(...palette.titleText)
      doc.setFontSize(11)
      doc.text('Monthly Attendance Summary', leftX, topY)

      doc.setFont('helvetica', 'normal')
      doc.setTextColor(...palette.mutedText)
      doc.setFontSize(8.5)
      doc.text(
        `Working days: ${payload.summary.totalWorkingDays} | Worked: ${payload.summary.daysWorked} | Leaves: ${payload.summary.leaveDays} | Holidays: ${payload.summary.holidays}`,
        leftX,
        topY + 4.5,
      )

      const attBody =
        payload.attendanceSummary.length > 0
          ? payload.attendanceSummary.map((item) => [
              item.name,
              `${item.value} ${item.value === 1 ? 'day' : 'days'}`,
            ])
          : [['No attendance records for this period', '-']]

      autoTable(doc, {
        startY: topY + 7,
        margin: { left: leftX, right: rightMargin },
        head: [['Attendance Status', 'Days']],
        body: attBody,
        ...baseTableTheme(8.5, 2.5),
      })

      attEndY = getLastAutoTableFinalY(topY + 20)
    }

    if (includeStatusBreakdown) {
      const leftX = bothEnabled ? marginX + halfWidth + halfGap : marginX
      const rightMargin = marginX

      doc.setFont('helvetica', 'bold')
      doc.setTextColor(...palette.titleText)
      doc.setFontSize(11)
      doc.text('Ticket Status Breakdown', leftX, topY)

      doc.setFont('helvetica', 'normal')
      doc.setTextColor(...palette.mutedText)
      doc.setFontSize(8.5)
      doc.text(
        `Total tickets: ${payload.uniqueTickets.length}`,
        leftX,
        topY + 4.5,
      )

      const statusRows = payload.taskStatusSummary
        ? payload.taskStatusSummary
        : (() => {
            const stats = computeUniqueTicketStats(payload.uniqueTickets)
            return [
              { name: 'Completed', value: stats.completedTickets, color: '#10b981' },
              { name: 'In Progress', value: stats.inProgressTickets, color: '#3b82f6' },
              { name: 'Hold', value: stats.onHoldTickets, color: '#f59e0b' },
              { name: 'Blocked', value: stats.blockedTickets, color: '#ef4444' },
            ].filter((item) => item.value > 0)
          })()

      const statusBody =
        statusRows.length > 0
          ? statusRows.map((item) => [
              item.name,
              `${item.value} ${item.value === 1 ? 'ticket' : 'tickets'}`,
            ])
          : [['No tickets for this period', '-']]

      autoTable(doc, {
        startY: topY + 7,
        margin: { left: leftX, right: rightMargin },
        head: [['Status', 'Tickets']],
        body: statusBody,
        ...baseTableTheme(8.5, 2.5),
      })

      statusEndY = getLastAutoTableFinalY(topY + 20)
    }

    currentY = Math.max(attEndY, statusEndY) + 10
  }

  // 3. Monthly Notes (card layout)
  if (payload.monthlyNotes && payload.monthlyNotes.length > 0) {
    const cardWidth = pageWidth - marginX * 2
    const innerPadX = 6
    const maxTextWidth = cardWidth - innerPadX * 2 - 2
    const lineHeight = 4.6

    ensurePageSpace(28)

    doc.setFont('helvetica', 'bold')
    doc.setTextColor(...palette.titleText)
    doc.setFontSize(11)
    const noteWord = payload.monthlyNotes.length === 1 ? 'note' : 'notes'
    doc.text(`Monthly Notes (${payload.monthlyNotes.length} ${noteWord})`, marginX, currentY)
    currentY += 5

    for (const note of payload.monthlyNotes) {
      doc.setFontSize(8.5)
      const styledLines = parseHtmlToStyledLines(note.content)
      const wrappedLines = wrapStyledLines(doc, styledLines, maxTextWidth)
      const headerHeight = 6.5
      const cardHeight = 4 + headerHeight + wrappedLines.length * lineHeight + 3.5

      ensurePageSpace(cardHeight)

      doc.setFillColor(...palette.bodyBg)
      doc.setDrawColor(...palette.borderColor)
      doc.setLineWidth(0.25)
      doc.roundedRect(marginX, currentY, cardWidth, cardHeight, 2.2, 2.2, 'FD')

      doc.setFillColor(...accentRgb)
      doc.roundedRect(marginX, currentY, 1.6, cardHeight, 1, 1, 'F')

      let headerX = marginX + innerPadX
      const headerY = currentY + 6

      if (note.ticket_id) {
        doc.setFont('helvetica', 'bold')
        doc.setFontSize(7.5)
        const pillText = note.ticket_id
        const pillWidth = doc.getTextWidth(pillText) + 5
        doc.setFillColor(...accentRgb)
        doc.roundedRect(headerX, headerY - 3.6, pillWidth, 4.8, 1.2, 1.2, 'F')
        doc.setTextColor(...accentTextRgb)
        doc.text(pillText, headerX + 2.5, headerY)
        headerX += pillWidth + 3
      }

      doc.setFont('helvetica', 'normal')
      doc.setFontSize(7.5)
      doc.setTextColor(...palette.mutedText)
      doc.text(
        format(new Date(note.updated_at || note.created_at), 'dd-MM-yyyy hh:mm a'),
        headerX,
        headerY,
      )

      let textY = currentY + 4 + headerHeight + 2.5
      doc.setFontSize(8.5)
      for (const line of wrappedLines) {
        let cursorX = marginX + innerPadX
        for (const seg of line) {
          const fontStyle =
            seg.bold && seg.italic
              ? 'bolditalic'
              : seg.bold
                ? 'bold'
                : seg.italic
                  ? 'italic'
                  : 'normal'
          doc.setFont('helvetica', fontStyle)
          const segColor = seg.color ?? palette.bodyText
          doc.setTextColor(...segColor)
          doc.text(seg.text, cursorX, textY)
          cursorX += doc.getTextWidth(seg.text)
        }
        textY += lineHeight
      }

      currentY += cardHeight + 3.5
    }

    currentY += 4
  }

  // 4. Ticket Summary by Category
  if (payload.ticketsByType.length === 0) {
    ensurePageSpace(24)
    autoTable(doc, {
      startY: currentY,
      head: [['Ticket ID', 'Project', 'Action Item', 'Days Worked', 'Last Worked', 'Status']],
      body: [['-', '-', 'No tickets recorded for this period', '-', '-', '-']],
      ...baseTableTheme(8, 2.5),
    })
  } else {
    for (const group of payload.ticketsByType) {
      ensurePageSpace(32)

      doc.setFont('helvetica', 'bold')
      doc.setTextColor(...palette.titleText)
      doc.setFontSize(11)
      const ticketWord = group.tickets.length === 1 ? 'ticket' : 'tickets'
      doc.text(
        `${group.type} (${group.tickets.length} ${ticketWord} · ${group.completedCount} completed)`,
        marginX,
        currentY,
      )

      autoTable(doc, {
        startY: currentY + 3,
        head: [['Ticket ID', 'Project', 'Action Item', 'Days Worked', 'Last Worked', 'Status']],
        body: group.tickets.map((ticket) => [
          ticket.ticketId,
          ticket.projectName ?? '-',
          ticket.title,
          String(ticket.daysWorked),
          format(new Date(`${ticket.latestDate}T00:00:00`), 'dd-MM-yyyy'),
          ticket.status,
        ]),
        columnStyles: {
          2: { cellWidth: 115 },
        },
        ...baseTableTheme(8, 2.5),
      })

      currentY = getLastAutoTableFinalY(currentY + 20) + 10
    }
  }

  const fileSlug = payload.monthLabel.toLowerCase().replace(/\s+/g, '-')
  doc.save(`growth-sheet-${fileSlug}.pdf`)
}
