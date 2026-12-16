import { useEffect, useMemo, useState } from 'react'
import {
  CheckCircle2,
  Clock,
  Copy,
  Database,
  Edit2,
  Eye,
  EyeOff,
  Loader2,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  Trash2,
  UserCheck,
  Wifi,
  X,
  XCircle,
} from 'lucide-react'
import { Navigate } from 'react-router-dom'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { useAuth } from '@/contexts/AuthContext'
import {
  createTenantConfig,
  deleteTenantConfig,
  dismissAccessRequest,
  listAccessRequests,
  listTenantConfigs,
  testTenantConnection,
  updateTenantConfig,
  type TenantConfigInput,
} from '@/services/admin/tenantService'
import type { AccessRequest, TenantConfig } from '@/types/database'

interface FormState {
  user_email: string
  label: string
  supabase_url: string
  supabase_anon_key: string
  is_active: boolean
  notes: string
}

const EMPTY_FORM: FormState = {
  user_email: '',
  label: '',
  supabase_url: '',
  supabase_anon_key: '',
  is_active: true,
  notes: '',
}

const DEMO_DB_CONFIG = {
  url: ((import.meta.env.VITE_DEMO_SUPABASE_URL as string | undefined)?.trim() || '').replace(
    /\/+$/,
    '',
  ),
  anonKey: (import.meta.env.VITE_DEMO_SUPABASE_ANON_KEY as string | undefined)?.trim() || '',
}

const HAS_DEMO_DB_PRESET = Boolean(DEMO_DB_CONFIG.url && DEMO_DB_CONFIG.anonKey)

function maskKey(key: string): string {
  if (key.length <= 16) return '••••••••••••••••'
  return `${key.slice(0, 12)}••••••••${key.slice(-6)}`
}

function getErrorMessage(err: unknown, fallback: string): string {
  if (err instanceof Error && err.message) return err.message
  if (typeof err === 'object' && err !== null && 'message' in err) {
    const msg = (err as { message?: unknown }).message
    if (typeof msg === 'string' && msg.trim()) return msg
  }
  return fallback
}

export default function AdminPage() {
  const { isAdmin, user } = useAuth()
  const [configs, setConfigs] = useState<TenantConfig[]>([])
  const [requests, setRequests] = useState<AccessRequest[]>([])
  const [loading, setLoading] = useState(true)
  const [dismissingId, setDismissingId] = useState<string | null>(null)
  const [search, setSearch] = useState('')
  const [revealedIds, setRevealedIds] = useState<Record<string, boolean>>({})

  const [dialogOpen, setDialogOpen] = useState(false)
  const [editing, setEditing] = useState<TenantConfig | null>(null)
  const [form, setForm] = useState<FormState>(EMPTY_FORM)
  const [saving, setSaving] = useState(false)
  const [testing, setTesting] = useState(false)
  const [testResult, setTestResult] = useState<{ ok: boolean; message: string } | null>(null)

  const [deleteTarget, setDeleteTarget] = useState<TenantConfig | null>(null)
  const [deleting, setDeleting] = useState(false)
  const [testingRowId, setTestingRowId] = useState<string | null>(null)
  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error' | 'warning'
    message: string
  } | null>(null)

  useEffect(() => {
    if (!isAdmin) return
    let active = true
    Promise.all([listTenantConfigs(), listAccessRequests()])
      .then(([configData, requestData]) => {
        if (active) {
          setConfigs(configData)
          setRequests(requestData)
        }
      })
      .catch((err) => {
        if (active) {
          setFeedback({
            type: 'error',
            message: getErrorMessage(err, 'Failed to load client configurations'),
          })
        }
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [isAdmin])

  const handleRefresh = async () => {
    setLoading(true)
    setFeedback(null)
    try {
      const [configData, requestData] = await Promise.all([
        listTenantConfigs(),
        listAccessRequests(),
      ])
      setConfigs(configData)
      setRequests(requestData)
    } catch (err) {
      setFeedback({
        type: 'error',
        message: getErrorMessage(err, 'Failed to load client configurations'),
      })
    } finally {
      setLoading(false)
    }
  }

  const filteredConfigs = useMemo(() => {
    const q = search.trim().toLowerCase()
    if (!q) return configs
    return configs.filter(
      (c) =>
        c.user_email.toLowerCase().includes(q) ||
        c.label.toLowerCase().includes(q) ||
        c.supabase_url.toLowerCase().includes(q),
    )
  }, [configs, search])

  const stats = useMemo(() => {
    const active = configs.filter((c) => c.is_active).length
    return {
      total: configs.length,
      active,
      paused: configs.length - active,
    }
  }, [configs])

  if (!isAdmin) {
    return <Navigate to="/dashboard" replace />
  }

  const openAddDialog = (prefill?: { email?: string; label?: string }) => {
    setEditing(null)
    setForm({
      ...EMPTY_FORM,
      user_email: prefill?.email ?? '',
      label: prefill?.label ?? '',
    })
    setTestResult(null)
    setDialogOpen(true)
  }

  const handleDismissRequest = async (req: AccessRequest) => {
    setDismissingId(req.id)
    try {
      await dismissAccessRequest(req.id)
      setRequests((prev) => prev.filter((r) => r.id !== req.id))
      setFeedback({ type: 'success', message: `Dismissed request from ${req.user_email}` })
    } catch (err) {
      setFeedback({
        type: 'error',
        message: getErrorMessage(err, 'Failed to dismiss request'),
      })
    } finally {
      setDismissingId(null)
    }
  }

  const openEditDialog = (item: TenantConfig) => {
    setEditing(item)
    setForm({
      user_email: item.user_email,
      label: item.label,
      supabase_url: item.supabase_url,
      supabase_anon_key: item.supabase_anon_key,
      is_active: item.is_active,
      notes: item.notes ?? '',
    })
    setTestResult(null)
    setDialogOpen(true)
  }

  const handleTestFormConnection = async () => {
    setTesting(true)
    setTestResult(null)
    try {
      const result = await testTenantConnection(form.supabase_url, form.supabase_anon_key)
      setTestResult(result)
    } finally {
      setTesting(false)
    }
  }

  const handleTestRowConnection = async (item: TenantConfig) => {
    setTestingRowId(item.id)
    try {
      const result = await testTenantConnection(item.supabase_url, item.supabase_anon_key)
      setFeedback({
        type: result.ok ? 'success' : 'warning',
        message: `${item.label || item.user_email}: ${result.message}`,
      })
    } finally {
      setTestingRowId(null)
    }
  }

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!form.user_email.trim() || !form.supabase_url.trim() || !form.supabase_anon_key.trim()) {
      setTestResult({ ok: false, message: 'Email, Supabase URL, and Anon Key are required.' })
      return
    }

    setSaving(true)
    try {
      const payload: TenantConfigInput = {
        user_email: form.user_email,
        label: form.label || form.user_email.split('@')[0],
        supabase_url: form.supabase_url,
        supabase_anon_key: form.supabase_anon_key,
        is_active: form.is_active,
        notes: form.notes,
        created_by: user?.id ?? null,
      }

      if (editing) {
        const updated = await updateTenantConfig(editing.id, payload)
        setConfigs((prev) => prev.map((c) => (c.id === updated.id ? updated : c)))
        setFeedback({ type: 'success', message: 'Client database configuration updated.' })
      } else {
        const created = await createTenantConfig(payload)
        setConfigs((prev) => [created, ...prev])
        setRequests((prev) =>
          prev.filter((r) => r.user_email.toLowerCase() !== created.user_email.toLowerCase()),
        )
        setFeedback({ type: 'success', message: 'Client database configuration added.' })
      }
      setDialogOpen(false)
    } catch (err) {
      setTestResult({
        ok: false,
        message: getErrorMessage(err, 'Failed to save configuration'),
      })
    } finally {
      setSaving(false)
    }
  }

  const handleToggleActive = async (item: TenantConfig) => {
    try {
      const updated = await updateTenantConfig(item.id, { is_active: !item.is_active })
      setConfigs((prev) => prev.map((c) => (c.id === updated.id ? updated : c)))
      setFeedback({
        type: 'success',
        message: updated.is_active
          ? `Routing enabled for ${updated.user_email}`
          : `Routing paused for ${updated.user_email}`,
      })
    } catch (err) {
      setFeedback({
        type: 'error',
        message: getErrorMessage(err, 'Failed to update status'),
      })
    }
  }

  const handleDelete = async () => {
    if (!deleteTarget) return
    setDeleting(true)
    try {
      await deleteTenantConfig(deleteTarget.id)
      setConfigs((prev) => prev.filter((c) => c.id !== deleteTarget.id))
      setFeedback({
        type: 'success',
        message: `Removed configuration for ${deleteTarget.user_email}`,
      })
      setDeleteTarget(null)
    } catch (err) {
      setFeedback({
        type: 'error',
        message: getErrorMessage(err, 'Failed to delete configuration'),
      })
    } finally {
      setDeleting(false)
    }
  }

  const copyText = async (value: string, label: string) => {
    try {
      await navigator.clipboard.writeText(value)
      setFeedback({ type: 'success', message: `${label} copied to clipboard.` })
    } catch {
      setFeedback({ type: 'error', message: 'Failed to copy to clipboard.' })
    }
  }

  return (
    <div className="mx-auto max-w-6xl space-y-3">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-primary" />
            <h1 className="text-2xl font-bold tracking-tight">Admin Console</h1>
            <Badge variant="secondary">Owner Only</Badge>
          </div>
          <p className="mt-1 text-sm text-muted-foreground">
            Route external users to their own dedicated Supabase databases without touching your
            personal database.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={handleRefresh} disabled={loading}>
            <RefreshCw className={`mr-2 h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </Button>
          <Button size="sm" onClick={() => openAddDialog()}>
            <Plus className="mr-2 h-4 w-4" />
            Add Client DB
          </Button>
        </div>
      </div>

      {feedback && (
        <div
          className={`flex items-center justify-between gap-3 rounded-lg border px-4 py-2.5 text-sm ${
            feedback.type === 'success'
              ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
              : feedback.type === 'warning'
                ? 'border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300'
                : 'border-destructive/30 bg-destructive/10 text-destructive'
          }`}
        >
          <span>{feedback.message}</span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="text-xs underline opacity-80 hover:opacity-100"
          >
            Dismiss
          </button>
        </div>
      )}

      <div className="grid gap-3 sm:grid-cols-3 sm:gap-4">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Configured Clients</CardDescription>
            <CardTitle className="text-2xl">{stats.total}</CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Active Routing</CardDescription>
            <CardTitle className="text-2xl text-emerald-600 dark:text-emerald-400">
              {stats.active}
            </CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Paused</CardDescription>
            <CardTitle className="text-2xl text-muted-foreground">{stats.paused}</CardTitle>
          </CardHeader>
        </Card>
      </div>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Client Onboarding Checklist</CardTitle>
          <CardDescription>
            For each new client account, complete these 3 steps before sharing the app URL:
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-3 text-xs text-muted-foreground sm:grid-cols-3">
          <div className="rounded-lg border p-3">
            <p className="font-semibold text-foreground">1. Run Schema on Client DB</p>
            <p className="mt-1">
              In the client&apos;s Supabase SQL Editor, run{' '}
              <code className="rounded bg-muted px-1 py-0.5">supabase/migrations/001_schema.sql</code>.
            </p>
          </div>
          <div className="rounded-lg border p-3">
            <p className="font-semibold text-foreground">2. Enable Google OAuth</p>
            <p className="mt-1">
              In their Supabase Authentication → URL Configuration, add{' '}
              <code className="rounded bg-muted px-1 py-0.5">{window.location.origin}</code>.
            </p>
          </div>
          <div className="rounded-lg border p-3">
            <p className="font-semibold text-foreground">3. Register Email Mapping</p>
            <p className="mt-1">
              Add their Google email, Supabase URL, and Anon key below. Login auto-routes them.
            </p>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <CardTitle className="flex items-center gap-2 text-lg">
                <Clock className="h-4 w-4 text-amber-500" />
                Pending Access Requests
                {requests.length > 0 && (
                  <Badge variant="secondary">{requests.length}</Badge>
                )}
              </CardTitle>
              <CardDescription>
                Users who signed in before being configured appear here so you can link their
                database.
              </CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {requests.length === 0 ? (
            <p className="py-4 text-center text-xs text-muted-foreground">
              No pending access requests right now.
            </p>
          ) : (
            <div className="space-y-2.5">
              {requests.map((req) => (
                <div
                  key={req.id}
                  className="flex flex-col gap-3 rounded-xl border bg-muted/20 p-3.5 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-medium text-foreground">
                        {req.full_name || req.user_email}
                      </span>
                      <Badge variant="outline" className="text-[11px]">
                        Pending
                      </Badge>
                    </div>
                    <p className="text-sm text-muted-foreground">{req.user_email}</p>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      Requested {new Date(req.last_requested_at).toLocaleString()}
                    </p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <Button
                      size="sm"
                      onClick={() =>
                        openAddDialog({
                          email: req.user_email,
                          label: req.full_name || req.user_email.split('@')[0],
                        })
                      }
                    >
                      <UserCheck className="mr-1.5 h-3.5 w-3.5" />
                      Configure DB
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => handleDismissRequest(req)}
                      disabled={dismissingId === req.id}
                      aria-label="Dismiss access request"
                    >
                      {dismissingId === req.id ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <X className="h-3.5 w-3.5" />
                      )}
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <CardTitle className="flex items-center gap-2 text-lg">
                <Database className="h-4 w-4 text-primary" />
                Client Database Mappings
              </CardTitle>
              <CardDescription>
                Signed-in users matching an active email below are automatically routed to their
                dedicated Supabase project.
              </CardDescription>
            </div>
            <div className="relative w-full sm:w-72">
              <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search email, label, or URL..."
                className="pl-8"
              />
            </div>
          </div>
        </CardHeader>

        <CardContent>
          {loading ? (
            <div className="flex items-center justify-center py-12 text-sm text-muted-foreground">
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              Loading client configurations...
            </div>
          ) : filteredConfigs.length === 0 ? (
            <div className="rounded-lg border border-dashed py-12 text-center">
              <Database className="mx-auto h-8 w-8 text-muted-foreground/60" />
              <p className="mt-3 text-sm font-medium">
                {search ? 'No matching client configurations' : 'No client databases configured yet'}
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                {search
                  ? 'Try a different email or label.'
                  : 'Click "Add Client DB" to link a client email to their own Supabase project.'}
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {filteredConfigs.map((item) => {
                const isRevealed = Boolean(revealedIds[item.id])
                return (
                  <div
                    key={item.id}
                    className="flex flex-col gap-4 rounded-xl border p-4 transition-colors hover:bg-muted/30 md:flex-row md:items-center md:justify-between"
                  >
                    <div className="min-w-0 space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold text-foreground">
                          {item.label || item.user_email}
                        </span>
                        <Badge variant={item.is_active ? 'default' : 'secondary'}>
                          {item.is_active ? 'Active' : 'Paused'}
                        </Badge>
                        {HAS_DEMO_DB_PRESET &&
                          item.supabase_url.replace(/\/+$/, '') === DEMO_DB_CONFIG.url && (
                            <Badge variant="outline">Demo DB</Badge>
                          )}
                      </div>
                      <p className="text-sm text-muted-foreground">{item.user_email}</p>

                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 pt-1 text-xs text-muted-foreground">
                        <button
                          type="button"
                          onClick={() => copyText(item.supabase_url, 'Supabase URL')}
                          className="inline-flex items-center gap-1 hover:text-foreground"
                          title="Copy Supabase URL"
                        >
                          <span className="truncate max-w-[260px] sm:max-w-[360px]">
                            {item.supabase_url}
                          </span>
                          <Copy className="h-3 w-3 shrink-0" />
                        </button>

                        <div className="inline-flex items-center gap-1.5">
                          <code className="rounded bg-muted px-1.5 py-0.5 font-mono text-[11px]">
                            {isRevealed ? item.supabase_anon_key : maskKey(item.supabase_anon_key)}
                          </code>
                          <button
                            type="button"
                            onClick={() =>
                              setRevealedIds((prev) => ({
                                ...prev,
                                [item.id]: !prev[item.id],
                              }))
                            }
                            className="hover:text-foreground"
                            aria-label={isRevealed ? 'Hide anon key' : 'Reveal anon key'}
                          >
                            {isRevealed ? (
                              <EyeOff className="h-3.5 w-3.5" />
                            ) : (
                              <Eye className="h-3.5 w-3.5" />
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() => copyText(item.supabase_anon_key, 'Anon Key')}
                            className="hover:text-foreground"
                            aria-label="Copy anon key"
                          >
                            <Copy className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>

                      {item.notes && (
                        <p className="pt-1 text-xs italic text-muted-foreground">{item.notes}</p>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => handleTestRowConnection(item)}
                        disabled={testingRowId === item.id}
                      >
                        {testingRowId === item.id ? (
                          <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Wifi className="mr-1.5 h-3.5 w-3.5" />
                        )}
                        Test
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => handleToggleActive(item)}
                      >
                        {item.is_active ? 'Pause' : 'Enable'}
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => openEditDialog(item)}
                        aria-label="Edit client config"
                      >
                        <Edit2 className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setDeleteTarget(item)}
                        className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                        aria-label="Delete client config"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </CardContent>
      </Card>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="flex max-h-[90vh] max-w-2xl flex-col gap-0 overflow-hidden p-0 sm:max-w-2xl">
          <form onSubmit={handleSave} className="flex min-h-0 flex-1 flex-col">
            <DialogHeader className="shrink-0 border-b px-6 py-4">
              <DialogTitle>
                {editing ? 'Edit Client Database' : 'Add Client Database'}
              </DialogTitle>
              <DialogDescription>
                Map a client&apos;s Google email to their dedicated Supabase project URL and anon
                key.
              </DialogDescription>
            </DialogHeader>

            <div className="grid flex-1 gap-4 overflow-y-auto px-6 py-4">
              <div className="grid gap-2">
                <label htmlFor="tenant-email" className="text-sm font-medium">
                  Client Google Email *
                </label>
                <Input
                  id="tenant-email"
                  type="email"
                  required
                  placeholder="client@company.com"
                  value={form.user_email}
                  onChange={(e) => setForm((f) => ({ ...f, user_email: e.target.value }))}
                />
              </div>

              <div className="grid gap-2">
                <label htmlFor="tenant-label" className="text-sm font-medium">
                  Client / Workspace Label
                </label>
                <Input
                  id="tenant-label"
                  placeholder="Acme Corp Pitch"
                  value={form.label}
                  onChange={(e) => setForm((f) => ({ ...f, label: e.target.value }))}
                />
              </div>

              {HAS_DEMO_DB_PRESET && (
                <div className="grid gap-2">
                  <span className="text-sm font-medium">Database Preset</span>
                  <div className="grid grid-cols-2 gap-2">
                    <Button
                      type="button"
                      variant={
                        form.supabase_url.trim().replace(/\/+$/, '') !== DEMO_DB_CONFIG.url
                          ? 'default'
                          : 'outline'
                      }
                      size="sm"
                      onClick={() => {
                        setTestResult(null)
                        if (form.supabase_url.trim().replace(/\/+$/, '') === DEMO_DB_CONFIG.url) {
                          setForm((f) => ({
                            ...f,
                            supabase_url: '',
                            supabase_anon_key: '',
                          }))
                        }
                      }}
                    >
                      Custom Supabase DB
                    </Button>
                    <Button
                      type="button"
                      variant={
                        form.supabase_url.trim().replace(/\/+$/, '') === DEMO_DB_CONFIG.url
                          ? 'default'
                          : 'outline'
                      }
                      size="sm"
                      onClick={() => {
                        setTestResult(null)
                        setForm((f) => ({
                          ...f,
                          supabase_url: DEMO_DB_CONFIG.url,
                          supabase_anon_key: DEMO_DB_CONFIG.anonKey,
                          notes: f.notes || 'Shared Demo DB',
                        }))
                      }}
                    >
                      Use Demo DB
                    </Button>
                  </div>
                </div>
              )}

              <div className="grid gap-2">
                <label htmlFor="tenant-url" className="text-sm font-medium">
                  Supabase Project URL *
                </label>
                <Input
                  id="tenant-url"
                  type="url"
                  required
                  placeholder="https://xyzcompany.supabase.co"
                  value={form.supabase_url}
                  onChange={(e) => {
                    setTestResult(null)
                    setForm((f) => ({ ...f, supabase_url: e.target.value }))
                  }}
                />
              </div>

              <div className="grid gap-2">
                <label htmlFor="tenant-key" className="text-sm font-medium">
                  Supabase Anon / Publishable Key *
                </label>
                <Input
                  id="tenant-key"
                  type="text"
                  required
                  placeholder="eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9... or sb_publishable_..."
                  value={form.supabase_anon_key}
                  onChange={(e) => {
                    setTestResult(null)
                    setForm((f) => ({ ...f, supabase_anon_key: e.target.value }))
                  }}
                  className="font-mono text-xs"
                />
              </div>

              <div className="grid gap-2">
                <label htmlFor="tenant-notes" className="text-sm font-medium">
                  Notes (optional)
                </label>
                <Input
                  id="tenant-notes"
                  placeholder="Pitch demo account created Dec 2026"
                  value={form.notes}
                  onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))}
                />
              </div>

              <div className="flex items-center justify-between rounded-lg border px-3 py-2">
                <div>
                  <p className="text-sm font-medium">Routing Active</p>
                  <p className="text-xs text-muted-foreground">
                    Enable automatic routing to this Supabase project on login
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={form.is_active}
                  onChange={(e) => setForm((f) => ({ ...f, is_active: e.target.checked }))}
                  className="h-4 w-4 accent-primary"
                  aria-label="Routing active"
                />
              </div>

              {testResult && (
                <div
                  className={`flex items-start gap-2 rounded-lg border p-3 text-xs ${
                    testResult.ok
                      ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                      : 'border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300'
                  }`}
                >
                  {testResult.ok ? (
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                  ) : (
                    <XCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  )}
                  <span>{testResult.message}</span>
                </div>
              )}
            </div>

            <DialogFooter className="shrink-0 gap-2 border-t px-4 py-2.5 sm:flex-row sm:justify-between sm:px-6 sm:py-3">
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-8 min-w-[84px] px-3 text-xs"
                onClick={handleTestFormConnection}
                disabled={testing || !form.supabase_url || !form.supabase_anon_key}
              >
                {testing ? (
                  <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Wifi className="mr-1.5 h-3.5 w-3.5" />
                )}
                Test Connection
              </Button>
              <div className="flex justify-end gap-2">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="h-8 min-w-[84px] px-3 text-xs"
                  onClick={() => setDialogOpen(false)}
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  size="sm"
                  className="h-8 min-w-[84px] px-3 text-xs"
                  disabled={saving}
                >
                  {saving && <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />}
                  {editing ? 'Save Changes' : 'Add Client'}
                </Button>
              </div>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={Boolean(deleteTarget)} onOpenChange={(o) => !o && setDeleteTarget(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Remove Client Database Mapping?</DialogTitle>
            <DialogDescription>
              This removes the routing entry for{' '}
              <span className="font-semibold text-foreground">{deleteTarget?.user_email}</span>.
              Their own Supabase project and data will not be deleted.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="shrink-0 flex-row justify-end gap-2">
            <Button
              variant="ghost"
              size="sm"
              className="h-8 min-w-[84px] px-3 text-xs"
              onClick={() => setDeleteTarget(null)}
            >
              Cancel
            </Button>
            <Button
              variant="destructive"
              size="sm"
              className="h-8 min-w-[84px] px-3 text-xs"
              onClick={handleDelete}
              disabled={deleting}
            >
              {deleting && <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />}
              Remove Mapping
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
