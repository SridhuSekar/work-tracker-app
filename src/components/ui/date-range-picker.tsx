import { useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import {
  addMonths,
  eachDayOfInterval,
  endOfMonth,
  endOfWeek,
  format,
  isSameMonth,
  startOfMonth,
  startOfWeek,
  subMonths,
} from 'date-fns'
import { Calendar as CalendarIcon, ChevronLeft, ChevronRight, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { AppTooltip } from '@/components/ui/tooltip'
import { cn } from '@/utils/cn'

interface DateRangePickerProps {
  startDate: string
  endDate: string
  defaultMonth: number
  defaultYear: number
  defaultStartDate?: string
  defaultEndDate?: string
  onChange: (startDate: string, endDate: string) => void
  className?: string
}

const WEEKDAYS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa']

function normalizeRange(a: string, b: string): [string, string] {
  return a <= b ? [a, b] : [b, a]
}

export function DateRangePicker({
  startDate,
  endDate,
  defaultMonth,
  defaultYear,
  defaultStartDate,
  defaultEndDate,
  onChange,
  className,
}: DateRangePickerProps) {
  const showClear =
    Boolean(startDate || endDate) &&
    !(
      defaultStartDate !== undefined &&
      defaultEndDate !== undefined &&
      startDate === defaultStartDate &&
      endDate === defaultEndDate
    )
  const [open, setOpen] = useState(false)
  const [viewDate, setViewDate] = useState(() => new Date(defaultYear, defaultMonth, 1))
  const [anchorDate, setAnchorDate] = useState<string | null>(null)
  const [hoverDate, setHoverDate] = useState<string | null>(null)
  const [isDragging, setIsDragging] = useState(false)
  const didDragRef = useRef(false)
  const containerRef = useRef<HTMLDivElement>(null)
  const popoverRef = useRef<HTMLDivElement>(null)
  const [popoverPos, setPopoverPos] = useState<{ top: number; left: number }>({
    top: 0,
    left: 12,
  })

  const computePopoverPosition = (rect: DOMRect) => {
    const popoverWidth = Math.min(288, window.innerWidth - 24)
    const idealLeft = rect.right >= window.innerWidth / 2 ? rect.right - popoverWidth : rect.left
    const clampedLeft = Math.max(12, Math.min(idealLeft, window.innerWidth - popoverWidth - 12))
    return {
      top: rect.bottom + 6,
      left: clampedLeft,
    }
  }

  useEffect(() => {
    if (!open) return

    const updatePosition = () => {
      const rect = containerRef.current?.getBoundingClientRect()
      if (!rect) return
      setPopoverPos(computePopoverPosition(rect))
    }

    const handleOutside = (e: MouseEvent) => {
      const target = e.target as Node
      if (
        containerRef.current &&
        !containerRef.current.contains(target) &&
        (!popoverRef.current || !popoverRef.current.contains(target))
      ) {
        setOpen(false)
        setAnchorDate(null)
        setHoverDate(null)
        setIsDragging(false)
      }
    }

    window.addEventListener('resize', updatePosition)
    window.addEventListener('scroll', updatePosition, true)
    document.addEventListener('mousedown', handleOutside)
    return () => {
      window.removeEventListener('resize', updatePosition)
      window.removeEventListener('scroll', updatePosition, true)
      document.removeEventListener('mousedown', handleOutside)
    }
  }, [open])

  useEffect(() => {
    if (!isDragging) return
    const handleMouseUp = () => {
      if (isDragging && anchorDate) {
        const end = hoverDate ?? anchorDate
        if (didDragRef.current) {
          const [s, e] = normalizeRange(anchorDate, end)
          onChange(s, e)
          setAnchorDate(null)
          setHoverDate(null)
          setOpen(false)
        }
      }
      setIsDragging(false)
    }
    window.addEventListener('mouseup', handleMouseUp)
    return () => window.removeEventListener('mouseup', handleMouseUp)
  }, [isDragging, anchorDate, hoverDate, onChange])

  const calendarDays = useMemo(() => {
    const start = startOfWeek(startOfMonth(viewDate))
    const end = endOfWeek(endOfMonth(viewDate))
    return eachDayOfInterval({ start, end })
  }, [viewDate])

  const [previewStart, previewEnd] = useMemo(() => {
    if (anchorDate) {
      return normalizeRange(anchorDate, hoverDate ?? anchorDate)
    }
    if (startDate && endDate) {
      return normalizeRange(startDate, endDate)
    }
    if (startDate) return [startDate, startDate]
    return ['', '']
  }, [anchorDate, hoverDate, startDate, endDate])

  const handleDayMouseDown = (dateStr: string) => {
    if (anchorDate && !isDragging) {
      const [s, e] = normalizeRange(anchorDate, dateStr)
      onChange(s, e)
      setAnchorDate(null)
      setHoverDate(null)
      setOpen(false)
      return
    }
    didDragRef.current = false
    setAnchorDate(dateStr)
    setHoverDate(dateStr)
    setIsDragging(true)
  }

  const handleDayMouseEnter = (dateStr: string) => {
    if (anchorDate) {
      if (isDragging && dateStr !== anchorDate) {
        didDragRef.current = true
      }
      setHoverDate(dateStr)
    }
  }

  const displayLabel = useMemo(() => {
    if (startDate && endDate) {
      if (startDate === endDate) {
        return format(new Date(`${startDate}T00:00:00`), 'MMM dd, yyyy')
      }
      return `${format(new Date(`${startDate}T00:00:00`), 'MMM dd')} – ${format(
        new Date(`${endDate}T00:00:00`),
        'MMM dd, yyyy',
      )}`
    }
    if (startDate) {
      return `From ${format(new Date(`${startDate}T00:00:00`), 'MMM dd')}`
    }
    return 'Pick date range'
  }, [startDate, endDate])

  return (
    <div ref={containerRef} className={cn('relative', className)}>
      <div className="relative flex items-center">
        <Button
          type="button"
          variant="outline"
          onClick={() => {
            if (!open) {
              if (!startDate) {
                setViewDate(new Date(defaultYear, defaultMonth, 1))
              }
              const rect = containerRef.current?.getBoundingClientRect()
              if (rect) {
                setPopoverPos(computePopoverPosition(rect))
              }
            }
            setOpen((o) => !o)
          }}
          className={cn(
            'h-8 w-full justify-start gap-1.5 px-2.5 text-left text-xs font-normal',
            showClear && 'pr-7',
            !startDate && !endDate && 'text-muted-foreground',
          )}
        >
          <CalendarIcon className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
          <span className="truncate">{displayLabel}</span>
        </Button>
        {showClear && (
          <AppTooltip content="Clear date range">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation()
                onChange('', '')
                setAnchorDate(null)
                setHoverDate(null)
              }}
              className="absolute right-1.5 top-1/2 -translate-y-1/2 cursor-pointer rounded p-0.5 text-muted-foreground hover:bg-accent hover:text-foreground"
              aria-label="Clear date range"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </AppTooltip>
        )}
      </div>

      {open &&
        createPortal(
          <div
            ref={popoverRef}
            style={{ top: popoverPos.top, left: popoverPos.left }}
            className="fixed z-[90] w-72 max-w-[calc(100vw-1.5rem)] select-none rounded-xl border bg-popover p-3 text-popover-foreground shadow-lg will-change-[transform,opacity] animate-[popover-in_140ms_cubic-bezier(0.16,1,0.3,1)_forwards]"
          >
          <div className="mb-2 flex items-center justify-between">
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="h-7 w-7"
              onClick={() => setViewDate((d) => subMonths(d, 1))}
              aria-label="Previous month"
            >
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <span className="text-sm font-semibold">{format(viewDate, 'MMMM yyyy')}</span>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="h-7 w-7"
              onClick={() => setViewDate((d) => addMonths(d, 1))}
              aria-label="Next month"
            >
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>

          <div className="mb-1 grid grid-cols-7 text-center text-[11px] font-medium text-muted-foreground">
            {WEEKDAYS.map((d) => (
              <div key={d} className="py-1">
                {d}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-y-0.5">
            {calendarDays.map((day) => {
              const dateStr = format(day, 'yyyy-MM-dd')
              const inCurrentMonth = isSameMonth(day, viewDate)
              const isStart = Boolean(previewStart && dateStr === previewStart)
              const isEnd = Boolean(previewEnd && dateStr === previewEnd)
              const isInRange = Boolean(
                previewStart && previewEnd && dateStr > previewStart && dateStr < previewEnd,
              )

              return (
                <button
                  key={dateStr}
                  type="button"
                  onMouseDown={() => handleDayMouseDown(dateStr)}
                  onMouseEnter={() => handleDayMouseEnter(dateStr)}
                  className={cn(
                    'flex h-8 w-full items-center justify-center text-xs transition-colors cursor-pointer',
                    !inCurrentMonth && 'text-muted-foreground/40',
                    isInRange && 'bg-primary/15 text-foreground',
                    (isStart || isEnd) && 'bg-primary font-semibold text-primary-foreground',
                    isStart && isEnd && 'rounded-md',
                    isStart && !isEnd && 'rounded-l-md',
                    isEnd && !isStart && 'rounded-r-md',
                    !isStart && !isEnd && !isInRange && 'rounded-md hover:bg-accent',
                  )}
                >
                  {format(day, 'd')}
                </button>
              )
            })}
          </div>

          <p className="mt-2 border-t pt-2 text-center text-[11px] text-muted-foreground">
            Click two dates or click &amp; drag to select a range
          </p>
        </div>,
          document.body,
        )}
    </div>
  )
}
