import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'

export default function DashboardPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Dashboard</h1>
        <p className="text-sm text-muted-foreground">
          Monthly overview of attendance, tasks, and productivity trends.
        </p>
      </div>
      <Card>
        <CardHeader>
          <CardTitle>Phase 5 Module</CardTitle>
          <CardDescription>
            Summary cards and Recharts visualizations will be connected to Supabase records here.
          </CardDescription>
        </CardHeader>
        <CardContent className="text-sm text-muted-foreground">
          Foundation layout and routing are active.
        </CardContent>
      </Card>
    </div>
  )
}
