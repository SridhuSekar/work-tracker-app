import { format } from 'date-fns'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { useMonthContext } from '@/contexts/MonthContext'

const MONTHS = Array.from({ length: 12 }, (_, idx) => ({
  value: String(idx),
  label: format(new Date(2026, idx, 1), 'MMMM'),
}))

export function MonthYearSelector() {
  const { month, year, setMonth, setYear } = useMonthContext()
  const currentYear = new Date().getFullYear()
  const years = Array.from({ length: 7 }, (_, idx) => currentYear - 3 + idx)

  return (
    <div className="flex items-center gap-2">
      <Select value={String(month)} onValueChange={(v) => setMonth(Number(v))}>
        <SelectTrigger className="w-[140px]">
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

      <Select value={String(year)} onValueChange={(v) => setYear(Number(v))}>
        <SelectTrigger className="w-[96px]">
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
