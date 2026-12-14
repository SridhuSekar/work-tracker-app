import { memo, useCallback, useEffect, useRef, useState } from 'react'
import { Check, Copy } from 'lucide-react'
import { AppTooltip } from '@/components/ui/tooltip'
import { useToast } from '@/contexts/ToastContext'

interface CopyLinkButtonProps {
  url: string
  label: string
}

const COPIED_RESET_MS = 1500

export const CopyLinkButton = memo(function CopyLinkButton({ url, label }: CopyLinkButtonProps) {
  const { showToast } = useToast()
  const [copied, setCopied] = useState(false)
  const resetTimerRef = useRef<number | null>(null)

  useEffect(() => {
    return () => {
      if (resetTimerRef.current !== null) {
        window.clearTimeout(resetTimerRef.current)
      }
    }
  }, [])

  const handleCopy = useCallback(
    async (e: React.MouseEvent) => {
      e.stopPropagation()
      try {
        await navigator.clipboard.writeText(url)
        setCopied(true)
        showToast({ title: `Copied ${label}`, variant: 'success' })

        if (resetTimerRef.current !== null) {
          window.clearTimeout(resetTimerRef.current)
        }
        resetTimerRef.current = window.setTimeout(() => {
          setCopied(false)
          resetTimerRef.current = null
        }, COPIED_RESET_MS)
      } catch {
        showToast({
          title: 'Copy failed',
          description: 'Could not access clipboard.',
          variant: 'error',
        })
      }
    },
    [label, showToast, url],
  )

  return (
    <AppTooltip content={`Copy ${label}`}>
      <button
        type="button"
        onClick={(e) => void handleCopy(e)}
        className="inline-flex h-5 w-5 items-center justify-center rounded text-muted-foreground transition-colors hover:bg-accent hover:text-foreground cursor-pointer"
        aria-label={`Copy ${label}`}
      >
        {copied ? (
          <Check className="h-3 w-3 text-emerald-600 dark:text-emerald-400" />
        ) : (
          <Copy className="h-3 w-3" />
        )}
      </button>
    </AppTooltip>
  )
})
