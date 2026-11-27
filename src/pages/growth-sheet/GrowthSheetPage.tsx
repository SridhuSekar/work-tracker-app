import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'

export default function GrowthSheetPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Growth Sheet</h1>
        <p className="text-sm text-muted-foreground">
          Daily attendance, tasks, ticket links, implementation comments, and attachments.
        </p>
      </div>
      <Card>
        <CardHeader>
          <CardTitle>Phase 3 Module</CardTitle>
          <CardDescription>
            Date-grouped monthly tracker with customizable attendance and task status dropdowns.
          </CardDescription>
        </CardHeader>
        <CardContent className="text-sm text-muted-foreground">
          Foundation layout and routing are active.
        </CardContent>
      </Card>
    </div>
  )
}
