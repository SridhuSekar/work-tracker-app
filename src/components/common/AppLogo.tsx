import { useId } from 'react'
import { cn } from '@/utils/cn'

interface AppLogoProps {
  className?: string
}

export function AppLogo({ className }: AppLogoProps) {
  const maskId = useId()

  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={cn('text-primary', className)}
    >
      <defs>
        <mask id={maskId}>
          <rect width="64" height="64" fill="white" />
          <path
            d="M4 57L26 34L34 42L51 19"
            stroke="black"
            strokeWidth="12"
            strokeLinecap="round"
            strokeLinejoin="miter"
          />
          <polygon points="60,8 41,15 54,28" fill="black" />
        </mask>
      </defs>

      <g transform="translate(4.2, 0.8)">
        {/* Shaded area chart under the growth arrow */}
        <path
          d="M14.5 53.5L26 41.5L34 49.5L48.5 31V49C48.5 51.4853 46.4853 53.5 44 53.5H14.5Z"
          className="fill-slate-500/85 dark:fill-slate-400/75"
        />

        {/* 3x3 spreadsheet grid in accent color with cutout for the growth arrow */}
        <g mask={`url(#${maskId})`} stroke="currentColor" strokeWidth="3.8" strokeLinecap="round">
          <rect x="6" y="8" width="42" height="44" rx="4.5" />
          <line x1="20" y1="8" x2="20" y2="52" />
          <line x1="34" y1="8" x2="34" y2="52" />
          <line x1="6" y1="22.5" x2="48" y2="22.5" />
          <line x1="6" y1="37" x2="48" y2="37" />
        </g>

        {/* Upward growth trend arrow in accent color */}
        <path
          d="M6.5 54.5L26 34L34 42L51.5 18.5"
          stroke="currentColor"
          strokeWidth="5.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <polygon points="58.5,9.5 42.5,16 53.5,26" fill="currentColor" />
      </g>
    </svg>
  )
}
