import { memo } from 'react'
import { Database, HardDrive } from 'lucide-react'
import { Card, CardContent } from '@/components/ui/card'
import {
  formatStorageBytes,
  SUPABASE_DB_QUOTA_BYTES,
  SUPABASE_STORAGE_QUOTA_BYTES,
  type AttachmentWithTask,
} from '@/services/attachments/attachmentsService'
import { cn } from '@/utils/cn'

interface StorageSummaryCardsProps {
  usedBytes: number
  dbBytes: number | null
  fileCount: number
  totalDbRows: number
  avgBytes: number
  largestFile: AttachmentWithTask | null
}

function getBarColorClass(pct: number): string {
  if (pct >= 95) return 'bg-destructive'
  if (pct >= 80) return 'bg-amber-500'
  return 'bg-primary'
}

export const StorageSummaryCards = memo(function StorageSummaryCards({
  usedBytes,
  dbBytes,
  fileCount,
  totalDbRows,
  avgBytes,
  largestFile,
}: StorageSummaryCardsProps) {
  const storagePct = Math.min(100, (usedBytes / SUPABASE_STORAGE_QUOTA_BYTES) * 100)
  const dbPct = dbBytes !== null ? Math.min(100, (dbBytes / SUPABASE_DB_QUOTA_BYTES) * 100) : 0

  return (
    <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
      <Card>
        <CardContent className="space-y-2 p-3 sm:p-4">
          <div className="flex items-center justify-between gap-2">
            <p className="text-[11px] font-medium text-muted-foreground sm:text-xs">File Storage</p>
            <HardDrive className="h-4 w-4 shrink-0 text-primary" />
          </div>
          <p className="text-base font-bold tracking-tight sm:text-xl">
            {formatStorageBytes(usedBytes)}
          </p>
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
            <div
              className={cn(
                'h-full rounded-full transition-[width] duration-300',
                getBarColorClass(storagePct),
              )}
              style={{ width: `${usedBytes > 0 ? Math.max(2, storagePct) : 0}%` }}
            />
          </div>
          <p className="text-[11px] text-muted-foreground">
            {formatStorageBytes(Math.max(0, SUPABASE_STORAGE_QUOTA_BYTES - usedBytes))} free of 1 GB
          </p>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="space-y-2 p-3 sm:p-4">
          <div className="flex items-center justify-between gap-2">
            <p className="text-[11px] font-medium text-muted-foreground sm:text-xs">
              Database Size
            </p>
            <Database className="h-4 w-4 shrink-0 text-primary" />
          </div>
          <p className="text-base font-bold tracking-tight sm:text-xl">
            {dbBytes !== null ? formatStorageBytes(dbBytes) : '—'}
          </p>
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
            <div
              className={cn(
                'h-full rounded-full transition-[width] duration-300',
                getBarColorClass(dbPct),
              )}
              style={{ width: `${dbBytes !== null && dbBytes > 0 ? Math.max(2, dbPct) : 0}%` }}
            />
          </div>
          <p className="text-[11px] text-muted-foreground">
            {dbBytes !== null
              ? `${formatStorageBytes(Math.max(0, SUPABASE_DB_QUOTA_BYTES - dbBytes))} free of 500 MB`
              : 'Sync pending'}
          </p>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="space-y-1 p-3 sm:p-4">
          <p className="text-[11px] font-medium text-muted-foreground sm:text-xs">
            Files &amp; Records
          </p>
          <p className="text-base font-bold tracking-tight sm:text-xl">
            {fileCount} / {totalDbRows}
          </p>
          <p className="text-[11px] text-muted-foreground">
            Avg {formatStorageBytes(avgBytes)} / file
          </p>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="space-y-1 p-3 sm:p-4">
          <p className="text-[11px] font-medium text-muted-foreground sm:text-xs">Largest File</p>
          <p className="text-base font-bold tracking-tight sm:text-xl">
            {largestFile ? formatStorageBytes(largestFile.file_size) : '0 B'}
          </p>
          <p className="truncate text-[11px] text-muted-foreground">
            {largestFile ? largestFile.file_name : 'No files uploaded'}
          </p>
        </CardContent>
      </Card>
    </div>
  )
})
