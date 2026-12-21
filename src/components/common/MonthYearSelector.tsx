import { format } from 'date-fns'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { useMonthContext } from '@/contexts/MonthContext'

import { cn } from '@/utils/cn'

const MONTHS = Array.from({ length: 12 }, (_, idx) => ({
  value: String(idx),
  label: format(new Date(2026, idx, 1), 'MMMM'),
}))

export function MonthYearSelector({ hideMonth = false }: { hideMonth?: boolean }) {
  const { month, year, setMonth, setYear } = useMonthContext()
  const currentYear = new Date().getFullYear()
  const years = Array.from({ length: 7 }, (_, idx) => currentYear - 3 + idx)

  return (
    <div className="flex items-center">
      <div
        aria-hidden={hideMonth}
        className={cn(
          'overflow-hidden transition-[width,opacity,margin] duration-200 ease-in-out',
          hideMonth
            ? 'pointer-events-none mr-0 w-0 opacity-0'
            : 'mr-1.5 w-[110px] opacity-100 sm:mr-2 sm:w-[140px]',
        )}
      >
        <Select value={String(month)} onValueChange={(v) => setMonth(Number(v))}>
          <SelectTrigger
            className="w-[110px] px-2.5 text-xs sm:w-[140px] sm:px-3 sm:text-sm"
            tabIndex={hideMonth ? -1 : undefined}
          >
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {MONTHS.map((m) => (
              <SelectItem key={m.value} value={m.value}>
                {m.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <Select value={String(year)} onValueChange={(v) => setYear(Number(v))}>
        <SelectTrigger className="w-[74px] px-2.5 text-xs sm:w-[96px] sm:px-3 sm:text-sm">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {years.map((y) => (
            <SelectItem key={y} value={String(y)}>
              {y}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  )
}
