import { useState } from 'react'
import { Check, Pencil, Plus, Trash2, User, X } from 'lucide-react'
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
import { useAuth } from '@/contexts/AuthContext'
import { useTheme, type ThemeMode } from '@/contexts/ThemeContext'
import { useDropdownOptions } from '@/hooks/useDropdownOptions'
import type { DropdownCategory, DropdownOption } from '@/types/database'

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
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        <CardDescription>{description}</CardDescription>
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
                  className="flex items-center justify-between gap-3 px-3 py-2"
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
                      <div className="flex items-center gap-2.5">
                        <span
                          className="inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium text-white"
                          style={{ backgroundColor: option.color }}
                        >
                          {option.label}
                        </span>
                      </div>
                      <div className="flex items-center gap-1">
                        <Button
                          type="button"
                          size="icon"
                          variant="ghost"
                          className="h-8 w-8"
                          onClick={() => startEdit(option)}
                          aria-label={`Edit ${option.label}`}
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          type="button"
                          size="icon"
                          variant="ghost"
                          className="h-8 w-8 text-destructive hover:text-destructive"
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
            className="h-9 w-9 shrink-0 cursor-pointer rounded border bg-transparent p-0.5"
            aria-label="New option color"
          />
          <Input
            placeholder="Add new option label..."
            value={newLabel}
            onChange={(e) => setNewLabel(e.target.value)}
            className="max-w-xs"
          />
          <Button type="submit" size="sm" disabled={adding || !newLabel.trim()}>
            <Plus className="h-4 w-4" />
            <span>Add</span>
          </Button>
        </form>
      </CardContent>
    </Card>
  )
}

export default function SettingsPage() {
  const { user, profile } = useAuth()
  const { theme, setTheme } = useTheme()
  const { attendanceOptions, taskStatusOptions, loading, addOption, editOption, removeOption } =
    useDropdownOptions()

  const [dateFormat, setDateFormat] = useState<string>(
    () => localStorage.getItem(DATE_FORMAT_STORAGE_KEY) || 'MMM dd, yyyy',
  )
  const [defaultMonthPref, setDefaultMonthPref] = useState<string>(
    () => localStorage.getItem(DEFAULT_MONTH_PREF_KEY) || 'current',
  )

  const handleDateFormatChange = (value: string) => {
    setDateFormat(value)
    localStorage.setItem(DATE_FORMAT_STORAGE_KEY, value)
  }

  const handleDefaultMonthChange = (value: string) => {
    setDefaultMonthPref(value)
    localStorage.setItem(DEFAULT_MONTH_PREF_KEY, value)
  }

  const displayName =
    profile?.full_name ??
    (user?.user_metadata?.full_name as string | undefined) ??
    'User'
  const displayEmail = profile?.email ?? user?.email ?? ''
  const avatarUrl =
    profile?.avatar_url ?? (user?.user_metadata?.avatar_url as string | undefined) ?? null

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Settings</h1>
        <p className="text-sm text-muted-foreground">
          Manage your Google account profile, preferences, and synced dropdown options.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Profile &amp; Google Account</CardTitle>
            <CardDescription>Synced from your Google OAuth session.</CardDescription>
          </CardHeader>
          <CardContent className="flex items-center gap-4">
            {avatarUrl ? (
              <img
                src={avatarUrl}
                alt={displayName}
                className="h-14 w-14 rounded-full border object-cover"
                referrerPolicy="no-referrer"
              />
            ) : (
              <div className="flex h-14 w-14 items-center justify-center rounded-full bg-primary/15 text-primary">
                <User className="h-6 w-6" />
              </div>
            )}
            <div className="min-w-0">
              <p className="truncate text-base font-medium">{displayName}</p>
              <p className="truncate text-sm text-muted-foreground">{displayEmail}</p>
              <p className="mt-1 text-xs text-muted-foreground">Provider: Google OAuth</p>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Application Preferences</CardTitle>
            <CardDescription>Customize display theme and date formatting.</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-3">
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-muted-foreground">Theme</label>
              <Select value={theme} onValueChange={(v) => setTheme(v as ThemeMode)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="light">Light</SelectItem>
                  <SelectItem value="dark">Dark</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-muted-foreground">Date Format</label>
              <Select value={dateFormat} onValueChange={handleDateFormatChange}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="MMM dd, yyyy">Nov 27, 2026</SelectItem>
                  <SelectItem value="dd/MM/yyyy">27/11/2026</SelectItem>
                  <SelectItem value="yyyy-MM-dd">2026-11-27</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-muted-foreground">Default Month</label>
              <Select value={defaultMonthPref} onValueChange={handleDefaultMonthChange}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="current">Current Month</SelectItem>
                  <SelectItem value="previous">Previous Month</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <DropdownOptionSection
          title="Attendance Dropdown Options"
          description="Add, rename, recolor, or remove attendance statuses stored in Supabase."
          category="attendance"
          options={attendanceOptions}
          loading={loading}
          onAdd={addOption}
          onEdit={editOption}
          onDelete={removeOption}
        />

        <DropdownOptionSection
          title="Task Status Dropdown Options"
          description="Add, rename, recolor, or remove task statuses stored in Supabase."
          category="task_status"
          options={taskStatusOptions}
          loading={loading}
          onAdd={addOption}
          onEdit={editOption}
          onDelete={removeOption}
        />
      </div>
    </div>
  )
}
