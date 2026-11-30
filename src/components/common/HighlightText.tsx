import { Fragment, memo, useMemo } from 'react'

interface HighlightTextProps {
  text: string
  query: string
}

export const HighlightText = memo(function HighlightText({ text, query }: HighlightTextProps) {
  const regex = useMemo(() => {
    const trimmed = query.trim()
    if (!trimmed) return null
    const escaped = trimmed.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    return new RegExp(`(${escaped})`, 'gi')
  }, [query])

  if (!regex) return <>{text}</>

  const parts = text.split(regex)

  return (
    <>
      {parts.map((part, idx) =>
        idx % 2 === 1 ? (
          <mark
            key={idx}
            className="rounded-xs bg-amber-200/85 px-0.5 text-foreground dark:bg-amber-400/30 dark:text-amber-100"
          >
            {part}
          </mark>
        ) : (
          <Fragment key={idx}>{part}</Fragment>
        ),
      )}
    </>
  )
})
