import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Check, ChevronDown, Copy, ExternalLink, Loader2, Plus, RotateCcw } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { cn } from '@/utils/cn'

interface ClientOnboardingGuideProps {
  onAddClient: () => void
}

const PRODUCTION_ORIGIN = 'https://work-tracker-growth-sheet.web.app'
const REDIRECT_WILDCARD = `${PRODUCTION_ORIGIN}/**`
const TOTAL_STEPS = 8

const CopyChip = memo(function CopyChip({ label, value }: { label?: string; value: string }) {
  const [copied, setCopied] = useState(false)
  const timerRef = useRef<number | null>(null)

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current)
    }
  }, [])

  const handleCopy = useCallback(() => {
    void navigator.clipboard.writeText(value).then(() => {
      setCopied(true)
      if (timerRef.current !== null) window.clearTimeout(timerRef.current)
      timerRef.current = window.setTimeout(() => setCopied(false), 1800)
    })
  }, [value])

  return (
    <button
      type="button"
      onClick={handleCopy}
      className="inline-flex max-w-full cursor-pointer items-center gap-1.5 rounded border bg-muted/60 px-2 py-0.5 font-mono text-[11px] text-foreground transition-colors hover:bg-accent"
      title={`Copy ${value}`}
    >
      {label && <span className="font-sans text-muted-foreground">{label}:</span>}
      <span className="truncate">{value}</span>
      {copied ? (
        <Check className="h-3 w-3 shrink-0 text-emerald-500" />
      ) : (
        <Copy className="h-3 w-3 shrink-0 text-muted-foreground" />
      )}
    </button>
  )
})

export const ClientOnboardingGuide = memo(function ClientOnboardingGuide({
  onAddClient,
}: ClientOnboardingGuideProps) {
  const [expanded, setExpanded] = useState(false)
  const [showSql, setShowSql] = useState(false)
  const [copiedSql, setCopiedSql] = useState(false)
  const [loadingSql, setLoadingSql] = useState(false)
  const [schemaSql, setSchemaSql] = useState<string | null>(null)
  const [completedSteps, setCompletedSteps] = useState<number[]>([])
  const copySqlTimerRef = useRef<number | null>(null)

  useEffect(() => {
    return () => {
      if (copySqlTimerRef.current !== null) window.clearTimeout(copySqlTimerRef.current)
    }
  }, [])

  const loadSchemaSql = useCallback(async (): Promise<string> => {
    if (schemaSql !== null) return schemaSql
    setLoadingSql(true)
    try {
      const mod = await import('../../../supabase/migrations/001_schema.sql?raw')
      setSchemaSql(mod.default)
      return mod.default
    } finally {
      setLoadingSql(false)
    }
  }, [schemaSql])

  const toggleStep = useCallback((step: number) => {
    setCompletedSteps((prev) =>
      prev.includes(step) ? prev.filter((s) => s !== step) : [...prev, step],
    )
  }, [])

  const handleCopySql = useCallback(() => {
    void loadSchemaSql().then((sql) => {
      void navigator.clipboard.writeText(sql).then(() => {
        setCopiedSql(true)
        if (copySqlTimerRef.current !== null) window.clearTimeout(copySqlTimerRef.current)
        copySqlTimerRef.current = window.setTimeout(() => setCopiedSql(false), 2000)
      })
    })
  }, [loadSchemaSql])

  const handleToggleSql = useCallback(() => {
    if (!showSql && schemaSql === null) {
      void loadSchemaSql()
    }
    setShowSql((prev) => !prev)
  }, [loadSchemaSql, schemaSql, showSql])

  const steps = useMemo(
    () => [
      {
        num: 1,
        title: "Create the Client's Supabase Project",
        content: (
          <div className="space-y-1.5">
            <ol className="list-decimal space-y-1 pl-4">
              <li>
                Sign in to Supabase using the client&apos;s account (or create a dedicated
                project).
              </li>
              <li>
                Click <strong>New Project</strong>, choose an organization, set a project name &amp;
                database password, and wait for provisioning.
              </li>
            </ol>
            <a
              href="https://supabase.com/dashboard"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 font-medium text-primary hover:underline"
            >
              Open Supabase Dashboard <ExternalLink className="h-3 w-3" />
            </a>
          </div>
        ),
      },
      {
        num: 2,
        title: 'Set Up the Database Schema & Storage',
        content: (
          <div className="space-y-2">
            <ol className="list-decimal space-y-1 pl-4">
              <li>
                In the client&apos;s Supabase Dashboard, open{' '}
                <strong>SQL Editor → New query</strong>.
              </li>
              <li>
                Copy the full <code className="rounded bg-muted px-1 py-0.5">001_schema.sql</code>{' '}
                script below, paste it, and click <strong>Run</strong>.
              </li>
            </ol>
            <p className="text-[11px] text-muted-foreground">
              Creates all tables, RLS policies, RPCs, Realtime, and the private{' '}
              <code className="rounded bg-muted px-1 py-0.5">growth-sheet</code> storage bucket. No{' '}
              <code className="rounded bg-muted px-1 py-0.5">is_admin = true</code> needed on client
              DBs.
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="h-7 gap-1.5 px-2.5 text-[11px]"
                onClick={handleCopySql}
                disabled={loadingSql}
              >
                {loadingSql ? (
                  <Loader2 className="h-3 w-3 animate-spin" />
                ) : copiedSql ? (
                  <Check className="h-3 w-3 text-emerald-500" />
                ) : (
                  <Copy className="h-3 w-3" />
                )}
                {copiedSql ? 'Copied 001_schema.sql' : 'Copy 001_schema.sql'}
              </Button>
              <Button
                type="button"
                size="sm"
                variant="ghost"
                className="h-7 px-2 text-[11px]"
                onClick={handleToggleSql}
              >
                {showSql ? 'Hide SQL' : 'Preview SQL'}
              </Button>
            </div>
            <div
              className={cn(
                'grid transition-[grid-template-rows,opacity] duration-300 ease-[cubic-bezier(0.4,0,0.2,1)]',
                showSql ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0',
              )}
            >
              <div className="min-h-0 overflow-hidden">
                <pre className="max-h-56 overflow-auto rounded-md border bg-muted/50 p-2.5 font-mono text-[11px] text-foreground">
                  {schemaSql ?? 'Loading 001_schema.sql...'}
                </pre>
              </div>
            </div>
          </div>
        ),
      },
      {
        num: 3,
        title: "Copy the Client's Callback URL from Supabase",
        content: (
          <ol className="list-decimal space-y-1 pl-4">
            <li>
              In the client&apos;s Supabase Dashboard, go to{' '}
              <strong>Authentication → Sign In / Providers → Google</strong>.
            </li>
            <li>
              Copy the <strong>Callback URL (for OAuth)</strong> shown in that panel (
              <code className="rounded bg-muted px-1 py-0.5">
                https://&lt;client-project-ref&gt;.supabase.co/auth/v1/callback
              </code>
              ) and keep the tab open for Step 5.
            </li>
          </ol>
        ),
      },
      {
        num: 4,
        title: 'Get / Configure Google OAuth Client ID & Secret',
        content: (
          <div className="space-y-2">
            <div>
              <p className="font-medium text-foreground">
                Option A — Reuse existing Google OAuth app (fastest):
              </p>
              <ol className="mt-1 list-decimal space-y-0.5 pl-4">
                <li>
                  Open <strong>APIs &amp; Services → Credentials</strong> → click your Web
                  application client.
                </li>
                <li>
                  Copy the <strong>Client ID</strong> and <strong>Client Secret</strong>.
                </li>
                <li>
                  Under <strong>Authorized redirect URIs</strong>, click <strong>+ Add URI</strong>,
                  paste the Callback URL from Step 3 (no trailing slash), and click{' '}
                  <strong>Save</strong>.
                </li>
              </ol>
            </div>
            <div>
              <p className="font-medium text-foreground">Option B — Create a new Google OAuth app:</p>
              <ol className="mt-1 list-decimal space-y-0.5 pl-4">
                <li>
                  Configure <strong>OAuth consent screen</strong> (External) and click{' '}
                  <strong>Publish App</strong>.
                </li>
                <li>
                  Create <strong>OAuth client ID → Web application</strong>, add Authorized
                  JavaScript origin below, paste the Step 3 Callback URL into Authorized redirect
                  URIs, and click <strong>Create</strong>.
                </li>
              </ol>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                <CopyChip label="Origin" value={PRODUCTION_ORIGIN} />
              </div>
            </div>
            <a
              href="https://console.cloud.google.com/apis/credentials"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 font-medium text-primary hover:underline"
            >
              Open Google Cloud Credentials <ExternalLink className="h-3 w-3" />
            </a>
          </div>
        ),
      },
      {
        num: 5,
        title: "Enable Google OAuth on the Client's Supabase Project",
        content: (
          <div className="space-y-1.5">
            <ol className="list-decimal space-y-1 pl-4">
              <li>
                In <strong>Authentication → Sign In / Providers → Google</strong>, toggle{' '}
                <strong>Enable Sign in with Google</strong> ON, paste the Client ID &amp; Secret,
                and click <strong>Save</strong>.
              </li>
              <li>
                Go to <strong>Authentication → URL Configuration</strong>, set{' '}
                <strong>Site URL</strong> and add <strong>Redirect URL</strong> below, then click{' '}
                <strong>Save</strong>:
              </li>
            </ol>
            <div className="flex flex-wrap gap-1.5 pt-0.5">
              <CopyChip label="Site URL" value={PRODUCTION_ORIGIN} />
              <CopyChip label="Redirect" value={REDIRECT_WILDCARD} />
            </div>
          </div>
        ),
      },
      {
        num: 6,
        title: "Get the Client's Supabase Credentials",
        content: (
          <ol className="list-decimal space-y-1 pl-4">
            <li>
              In the client&apos;s Supabase Dashboard, open{' '}
              <strong>Project Settings → API</strong> (or Data API / API Keys).
            </li>
            <li>
              Copy the <strong>Project URL</strong> and <strong>Anon / Publishable Key</strong> (
              <code className="rounded bg-muted px-1 py-0.5">eyJ...</code> or{' '}
              <code className="rounded bg-muted px-1 py-0.5">sb_publishable_...</code>). Never use
              the <code className="rounded bg-muted px-1 py-0.5">service_role</code> key.
            </li>
          </ol>
        ),
      },
      {
        num: 7,
        title: 'Register the Client in Admin Console',
        content: (
          <div className="space-y-2">
            <ol className="list-decimal space-y-1 pl-4">
              <li>
                Fill in the client&apos;s Google Email, Workspace Label, Supabase Project URL, and
                Anon / Publishable Key with <strong>Routing Active</strong> enabled.
              </li>
              <li>
                Click <strong>Test Connection</strong> to confirm the DB is reachable and{' '}
                <code className="rounded bg-muted px-1 py-0.5">001_schema.sql</code> is applied,
                then save.
              </li>
            </ol>
            <Button
              type="button"
              size="sm"
              className="h-7 gap-1 px-2.5 text-[11px]"
              onClick={onAddClient}
            >
              <Plus className="h-3 w-3" />
              Add Client DB
            </Button>
          </div>
        ),
      },
      {
        num: 8,
        title: 'Share the App URL with the Client',
        content: (
          <div className="space-y-1.5">
            <p>
              Send the app URL below to the client. Signing in with Google automatically routes them
              to their dedicated Supabase project. If they sign in before Step 7, they land on{' '}
              <code className="rounded bg-muted px-1 py-0.5">/access-pending</code> and can click{' '}
              <strong>Check Access Again</strong> once added.
            </p>
            <CopyChip label="App URL" value={PRODUCTION_ORIGIN} />
          </div>
        ),
      },
    ],
    [copiedSql, handleCopySql, handleToggleSql, loadingSql, onAddClient, schemaSql, showSql],
  )

  return (
    <Card>
      <CardHeader className="pb-4">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex items-center gap-2">
              <CardTitle className="text-base">Client Onboarding Checklist</CardTitle>
              {expanded && (
                <Badge variant="secondary" className="text-[11px]">
                  {completedSteps.length} / {TOTAL_STEPS} done
                </Badge>
              )}
            </div>
            <CardDescription>
              Complete these steps in-app before sharing the app URL with a new client.
            </CardDescription>
          </div>
          <div className="flex items-center gap-2">
            {expanded && completedSteps.length > 0 && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="h-8 gap-1 px-2.5 text-xs"
                onClick={() => setCompletedSteps([])}
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Reset
              </Button>
            )}
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-8 gap-1.5 px-3 text-xs"
              onClick={() => setExpanded((prev) => !prev)}
            >
              <span>{expanded ? 'Hide Detailed Guide' : 'Detailed Guide (8 Steps)'}</span>
              <ChevronDown
                className={cn(
                  'h-3.5 w-3.5 transition-transform duration-300 ease-[cubic-bezier(0.4,0,0.2,1)]',
                  expanded && 'rotate-180',
                )}
              />
            </Button>
          </div>
        </div>
      </CardHeader>

      <div
        aria-hidden={!expanded}
        className={cn(
          'grid will-change-[grid-template-rows,opacity] transition-[grid-template-rows,opacity] duration-[380ms] ease-[cubic-bezier(0.4,0,0.2,1)]',
          expanded
            ? 'grid-rows-[1fr] opacity-100'
            : 'pointer-events-none grid-rows-[0fr] opacity-0',
        )}
      >
        <div className="min-h-0 overflow-hidden">
          <CardContent
            className={cn(
              'space-y-2 pt-0 text-xs text-muted-foreground transition-transform duration-[380ms] ease-[cubic-bezier(0.4,0,0.2,1)]',
              expanded ? 'translate-y-0' : '-translate-y-1.5',
            )}
          >
            {steps.map((step) => {
              const done = completedSteps.includes(step.num)
              return (
                <div
                  key={step.num}
                  className={cn(
                    'rounded-lg border p-3 transition-colors duration-200',
                    done && 'border-emerald-500/30 bg-emerald-500/[0.04]',
                  )}
                >
                  <div className="flex items-start gap-2.5">
                    <button
                      type="button"
                      onClick={() => toggleStep(step.num)}
                      aria-label={`Mark step ${step.num} as ${done ? 'incomplete' : 'complete'}`}
                      className={cn(
                        'mt-0.5 flex h-5 w-5 shrink-0 cursor-pointer items-center justify-center rounded-full border text-[11px] font-semibold transition-colors duration-200',
                        done
                          ? 'border-emerald-500 bg-emerald-500 text-white'
                          : 'border-muted-foreground/40 text-foreground hover:border-primary',
                      )}
                    >
                      {done ? <Check className="h-3 w-3" /> : step.num}
                    </button>
                    <div className="min-w-0 flex-1 space-y-1.5">
                      <p
                        className={cn(
                          'text-xs font-semibold text-foreground transition-opacity duration-200',
                          done && 'line-through opacity-75',
                        )}
                      >
                        Step {step.num}: {step.title}
                      </p>
                      <div className="text-xs leading-relaxed text-muted-foreground">
                        {step.content}
                      </div>
                    </div>
                  </div>
                </div>
              )
            })}
          </CardContent>
        </div>
      </div>
    </Card>
  )
})
