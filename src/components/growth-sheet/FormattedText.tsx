import { memo, useMemo } from 'react'
import { cn } from '@/utils/cn'
import { highlightSearchInHtml, toEditorHtml } from '@/utils/richText'

interface FormattedTextProps {
  content: string
  className?: string
  searchQuery?: string
}

export const FormattedText = memo(function FormattedText({
  content,
  className,
  searchQuery,
}: FormattedTextProps) {
  const html = useMemo(
    () => highlightSearchInHtml(toEditorHtml(content), searchQuery),
    [content, searchQuery],
  )

  return (
    <div
      className={cn(
        'rich-text-content space-y-1.5 text-sm leading-relaxed wrap-break-word',
        '[&_p]:my-1 [&_ul]:my-1.5 [&_ul]:list-disc [&_ul]:pl-5 [&_ol]:my-1.5 [&_ol]:list-decimal [&_ol]:pl-5 [&_li]:my-0.5',
        '[&_strong]:font-bold [&_b]:font-bold [&_em]:italic [&_i]:italic',
        '[&_a]:font-medium [&_a]:text-blue-600 dark:[&_a]:text-blue-400 [&_a]:underline [&_a]:decoration-blue-500/60 [&_a]:underline-offset-2 [&_a]:break-all hover:[&_a]:opacity-80',
        '[&_code]:rounded [&_code]:bg-muted [&_code]:px-1 [&_code]:py-0.5 [&_code]:font-mono [&_code]:text-xs',
        '[&_pre]:overflow-x-auto [&_pre]:rounded-md [&_pre]:bg-muted [&_pre]:p-2.5 [&_pre]:font-mono [&_pre]:text-xs',
        '[&_blockquote]:border-l-2 [&_blockquote]:border-border [&_blockquote]:pl-3 [&_blockquote]:text-muted-foreground',
        '[&_table]:my-2 [&_table]:w-full [&_table]:border-collapse [&_table]:text-xs',
        '[&_th]:border [&_th]:border-border [&_th]:bg-muted/60 [&_th]:px-2.5 [&_th]:py-1.5 [&_th]:text-left [&_th]:font-semibold',
        '[&_td]:border [&_td]:border-border [&_td]:px-2.5 [&_td]:py-1.5',
        className,
      )}
      dangerouslySetInnerHTML={{ __html: html }}
    />
  )
})
