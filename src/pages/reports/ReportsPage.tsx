import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'

export default function ReportsPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Reports</h1>
        <p className="text-sm text-muted-foreground">
          Monthly attendance &amp; task breakdowns with Excel and PDF export.
        </p>
      </div>
      <Card>
        <CardHeader>
          <CardTitle>Phase 5 Module</CardTitle>
          <CardDescription>
            Monthly summaries and export tools will be implemented here.
          </CardDescription>
        </CardHeader>
        <CardContent className="text-sm text-muted-foreground">
          Foundation layout and routing are active.
        </CardContent>
      </Card>
    </div>
  )
}
