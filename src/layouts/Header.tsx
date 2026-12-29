import { useState } from 'react'
import { endOfMonth, format, startOfMonth } from 'date-fns'
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Download,
  LogOut,
  Moon,
  Settings,
  Sun,
  User,
} from 'lucide-react'
import { useLocation, useNavigate } from 'react-router-dom'
import { AppBrand } from '@/components/common/AppBrand'
import { AppInstallDialog } from '@/components/common/AppInstallDialog'
import { Button } from '@/components/ui/button'
import { DateRangePicker } from '@/components/ui/date-range-picker'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { useAuth } from '@/contexts/AuthContext'
import { useMonthContext } from '@/contexts/MonthContext'
import { useTheme } from '@/contexts/ThemeContext'
import { useToast } from '@/contexts/ToastContext'
import { usePwaInstall } from '@/hooks/usePwaInstall'
import { cn } from '@/utils/cn'

const SHORT_MONTHS = Array.from({ length: 12 }, (_, idx) =>
  format(new Date(2026, idx, 1), 'MMM'),
)

interface HeaderProps {
  className?: string
}

export function Header({ className }: HeaderProps = {}) {
  const {
    month,
    year,
    setMonthYear,
    goToPreviousMonth,
    goToNextMonth,
    reportStartDate,
    reportEndDate,
    setReportDateRange,
  } = useMonthContext()
  const [monthMenuOpen, setMonthMenuOpen] = useState(false)
  const [installDialogOpen, setInstallDialogOpen] = useState(false)
  const [pickerYear, setPickerYear] = useState(year)
  const { theme, resolvedBackground, toggleTheme } = useTheme()
  const { user, profile, logout } = useAuth()
  const { showToast } = useToast()
  const { canInstallPrompt, isInstalled, promptInstall } = usePwaInstall()
  const navigate = useNavigate()
  const location = useLocation()
  const isReportsPage = location.pathname === '/reports'
  const isGrowthSheetPage = location.pathname === '/growth-sheet'

  const activeMonthLabel = format(new Date(year, month, 1), 'MMMM yyyy')
  const displayName =
    profile?.full_name ??
    (user?.user_metadata?.full_name as string | undefined) ??
    user?.email ??
    'Account'
  const displayEmail = profile?.email ?? user?.email ?? ''
  const avatarUrl =
    profile?.avatar_url ?? (user?.user_metadata?.avatar_url as string | undefined) ?? null

  const handleLogout = async () => {
    try {
      await logout()
      navigate('/login', { replace: true })
    } catch {
      showToast({
        title: 'Sign-out failed',
        description: 'Please try signing out again.',
        variant: 'error',
      })
    }
  }

  return (
    <header
      className={cn(
        'sticky top-0 z-30 flex min-h-14 shrink-0 items-center justify-between gap-2 border-b px-3 pt-[env(safe-area-inset-top)] sm:min-h-16 sm:px-6',
        resolvedBackground
          ? 'not-dark:border-black/10 not-dark:bg-white/25 backdrop-blur-md dark:border-white/12 dark:bg-black/20'
          : 'bg-card/95 backdrop-blur supports-backdrop-filter:bg-card/80',
        className,
      )}
    >
      <div className="flex min-w-0 items-center gap-1.5 sm:gap-3">
        <AppBrand
          className="gap-2 lg:hidden"
          logoClassName="h-7 w-7 sm:h-8 sm:w-8"
          textClassName={cn((isReportsPage || isGrowthSheetPage) && 'hidden sm:block')}
        />

        {isReportsPage ? (
          <DateRangePicker
            startDate={reportStartDate}
            endDate={reportEndDate}
            defaultMonth={month}
            defaultYear={year}
            defaultStartDate={format(startOfMonth(new Date(year, month, 1)), 'yyyy-MM-dd')}
            defaultEndDate={format(endOfMonth(new Date(year, month, 1)), 'yyyy-MM-dd')}
            onChange={setReportDateRange}
            className="w-48 sm:w-56"
          />
        ) : isGrowthSheetPage ? (
          <div className="flex items-center gap-1 rounded-lg border bg-background px-1.5 py-1">
          <Button
            variant="ghost"
            size="icon"
            className="h-7 w-7"
            onClick={goToPreviousMonth}
            aria-label="Previous month"
          >
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <DropdownMenu
            open={monthMenuOpen}
            onOpenChange={(open) => {
              if (open) setPickerYear(year)
              setMonthMenuOpen(open)
            }}
          >
            <DropdownMenuTrigger asChild>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="h-7 min-w-29 gap-1 px-1.5 text-xs font-medium sm:min-w-34 sm:gap-1.5 sm:px-2 sm:text-sm"
                aria-label="Select month and year"
              >
                <span>{activeMonthLabel}</span>
                <ChevronDown className="h-3.5 w-3.5 text-muted-foreground" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="center" className="w-60 p-3">
              <div className="mb-2 flex items-center justify-between">
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="h-7 w-7"
                  onClick={() => setPickerYear((y) => y - 1)}
                  aria-label="Previous year"
                >
                  <ChevronLeft className="h-4 w-4" />
                </Button>
                <span className="text-sm font-semibold">{pickerYear}</span>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="h-7 w-7"
                  onClick={() => setPickerYear((y) => y + 1)}
                  aria-label="Next year"
                >
                  <ChevronRight className="h-4 w-4" />
                </Button>
              </div>

              <div className="grid grid-cols-3 gap-1.5">
                {SHORT_MONTHS.map((label, idx) => {
                  const isSelected = idx === month && pickerYear === year
                  return (
                    <button
                      key={label}
                      type="button"
                      onClick={() => {
                        setMonthYear(idx, pickerYear)
                        setMonthMenuOpen(false)
                      }}
                      className={cn(
                        'rounded-md py-1.5 text-xs font-medium transition-colors cursor-pointer',
                        isSelected
                          ? 'bg-primary text-primary-foreground'
                          : 'hover:bg-accent hover:text-accent-foreground',
                      )}
                    >
                      {label}
                    </button>
                  )
                })}
              </div>

              <div className="mt-2 border-t pt-2">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="h-7 w-full text-xs"
                  onClick={() => {
                    const now = new Date()
                    setMonthYear(now.getMonth(), now.getFullYear())
                    setMonthMenuOpen(false)
                  }}
                >
                  Jump to Current Month
                </Button>
              </div>
            </DropdownMenuContent>
          </DropdownMenu>
          <Button
            variant="ghost"
            size="icon"
            className="h-7 w-7"
            onClick={goToNextMonth}
            aria-label="Next month"
          >
            <ChevronRight className="h-4 w-4" />
          </Button>
          </div>
        ) : null}
      </div>

      <div className="flex items-center gap-2">
        <Button
          variant="ghost"
          size="icon"
          onClick={toggleTheme}
          aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
        >
          {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
        </Button>

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" className="gap-2 px-2">
              {avatarUrl ? (
                <img
                  src={avatarUrl}
                  alt={displayName}
                  className="h-7 w-7 rounded-full object-cover"
                  referrerPolicy="no-referrer"
                />
              ) : (
                <div className="flex h-7 w-7 items-center justify-center rounded-full bg-primary/15 text-primary">
                  <User className="h-4 w-4" />
                </div>
              )}
              <span className="hidden max-w-[140px] truncate text-sm font-medium sm:inline-block">
                {displayName}
              </span>
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-60">
            <DropdownMenuLabel className="font-normal">
              <div className="flex flex-col space-y-0.5">
                <p className="truncate text-sm font-medium text-foreground">{displayName}</p>
                {displayEmail && (
                  <p className="truncate text-xs text-muted-foreground">{displayEmail}</p>
                )}
              </div>
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={() => navigate('/settings')}>
              <Settings className="h-4 w-4" />
              <span>Settings</span>
            </DropdownMenuItem>
            {!isInstalled && (
              <DropdownMenuItem onClick={() => setInstallDialogOpen(true)}>
                <Download className="h-4 w-4" />
                <span>Download &amp; Install App</span>
              </DropdownMenuItem>
            )}
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={() => void handleLogout()}>
              <LogOut className="h-4 w-4" />
              <span>Sign out</span>
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
      {!isInstalled && (
        <AppInstallDialog
          open={installDialogOpen}
          onOpenChange={setInstallDialogOpen}
          canInstallPrompt={canInstallPrompt}
          onPromptInstall={promptInstall}
        />
      )}
    </header>
  )
}
