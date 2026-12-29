import {
  memo,
  useCallback,
  useDeferredValue,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import { format } from 'date-fns'
import {
  Eye,
  EyeOff,
  Loader2,
  Pencil,
  Pin,
  Plus,
  StickyNote,
  Trash2,
} from 'lucide-react'
import { CopyLinkButton } from '@/components/common/CopyLinkButton'
import { ExpandCollapseButton } from '@/components/common/ExpandCollapseButton'
import { HighlightText } from '@/components/common/HighlightText'
import { SearchInput } from '@/components/common/SearchInput'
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

const NEW_NOTE_WINDOW_MS = 24 * 60 * 60 * 1000
const DRAG_THRESHOLD_PX = 6

interface DragState {
  note: NoteItem
  isNew: boolean
  pointerId: number
  width: number
  offsetX: number
  offsetY: number
  x: number
  y: number
}

interface PendingDrag {
  note: NoteItem
  isNew: boolean
  pointerId: number
  width: number
  offsetX: number
  offsetY: number
  startX: number
  startY: number
}

interface NoteCardProps {
  note: NoteItem
  isNew: boolean
  isMasked: boolean
  searchQuery: string
  isActive: boolean
  isEditing: boolean
  isDragging: boolean
  isDragOver: boolean
  isJustDropped: boolean
  isFloating?: boolean
  onEdit: (note: NoteItem) => void
  onTogglePin: (note: NoteItem) => void
  onToggleMask: (noteId: string) => void
  onDelete: (note: NoteItem) => void
  onSelect: (noteId: string) => void
  onPointerDown?: (note: NoteItem, isNew: boolean, e: React.PointerEvent<HTMLDivElement>) => void
}

const NoteCard = memo(function NoteCard({
  note,
  isNew,
  isMasked,
  searchQuery,
  isActive,
  isEditing,
  isDragging,
  isDragOver,
  isJustDropped,
  isFloating = false,
  onEdit,
  onTogglePin,
  onToggleMask,
  onDelete,
  onSelect,
  onPointerDown,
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

  const isCollapsed = note.collapsed ?? true

  return (
    <Card
      data-note-id={isFloating ? undefined : note.id}
      onClick={isFloating ? undefined : () => onSelect(note.id)}
      style={
        note.color
          ? ({
              '--note-color': note.color,
              borderTopColor: note.color,
              borderTopWidth: '3px',
            } as React.CSSProperties)
          : undefined
      }
      className={cn(
        'group flex w-full min-w-0 flex-col transition-all duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] hover:shadow-md',
        !isFloating && 'sm:flex-auto sm:w-fit sm:min-w-[180px]',
        note.color ? 'hover:border-(--note-color)/60' : 'hover:border-primary/40',
        isFloating &&
          'scale-[1.03] cursor-grabbing select-none border-primary/50 bg-card opacity-90 shadow-2xl ring-1 ring-primary/30',
        isEditing && 'border-primary/60 ring-1 ring-primary/30',
        isDragging &&
          'pointer-events-none sm:flex-none -mr-2.5 h-0 min-h-0 w-0 min-w-0 scale-75 overflow-hidden border-0 p-0 opacity-0 shadow-none sm:w-0 sm:min-w-0',
        isDragOver &&
          !isDragging &&
          '-translate-y-1 scale-[1.02] border-primary bg-primary/[0.04] shadow-xl shadow-primary/20 ring-2 ring-primary/70',
        isJustDropped && 'border-emerald-500/70 ring-2 ring-emerald-500/40 shadow-md',
      )}
    >
      <CardContent className={cn('flex flex-1 flex-col p-3.5 sm:p-4', isCollapsed ? 'gap-0' : 'gap-2.5')}>
        <div className="flex items-start justify-between gap-2">
          <div
            onPointerDown={isFloating ? undefined : (e) => onPointerDown?.(note, isNew, e)}
            className={cn(
              'min-w-0 flex-1 touch-none select-none',
              !isFloating && 'cursor-grab active:cursor-grabbing',
            )}
          >
            <div className="flex flex-wrap items-center gap-1.5">
              {note.pinned && (
                <Pin className="h-3 w-3 shrink-0 fill-primary text-primary sm:h-3.5 sm:w-3.5" />
              )}
              <h3
                className="truncate text-sm font-bold text-foreground sm:text-base"
                style={note.color ? { color: note.color } : undefined}
              >
                <HighlightText text={note.title || 'Untitled Note'} query={searchQuery} />
              </h3>
              {isNew && (
                <Badge
                  variant="secondary"
                  className="shrink-0 bg-emerald-500/15 px-1 py-0 text-[9px] font-semibold text-emerald-600 hover:bg-emerald-500/20 dark:text-emerald-400 sm:px-1.5 sm:text-[10px]"
                >
                  New
                </Badge>
              )}
            </div>
            <p className="mt-0.5 text-[10px] text-muted-foreground sm:text-[11px]">
              {formattedDate}
            </p>
          </div>

          <div
            className={cn(
              'flex shrink-0 items-center gap-0.5 transition-opacity duration-150',
              isActive
                ? 'pointer-events-auto opacity-100'
                : 'pointer-events-none opacity-0 group-hover:pointer-events-auto group-hover:opacity-100 group-focus-within:pointer-events-auto group-focus-within:opacity-100',
            )}
          >
            <AppTooltip content={isMasked ? 'Show note' : 'Mask note'}>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className={cn('h-6 w-6 sm:h-7 sm:w-7', isMasked && 'text-primary')}
                onClick={() => onToggleMask(note.id)}
                aria-label={isMasked ? 'Show note' : 'Mask note'}
                aria-pressed={isMasked}
              >
                {isMasked ? (
                  <EyeOff className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
                ) : (
                  <Eye className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
                )}
              </Button>
            </AppTooltip>
            <AppTooltip content={note.pinned ? 'Unpin note' : 'Pin note'}>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className={cn('h-6 w-6 sm:h-7 sm:w-7', note.pinned && 'text-primary')}
                onClick={() => onTogglePin(note)}
                aria-label={note.pinned ? 'Unpin note' : 'Pin note'}
              >
                <Pin className={cn('h-3 w-3 sm:h-3.5 sm:w-3.5', note.pinned && 'fill-current')} />
              </Button>
            </AppTooltip>
            <CopyLinkButton url={copyPayload} label="note" />
            <AppTooltip content="Edit note">
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="h-6 w-6 sm:h-7 sm:w-7"
                onClick={() => onEdit(note)}
                aria-label="Edit note"
              >
                <Pencil className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
              </Button>
            </AppTooltip>
            <AppTooltip content="Delete note">
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="h-6 w-6 text-destructive hover:text-destructive sm:h-7 sm:w-7"
                onClick={() => onDelete(note)}
                aria-label="Delete note"
              >
                <Trash2 className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
              </Button>
            </AppTooltip>
          </div>
        </div>

        <div
          className={cn(
            'grid transition-[grid-template-rows] duration-200 ease-[cubic-bezier(0.4,0,0.2,1)]',
            isCollapsed ? 'grid-rows-[0fr]' : 'grid-rows-[1fr]',
          )}
        >
          <div className="min-h-0 overflow-hidden">
            <div
              className={cn(
                'notes-hover-scroll max-h-[70vh] overflow-auto pr-1 text-xs transition-[filter,opacity] duration-200 sm:text-sm',
                isMasked ? 'pointer-events-none select-none opacity-60 blur-[6px]' : 'select-text',
              )}
              aria-hidden={isMasked || isCollapsed}
            >
              <FormattedText content={note.content} searchQuery={searchQuery} />
            </div>
          </div>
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
  const [mountNow] = useState(() => Date.now())

  const [searchQuery, setSearchQuery] = useState('')
  const deferredQuery = useDeferredValue(searchQuery)
  const [filterMode, setFilterMode] = useState<'all' | 'pinned'>('all')
  const [colorFilter, setColorFilter] = useState<string | null>(null)

  const [deletingNote, setDeletingNote] = useState<NoteItem | null>(null)
  const [deleting, setDeleting] = useState(false)
  const [activeCardId, setActiveCardId] = useState<string | null>(null)

  useEffect(() => {
    const handleOutsidePointerDown = (e: PointerEvent) => {
      const target = e.target as HTMLElement | null
      if (!target?.closest('[data-note-id]')) {
        setActiveCardId(null)
      }
    }
    window.addEventListener('pointerdown', handleOutsidePointerDown)
    return () => window.removeEventListener('pointerdown', handleOutsidePointerDown)
  }, [])

  const saveNotesUpdate = useCallback(
    async (nextNotes: NoteItem[], errorTitle = 'Could not update note') => {
      try {
        await updatePreferences({ notes: nextNotes })
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Failed to update note'
        showToast({ title: errorTitle, description: msg, variant: 'error' })
      }
    },
    [showToast, updatePreferences],
  )

  const handleToggleMaskNote = useCallback(
    (noteId: string) =>
      saveNotesUpdate(
        notes.map((n) => (n.id === noteId ? { ...n, masked: !n.masked } : n)),
      ),
    [notes, saveNotesUpdate],
  )

  const allCollapsed = useMemo(
    () => notes.length > 0 && notes.every((n) => n.collapsed ?? true),
    [notes],
  )

  const handleToggleCollapseNote = useCallback(
    (noteId: string) =>
      saveNotesUpdate(
        notes.map((n) => (n.id === noteId ? { ...n, collapsed: !(n.collapsed ?? true) } : n)),
      ),
    [notes, saveNotesUpdate],
  )

  const handleToggleCollapseAll = useCallback(() => {
    if (notes.length === 0) return
    const nextCollapsed = !allCollapsed
    return saveNotesUpdate(
      notes.map((n) => ({ ...n, collapsed: nextCollapsed })),
      'Could not update notes',
    )
  }, [allCollapsed, notes, saveNotesUpdate])
  const [dragState, setDragState] = useState<DragState | null>(null)
  const [dragOverId, setDragOverId] = useState<string | null>(null)
  const [justDroppedId, setJustDroppedId] = useState<string | null>(null)
  const dropTimerRef = useRef<number | null>(null)
  const pendingDragRef = useRef<PendingDrag | null>(null)
  const dragStateRef = useRef<DragState | null>(null)
  const dragOverIdRef = useRef<string | null>(null)
  const notesContainerRef = useRef<HTMLDivElement>(null)
  const prevRectsRef = useRef<Map<string, DOMRect>>(new Map())

  const captureCardRects = useCallback(() => {
    const container = notesContainerRef.current
    if (!container) return
    const nextMap = new Map<string, DOMRect>()
    container.querySelectorAll<HTMLElement>('[data-note-id]').forEach((el) => {
      const id = el.dataset.noteId
      if (id) nextMap.set(id, el.getBoundingClientRect())
    })
    prevRectsRef.current = nextMap
  }, [])

  useEffect(() => {
    return () => {
      if (dropTimerRef.current) window.clearTimeout(dropTimerRef.current)
    }
  }, [])

  useEffect(() => {
    if (!dragState) return
    const prevUserSelect = document.body.style.userSelect
    const prevCursor = document.body.style.cursor
    const prevOverscroll = document.documentElement.style.overscrollBehavior
    document.body.style.userSelect = 'none'
    document.body.style.cursor = 'grabbing'
    document.documentElement.style.overscrollBehavior = 'none'
    return () => {
      document.body.style.userSelect = prevUserSelect
      document.body.style.cursor = prevCursor
      document.documentElement.style.overscrollBehavior = prevOverscroll
    }
  }, [dragState])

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
              collapsed: true,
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
    (note: NoteItem) => {
      captureCardRects()
      const nextPinned = !note.pinned
      const nextNotes = nextPinned
        ? [
            { ...note, pinned: true, collapsed: true },
            ...notes.filter((n) => n.id !== note.id),
          ]
        : notes.map((n) => (n.id === note.id ? { ...n, pinned: false } : n))

      if (nextPinned) {
        setJustDroppedId(note.id)
        if (dropTimerRef.current) window.clearTimeout(dropTimerRef.current)
        dropTimerRef.current = window.setTimeout(() => {
          setJustDroppedId(null)
        }, 450)
      }

      return saveNotesUpdate(nextNotes)
    },
    [captureCardRects, notes, saveNotesUpdate],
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

  const reorderNotes = useCallback(
    async (sourceId: string, targetId: string) => {
      if (!sourceId || sourceId === targetId) return
      const fromIdx = notes.findIndex((n) => n.id === sourceId)
      const toIdx = notes.findIndex((n) => n.id === targetId)
      if (fromIdx === -1 || toIdx === -1) return

      const reordered = [...notes]
      const [moved] = reordered.splice(fromIdx, 1)
      const targetNote = notes[toIdx]
      reordered.splice(toIdx, 0, {
        ...moved,
        pinned: Boolean(targetNote.pinned),
      })

      setJustDroppedId(sourceId)
      if (dropTimerRef.current) window.clearTimeout(dropTimerRef.current)
      dropTimerRef.current = window.setTimeout(() => {
        setJustDroppedId(null)
      }, 450)

      try {
        await updatePreferences({ notes: reordered })
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Failed to reorder notes'
        showToast({ title: 'Could not reorder notes', description: msg, variant: 'error' })
      }
    },
    [notes, showToast, updatePreferences],
  )

  const handleCardPointerDown = useCallback(
    (note: NoteItem, isNew: boolean, e: React.PointerEvent<HTMLDivElement>) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return
      const target = e.target as HTMLElement
      if (target.closest('button, a, input, textarea, [role="button"]')) return

      const cardEl = e.currentTarget.closest<HTMLElement>('[data-note-id]') ?? e.currentTarget
      const rect = cardEl.getBoundingClientRect()
      pendingDragRef.current = {
        note,
        isNew,
        pointerId: e.pointerId,
        width: rect.width,
        offsetX: e.clientX - rect.left,
        offsetY: e.clientY - rect.top,
        startX: e.clientX,
        startY: e.clientY,
      }
    },
    [],
  )

  useEffect(() => {
    const onPointerMove = (e: PointerEvent) => {
      const pending = pendingDragRef.current
      if (pending) {
        if (e.pointerId !== pending.pointerId) return
        const dist = Math.hypot(e.clientX - pending.startX, e.clientY - pending.startY)
        if (dist <= DRAG_THRESHOLD_PX) return

        window.getSelection()?.removeAllRanges()
        const nextDrag: DragState = {
          note: pending.note,
          isNew: pending.isNew,
          pointerId: pending.pointerId,
          width: pending.width,
          offsetX: pending.offsetX,
          offsetY: pending.offsetY,
          x: e.clientX,
          y: e.clientY,
        }
        pendingDragRef.current = null
        dragStateRef.current = nextDrag
        setDragState(nextDrag)
        return
      }

      const active = dragStateRef.current
      if (!active || e.pointerId !== active.pointerId) return

      const nextDrag = { ...active, x: e.clientX, y: e.clientY }
      dragStateRef.current = nextDrag
      setDragState(nextDrag)

      const hit = document
        .elementFromPoint(e.clientX, e.clientY)
        ?.closest<HTMLElement>('[data-note-id]')
      const hitId = hit?.dataset.noteId ?? null
      const nextOverId = hitId && hitId !== active.note.id ? hitId : null
      if (dragOverIdRef.current !== nextOverId) {
        dragOverIdRef.current = nextOverId
        setDragOverId(nextOverId)
      }
    }

    const onPointerEnd = (e: PointerEvent) => {
      const pending = pendingDragRef.current
      if (pending) {
        if (e.pointerId !== pending.pointerId) return
        pendingDragRef.current = null
        if (e.type === 'pointerup') {
          void handleToggleCollapseNote(pending.note.id)
        }
        return
      }

      const active = dragStateRef.current
      if (!active || e.pointerId !== active.pointerId) return

      const targetId = dragOverIdRef.current
      dragStateRef.current = null
      dragOverIdRef.current = null
      setDragState(null)
      setDragOverId(null)

      if (e.type === 'pointerup' && targetId && targetId !== active.note.id) {
        void reorderNotes(active.note.id, targetId)
      }
    }

    window.addEventListener('pointermove', onPointerMove)
    window.addEventListener('pointerup', onPointerEnd)
    window.addEventListener('pointercancel', onPointerEnd)
    return () => {
      window.removeEventListener('pointermove', onPointerMove)
      window.removeEventListener('pointerup', onPointerEnd)
      window.removeEventListener('pointercancel', onPointerEnd)
    }
  }, [handleToggleCollapseNote, reorderNotes])

  const filteredNotes = useMemo(() => {
    const q = deferredQuery.trim().toLowerCase()
    const list = notes.filter((n) => {
      if (filterMode === 'pinned' && !n.pinned) return false
      if (colorFilter === 'default' && n.color) return false
      if (colorFilter && colorFilter !== 'default' && n.color !== colorFilter) return false
      if (!q) return true
      const haystack = `${n.title} ${htmlToPlainText(n.content)}`.toLowerCase()
      return haystack.includes(q)
    })

    const pinned = list.filter((n) => n.pinned)
    const unpinned = list.filter((n) => !n.pinned)
    return [...pinned, ...unpinned]
  }, [colorFilter, deferredQuery, filterMode, notes])

  useLayoutEffect(() => {
    if (dragState) {
      prevRectsRef.current.clear()
      return
    }
    const prevRects = prevRectsRef.current
    const container = notesContainerRef.current
    if (prevRects.size === 0 || !container) return
    prevRectsRef.current = new Map()

    container.querySelectorAll<HTMLElement>('[data-note-id]').forEach((el) => {
      const id = el.dataset.noteId
      if (!id) return
      const prev = prevRects.get(id)
      if (!prev) return
      const next = el.getBoundingClientRect()
      const dx = prev.left - next.left
      const dy = prev.top - next.top
      if (Math.abs(dx) < 1 && Math.abs(dy) < 1) return

      el.style.transition = 'none'
      el.style.transform = `translate(${dx}px, ${dy}px)`
      void el.offsetWidth

      window.requestAnimationFrame(() => {
        el.style.transition = 'transform 280ms cubic-bezier(0.22, 1, 0.36, 1)'
        el.style.transform = ''
        const cleanup = () => {
          el.style.transition = ''
          el.removeEventListener('transitionend', cleanup)
        }
        el.addEventListener('transitionend', cleanup)
      })
    })
  }, [dragState, filteredNotes])

  const pinnedCount = useMemo(() => notes.filter((n) => n.pinned).length, [notes])

  const newNoteIds = useMemo(() => {
    const recentIds = [...notes]
      .filter((n) => mountNow - new Date(n.created_at).getTime() < NEW_NOTE_WINDOW_MS)
      .sort((a, b) => b.created_at.localeCompare(a.created_at))
      .slice(0, 5)
      .map((n) => n.id)
    return new Set(recentIds)
  }, [mountNow, notes])

  return (
    <div className="space-y-3">
      <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <h1 className="text-lg font-semibold tracking-tight sm:text-2xl">Quick Notes</h1>
            <Badge
              variant="outline"
              className="border-primary/30 bg-primary/15 text-xs font-semibold text-primary"
            >
              {notes.length}
            </Badge>
          </div>
          <p className="text-xs text-muted-foreground sm:text-sm">
            Your mind is for having ideas, not holding them — capture thoughts, tables, and sparks here.
          </p>
        </div>

        <div
          className={cn(
            'grid gap-2 sm:shrink-0',
            notes.length > 0 ? 'grid-cols-2' : 'grid-cols-1',
          )}
        >
          {notes.length > 0 && (
            <ExpandCollapseButton
              expanded={!allCollapsed}
              onClick={() => void handleToggleCollapseAll()}
              className="w-full justify-center sm:w-full"
            />
          )}
          <Button
            type="button"
            size="sm"
            className="h-8 w-full shrink-0 justify-center gap-1.5 px-3 text-xs"
            onClick={openNewNote}
          >
            <Plus className="h-3.5 w-3.5" />
            <span>New Note</span>
          </Button>
        </div>
      </div>

      {/* Search & Filter */}
      {notes.length > 0 && (
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <SearchInput
            value={searchQuery}
            onChange={setSearchQuery}
            placeholder="Search notes by title or content..."
          />
          <div className="flex flex-wrap items-center gap-1.5">
            <Button
              type="button"
              variant={filterMode === 'all' ? 'default' : 'outline'}
              size="sm"
              className="h-8 justify-center px-2.5 text-[11px] sm:min-w-[88px] sm:px-3 sm:text-xs"
              onClick={() => setFilterMode('all')}
            >
              All ({notes.length})
            </Button>
            <Button
              type="button"
              variant={filterMode === 'pinned' ? 'default' : 'outline'}
              size="sm"
              className="h-8 justify-center gap-1 px-2.5 text-[11px] sm:min-w-[88px] sm:px-3 sm:text-xs"
              onClick={() => setFilterMode('pinned')}
            >
              <Pin className="h-3 w-3" />
              <span>Pinned ({pinnedCount})</span>
            </Button>
            <div className="ml-auto flex h-8 items-center gap-1.5 rounded-md border bg-card px-2 sm:ml-0">
              {NOTE_COLORS.map((c) => {
                const value = c.hex || 'default'
                const active = colorFilter === value
                return (
                  <AppTooltip key={c.id} content={active ? 'Clear color filter' : `Filter: ${c.label}`}>
                    <button
                      type="button"
                      onClick={() => setColorFilter((prev) => (prev === value ? null : value))}
                      aria-label={`Filter by ${c.label}`}
                      aria-pressed={active}
                      className={cn(
                        'h-3.5 w-3.5 cursor-pointer rounded-full border transition-transform hover:scale-110 sm:h-4 sm:w-4',
                        active &&
                          'scale-110 ring-2 ring-primary ring-offset-2 ring-offset-background',
                        !c.hex && 'bg-muted',
                      )}
                      style={c.hex ? { backgroundColor: c.hex } : undefined}
                    />
                  </AppTooltip>
                )
              })}
            </div>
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
        <div ref={notesContainerRef} className="flex flex-wrap items-start gap-2.5">
          {filteredNotes.map((note) => (
            <NoteCard
              key={note.id}
              note={note}
              isNew={newNoteIds.has(note.id)}
              isMasked={Boolean(note.masked)}
              searchQuery={deferredQuery}
              isActive={activeCardId === note.id}
              isEditing={dialogOpen && editingId === note.id}
              isDragging={dragState?.note.id === note.id}
              isDragOver={dragOverId === note.id}
              isJustDropped={justDroppedId === note.id}
              onEdit={handleEditNote}
              onTogglePin={(n) => void handleTogglePin(n)}
              onToggleMask={(id) => void handleToggleMaskNote(id)}
              onDelete={setDeletingNote}
              onSelect={setActiveCardId}
              onPointerDown={handleCardPointerDown}
            />
          ))}
        </div>
      )}

      {dragState && (
        <div
          className="pointer-events-none fixed z-50"
          style={{
            left: dragState.x - dragState.offsetX,
            top: dragState.y - dragState.offsetY,
            width: dragState.width,
          }}
        >
          <NoteCard
            note={dragState.note}
            isNew={dragState.isNew}
            isMasked={Boolean(dragState.note.masked)}
            searchQuery={deferredQuery}
            isActive={false}
            isEditing={false}
            isDragging={false}
            isDragOver={false}
            isJustDropped={false}
            isFloating
            onEdit={handleEditNote}
            onTogglePin={(n) => void handleTogglePin(n)}
            onToggleMask={(id) => void handleToggleMaskNote(id)}
            onDelete={setDeletingNote}
            onSelect={setActiveCardId}
          />
        </div>
      )}

      {/* Large Add / Edit Note Modal */}
      <Dialog
        open={dialogOpen}
        onOpenChange={(open) => {
          if (!open) resetDialog()
        }}
      >
        <DialogContent className="flex max-h-[94vh] w-[96vw] max-w-6xl flex-col gap-0 overflow-hidden p-0">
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
                style={color ? { color } : undefined}
                className="h-9 flex-1 text-base font-bold"
              />
              <div className="flex flex-wrap items-center gap-1.5">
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
              minHeightClass="min-h-[360px] sm:min-h-[460px] max-h-[64vh]"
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
