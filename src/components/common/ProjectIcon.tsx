import { memo, type CSSProperties } from 'react'
import { cn } from '@/utils/cn'

interface ProjectIconProps {
  color?: string
  className?: string
  style?: CSSProperties
}

export const ProjectIcon = memo(function ProjectIcon({
  color,
  className,
  style,
}: ProjectIconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={cn('h-3.5 w-3.5 shrink-0', className)}
      style={color ? { color, ...style } : style}
    >
      <path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z" />
      <path d="m3.3 7 8.7 5 8.7-5" />
      <path d="M12 22V12" />
    </svg>
  )
})
