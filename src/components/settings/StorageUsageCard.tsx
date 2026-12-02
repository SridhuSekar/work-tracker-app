import { useEffect, useState } from 'react'
import { ExternalLink, HardDrive, RefreshCw } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { AppTooltip } from '@/components/ui/tooltip'
import { supabase } from '@/config/supabase'
import { useToast } from '@/contexts/ToastContext'
import {
  fetchUserStorageUsage,
  formatStorageBytes,
  SUPABASE_DB_QUOTA_BYTES,
  SUPABASE_STORAGE_QUOTA_BYTES,
} from '@/services/attachments/attachmentsService'
import { cn } from '@/utils/cn'

interface StorageUsageState {
  usedBytes: number
  fileCount: number
  dbBytes: number | null
}

interface UsageMeterProps {
  title: string
  subtitle?: string
  usedBytes: number | null
  quotaBytes: number
  usedLabel: string
  remainingLabel: string
  unavailableText?: string
  className?: string
}

function UsageMeter({
  title,
  subtitle,
  usedBytes,
  quotaBytes,
  usedLabel,
  remainingLabel,
  unavailableText = 'Unavailable',
  className,
}: UsageMeterProps) {
  const isAvailable = usedBytes !== null
  const remainingBytes = isAvailable ? Math.max(0, quotaBytes - usedBytes) : null
  const pct = isAvailable ? Math.min(100, (usedBytes / quotaBytes) * 100) : 0
  const barColorClass =
    pct >= 95 ? 'bg-destructive' : pct >= 80 ? 'bg-amber-500' : 'bg-primary'

  return (
    <div className={cn('space-y-2', className)}>
      <div className="flex items-center justify-between text-[13px]">
        <span className="font-medium text-foreground">
          {title}:{' '}
          {isAvailable ? `${formatStorageBytes(usedBytes)} used${subtitle ?? ''}` : 'Unavailable'}
        </span>
        <span className="text-xs text-muted-foreground">
          {isAvailable
            ? `${pct.toFixed(1)}% of ${formatStorageBytes(quotaBytes)}`
            : unavailableText}
        </span>
      </div>

      <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
        <div
          className={cn('h-full rounded-full transition-[width] duration-300', barColorClass)}
          style={{ width: `${isAvailable && usedBytes > 0 ? Math.max(1.5, pct) : 0}%` }}
        />
      </div>

      <div className="grid grid-cols-2 gap-2">
        <div className="rounded-lg border bg-muted/20 px-3 py-1.5">
          <p className="text-xs text-muted-foreground">{usedLabel}</p>
          <p className="text-[13px] font-semibold">
            {isAvailable ? formatStorageBytes(usedBytes) : '—'}
          </p>
        </div>
        <div className="rounded-lg border bg-muted/20 px-3 py-1.5">
          <p className="text-xs text-muted-foreground">{remainingLabel}</p>
          <p className="text-[13px] font-semibold">
            {remainingBytes !== null ? formatStorageBytes(remainingBytes) : '—'}
          </p>
        </div>
      </div>
    </div>
  )
}

const REALTIME_TABLES = ['task_attachments', 'tasks'] as const

export function StorageUsageCard({
  userId,
  embedded = false,
}: {
  userId?: string
  embedded?: boolean
}) {
  const navigate = useNavigate()
  const { showToast } = useToast()
  const [usage, setUsage] = useState<StorageUsageState | null>(null)
  const [loading, setLoading] = useState<boolean>(Boolean(userId))
  const [refreshTick, setRefreshTick] = useState(0)

  useEffect(() => {
    if (!userId) return
    let cancelled = false

    fetchUserStorageUsage(userId)
      .then((data) => {
        if (!cancelled) setUsage(data)
      })
      .catch((err) => {
        if (!cancelled) {
          const msg = err instanceof Error ? err.message : 'Failed to load storage usage'
          showToast({ title: 'Could not load storage usage', description: msg, variant: 'error' })
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [userId, refreshTick, showToast])

  useEffect(() => {
    if (!userId) return

    const channel = supabase.channel(`storage-usage-${userId}`)
    for (const table of REALTIME_TABLES) {
      channel.on(
        'postgres_changes',
        { event: '*', schema: 'public', table, filter: `user_id=eq.${userId}` },
        () => setRefreshTick((t) => t + 1),
      )
    }
    channel.subscribe()

    return () => {
      void supabase.removeChannel(channel)
    }
  }, [userId])

  const handleRefresh = () => {
    setLoading(true)
    setRefreshTick((t) => t + 1)
  }

  const usedBytes = usage?.usedBytes ?? 0
  const fileCount = usage?.fileCount ?? 0

  const header = (
    <div className="flex items-start justify-between gap-2">
      <div className="space-y-0.5">
        <p className="flex items-center gap-2 text-[13px] font-semibold text-foreground">
          <HardDrive className="h-4 w-4 text-primary" />
          <span>Storage &amp; Database</span>
        </p>
        <p className="text-xs text-muted-foreground">
          Real-time usage vs. plan limits (1 GB storage, 500 MB database).
        </p>
      </div>
      <div className="flex items-center gap-1.5">
        <AppTooltip content="Open Storage Manager">
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-7 shrink-0 gap-1 px-2 text-xs"
            onClick={() => navigate('/storage')}
          >
            <ExternalLink className="h-3 w-3" />
            <span>Manage</span>
          </Button>
        </AppTooltip>
        <AppTooltip content="Refresh storage usage">
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-7 shrink-0 gap-1.5 px-2.5 text-xs"
            onClick={handleRefresh}
            disabled={loading}
          >
            <RefreshCw className={cn('h-3.5 w-3.5', loading && 'animate-spin')} />
            <span className="hidden sm:inline">Refresh</span>
          </Button>
        </AppTooltip>
      </div>
    </div>
  )

  const body =
    loading && !usage ? (
      <div className="space-y-2">
        <Skeleton className="h-4 w-48" />
        <Skeleton className="h-2.5 w-full" />
        <Skeleton className="h-12 w-full" />
      </div>
    ) : (
      <div className="grid gap-4 sm:grid-cols-2">
        <UsageMeter
          title="File Storage"
          subtitle={` (${fileCount} ${fileCount === 1 ? 'file' : 'files'})`}
          usedBytes={usedBytes}
          quotaBytes={SUPABASE_STORAGE_QUOTA_BYTES}
          usedLabel="Storage Used"
          remainingLabel="Storage Remaining"
        />
        <UsageMeter
          title="Database Size"
          usedBytes={usage?.dbBytes ?? null}
          quotaBytes={SUPABASE_DB_QUOTA_BYTES}
          usedLabel="DB Used"
          remainingLabel="DB Remaining"
          unavailableText="Sync pending"
        />
      </div>
    )

  if (embedded) {
    return (
      <div className="space-y-3 border-t pt-4">
        {header}
        {body}
      </div>
    )
  }

  return (
    <Card>
      <CardHeader className="flex flex-row items-start justify-between gap-2 space-y-0 pb-3">
        <div className="space-y-1">
          <CardTitle className="flex items-center gap-2 text-sm">
            <HardDrive className="h-4 w-4 text-primary" />
            <span>Storage &amp; Database</span>
          </CardTitle>
          <CardDescription className="text-xs">
            Real-time usage vs. plan limits (1 GB storage, 500 MB database).
          </CardDescription>
        </div>
        <AppTooltip content="Refresh storage usage">
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-7 shrink-0 gap-1.5 px-2.5 text-xs"
            onClick={handleRefresh}
            disabled={loading}
          >
            <RefreshCw className={cn('h-3.5 w-3.5', loading && 'animate-spin')} />
            <span>Refresh</span>
          </Button>
        </AppTooltip>
      </CardHeader>
      <CardContent className="space-y-3">{body}</CardContent>
    </Card>
  )
}
