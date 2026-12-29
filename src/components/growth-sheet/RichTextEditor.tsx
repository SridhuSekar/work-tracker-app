import { memo, useCallback, useEffect, useRef, useState } from 'react'
import {
  Bold,
  Highlighter,
  Italic,
  Link2,
  List,
  ListOrdered,
  RotateCcw,
  Table2,
  Underline,
} from 'lucide-react'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { AppTooltip } from '@/components/ui/tooltip'
import { cn } from '@/utils/cn'
import { sanitizeRichHtml, toEditorHtml } from '@/utils/richText'

const TEXT_COLOR_PRESETS = [
  { label: 'Red', value: '#ef4444' },
  { label: 'Orange', value: '#f97316' },
  { label: 'Amber', value: '#f59e0b' },
  { label: 'Yellow', value: '#eab308' },
  { label: 'Green', value: '#22c55e' },
  { label: 'Emerald', value: '#10b981' },
  { label: 'Teal', value: '#14b8a6' },
  { label: 'Cyan', value: '#06b6d4' },
  { label: 'Blue', value: '#3b82f6' },
  { label: 'Indigo', value: '#6366f1' },
  { label: 'Purple', value: '#a855f7' },
  { label: 'Pink', value: '#ec4899' },
  { label: 'Slate', value: '#64748b' },
  { label: 'Light Gray', value: '#cbd5e1' },
  { label: 'White', value: '#ffffff' },
  { label: 'Black', value: '#000000' },
]

const HIGHLIGHT_COLOR_PRESETS = [
  { label: 'Yellow', value: 'rgba(250, 204, 21, 0.35)' },
  { label: 'Green', value: 'rgba(74, 222, 128, 0.3)' },
  { label: 'Blue', value: 'rgba(96, 165, 250, 0.3)' },
  { label: 'Pink', value: 'rgba(244, 114, 182, 0.3)' },
  { label: 'Purple', value: 'rgba(192, 132, 252, 0.3)' },
  { label: 'Orange', value: 'rgba(251, 146, 60, 0.32)' },
]

interface RichTextEditorProps {
  value: string
  onChange: (value: string) => void
  placeholder?: string
  minHeightClass?: string
  focusKey?: number
  allowTable?: boolean
}

const TABLE_PRESETS = [
  { rows: 2, cols: 2 },
  { rows: 3, cols: 3 },
  { rows: 3, cols: 4 },
  { rows: 4, cols: 4 },
  { rows: 4, cols: 5 },
] as const

function buildTableHtml(rows: number, cols: number): string {
  const safeRows = Math.max(1, Math.min(20, rows))
  const safeCols = Math.max(1, Math.min(10, cols))
  const headers = Array.from({ length: safeCols }, (_, c) => `<th>Header ${c + 1}</th>`).join('')
  const bodyRows = Array.from({ length: Math.max(1, safeRows - 1) }, () => {
    const cells = Array.from({ length: safeCols }, () => '<td>&nbsp;</td>').join('')
    return `<tr>${cells}</tr>`
  }).join('')
  return `<table><thead><tr>${headers}</tr></thead><tbody>${bodyRows}</tbody></table><p><br></p>`
}

export const RichTextEditor = memo(function RichTextEditor({
  value,
  onChange,
  placeholder,
  minHeightClass = 'min-h-[110px]',
  focusKey,
  allowTable = false,
}: RichTextEditorProps) {
  const editorRef = useRef<HTMLDivElement>(null)
  const isInternalChange = useRef(false)
  const savedRangeRef = useRef<Range | null>(null)
  const [activeTextColor, setActiveTextColor] = useState('#000000')
  const [colorMenuOpen, setColorMenuOpen] = useState(false)
  const [activeHighlightColor, setActiveHighlightColor] = useState('rgba(250, 204, 21, 0.35)')
  const [highlightMenuOpen, setHighlightMenuOpen] = useState(false)
  const [tableMenuOpen, setTableMenuOpen] = useState(false)
  const [tableRows, setTableRows] = useState(3)
  const [tableCols, setTableCols] = useState(3)

  useEffect(() => {
    const el = editorRef.current
    if (!el) return
    if (isInternalChange.current) {
      isInternalChange.current = false
      return
    }
    const nextHtml = toEditorHtml(value)
    if (el.innerHTML !== nextHtml) {
      el.innerHTML = nextHtml
    }
  }, [value])

  useEffect(() => {
    if (!focusKey) return
    requestAnimationFrame(() => {
      const el = editorRef.current
      if (!el) return
      el.focus()
      const range = document.createRange()
      range.selectNodeContents(el)
      range.collapse(false)
      const sel = window.getSelection()
      sel?.removeAllRanges()
      sel?.addRange(range)
    })
  }, [focusKey])

  const saveSelection = useCallback(() => {
    const sel = window.getSelection()
    const el = editorRef.current
    if (!sel || sel.rangeCount === 0 || !el) return
    const range = sel.getRangeAt(0)
    if (el.contains(range.commonAncestorContainer)) {
      savedRangeRef.current = range.cloneRange()
    }
  }, [])

  const restoreSelection = useCallback(() => {
    const el = editorRef.current
    el?.focus()
    const range = savedRangeRef.current
    if (!range) return
    const sel = window.getSelection()
    sel?.removeAllRanges()
    sel?.addRange(range)
  }, [])

  const emitChange = useCallback(() => {
    const el = editorRef.current
    if (!el) return
    const text = (el.textContent ?? '').trim()
    const html = el.innerHTML
    isInternalChange.current = true
    onChange(text === '' && !/<(ul|ol|li|img|table)\b/i.test(html) ? '' : html)
  }, [onChange])

  const runCommand = useCallback(
    (command: 'bold' | 'italic' | 'underline' | 'insertUnorderedList' | 'insertOrderedList') => {
      editorRef.current?.focus()
      document.execCommand(command, false)
      emitChange()
    },
    [emitChange],
  )

  const applyTextColor = useCallback(
    (color: string) => {
      restoreSelection()
      document.execCommand('styleWithCSS', false, 'true')
      document.execCommand('foreColor', false, color)
      setActiveTextColor(color)
      setColorMenuOpen(false)
      emitChange()
    },
    [emitChange, restoreSelection],
  )

  const resetTextColor = useCallback(() => {
    restoreSelection()
    document.execCommand('removeFormat', false)
    setColorMenuOpen(false)
    emitChange()
  }, [emitChange, restoreSelection])

  const applyHighlightColor = useCallback(
    (color: string) => {
      restoreSelection()
      document.execCommand('styleWithCSS', false, 'true')
      document.execCommand('hiliteColor', false, color)
      setActiveHighlightColor(color)
      setHighlightMenuOpen(false)
      emitChange()
    },
    [emitChange, restoreSelection],
  )

  const resetHighlightColor = useCallback(() => {
    restoreSelection()
    document.execCommand('styleWithCSS', false, 'true')
    document.execCommand('hiliteColor', false, 'transparent')
    setHighlightMenuOpen(false)
    emitChange()
  }, [emitChange, restoreSelection])

  const insertTable = useCallback(
    (rows: number, cols: number) => {
      restoreSelection()
      document.execCommand('insertHTML', false, buildTableHtml(rows, cols))
      setTableMenuOpen(false)
      emitChange()
    },
    [emitChange, restoreSelection],
  )

  const toggleLink = useCallback(() => {
    const el = editorRef.current
    const sel = window.getSelection()
    if (!el || !sel || sel.rangeCount === 0) return

    const range = sel.getRangeAt(0)
    if (!el.contains(range.commonAncestorContainer)) return

    const startEl =
      range.commonAncestorContainer.nodeType === Node.ELEMENT_NODE
        ? (range.commonAncestorContainer as Element)
        : range.commonAncestorContainer.parentElement
    const existingAnchor = startEl?.closest('a')

    if (existingAnchor && el.contains(existingAnchor)) {
      const textNode = document.createTextNode(existingAnchor.textContent ?? '')
      existingAnchor.replaceWith(textNode)
      const nextRange = document.createRange()
      nextRange.selectNodeContents(textNode)
      sel.removeAllRanges()
      sel.addRange(nextRange)
      emitChange()
      return
    }

    const selectedText = range.toString().trim()
    if (!/^(https?:\/\/|www\.)\S+$/i.test(selectedText)) return

    const anchor = document.createElement('a')
    anchor.href = /^https?:\/\//i.test(selectedText) ? selectedText : `https://${selectedText}`
    anchor.target = '_blank'
    anchor.rel = 'noopener noreferrer'
    anchor.textContent = selectedText

    range.deleteContents()
    range.insertNode(anchor)

    const after = document.createRange()
    after.setStartAfter(anchor)
    after.collapse(true)
    sel.removeAllRanges()
    sel.addRange(after)
    emitChange()
  }, [emitChange])

  const handlePaste = (e: React.ClipboardEvent<HTMLDivElement>) => {
    const html = e.clipboardData.getData('text/html')
    if (html) {
      e.preventDefault()
      const cleanHtml = sanitizeRichHtml(html)
      document.execCommand('insertHTML', false, cleanHtml)
      emitChange()
      return
    }

    const plain = e.clipboardData.getData('text/plain')
    if (plain && /\r?\n/.test(plain)) {
      e.preventDefault()
      const formattedHtml = toEditorHtml(plain)
      document.execCommand('insertHTML', false, formattedHtml)
      emitChange()
    }
  }

  return (
    <div className="overflow-hidden rounded-md border border-input bg-background focus-within:ring-2 focus-within:ring-ring">
      <div className="flex items-center gap-0.5 border-b bg-muted/30 px-2 py-1">
        <AppTooltip content="Bold (Ctrl+B)">
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => runCommand('bold')}
            className="rounded p-1.5 text-muted-foreground hover:bg-accent hover:text-foreground"
            aria-label="Bold"
          >
            <Bold className="h-3.5 w-3.5" />
          </button>
        </AppTooltip>
        <AppTooltip content="Italic (Ctrl+I)">
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => runCommand('italic')}
            className="rounded p-1.5 text-muted-foreground hover:bg-accent hover:text-foreground"
            aria-label="Italic"
          >
            <Italic className="h-3.5 w-3.5" />
          </button>
        </AppTooltip>
        <AppTooltip content="Underline (Ctrl+U)">
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => runCommand('underline')}
            className="rounded p-1.5 text-muted-foreground hover:bg-accent hover:text-foreground"
            aria-label="Underline"
          >
            <Underline className="h-3.5 w-3.5" />
          </button>
        </AppTooltip>
        <div className="mx-1 h-4 w-px bg-border" />
        <DropdownMenu
          open={colorMenuOpen}
          onOpenChange={(nextOpen) => {
            if (nextOpen) saveSelection()
            setColorMenuOpen(nextOpen)
          }}
        >
          <AppTooltip content="Text color">
            <DropdownMenuTrigger asChild>
              <button
                type="button"
                onMouseDown={(e) => {
                  e.preventDefault()
                  saveSelection()
                }}
                className="flex cursor-pointer flex-col items-center justify-center rounded px-1.5 py-1 text-muted-foreground hover:bg-accent hover:text-foreground"
                aria-label="Text color"
              >
                <span className="text-xs font-bold leading-none">A</span>
                <span
                  className="mt-0.5 h-1 w-3.5 rounded-full"
                  style={{ backgroundColor: activeTextColor }}
                />
              </button>
            </DropdownMenuTrigger>
          </AppTooltip>
          <DropdownMenuContent align="start" className="w-48 p-2.5">
              <div className="mb-2 flex items-center justify-between">
                <span className="text-[11px] font-medium text-muted-foreground">Font Color</span>
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={resetTextColor}
                  className="inline-flex cursor-pointer items-center gap-1 rounded px-1.5 py-0.5 text-[11px] text-muted-foreground hover:bg-accent hover:text-foreground"
                >
                  <RotateCcw className="h-3 w-3" />
                  <span>Reset</span>
                </button>
              </div>
              <div className="grid grid-cols-8 gap-1">
                {TEXT_COLOR_PRESETS.map((preset) => (
                  <button
                    key={preset.value}
                    type="button"
                    title={preset.label}
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => applyTextColor(preset.value)}
                    className={cn(
                      'h-4 w-4 cursor-pointer rounded-xs border border-border/80 transition-transform hover:scale-110',
                      activeTextColor.toLowerCase() === preset.value.toLowerCase() &&
                        'ring-2 ring-primary ring-offset-1',
                    )}
                    style={{ backgroundColor: preset.value }}
                    aria-label={`Color ${preset.label}`}
                  />
                ))}
              </div>
              <label className="mt-2.5 flex cursor-pointer items-center justify-between rounded-md border px-2 py-1 text-[11px] text-muted-foreground hover:bg-accent hover:text-foreground">
                <span>Custom color</span>
                <input
                  type="color"
                  value={activeTextColor}
                  onChange={(e) => applyTextColor(e.target.value)}
                  className="h-4 w-6 cursor-pointer border-0 bg-transparent p-0"
                  aria-label="Custom text color"
                />
              </label>
            </DropdownMenuContent>
        </DropdownMenu>
        <DropdownMenu
          open={highlightMenuOpen}
          onOpenChange={(nextOpen) => {
            if (nextOpen) saveSelection()
            setHighlightMenuOpen(nextOpen)
          }}
        >
          <AppTooltip content="Highlight color">
            <DropdownMenuTrigger asChild>
              <button
                type="button"
                onMouseDown={(e) => {
                  e.preventDefault()
                  saveSelection()
                }}
                className="flex cursor-pointer flex-col items-center justify-center rounded px-1.5 py-1 text-muted-foreground hover:bg-accent hover:text-foreground"
                aria-label="Highlight color"
              >
                <Highlighter className="h-3 w-3" />
                <span
                  className="mt-0.5 h-1 w-3.5 rounded-full"
                  style={{ backgroundColor: activeHighlightColor }}
                />
              </button>
            </DropdownMenuTrigger>
          </AppTooltip>
          <DropdownMenuContent align="start" className="w-44 p-2.5">
            <div className="mb-2 flex items-center justify-between">
              <span className="text-[11px] font-medium text-muted-foreground">Highlight</span>
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={resetHighlightColor}
                className="inline-flex cursor-pointer items-center gap-1 rounded px-1.5 py-0.5 text-[11px] text-muted-foreground hover:bg-accent hover:text-foreground"
              >
                <RotateCcw className="h-3 w-3" />
                Clear
              </button>
            </div>
            <div className="grid grid-cols-6 gap-1.5">
              {HIGHLIGHT_COLOR_PRESETS.map((preset) => (
                <button
                  key={preset.value}
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => applyHighlightColor(preset.value)}
                  className={cn(
                    'h-5 w-5 cursor-pointer rounded-full border border-border transition-transform hover:scale-110',
                    activeHighlightColor === preset.value && 'ring-2 ring-primary ring-offset-1',
                  )}
                  style={{ backgroundColor: preset.value }}
                  title={preset.label}
                  aria-label={`Highlight ${preset.label}`}
                />
              ))}
            </div>
          </DropdownMenuContent>
        </DropdownMenu>
        <div className="mx-1 h-4 w-px bg-border" />
        <AppTooltip content="Bulleted list">
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => runCommand('insertUnorderedList')}
            className="rounded p-1.5 text-muted-foreground hover:bg-accent hover:text-foreground"
            aria-label="Bulleted list"
          >
            <List className="h-3.5 w-3.5" />
          </button>
        </AppTooltip>
        <AppTooltip content="Numbered list">
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => runCommand('insertOrderedList')}
            className="rounded p-1.5 text-muted-foreground hover:bg-accent hover:text-foreground"
            aria-label="Numbered list"
          >
            <ListOrdered className="h-3.5 w-3.5" />
          </button>
        </AppTooltip>
        <div className="mx-1 h-4 w-px bg-border" />
        <AppTooltip content="Toggle link">
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={toggleLink}
            className="rounded p-1.5 text-muted-foreground hover:bg-accent hover:text-foreground"
            aria-label="Toggle link"
          >
            <Link2 className="h-3.5 w-3.5" />
          </button>
        </AppTooltip>
        {allowTable && (
          <>
            <div className="mx-1 h-4 w-px bg-border" />
            <DropdownMenu
              open={tableMenuOpen}
              onOpenChange={(open) => {
                if (open) saveSelection()
                setTableMenuOpen(open)
              }}
            >
              <DropdownMenuTrigger asChild>
                <button
                  type="button"
                  onMouseDown={(e) => {
                    e.preventDefault()
                    saveSelection()
                  }}
                  className="inline-flex cursor-pointer items-center gap-1 rounded p-1.5 text-muted-foreground hover:bg-accent hover:text-foreground"
                  aria-label="Insert table"
                  title="Insert table"
                >
                  <Table2 className="h-3.5 w-3.5" />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent
                align="start"
                className="w-56 p-2.5"
                onCloseAutoFocus={(e) => e.preventDefault()}
              >
                <p className="mb-2 text-[11px] font-medium text-muted-foreground">Insert Table</p>
                <div className="mb-2.5 flex flex-wrap gap-1.5">
                  {TABLE_PRESETS.map((preset) => (
                    <button
                      key={`${preset.rows}x${preset.cols}`}
                      type="button"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => insertTable(preset.rows, preset.cols)}
                      className="cursor-pointer rounded border bg-muted/40 px-2 py-1 text-[11px] font-medium text-foreground transition-colors hover:border-primary hover:bg-primary/10"
                    >
                      {preset.rows}×{preset.cols}
                    </button>
                  ))}
                </div>
                <div className="flex items-center gap-1.5 border-t pt-2">
                  <input
                    type="number"
                    min={1}
                    max={20}
                    value={tableRows}
                    onChange={(e) => setTableRows(Math.max(1, Number(e.target.value) || 1))}
                    className="h-7 w-14 rounded border bg-background px-1.5 text-xs"
                    aria-label="Table rows"
                  />
                  <span className="text-xs text-muted-foreground">×</span>
                  <input
                    type="number"
                    min={1}
                    max={10}
                    value={tableCols}
                    onChange={(e) => setTableCols(Math.max(1, Number(e.target.value) || 1))}
                    className="h-7 w-14 rounded border bg-background px-1.5 text-xs"
                    aria-label="Table columns"
                  />
                  <button
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => insertTable(tableRows, tableCols)}
                    className="ml-auto cursor-pointer rounded bg-primary px-2.5 py-1 text-[11px] font-medium text-primary-foreground hover:bg-primary/90"
                  >
                    Insert
                  </button>
                </div>
              </DropdownMenuContent>
            </DropdownMenu>
          </>
        )}
      </div>

      <div className="relative">
        {!value && placeholder && (
          <span className="pointer-events-none absolute left-3 top-2.5 text-sm text-muted-foreground">
            {placeholder}
          </span>
        )}
        <div
          ref={editorRef}
          contentEditable
          suppressContentEditableWarning
          onInput={emitChange}
          onMouseUp={saveSelection}
          onKeyUp={saveSelection}
          onPaste={handlePaste}
          className={cn(
            'rich-text-content max-h-72 w-full overflow-y-auto px-3 py-2.5 text-sm leading-relaxed outline-none wrap-break-word',
            '[&_p]:my-1 [&_ul]:my-1.5 [&_ul]:list-disc [&_ul]:pl-5 [&_ol]:my-1.5 [&_ol]:list-decimal [&_ol]:pl-5 [&_li]:my-0.5',
            '[&_strong]:font-bold [&_b]:font-bold [&_em]:italic [&_i]:italic',
            '[&_a]:font-medium [&_a]:text-blue-600 dark:[&_a]:text-blue-400 [&_a]:underline [&_a]:underline-offset-2 [&_a]:break-all',
            '[&_code]:rounded [&_code]:bg-muted [&_code]:px-1 [&_code]:py-0.5 [&_code]:font-mono [&_code]:text-xs',
            '[&_table]:my-2 [&_table]:w-full [&_table]:border-collapse [&_table]:text-xs',
            '[&_th]:border [&_th]:border-border [&_th]:bg-muted/60 [&_th]:px-2.5 [&_th]:py-1.5 [&_th]:text-left [&_th]:font-semibold',
            '[&_td]:border [&_td]:border-border [&_td]:px-2.5 [&_td]:py-1.5',
            minHeightClass,
          )}
        />
      </div>
    </div>
  )
})
