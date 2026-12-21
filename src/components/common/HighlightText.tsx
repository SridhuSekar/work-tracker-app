import { memo } from 'react'

interface HighlightTextProps {
  text: string
  query: string
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

export const HighlightText = memo(function HighlightText({ text, query }: HighlightTextProps) {
  const trimmed = query.trim()
  if (!trimmed) return <>{text}</>

  const regex = new RegExp(`(${escapeRegExp(trimmed)})`, 'gi')
  const parts = text.split(regex)
  if (parts.length === 1) return <>{text}</>

  const lower = trimmed.toLowerCase()

  return (
    <>
      {parts.map((part, idx) =>
        part.toLowerCase() === lower ? (
          <mark
            key={idx}
            className="rounded-xs bg-amber-300/60 px-0.5 text-foreground dark:bg-amber-400/30"
          >
            {part}
          </mark>
        ) : (
          <span key={idx}>{part}</span>
        ),
      )}
    </>
  )
})
