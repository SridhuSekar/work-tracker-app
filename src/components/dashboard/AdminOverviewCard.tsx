import { memo, useEffect, useState } from 'react'
import { ArrowRight, Database, ShieldCheck, UserCheck } from 'lucide-react'
import { Link } from 'react-router-dom'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { listAccessRequests, listTenantConfigs } from '@/services/admin/tenantService'

interface AdminStats {
  totalClients: number
  activeClients: number
  inactiveClients: number
  pendingRequests: number
}

export const AdminOverviewCard = memo(function AdminOverviewCard() {
  const [stats, setStats] = useState<AdminStats | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let active = true

    Promise.all([listTenantConfigs(), listAccessRequests()])
      .then(([configs, requests]) => {
        if (!active) return
        const activeClients = configs.filter((c) => c.is_active).length
        setStats({
          totalClients: configs.length,
          activeClients,
          inactiveClients: configs.length - activeClients,
          pendingRequests: requests.length,
        })
      })
      .catch(() => {
        if (active) setStats(null)
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => {
      active = false
    }
  }, [])

  if (loading) {
    return <Skeleton className="h-14 w-full rounded-xl" />
  }

  if (!stats) return null

  return (
    <Card className="border-primary/20 bg-primary/[0.03]">
      <CardContent className="flex flex-col gap-2.5 px-3.5 py-2.5 sm:flex-row sm:items-center sm:justify-between sm:px-4 sm:py-3">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <div className="flex items-center gap-2">
            <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <ShieldCheck className="h-4 w-4" />
            </div>
            <span className="text-xs font-semibold tracking-tight sm:text-sm">Admin Overview</span>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <Badge
              variant={stats.pendingRequests > 0 ? 'default' : 'secondary'}
              className="gap-1 px-2 py-0.5 font-medium"
            >
              <UserCheck className="h-3 w-3" />
              <span>{stats.pendingRequests} Pending Requests</span>
            </Badge>

            <Badge variant="outline" className="gap-1 px-2 py-0.5 font-medium">
              <Database className="h-3 w-3 text-emerald-500" />
              <span>
                {stats.activeClients} Active · {stats.inactiveClients} Inactive ({stats.totalClients}{' '}
                Clients)
              </span>
            </Badge>
          </div>
        </div>

        <Button asChild size="sm" variant="outline" className="h-8 w-fit shrink-0 px-3 text-xs">
          <Link to="/admin" className="inline-flex items-center gap-1.5">
            <span>Open Admin</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </Button>
      </CardContent>
    </Card>
  )
})
