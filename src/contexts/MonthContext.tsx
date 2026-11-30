import { createContext, useContext, useState, type ReactNode } from 'react'

interface MonthContextValue {
  month: number // 0-indexed (0 = Jan, 11 = Dec)
  year: number
  setMonth: (month: number) => void
  setYear: (year: number) => void
  setMonthYear: (month: number, year: number) => void
  goToPreviousMonth: () => void
  goToNextMonth: () => void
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

  const setMonthYear = (newMonth: number, newYear: number) => {
    setMonth(newMonth)
    setYear(newYear)
  }

  const goToPreviousMonth = () => {
    if (month === 0) {
      setMonth(11)
      setYear((y) => y - 1)
    } else {
      setMonth((m) => m - 1)
    }
  }

  const goToNextMonth = () => {
    if (month === 11) {
      setMonth(0)
      setYear((y) => y + 1)
    } else {
      setMonth((m) => m + 1)
    }
  }

  return (
    <MonthContext.Provider
      value={{
        month,
        year,
        setMonth,
        setYear,
        setMonthYear,
        goToPreviousMonth,
        goToNextMonth,
      }}
    >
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
