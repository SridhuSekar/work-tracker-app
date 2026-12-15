import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { format } from 'date-fns'
import { Hash, Loader2, Pencil, Plus, StickyNote, Trash2, X } from 'lucide-react'
import { CopyLinkButton } from '@/components/common/CopyLinkButton'
import { FormattedText } from '@/components/growth-sheet/FormattedText'
import { RichTextEditor } from '@/components/growth-sheet/RichTextEditor'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import type { MonthlyNote } from '@/types/database'
import { htmlToPlainText } from '@/utils/richText'

interface MonthlyNotesDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  monthLabel: string
  notes: MonthlyNote[]
  onSaveNote: (input: { id?: string; ticketId: string; content: string }) => Promise<void>
  onDeleteNote: (id: string) => Promise<void>
}

interface NoteCardProps {
  note: MonthlyNote
  isEditing: boolean
  isNewlyAdded: boolean
  isClosing: boolean
  isDeleting: boolean
  onEdit: (note: MonthlyNote) => void
  onDelete: (id: string) => void
}

const NoteCard = memo(function NoteCard({
  note,
  isEditing,
  isNewlyAdded,
  isClosing,
  isDeleting,
  onEdit,
  onDelete,
}: NoteCardProps) {
  const copyText = useMemo(() => {
    const plain = htmlToPlainText(note.content)
    return note.ticket_id ? `${note.ticket_id}: ${plain}` : plain
  }, [note.content, note.ticket_id])

  const formattedDate = useMemo(
    () => format(new Date(note.updated_at || note.created_at), 'dd MMM yyyy, hh:mm a'),
    [note.created_at, note.updated_at],
  )

  return (
    <div
      className={`grid transition-[grid-template-rows,opacity,transform] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
        isClosing
          ? 'pointer-events-none grid-rows-[0fr] -translate-x-2 opacity-0'
          : isNewlyAdded
            ? 'animate-note-expand grid-rows-[1fr]'
            : 'grid-rows-[1fr]'
      }`}
    >
      <div className="overflow-hidden">
        <div
          className={`group mb-2.5 rounded-xl border bg-background/60 p-3.5 text-sm transition-colors hover:border-primary/40 hover:bg-muted/20 ${
            isEditing ? 'border-primary/60 ring-1 ring-primary/30' : ''
          }`}
        >
          <div className="mb-2 flex items-center justify-between gap-2">
            <div className="flex min-w-0 flex-wrap items-center gap-2">
              {note.ticket_id && (
                <span className="inline-flex items-center gap-1 rounded-md border border-primary/25 bg-primary/10 px-2 py-0.5 font-mono text-[11px] font-semibold text-primary">
                  {note.ticket_id}
                </span>
              )}
              <span className="text-[11px] text-muted-foreground">{formattedDate}</span>
            </div>
            <div className="flex shrink-0 items-center gap-1">
              <CopyLinkButton url={copyText} label="note" />
              <button
                type="button"
                onClick={() => onEdit(note)}
                className="inline-flex h-6 w-6 cursor-pointer items-center justify-center rounded text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
                aria-label="Edit note"
              >
                <Pencil className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => onDelete(note.id)}
                disabled={isDeleting}
                className="inline-flex h-6 w-6 cursor-pointer items-center justify-center rounded text-muted-foreground transition-colors hover:bg-destructive/15 hover:text-destructive disabled:opacity-50"
                aria-label="Delete note"
              >
                {isDeleting ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Trash2 className="h-3.5 w-3.5" />
                )}
              </button>
            </div>
          </div>
          <FormattedText
            content={note.content}
            className="text-xs text-foreground/95 sm:text-sm"
          />
        </div>
      </div>
    </div>
  )
})

export const MonthlyNotesDialog = memo(function MonthlyNotesDialog({
  open,
  onOpenChange,
  monthLabel,
  notes,
  onSaveNote,
  onDeleteNote,
}: MonthlyNotesDialogProps) {
  const [composerOpen, setComposerOpen] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [ticketId, setTicketId] = useState('')
  const [content, setContent] = useState('')
  const [saving, setSaving] = useState(false)
  const [deletingId, setDeletingId] = useState<string | null>(null)
  const [closingId, setClosingId] = useState<string | null>(null)
  const [focusKey, setFocusKey] = useState(0)
  const [recentNoteCount, setRecentNoteCount] = useState<number | null>(null)
  const focusTimerRef = useRef<number | null>(null)
  const deleteTimerRef = useRef<number | null>(null)
  const recentTimerRef = useRef<number | null>(null)

  useEffect(() => {
    return () => {
      if (focusTimerRef.current !== null) {
        window.clearTimeout(focusTimerRef.current)
      }
      if (deleteTimerRef.current !== null) {
        window.clearTimeout(deleteTimerRef.current)
      }
      if (recentTimerRef.current !== null) {
        window.clearTimeout(recentTimerRef.current)
      }
    }
  }, [])

  const scheduleFocus = useCallback(() => {
    if (focusTimerRef.current !== null) {
      window.clearTimeout(focusTimerRef.current)
    }
    focusTimerRef.current = window.setTimeout(() => {
      setFocusKey((k) => k + 1)
      focusTimerRef.current = null
    }, 380)
  }, [])

  const resetForm = useCallback(() => {
    if (focusTimerRef.current !== null) {
      window.clearTimeout(focusTimerRef.current)
      focusTimerRef.current = null
    }
    setComposerOpen(false)
    setEditingId(null)
    setTicketId('')
    setContent('')
  }, [])

  const startAdd = useCallback(() => {
    setEditingId(null)
    setTicketId('')
    setContent('')
    setComposerOpen(true)
    scheduleFocus()
  }, [scheduleFocus])

  const handleOpenChange = useCallback(
    (nextOpen: boolean) => {
      if (!nextOpen) {
        resetForm()
        setRecentNoteCount(null)
      }
      onOpenChange(nextOpen)
    },
    [onOpenChange, resetForm],
  )

  const plainContent = useMemo(() => htmlToPlainText(content).trim(), [content])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!plainContent || saving) return

    const draft = {
      id: editingId ?? undefined,
      ticketId: ticketId.trim(),
      content: content.trim(),
    }

    setSaving(true)
    setComposerOpen(false)
    try {
      if (!draft.id) {
        setRecentNoteCount(notes.length + 1)
        if (recentTimerRef.current !== null) {
          window.clearTimeout(recentTimerRef.current)
        }
        recentTimerRef.current = window.setTimeout(() => {
          setRecentNoteCount(null)
          recentTimerRef.current = null
        }, 550)
      }
      await onSaveNote(draft)
      setEditingId(null)
      setTicketId('')
      setContent('')
    } finally {
      setSaving(false)
    }
  }

  const startEdit = useCallback(
    (note: MonthlyNote) => {
      setEditingId(note.id)
      setTicketId(note.ticket_id ?? '')
      setContent(note.content)
      setComposerOpen(true)
      scheduleFocus()
    },
    [scheduleFocus],
  )

  const handleDelete = useCallback(
    (id: string) => {
      if (deletingId || closingId) return
      if (recentTimerRef.current !== null) {
        window.clearTimeout(recentTimerRef.current)
        recentTimerRef.current = null
      }
      setRecentNoteCount(null)
      setDeletingId(id)
      setClosingId(id)
      deleteTimerRef.current = window.setTimeout(async () => {
        deleteTimerRef.current = null
        try {
          await onDeleteNote(id)
          if (editingId === id) resetForm()
        } finally {
          setClosingId(null)
          setDeletingId(null)
        }
      }, 480)
    },
    [closingId, deletingId, editingId, onDeleteNote, resetForm],
  )

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent
        onInteractOutside={(e) => e.preventDefault()}
        className="flex max-h-[90vh] w-[min(94vw,72rem)] max-w-none flex-col gap-0 overflow-hidden p-0"
      >
        <DialogHeader className="shrink-0 space-y-1 border-b px-4 py-3 pr-10 sm:px-6 sm:py-4 sm:pr-12">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex min-w-0 items-center gap-2.5">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                <StickyNote className="h-4 w-4" />
              </span>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <DialogTitle className="text-base sm:text-lg">
                    Monthly Notes — {monthLabel}
                  </DialogTitle>
                  <Badge variant="secondary" className="px-2 py-0 text-[11px]">
                    {notes.length} {notes.length === 1 ? 'note' : 'notes'}
                  </Badge>
                </div>
                <DialogDescription className="text-xs sm:text-sm">
                  Save notes, reminders, or ticket references for this month.
                </DialogDescription>
              </div>
            </div>
            {!composerOpen && notes.length > 0 && (
              <Button
                type="button"
                size="sm"
                onClick={startAdd}
                className="h-8 shrink-0 px-3 text-xs"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Add Note</span>
              </Button>
            )}
          </div>
        </DialogHeader>

        <div className="min-h-[360px] flex-1 overflow-y-auto px-4 py-3 sm:min-h-[440px] sm:px-6 sm:py-4">
          <div
            aria-hidden={!composerOpen}
            className={`grid transition-[grid-template-rows,opacity,margin] duration-400 ease-[cubic-bezier(0.22,1,0.36,1)] ${
              composerOpen
                ? 'mb-4 grid-rows-[1fr] opacity-100'
                : 'pointer-events-none mb-0 grid-rows-[0fr] opacity-0'
            }`}
          >
            <div className="overflow-hidden">
              <form
                onSubmit={(e) => void handleSubmit(e)}
                className="space-y-3 rounded-xl border bg-muted/20 p-3.5 sm:p-4"
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                    {editingId ? 'Edit Note' : 'New Note'}
                  </p>
                  <button
                    type="button"
                    onClick={resetForm}
                    disabled={saving}
                    tabIndex={composerOpen ? 0 : -1}
                    className="inline-flex cursor-pointer items-center gap-1 rounded px-1.5 py-0.5 text-[11px] font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
                  >
                    <X className="h-3 w-3" />
                    <span>Cancel</span>
                  </button>
                </div>

                <div className="relative sm:max-w-xs">
                  <Hash className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    placeholder="Ticket ID (optional)"
                    value={ticketId}
                    onChange={(e) => setTicketId(e.target.value)}
                    tabIndex={composerOpen ? 0 : -1}
                    className="h-8.5 pl-8 text-xs"
                  />
                </div>

                <RichTextEditor
                  value={content}
                  onChange={setContent}
                  placeholder="Write a note for this month..."
                  minHeightClass="min-h-[120px]"
                  focusKey={focusKey}
                />

                <div className="flex items-center justify-end gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={resetForm}
                    disabled={saving}
                    tabIndex={composerOpen ? 0 : -1}
                    className="h-8 px-3 text-xs"
                  >
                    Cancel
                  </Button>
                  <Button
                    type="submit"
                    size="sm"
                    disabled={saving || !plainContent}
                    tabIndex={composerOpen ? 0 : -1}
                    className="h-8 px-3.5 text-xs"
                  >
                    {saving ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Plus className="h-3.5 w-3.5" />
                    )}
                    <span>{editingId ? 'Update Note' : 'Save Note'}</span>
                  </Button>
                </div>
              </form>
            </div>
          </div>

          {notes.length === 0 && !composerOpen ? (
            <div className="flex min-h-[320px] flex-col items-center justify-center rounded-xl border border-dashed p-6 text-center sm:min-h-[400px]">
              <span className="mb-2.5 flex h-10 w-10 items-center justify-center rounded-full bg-muted/60 text-muted-foreground">
                <StickyNote className="h-5 w-5" />
              </span>
              <p className="text-sm font-medium text-foreground">No notes for {monthLabel}</p>
              <p className="mt-1 max-w-sm text-xs text-muted-foreground">
                Add reminders, ticket references, or important notes for this month.
              </p>
              <Button
                type="button"
                size="sm"
                onClick={startAdd}
                className="mt-4 h-8 px-3 text-xs"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Add Note</span>
              </Button>
            </div>
          ) : (
            <div>
              {notes.map((note, idx) => (
                <NoteCard
                  key={note.id}
                  note={note}
                  isEditing={editingId === note.id}
                  isNewlyAdded={idx === 0 && recentNoteCount === notes.length}
                  isClosing={closingId === note.id}
                  isDeleting={deletingId === note.id}
                  onEdit={startEdit}
                  onDelete={handleDelete}
                />
              ))}
            </div>
          )}
        </div>

        <DialogFooter className="shrink-0 border-t bg-muted/20 px-4 py-2.5 sm:px-6 sm:py-3">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => handleOpenChange(false)}
            className="h-8 px-3 text-xs sm:h-9 sm:px-4 sm:text-sm"
          >
            Close
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
})
