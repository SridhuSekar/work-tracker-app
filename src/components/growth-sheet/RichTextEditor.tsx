import { useEffect, useRef } from 'react'
import { Bold, Italic, List, ListOrdered } from 'lucide-react'
import { AppTooltip } from '@/components/ui/tooltip'
import { cn } from '@/utils/cn'
import { sanitizeRichHtml, toEditorHtml } from '@/utils/richText'

interface RichTextEditorProps {
  value: string
  onChange: (value: string) => void
  placeholder?: string
  minHeightClass?: string
}

export function RichTextEditor({
  value,
  onChange,
  placeholder,
  minHeightClass = 'min-h-[110px]',
}: RichTextEditorProps) {
  const editorRef = useRef<HTMLDivElement>(null)
  const isInternalChange = useRef(false)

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

  const emitChange = () => {
    const el = editorRef.current
    if (!el) return
    const text = (el.textContent ?? '').trim()
    const html = el.innerHTML
    isInternalChange.current = true
    onChange(text === '' && !/<(ul|ol|li|img)\b/i.test(html) ? '' : html)
  }

  const runCommand = (command: 'bold' | 'italic' | 'insertUnorderedList' | 'insertOrderedList') => {
    editorRef.current?.focus()
    document.execCommand(command, false)
    emitChange()
  }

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
          onPaste={handlePaste}
          className={cn(
            'max-h-72 w-full overflow-y-auto px-3 py-2.5 text-sm leading-relaxed outline-none break-words',
            '[&_p]:my-1 [&_ul]:my-1.5 [&_ul]:list-disc [&_ul]:pl-5 [&_ol]:my-1.5 [&_ol]:list-decimal [&_ol]:pl-5 [&_li]:my-0.5',
            '[&_strong]:font-bold [&_b]:font-bold [&_em]:italic [&_i]:italic',
            '[&_a]:text-primary [&_a]:underline [&_a]:underline-offset-2',
            '[&_code]:rounded [&_code]:bg-muted [&_code]:px-1 [&_code]:py-0.5 [&_code]:font-mono [&_code]:text-xs',
            minHeightClass,
          )}
        />
      </div>
    </div>
  )
}
