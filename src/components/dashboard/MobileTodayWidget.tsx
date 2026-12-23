import { memo, useState } from 'react'
import { format } from 'date-fns'
import { ArrowRight, CalendarCheck2, Loader2, Plus } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import type { DropdownOption } from '@/types/database'

interface MobileTodayWidgetProps {
  loading?: boolean
  todayStr: string
  isTodayInScope: boolean
  todayAttendance: string | null
  todayTasksCount: number
  attendanceOptions: DropdownOption[]
  onUpdateAttendance: (dateStr: string, status: string) => Promise<void>
}

const UNSET_VALUE = '__unset__'

export const MobileTodayWidget = memo(function MobileTodayWidget({
  loading = false,
  todayStr,
  isTodayInScope,
  todayAttendance,
  todayTasksCount,
  attendanceOptions,
  onUpdateAttendance,
}: MobileTodayWidgetProps) {
  const navigate = useNavigate()
  const [saving, setSaving] = useState(false)
  const formattedToday = format(new Date(`${todayStr}T00:00:00`), 'EEE, MMM dd')

  if (loading) {
    return <Skeleton className="h-26 w-full rounded-xl lg:hidden" />
  }

  const handleAttendanceChange = async (value: string) => {
    setSaving(true)
    try {
      await onUpdateAttendance(todayStr, value === UNSET_VALUE ? '' : value)
    } finally {
      setSaving(false)
    }
  }

  return (
    <Card className="border-primary/20 bg-primary/3 lg:hidden">
      <CardContent className="space-y-2.5 p-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2">
            <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <CalendarCheck2 className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="text-xs font-semibold">{formattedToday}</span>
                <Badge variant="secondary" className="px-1.5 py-0 text-[10px]">
                  Today
                </Badge>
              </div>
              <p className="text-[11px] text-muted-foreground">
                {isTodayInScope
                  ? `${todayTasksCount} ${todayTasksCount === 1 ? 'task' : 'tasks'} logged today`
                  : 'Quick actions for today'}
              </p>
            </div>
          </div>

          <Button
            type="button"
            size="sm"
            className="h-8 shrink-0 gap-1 px-2.5 text-xs"
            onClick={() => navigate('/growth-sheet?action=add-task')}
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Add Task</span>
          </Button>
        </div>

        <div className="flex items-center gap-2">
          {isTodayInScope ? (
            <div className="flex flex-1 items-center gap-1.5">
              <Select
                value={todayAttendance ?? UNSET_VALUE}
                onValueChange={(v) => void handleAttendanceChange(v)}
                disabled={saving}
              >
                <SelectTrigger className="h-8 flex-1 bg-background text-xs">
                  <SelectValue placeholder="Set today's attendance" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={UNSET_VALUE}>Not Set</SelectItem>
                  {attendanceOptions.map((opt) => (
                    <SelectItem key={opt.id} value={opt.label}>
                      <span className="inline-flex items-center gap-2">
                        <span
                          className="h-2 w-2 rounded-full"
                          style={{ backgroundColor: opt.color }}
                        />
                        {opt.label}
                      </span>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {saving && <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin text-primary" />}
            </div>
          ) : (
            <span className="flex-1 text-[11px] text-muted-foreground">
              Open Growth Sheet to log today&apos;s attendance
            </span>
          )}

          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-8 shrink-0 gap-1 px-2.5 text-xs"
            onClick={() => navigate('/growth-sheet')}
          >
            <span>Open Sheet</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Button>
        </div>
      </CardContent>
    </Card>
  )
})
