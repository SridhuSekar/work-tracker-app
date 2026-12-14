import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react'
import { endOfMonth, format, startOfMonth } from 'date-fns'

interface MonthContextValue {
  month: number // 0-indexed (0 = Jan, 11 = Dec)
  year: number
  setMonth: (month: number) => void
  setYear: (year: number) => void
  setMonthYear: (month: number, year: number) => void
  goToPreviousMonth: () => void
  goToNextMonth: () => void
  reportStartDate: string
  reportEndDate: string
  setReportDateRange: (startDate: string, endDate: string) => void
}

const MonthContext = createContext<MonthContextValue | undefined>(undefined)

const DEFAULT_MONTH_PREF_KEY = 'growth-sheet-default-month'

export function MonthProvider({ children }: { children: ReactNode }) {
  const now = new Date()
  const pref = localStorage.getItem(DEFAULT_MONTH_PREF_KEY)
  const initialDate =
    pref === 'previous' ? new Date(now.getFullYear(), now.getMonth() - 1, 1) : now

  const [month, setMonth] = useState<number>(initialDate.getMonth())
  const [year, setYear] = useState<number>(initialDate.getFullYear())
  const [reportStartDate, setReportStartDate] = useState<string>(() =>
    format(startOfMonth(initialDate), 'yyyy-MM-dd'),
  )
  const [reportEndDate, setReportEndDate] = useState<string>(() =>
    format(endOfMonth(initialDate), 'yyyy-MM-dd'),
  )

  const setReportDateRange = useCallback(
    (nextStart: string, nextEnd: string) => {
      if (!nextStart || !nextEnd) {
        const base = new Date(year, month, 1)
        setReportStartDate(format(startOfMonth(base), 'yyyy-MM-dd'))
        setReportEndDate(format(endOfMonth(base), 'yyyy-MM-dd'))
        return
      }
      setReportStartDate(nextStart)
      setReportEndDate(nextEnd)
    },
    [month, year],
  )

  const setMonthYear = useCallback((newMonth: number, newYear: number) => {
    setMonth(newMonth)
    setYear(newYear)
  }, [setMonth, setYear])

  const goToPreviousMonth = useCallback(() => {
    if (month === 0) {
      setMonth(11)
      setYear((y) => y - 1)
    } else {
      setMonth((m) => m - 1)
    }
  }, [month, setMonth, setYear])

  const goToNextMonth = useCallback(() => {
    if (month === 11) {
      setMonth(0)
      setYear((y) => y + 1)
    } else {
      setMonth((m) => m + 1)
    }
  }, [month, setMonth, setYear])

  const contextValue = useMemo(
    () => ({
      month,
      year,
      setMonth,
      setYear,
      setMonthYear,
      goToPreviousMonth,
      goToNextMonth,
      reportStartDate,
      reportEndDate,
      setReportDateRange,
    }),
    [
      month,
      year,
      setMonth,
      setYear,
      setMonthYear,
      goToPreviousMonth,
      goToNextMonth,
      reportStartDate,
      reportEndDate,
      setReportDateRange,
    ],
  )

  return (
    <MonthContext.Provider value={contextValue}>
      {children}
    </MonthContext.Provider>
  )
}

// eslint-disable-next-line react-refresh/only-export-components
export function useMonthContext() {
  const ctx = useContext(MonthContext)
  if (!ctx) throw new Error('useMonthContext must be used within a MonthProvider')
  return ctx
}
