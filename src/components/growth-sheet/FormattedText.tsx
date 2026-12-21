import { memo, useMemo } from 'react'
import { cn } from '@/utils/cn'
import { toEditorHtml } from '@/utils/richText'

interface FormattedTextProps {
  content: string
  className?: string
}

export const FormattedText = memo(function FormattedText({
  content,
  className,
}: FormattedTextProps) {
  const html = useMemo(() => toEditorHtml(content), [content])

  return (
    <div
      className={cn(
        'space-y-1.5 text-sm leading-relaxed wrap-break-word',
        '[&_p]:my-1 [&_ul]:my-1.5 [&_ul]:list-disc [&_ul]:pl-5 [&_ol]:my-1.5 [&_ol]:list-decimal [&_ol]:pl-5 [&_li]:my-0.5',
        '[&_strong]:font-bold [&_b]:font-bold [&_em]:italic [&_i]:italic',
        '[&_a]:text-primary [&_a]:underline [&_a]:underline-offset-2 hover:[&_a]:opacity-80',
        '[&_code]:rounded [&_code]:bg-muted [&_code]:px-1 [&_code]:py-0.5 [&_code]:font-mono [&_code]:text-xs',
        '[&_pre]:overflow-x-auto [&_pre]:rounded-md [&_pre]:bg-muted [&_pre]:p-2.5 [&_pre]:font-mono [&_pre]:text-xs',
        '[&_blockquote]:border-l-2 [&_blockquote]:border-border [&_blockquote]:pl-3 [&_blockquote]:text-muted-foreground',
        className,
      )}
      dangerouslySetInnerHTML={{ __html: html }}
    />
  )
})
