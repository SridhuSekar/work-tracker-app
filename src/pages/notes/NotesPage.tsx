import { memo, useCallback, useDeferredValue, useMemo, useState } from 'react'
import { format } from 'date-fns'
import { Loader2, Pencil, Pin, Plus, Search, StickyNote, Trash2 } from 'lucide-react'
import { CopyLinkButton } from '@/components/common/CopyLinkButton'
import { ConfirmDialog } from '@/components/growth-sheet/ConfirmDialog'
import { FormattedText } from '@/components/growth-sheet/FormattedText'
import { RichTextEditor } from '@/components/growth-sheet/RichTextEditor'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { AppTooltip } from '@/components/ui/tooltip'
import { useAuth } from '@/contexts/AuthContext'
import { useToast } from '@/contexts/ToastContext'
import type { NoteItem } from '@/types/database'
import { cn } from '@/utils/cn'
import { htmlToPlainText } from '@/utils/richText'

const NOTE_COLORS = [
  { id: 'default', label: 'Default', hex: '' },
  { id: 'blue', label: 'Blue', hex: '#3b82f6' },
  { id: 'emerald', label: 'Emerald', hex: '#10b981' },
  { id: 'amber', label: 'Amber', hex: '#f59e0b' },
  { id: 'violet', label: 'Violet', hex: '#8b5cf6' },
  { id: 'rose', label: 'Rose', hex: '#f43f5e' },
] as const

interface NoteCardProps {
  note: NoteItem
  isEditing: boolean
  onEdit: (note: NoteItem) => void
  onTogglePin: (note: NoteItem) => void
  onDelete: (note: NoteItem) => void
}

const NoteCard = memo(function NoteCard({
  note,
  isEditing,
  onEdit,
  onTogglePin,
  onDelete,
}: NoteCardProps) {
  const plainText = useMemo(() => htmlToPlainText(note.content), [note.content])
  const copyPayload = useMemo(
    () => (note.title ? `${note.title}\n${plainText}` : plainText),
    [note.title, plainText],
  )
  const formattedDate = useMemo(
    () => format(new Date(note.updated_at || note.created_at), 'dd MMM yyyy, hh:mm a'),
    [note.created_at, note.updated_at],
  )

  return (
    <Card
      style={
        note.color
          ? {
              borderTopColor: note.color,
              borderTopWidth: '3px',
            }
          : undefined
      }
      className={cn(
        'flex flex-col transition-colors hover:border-primary/40',
        isEditing && 'border-primary/60 ring-1 ring-primary/30',
      )}
    >
      <CardContent className="flex flex-1 flex-col gap-2.5 p-3.5 sm:p-4">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5">
              {note.pinned && <Pin className="h-3.5 w-3.5 shrink-0 fill-primary text-primary" />}
              <h3 className="truncate text-sm font-semibold text-foreground">
                {note.title || 'Untitled Note'}
              </h3>
            </div>
            <p className="mt-0.5 text-[11px] text-muted-foreground">{formattedDate}</p>
          </div>

          <div className="flex shrink-0 items-center gap-0.5">
            <AppTooltip content={note.pinned ? 'Unpin note' : 'Pin note'}>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className={cn('h-7 w-7', note.pinned && 'text-primary')}
                onClick={() => onTogglePin(note)}
                aria-label={note.pinned ? 'Unpin note' : 'Pin note'}
              >
                <Pin className={cn('h-3.5 w-3.5', note.pinned && 'fill-current')} />
              </Button>
            </AppTooltip>
            <CopyLinkButton url={copyPayload} label="note" />
            <AppTooltip content="Edit note">
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="h-7 w-7"
                onClick={() => onEdit(note)}
                aria-label="Edit note"
              >
                <Pencil className="h-3.5 w-3.5" />
              </Button>
            </AppTooltip>
            <AppTooltip content="Delete note">
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="h-7 w-7 text-destructive hover:text-destructive"
                onClick={() => onDelete(note)}
                aria-label="Delete note"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </Button>
            </AppTooltip>
          </div>
        </div>

        <div className="max-h-60 overflow-auto pr-1 text-xs sm:text-sm">
          <FormattedText content={note.content} />
        </div>
      </CardContent>
    </Card>
  )
})

export default function NotesPage() {
  const { profile, updatePreferences } = useAuth()
  const { showToast } = useToast()

  const notes = useMemo(() => profile?.preferences?.notes ?? [], [profile?.preferences?.notes])

  const [dialogOpen, setDialogOpen] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [title, setTitle] = useState('')
  const [content, setContent] = useState('')
  const [color, setColor] = useState('')
  const [saving, setSaving] = useState(false)

  const [searchQuery, setSearchQuery] = useState('')
  const deferredQuery = useDeferredValue(searchQuery)
  const [filterMode, setFilterMode] = useState<'all' | 'pinned'>('all')

  const [deletingNote, setDeletingNote] = useState<NoteItem | null>(null)
  const [deleting, setDeleting] = useState(false)

  const resetDialog = useCallback(() => {
    setDialogOpen(false)
    setEditingId(null)
    setTitle('')
    setContent('')
    setColor('')
  }, [])

  const openNewNote = useCallback(() => {
    setEditingId(null)
    setTitle('')
    setContent('')
    setColor('')
    setDialogOpen(true)
  }, [])

  const handleEditNote = useCallback((note: NoteItem) => {
    setEditingId(note.id)
    setTitle(note.title)
    setContent(note.content)
    setColor(note.color ?? '')
    setDialogOpen(true)
  }, [])

  const handleSave = async () => {
    const plain = htmlToPlainText(content).trim()
    if (!plain && !title.trim()) {
      showToast({ title: 'Enter a title or note content', variant: 'error' })
      return
    }

    setSaving(true)
    try {
      const nowIso = new Date().toISOString()
      const nextNotes = editingId
        ? notes.map((n) =>
            n.id === editingId
              ? {
                  ...n,
                  title: title.trim() || 'Untitled Note',
                  content,
                  color: color || undefined,
                  updated_at: nowIso,
                }
              : n,
          )
        : [
            {
              id:
                typeof crypto !== 'undefined' && crypto.randomUUID
                  ? crypto.randomUUID()
                  : `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
              title: title.trim() || 'Untitled Note',
              content,
              pinned: false,
              color: color || undefined,
              created_at: nowIso,
              updated_at: nowIso,
            },
            ...notes,
          ]

      await updatePreferences({ notes: nextNotes })
      showToast({ title: editingId ? 'Note updated' : 'Note added', variant: 'success' })
      resetDialog()
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to save note'
      showToast({ title: 'Could not save note', description: msg, variant: 'error' })
    } finally {
      setSaving(false)
    }
  }

  const handleTogglePin = useCallback(
    async (note: NoteItem) => {
      try {
        const nextNotes = notes.map((n) => (n.id === note.id ? { ...n, pinned: !n.pinned } : n))
        await updatePreferences({ notes: nextNotes })
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Failed to update note'
        showToast({ title: 'Could not update note', description: msg, variant: 'error' })
      }
    },
    [notes, showToast, updatePreferences],
  )

  const handleConfirmDelete = async () => {
    if (!deletingNote) return
    setDeleting(true)
    try {
      const nextNotes = notes.filter((n) => n.id !== deletingNote.id)
      await updatePreferences({ notes: nextNotes })
      if (editingId === deletingNote.id) resetDialog()
      showToast({ title: 'Note deleted', variant: 'success' })
      setDeletingNote(null)
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to delete note'
      showToast({ title: 'Delete failed', description: msg, variant: 'error' })
    } finally {
      setDeleting(false)
    }
  }

  const filteredNotes = useMemo(() => {
    const q = deferredQuery.trim().toLowerCase()
    const list = notes.filter((n) => {
      if (filterMode === 'pinned' && !n.pinned) return false
      if (!q) return true
      const haystack = `${n.title} ${htmlToPlainText(n.content)}`.toLowerCase()
      return haystack.includes(q)
    })

    return [...list].sort((a, b) => {
      if (Boolean(a.pinned) !== Boolean(b.pinned)) return a.pinned ? -1 : 1
      return (b.updated_at || b.created_at).localeCompare(a.updated_at || a.created_at)
    })
  }, [deferredQuery, filterMode, notes])

  const pinnedCount = useMemo(() => notes.filter((n) => n.pinned).length, [notes])

  return (
    <div className="space-y-3">
      <div className="flex items-start justify-between gap-2 sm:items-center">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <h1 className="text-lg font-semibold tracking-tight sm:text-2xl">Notes</h1>
            <Badge variant="secondary" className="text-xs">
              {notes.length}
            </Badge>
          </div>
          <p className="text-xs text-muted-foreground sm:text-sm">
            Capture ideas, tables, and quick references synced across your devices.
          </p>
        </div>

        <Button
          type="button"
          size="sm"
          className="h-8 shrink-0 gap-1.5 px-3 text-xs"
          onClick={openNewNote}
        >
          <Plus className="h-3.5 w-3.5" />
          <span>New Note</span>
        </Button>
      </div>

      {/* Search & Filter */}
      {notes.length > 0 && (
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder="Search notes by title or content..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="h-8 pl-8 text-xs"
            />
          </div>
          <div className="flex items-center gap-1.5">
            <Button
              type="button"
              variant={filterMode === 'all' ? 'default' : 'outline'}
              size="sm"
              className="h-8 px-3 text-xs"
              onClick={() => setFilterMode('all')}
            >
              All ({notes.length})
            </Button>
            <Button
              type="button"
              variant={filterMode === 'pinned' ? 'default' : 'outline'}
              size="sm"
              className="h-8 gap-1 px-3 text-xs"
              onClick={() => setFilterMode('pinned')}
            >
              <Pin className="h-3 w-3" />
              <span>Pinned ({pinnedCount})</span>
            </Button>
          </div>
        </div>
      )}

      {/* Notes Grid / Empty State */}
      {filteredNotes.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center gap-3 py-12 text-center">
            <div className="flex h-11 w-11 items-center justify-center rounded-full bg-primary/10 text-primary">
              <StickyNote className="h-5 w-5" />
            </div>
            <div className="space-y-1">
              <p className="text-sm font-medium text-foreground">
                {notes.length === 0 ? 'No notes yet' : 'No matching notes'}
              </p>
              <p className="text-xs text-muted-foreground">
                {notes.length === 0
                  ? 'Create your first note to keep track of ideas, tables, or reminders.'
                  : 'Try a different search term or filter.'}
              </p>
            </div>
            {notes.length === 0 && (
              <Button
                type="button"
                size="sm"
                className="h-8 gap-1.5 px-3 text-xs"
                onClick={openNewNote}
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Add Note</span>
              </Button>
            )}
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {filteredNotes.map((note) => (
            <NoteCard
              key={note.id}
              note={note}
              isEditing={dialogOpen && editingId === note.id}
              onEdit={handleEditNote}
              onTogglePin={(n) => void handleTogglePin(n)}
              onDelete={setDeletingNote}
            />
          ))}
        </div>
      )}

      {/* Large Add / Edit Note Modal */}
      <Dialog
        open={dialogOpen}
        onOpenChange={(open) => {
          if (!open) resetDialog()
        }}
      >
        <DialogContent className="flex max-h-[90vh] w-[95vw] max-w-4xl flex-col gap-0 overflow-hidden p-0">
          <DialogHeader className="shrink-0 border-b px-4 py-3 sm:px-6 sm:py-4">
            <DialogTitle className="text-base sm:text-lg">
              {editingId ? 'Edit Note' : 'New Note'}
            </DialogTitle>
            <DialogDescription className="text-xs">
              Format text, add colors, or insert tables inside your note.
            </DialogDescription>
          </DialogHeader>

          <div className="flex-1 space-y-3 overflow-y-auto px-4 py-3 sm:px-6 sm:py-4">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
              <Input
                placeholder="Note title..."
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="h-9 flex-1 text-sm font-medium"
              />
              <div className="flex items-center gap-1.5">
                <span className="text-[11px] text-muted-foreground">Color:</span>
                {NOTE_COLORS.map((c) => {
                  const active = color === c.hex
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => setColor(c.hex)}
                      aria-label={`Color: ${c.label}`}
                      title={c.label}
                      className={cn(
                        'h-5 w-5 cursor-pointer rounded-full border transition-transform',
                        active &&
                          'scale-110 ring-2 ring-primary ring-offset-2 ring-offset-background',
                        !c.hex && 'bg-muted',
                      )}
                      style={c.hex ? { backgroundColor: c.hex } : undefined}
                    />
                  )
                })}
              </div>
            </div>

            <RichTextEditor
              value={content}
              onChange={setContent}
              placeholder="Write your note..."
              minHeightClass="min-h-[260px] max-h-[48vh]"
              allowTable
            />
          </div>

          <DialogFooter className="shrink-0 flex-row justify-end gap-2 border-t bg-muted/20 px-4 py-2.5 sm:px-6 sm:py-3">
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-8 min-w-[84px] px-3 text-xs"
              onClick={resetDialog}
              disabled={saving}
            >
              Cancel
            </Button>
            <Button
              type="button"
              size="sm"
              className="h-8 min-w-[84px] gap-1.5 px-3 text-xs"
              onClick={() => void handleSave()}
              disabled={saving}
            >
              {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              <span>{editingId ? 'Save Changes' : 'Save Note'}</span>
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deletingNote)}
        onOpenChange={(open) => {
          if (!open) setDeletingNote(null)
        }}
        title="Delete Note"
        description={`Are you sure you want to delete "${deletingNote?.title || 'this note'}"?`}
        loading={deleting}
        onConfirm={() => void handleConfirmDelete()}
      />
    </div>
  )
}
