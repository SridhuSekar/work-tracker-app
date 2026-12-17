import { useState } from 'react'
import { Check, Pencil, Plus, RotateCcw, Trash2, User, X } from 'lucide-react'
import { ProjectIcon } from '@/components/common/ProjectIcon'
import { StorageUsageCard } from '@/components/settings/StorageUsageCard'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { AppTooltip } from '@/components/ui/tooltip'
import { useAuth } from '@/contexts/AuthContext'
import { useTheme, type ThemePreference } from '@/contexts/ThemeContext'
import { useToast } from '@/contexts/ToastContext'
import {
  ACCENT_COLOR_PRESETS,
  BACKGROUND_PRESETS,
  DEFAULT_ACCENT_COLOR,
  GRADIENT_DIRECTIONS,
  type GradientDirection,
} from '@/utils/themePresets'
import { useDropdownOptions } from '@/hooks/useDropdownOptions'
import {
  getDefaultProject,
  getDefaultTaskLabels,
  getDefaultTaskType,
  setDefaultProject,
  setDefaultTaskLabels,
  setDefaultTaskType,
  TASK_LABEL_OPTIONS,
} from '@/services/tasks/tasksService'
import type { DropdownCategory, DropdownOption } from '@/types/database'
import { cn } from '@/utils/cn'
import {
  getLandingPage,
  getLandingPageOptions,
  setLandingPage,
  type LandingPageRoute,
} from '@/utils/preferences'

const DATE_FORMAT_STORAGE_KEY = 'growth-sheet-date-format'
const DEFAULT_MONTH_PREF_KEY = 'growth-sheet-default-month'

interface OptionSectionProps {
  title: string
  description: string
  category: DropdownCategory
  options: DropdownOption[]
  loading: boolean
  onAdd: (category: DropdownCategory, label: string, color: string) => Promise<void>
  onEdit: (id: string, payload: Partial<Pick<DropdownOption, 'label' | 'color'>>) => Promise<void>
  onDelete: (id: string) => Promise<void>
}

function DropdownOptionSection({
  title,
  description,
  category,
  options,
  loading,
  onAdd,
  onEdit,
  onDelete,
}: OptionSectionProps) {
  const [newLabel, setNewLabel] = useState('')
  const [newColor, setNewColor] = useState('#3b82f6')
  const [adding, setAdding] = useState(false)

  const [editingId, setEditingId] = useState<string | null>(null)
  const [editLabel, setEditLabel] = useState('')
  const [editColor, setEditColor] = useState('#3b82f6')

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!newLabel.trim()) return
    setAdding(true)
    try {
      await onAdd(category, newLabel.trim(), newColor)
      setNewLabel('')
    } finally {
      setAdding(false)
    }
  }

  const startEdit = (option: DropdownOption) => {
    setEditingId(option.id)
    setEditLabel(option.label)
    setEditColor(option.color)
  }

  const saveEdit = async (id: string) => {
    if (!editLabel.trim()) return
    await onEdit(id, { label: editLabel.trim(), color: editColor })
    setEditingId(null)
  }

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-sm sm:text-base">{title}</CardTitle>
        <CardDescription className="text-xs sm:text-[13px]">{description}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {loading ? (
          <div className="space-y-2">
            <Skeleton className="h-9 w-full" />
            <Skeleton className="h-9 w-full" />
          </div>
        ) : (
          <div className="divide-y rounded-lg border">
            {options.map((option) => {
              const isEditing = editingId === option.id
              return (
                <div
                  key={option.id}
                  className="flex items-center justify-between gap-2 px-3 py-1.5"
                >
                  {isEditing ? (
                    <div className="flex flex-1 items-center gap-2">
                      <input
                        type="color"
                        value={editColor}
                        onChange={(e) => setEditColor(e.target.value)}
                        className="h-8 w-8 cursor-pointer rounded border bg-transparent p-0.5"
                        aria-label="Option color"
                      />
                      <Input
                        value={editLabel}
                        onChange={(e) => setEditLabel(e.target.value)}
                        className="h-8 max-w-xs"
                        aria-label="Option label"
                      />
                      <Button
                        type="button"
                        size="icon"
                        variant="ghost"
                        className="h-8 w-8 text-emerald-600"
                        onClick={() => void saveEdit(option.id)}
                        aria-label="Save option"
                      >
                        <Check className="h-4 w-4" />
                      </Button>
                      <Button
                        type="button"
                        size="icon"
                        variant="ghost"
                        className="h-8 w-8"
                        onClick={() => setEditingId(null)}
                        aria-label="Cancel edit"
                      >
                        <X className="h-4 w-4" />
                      </Button>
                    </div>
                  ) : (
                    <>
                      <div className="flex min-w-0 flex-1 items-center gap-2.5">
                        <AppTooltip content={option.label}>
                          <span
                            className="inline-block max-w-full truncate rounded-full px-2.5 py-0.5 text-[13px] font-medium text-white"
                            style={{ backgroundColor: option.color }}
                          >
                            {option.label}
                          </span>
                        </AppTooltip>
                      </div>
                      <div className="flex shrink-0 items-center gap-1">
                        <Button
                          type="button"
                          size="icon"
                          variant="ghost"
                          className="h-7 w-7"
                          onClick={() => startEdit(option)}
                          aria-label={`Edit ${option.label}`}
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          type="button"
                          size="icon"
                          variant="ghost"
                          className="h-7 w-7 text-destructive hover:text-destructive"
                          onClick={() => void onDelete(option.id)}
                          aria-label={`Delete ${option.label}`}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </>
                  )}
                </div>
              )
            })}
            {options.length === 0 && (
              <p className="p-4 text-center text-sm text-muted-foreground">
                No options configured yet.
              </p>
            )}
          </div>
        )}

        <form onSubmit={(e) => void handleAdd(e)} className="flex items-center gap-2">
          <input
            type="color"
            value={newColor}
            onChange={(e) => setNewColor(e.target.value)}
            className="h-8 w-8 shrink-0 cursor-pointer rounded border bg-transparent p-0.5"
            aria-label="New option color"
          />
          <Input
            placeholder="Add new option label..."
            value={newLabel}
            onChange={(e) => setNewLabel(e.target.value)}
            className="h-8 min-w-0 flex-1 text-xs sm:max-w-xs"
          />
          <Button
            type="submit"
            size="sm"
            className="h-8 shrink-0 text-xs"
            disabled={adding || !newLabel.trim()}
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Add</span>
          </Button>
        </form>
      </CardContent>
    </Card>
  )
}

const DEFAULT_GRADIENT_START = '#3e5370'
const DEFAULT_GRADIENT_END = '#b05487'

function parseCustomGradientColors(style: string): { start: string; end: string } {
  if (!style.startsWith('linear-gradient(')) {
    return { start: DEFAULT_GRADIENT_START, end: DEFAULT_GRADIENT_END }
  }
  const matches = style.match(/#[0-9a-fA-F]{6}/g)
  if (matches && matches.length >= 2) {
    return { start: matches[0].toLowerCase(), end: matches[1].toLowerCase() }
  }
  return { start: DEFAULT_GRADIENT_START, end: DEFAULT_GRADIENT_END }
}

export default function SettingsPage() {
  const { user, profile, isAdmin, updatePreferences } = useAuth()
  const { showToast } = useToast()
  const {
    theme,
    themePreference,
    accentColor,
    backgroundStyle,
    gradientDirection,
    setTheme,
    setAccentColor,
    setBackgroundStyle,
    setGradientDirection,
    resetAppearance,
  } = useTheme()
  const parsedGradient = parseCustomGradientColors(backgroundStyle)
  const [gradDraft, setGradDraft] = useState<{
    sourceBg: string
    start: string
    end: string
  } | null>(null)
  const gradStart =
    gradDraft && gradDraft.sourceBg === backgroundStyle ? gradDraft.start : parsedGradient.start
  const gradEnd =
    gradDraft && gradDraft.sourceBg === backgroundStyle ? gradDraft.end : parsedGradient.end

  const isDefaultAppearance =
    accentColor.toLowerCase() === DEFAULT_ACCENT_COLOR.toLowerCase() &&
    backgroundStyle === 'default' &&
    gradientDirection === '45deg'

  const handleResetAppearance = () => {
    resetAppearance()
    setGradDraft(null)
    showToast({ title: 'Appearance reset to defaults', variant: 'success' })
  }
  const {
    attendanceOptions,
    taskStatusOptions,
    taskTypeOptions,
    projectOptions,
    loading,
    addOption,
    editOption,
    removeOption,
  } = useDropdownOptions()

  const [localDateFormat, setLocalDateFormat] = useState<string>(
    () => localStorage.getItem(DATE_FORMAT_STORAGE_KEY) || 'MMM dd, yyyy',
  )
  const [localDefaultMonth, setLocalDefaultMonth] = useState<string>(
    () => localStorage.getItem(DEFAULT_MONTH_PREF_KEY) || 'current',
  )
  const [localDefaultLabels, setLocalDefaultLabels] = useState<string[]>(() =>
    getDefaultTaskLabels(),
  )
  const [localDefaultTaskType, setLocalDefaultTaskType] = useState<string>(
    () => getDefaultTaskType() ?? '__auto__',
  )
  const [localDefaultProject, setLocalDefaultProject] = useState<string>(
    () => getDefaultProject() ?? '__none__',
  )
  const [localLandingPage, setLocalLandingPage] = useState<LandingPageRoute>(() =>
    getLandingPage(undefined, isAdmin),
  )

  const dateFormat = profile?.preferences?.date_format ?? localDateFormat
  const defaultMonthPref = profile?.preferences?.default_month ?? localDefaultMonth
  const defaultLabels = profile?.preferences?.default_labels ?? localDefaultLabels
  const defaultTaskType =
    profile?.preferences?.default_task_type !== undefined
      ? profile.preferences.default_task_type
      : localDefaultTaskType
  const defaultProject =
    profile?.preferences?.default_project !== undefined
      ? profile.preferences.default_project
      : localDefaultProject
  const landingPageOptions = getLandingPageOptions(isAdmin)
  const rawLandingPage =
    (profile?.preferences?.landing_page as LandingPageRoute | undefined) ?? localLandingPage
  const landingPage = landingPageOptions.some((o) => o.value === rawLandingPage)
    ? rawLandingPage
    : '/dashboard'

  const syncPref = (partial: Record<string, unknown>) => {
    if (!profile) return
    void updatePreferences(partial).catch((err) => {
      const msg = err instanceof Error ? err.message : 'Failed to sync preference'
      showToast({ title: 'Could not sync preference', description: msg, variant: 'error' })
    })
  }

  const handleDateFormatChange = (value: string) => {
    setLocalDateFormat(value)
    localStorage.setItem(DATE_FORMAT_STORAGE_KEY, value)
    syncPref({ date_format: value })
  }

  const handleDefaultMonthChange = (value: string) => {
    const mode = value as 'current' | 'previous'
    setLocalDefaultMonth(mode)
    localStorage.setItem(DEFAULT_MONTH_PREF_KEY, mode)
    syncPref({ default_month: mode })
  }

  const handleLandingPageChange = (value: string) => {
    const route = value as LandingPageRoute
    setLocalLandingPage(route)
    setLandingPage(route)
    syncPref({ landing_page: route })
  }

  const handleDefaultProjectChange = (value: string) => {
    const resolved = value === '__none__' ? '' : value
    setLocalDefaultProject(resolved)
    setDefaultProject(resolved)
    syncPref({ default_project: resolved })
    showToast({ title: 'Default project updated', variant: 'success' })
  }

  const handleDefaultTaskTypeChange = (value: string) => {
    const normalized = value === '__none__' ? '' : value
    setLocalDefaultTaskType(value)
    setDefaultTaskType(normalized)
    syncPref({ default_task_type: normalized })
  }

  const toggleDefaultLabel = (label: string) => {
    const next = defaultLabels.includes(label)
      ? defaultLabels.filter((l) => l !== label)
      : [...defaultLabels, label]
    setLocalDefaultLabels(next)
    setDefaultTaskLabels(next)
    syncPref({ default_labels: next })
  }

  const displayName =
    profile?.full_name ??
    (user?.user_metadata?.full_name as string | undefined) ??
    'User'
  const displayEmail = profile?.email ?? user?.email ?? ''
  const avatarUrl =
    profile?.avatar_url ?? (user?.user_metadata?.avatar_url as string | undefined) ?? null

  return (
    <div className="space-y-3">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h1 className="text-lg font-semibold tracking-tight sm:text-2xl">Settings</h1>
          <p className="text-xs text-muted-foreground sm:text-sm">
            Manage your Google account profile, preferences, and synced dropdown options.
          </p>
        </div>
        <AppTooltip content="App version">
          <span className="shrink-0 cursor-default rounded-full border border-primary/30 bg-primary/10 px-2.5 py-0.5 text-xs font-medium text-primary">
            v{__APP_VERSION__}
          </span>
        </AppTooltip>
      </div>

      <div className="grid gap-3 sm:gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm sm:text-base">Profile &amp; Google Account</CardTitle>
            <CardDescription className="text-xs sm:text-[13px]">
              Synced from your Google OAuth session.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex items-center gap-3">
              {avatarUrl ? (
                <img
                  src={avatarUrl}
                  alt={displayName}
                  className="h-10 w-10 rounded-full border object-cover sm:h-12 sm:w-12"
                  referrerPolicy="no-referrer"
                />
              ) : (
                <div className="flex h-10 w-10 items-center justify-center rounded-full bg-primary/15 text-primary sm:h-12 sm:w-12">
                  <User className="h-4 w-4 sm:h-5 sm:w-5" />
                </div>
              )}
              <div className="min-w-0">
                <p className="truncate text-sm font-medium sm:text-base">{displayName}</p>
                <p className="truncate text-xs text-muted-foreground sm:text-[13px]">
                  {displayEmail}
                </p>
                <p className="mt-0.5 text-[11px] text-muted-foreground sm:text-xs">
                  Provider: Google OAuth
                </p>
              </div>
            </div>

            <StorageUsageCard userId={user?.id} embedded />
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm sm:text-base">Application Preferences</CardTitle>
            <CardDescription className="text-xs sm:text-[13px]">
              Customize theme, landing page, date format, and task defaults.
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <div className="space-y-1">
              <label className="text-xs font-medium text-muted-foreground">Theme</label>
              <Select
                value={themePreference}
                onValueChange={(v) => setTheme(v as ThemePreference)}
              >
                <SelectTrigger className="h-9 text-[13px]">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="system">System (Device)</SelectItem>
                  <SelectItem value="light">Light</SelectItem>
                  <SelectItem value="dark">Dark</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium text-muted-foreground">Landing Page</label>
              <Select value={landingPage} onValueChange={handleLandingPageChange}>
                <SelectTrigger className="h-9 text-[13px]">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {landingPageOptions.map((opt) => (
                    <SelectItem key={opt.value} value={opt.value}>
                      {opt.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium text-muted-foreground">Date Format</label>
              <Select value={dateFormat} onValueChange={handleDateFormatChange}>
                <SelectTrigger className="h-9 text-[13px]">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="MMM dd, yyyy">Nov 27, 2026</SelectItem>
                  <SelectItem value="dd/MM/yyyy">27/11/2026</SelectItem>
                  <SelectItem value="yyyy-MM-dd">2026-11-27</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium text-muted-foreground">Default Month</label>
              <Select value={defaultMonthPref} onValueChange={handleDefaultMonthChange}>
                <SelectTrigger className="h-9 text-[13px]">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="current">Current Month</SelectItem>
                  <SelectItem value="previous">Previous Month</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium text-muted-foreground">
                Default Task Type
              </label>
              <Select
                value={defaultTaskType === '' ? '__none__' : defaultTaskType}
                onValueChange={handleDefaultTaskTypeChange}
              >
                <SelectTrigger className="h-9 text-[13px]">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="__auto__">Auto (Default Option)</SelectItem>
                  <SelectItem value="__none__">None</SelectItem>
                  {taskTypeOptions.map((opt) => (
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
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium text-muted-foreground">
                Default Project
              </label>
              <Select
                value={defaultProject === '' ? '__none__' : defaultProject}
                onValueChange={handleDefaultProjectChange}
              >
                <SelectTrigger className="h-9 text-[13px]">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="__none__">None</SelectItem>
                  {projectOptions.map((opt) => (
                    <SelectItem key={opt.id} value={opt.label}>
                      <span className="inline-flex min-w-0 max-w-full items-center gap-2">
                        <ProjectIcon color={opt.color} className="h-3.5 w-3.5 shrink-0" />
                        <span className="truncate">{opt.label}</span>
                      </span>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium text-muted-foreground">
                Default Stack Labels
              </label>
              <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                {TASK_LABEL_OPTIONS.map((label) => {
                  const selected = defaultLabels.includes(label)
                  return (
                    <button
                      key={label}
                      type="button"
                      onClick={() => toggleDefaultLabel(label)}
                      className={cn(
                        'inline-flex items-center rounded-full border px-3 py-1 text-[13px] font-medium transition-colors cursor-pointer',
                        selected
                          ? label === 'Frontend'
                            ? 'border-blue-500/40 bg-blue-500/15 text-blue-700 dark:text-blue-300'
                            : 'border-emerald-500/40 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                          : 'border-input bg-background text-muted-foreground hover:bg-accent hover:text-foreground',
                      )}
                    >
                      {label}
                    </button>
                  )
                })}
                {defaultLabels.length === 0 && (
                  <span className="text-xs text-muted-foreground">None selected</span>
                )}
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader className="flex flex-row items-start justify-between gap-2 space-y-0 pb-3">
            <div className="space-y-1">
              <CardTitle className="text-sm sm:text-base">Appearance &amp; Colors</CardTitle>
              <CardDescription className="text-xs sm:text-[13px]">
                Customize your global accent color, background gradient, and flow direction.
              </CardDescription>
            </div>
            <AppTooltip content="Reset appearance to default">
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-8 shrink-0 gap-1.5 px-2.5 text-xs"
                onClick={handleResetAppearance}
                disabled={isDefaultAppearance}
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Reset</span>
              </Button>
            </AppTooltip>
          </CardHeader>
          <CardContent className="space-y-4">
          <div className="space-y-2">
            <label className="text-[13px] font-medium text-muted-foreground">Accent Color</label>
              <div className="flex flex-wrap items-center gap-2">
                {ACCENT_COLOR_PRESETS.map((preset) => {
                  const active = accentColor.toLowerCase() === preset.value.toLowerCase()
                  return (
                    <AppTooltip key={preset.value} content={preset.name}>
                      <button
                        type="button"
                        onClick={() => setAccentColor(preset.value)}
                        aria-label={`Set accent color to ${preset.name}`}
                        className={cn(
                          'flex h-7 w-7 items-center justify-center rounded-full border-2 transition-transform hover:scale-105 cursor-pointer',
                          active ? 'border-foreground scale-105' : 'border-transparent',
                        )}
                        style={{ backgroundColor: preset.value }}
                      >
                        {active && <Check className="h-3.5 w-3.5 text-white" />}
                      </button>
                    </AppTooltip>
                  )
                })}
                <AppTooltip content="Pick custom accent color">
                  <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs text-muted-foreground hover:bg-accent hover:text-foreground">
                    <input
                      type="color"
                      value={accentColor}
                      onChange={(e) => setAccentColor(e.target.value)}
                      className="h-4 w-4 cursor-pointer rounded border-0 bg-transparent p-0"
                      aria-label="Custom accent color"
                    />
                    <span>Custom</span>
                  </label>
                </AppTooltip>
              </div>
            </div>
            <div className="space-y-2">
              <label className="text-[13px] font-medium text-muted-foreground">
                Background Color &amp; Gradient
              </label>
              <div className="flex flex-wrap items-center gap-2">
                {BACKGROUND_PRESETS.map((preset) => {
                  const active = backgroundStyle === preset.id
                  const preview = theme === 'dark' ? preset.dark : preset.light
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => setBackgroundStyle(preset.id)}
                      className={cn(
                        'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer',
                        active
                          ? 'border-primary bg-primary/10 text-primary'
                          : 'border-input bg-background text-muted-foreground hover:bg-accent hover:text-foreground',
                      )}
                    >
                      <span
                        className="h-3.5 w-3.5 rounded-full border"
                        style={preview ? { background: preview } : undefined}
                      />
                      <span>{preset.name}</span>
                    </button>
                  )
                })}
                <AppTooltip content="Pick solid background color">
                  <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs text-muted-foreground hover:bg-accent hover:text-foreground">
                    <input
                      type="color"
                      value={/^#[0-9A-Fa-f]{6}$/.test(backgroundStyle) ? backgroundStyle : '#f8fafc'}
                      onChange={(e) => setBackgroundStyle(e.target.value)}
                      className="h-4 w-4 cursor-pointer rounded border-0 bg-transparent p-0"
                      aria-label="Custom solid background color"
                    />
                    <span>Solid</span>
                  </label>
                </AppTooltip>
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-1">
                <span className="text-xs text-muted-foreground">Custom Gradient:</span>
                <input
                  type="color"
                  value={gradStart}
                  onChange={(e) =>
                    setGradDraft({
                      sourceBg: backgroundStyle,
                      start: e.target.value,
                      end: gradEnd,
                    })
                  }
                  className="h-7 w-7 cursor-pointer rounded border bg-transparent p-0.5"
                  aria-label="Gradient start color"
                />
                <span className="text-xs text-muted-foreground">→</span>
                <input
                  type="color"
                  value={gradEnd}
                  onChange={(e) =>
                    setGradDraft({
                      sourceBg: backgroundStyle,
                      start: gradStart,
                      end: e.target.value,
                    })
                  }
                  className="h-7 w-7 cursor-pointer rounded border bg-transparent p-0.5"
                  aria-label="Gradient end color"
                />
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="h-7 px-2.5 text-xs"
                  onClick={() => {
                    setGradDraft(null)
                    setBackgroundStyle(
                      `linear-gradient(${gradientDirection}, ${gradStart} 0%, ${gradEnd} 100%)`,
                    )
                  }}
                >
                  Apply Gradient
                </Button>
              </div>

              <div className="flex flex-wrap items-center gap-1.5 pt-1">
                <span className="text-xs text-muted-foreground">Flow Direction:</span>
                {GRADIENT_DIRECTIONS.map((dir) => (
                  <button
                    key={dir.value}
                    type="button"
                    onClick={() => setGradientDirection(dir.value as GradientDirection)}
                    className={cn(
                      'rounded-md border px-2 py-1 text-[11px] font-medium transition-colors cursor-pointer',
                      gradientDirection === dir.value
                        ? 'border-primary bg-primary/10 text-primary'
                        : 'border-input bg-background text-muted-foreground hover:bg-accent hover:text-foreground',
                    )}
                  >
                    {dir.label}
                  </button>
                ))}
              </div>
            </div>
          </CardContent>
        </Card>

        <DropdownOptionSection
          title="Attendance Dropdown Options"
          description="Add, rename, recolor, or remove attendance statuses."
          category="attendance"
          options={attendanceOptions}
          loading={loading}
          onAdd={addOption}
          onEdit={editOption}
          onDelete={removeOption}
        />

        <DropdownOptionSection
          title="Task Type Dropdown Options"
          description="Add, rename, recolor, or remove task types."
          category="task_type"
          options={taskTypeOptions}
          loading={loading}
          onAdd={addOption}
          onEdit={editOption}
          onDelete={removeOption}
        />

        <DropdownOptionSection
          title="Task Status Dropdown Options"
          description="Add, rename, recolor, or remove task statuses."
          category="task_status"
          options={taskStatusOptions}
          loading={loading}
          onAdd={addOption}
          onEdit={editOption}
          onDelete={removeOption}
        />

        <DropdownOptionSection
          title="Project Name Dropdown Options"
          description="Add, rename, recolor, or remove projects for your tasks."
          category="project"
          options={projectOptions}
          loading={loading}
          onAdd={addOption}
          onEdit={editOption}
          onDelete={removeOption}
        />
      </div>
    </div>
  )
}
