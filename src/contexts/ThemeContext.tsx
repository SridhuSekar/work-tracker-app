import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import { useAuth } from '@/contexts/AuthContext'
import { useToast } from '@/contexts/ToastContext'
import {
  DEFAULT_ACCENT_COLOR,
  GRADIENT_DIRECTIONS,
  resolveBackgroundCss,
  type GradientDirection,
  type ThemeMode,
} from '@/utils/themePresets'

const THEME_STORAGE_KEY = 'growth-sheet-theme'
const ACCENT_STORAGE_KEY = 'growth-sheet-accent-color'
const BG_STORAGE_KEY = 'growth-sheet-background-style'
const GRADIENT_DIR_STORAGE_KEY = 'growth-sheet-gradient-direction'

export type ThemePreference = ThemeMode | 'system'

interface ThemeContextValue {
  theme: ThemeMode
  themePreference: ThemePreference
  accentColor: string
  backgroundStyle: string
  gradientDirection: GradientDirection
  resolvedBackground: string
  setTheme: (mode: ThemePreference) => void
  toggleTheme: () => void
  setAccentColor: (hex: string) => void
  setBackgroundStyle: (style: string) => void
  setGradientDirection: (dir: GradientDirection) => void
  resetAppearance: () => void
}

const ThemeContext = createContext<ThemeContextValue | undefined>(undefined)

const HEX_COLOR_RE = /^#[0-9A-Fa-f]{6}$/

function isValidHexColor(hex?: string | null): hex is string {
  return Boolean(hex && HEX_COLOR_RE.test(hex))
}

function getSystemTheme(): ThemeMode {
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
}

function getInitialThemePreference(): ThemePreference {
  const stored = localStorage.getItem(THEME_STORAGE_KEY)
  if (stored === 'light' || stored === 'dark' || stored === 'system') return stored
  return 'system'
}

function getInitialAccent(): string {
  const stored = localStorage.getItem(ACCENT_STORAGE_KEY)
  return isValidHexColor(stored) ? stored : DEFAULT_ACCENT_COLOR
}

function getInitialBackground(): string {
  return localStorage.getItem(BG_STORAGE_KEY) || 'default'
}

function getInitialGradientDirection(): GradientDirection {
  const stored = localStorage.getItem(GRADIENT_DIR_STORAGE_KEY)
  if (GRADIENT_DIRECTIONS.some((d) => d.value === stored)) {
    return stored as GradientDirection
  }
  return '45deg'
}

function getContrastForeground(hex: string): string {
  const clean = hex.replace('#', '')
  const r = parseInt(clean.slice(0, 2), 16) / 255
  const g = parseInt(clean.slice(2, 4), 16) / 255
  const b = parseInt(clean.slice(4, 6), 16) / 255
  const luminance = 0.2126 * r + 0.7152 * g + 0.0722 * b
  return luminance > 0.6 ? '#09090b' : '#ffffff'
}

function buildFaviconDataUrl(accent: string, mode: ThemeMode): string {
  const areaFill = mode === 'dark' ? '#94a3b8' : '#64748b'
  const svg = `<svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg"><defs><mask id="m"><rect width="64" height="64" fill="white"/><path d="M4 57L26 34L34 42L51 19" stroke="black" stroke-width="12" stroke-linecap="round" stroke-linejoin="miter"/><polygon points="60,8 41,15 54,28" fill="black"/></mask></defs><g transform="translate(4.2, 0.8)"><path d="M14.5 53.5L26 41.5L34 49.5L48.5 31V49C48.5 51.4853 46.4853 53.5 44 53.5H14.5Z" fill="${areaFill}" fill-opacity="0.85"/><g mask="url(#m)" stroke="${accent}" stroke-width="3.8" stroke-linecap="round"><rect x="6" y="8" width="42" height="44" rx="4.5"/><line x1="20" y1="8" x2="20" y2="52"/><line x1="34" y1="8" x2="34" y2="52"/><line x1="6" y1="22.5" x2="48" y2="22.5"/><line x1="6" y1="37" x2="48" y2="37"/></g><path d="M6.5 54.5L26 34L34 42L51.5 18.5" stroke="${accent}" stroke-width="5.5" stroke-linecap="round" stroke-linejoin="round"/><polygon points="58.5,9.5 42.5,16 53.5,26" fill="${accent}"/></g></svg>`
  return `data:image/svg+xml,${encodeURIComponent(svg)}`
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const { profile, updatePreferences } = useAuth()
  const { showToast } = useToast()

  const [localThemePref, setLocalThemePref] = useState<ThemePreference>(getInitialThemePreference)
  const [systemTheme, setSystemTheme] = useState<ThemeMode>(getSystemTheme)
  const [localAccent, setLocalAccent] = useState<string>(getInitialAccent)
  const [localBg, setLocalBg] = useState<string>(getInitialBackground)
  const [localDir, setLocalDir] = useState<GradientDirection>(getInitialGradientDirection)

  useEffect(() => {
    const media = window.matchMedia('(prefers-color-scheme: dark)')
    const onChange = (e: MediaQueryListEvent) => {
      setSystemTheme(e.matches ? 'dark' : 'light')
    }
    media.addEventListener('change', onChange)
    return () => media.removeEventListener('change', onChange)
  }, [])

  const dbAccent = profile?.preferences?.accent_color
  const accentColor = isValidHexColor(dbAccent) ? dbAccent : localAccent
  const dbTheme = profile?.preferences?.theme
  const themePreference: ThemePreference =
    dbTheme === 'light' || dbTheme === 'dark' || dbTheme === 'system' ? dbTheme : localThemePref
  const theme: ThemeMode = themePreference === 'system' ? systemTheme : themePreference
  const backgroundStyle = profile?.preferences?.background_style ?? localBg
  const dbDir = profile?.preferences?.gradient_direction
  const gradientDirection: GradientDirection = GRADIENT_DIRECTIONS.some((d) => d.value === dbDir)
    ? (dbDir as GradientDirection)
    : localDir
  const resolvedBackground = useMemo(
    () => resolveBackgroundCss(backgroundStyle, theme, gradientDirection),
    [backgroundStyle, theme, gradientDirection],
  )
  const prevThemeRef = useRef<ThemeMode | null>(null)

  useEffect(() => {
    const root = document.documentElement
    const isThemeSwitch = prevThemeRef.current !== null && prevThemeRef.current !== theme
    prevThemeRef.current = theme

    const applyTheme = () => {
      root.classList.toggle('dark', theme === 'dark')
      localStorage.setItem(THEME_STORAGE_KEY, themePreference)
    }

    let timer: number | undefined
    if (isThemeSwitch) {
      const docWithVt = document as Document & {
        startViewTransition?: (cb: () => void) => { finished: Promise<void> }
      }
      if (typeof docWithVt.startViewTransition === 'function') {
        docWithVt.startViewTransition(applyTheme)
      } else {
        root.classList.add('theme-transitioning')
        void root.offsetWidth
        applyTheme()
        timer = window.setTimeout(() => {
          root.classList.remove('theme-transitioning')
        }, 520)
      }
    } else {
      applyTheme()
    }

    return () => {
      if (timer !== undefined) {
        window.clearTimeout(timer)
      }
    }
  }, [theme, themePreference])

  useEffect(() => {
    const root = document.documentElement
    root.style.setProperty('--primary', accentColor)
    root.style.setProperty('--primary-foreground', getContrastForeground(accentColor))
    root.style.setProperty('--ring', accentColor)
    localStorage.setItem(ACCENT_STORAGE_KEY, accentColor)
  }, [accentColor])

  useEffect(() => {
    const iconLink = document.querySelector<HTMLLinkElement>('link[rel="icon"]')
    if (iconLink) {
      iconLink.href = buildFaviconDataUrl(accentColor, theme)
    }
  }, [accentColor, theme])

  useEffect(() => {
    localStorage.setItem(BG_STORAGE_KEY, backgroundStyle)
  }, [backgroundStyle])

  useEffect(() => {
    localStorage.setItem(GRADIENT_DIR_STORAGE_KEY, gradientDirection)
  }, [gradientDirection])

  useEffect(() => {
    const root = document.documentElement
    if (resolvedBackground) {
      root.dataset.hasBg = 'true'
      document.body.style.background = resolvedBackground
      document.body.style.backgroundAttachment = 'fixed'
    } else {
      delete root.dataset.hasBg
      document.body.style.background = ''
      document.body.style.backgroundAttachment = ''
    }
  }, [resolvedBackground])

  const persistPreference = useCallback(
    (partial: {
      accent_color?: string
      theme?: ThemePreference
      background_style?: string
      gradient_direction?: GradientDirection
    }) => {
      if (!profile) return
      void updatePreferences(partial).catch((err) => {
        const msg = err instanceof Error ? err.message : 'Failed to sync preference'
        showToast({ title: 'Could not sync preference', description: msg, variant: 'error' })
      })
    },
    [profile, showToast, updatePreferences],
  )

  const setTheme = useCallback(
    (mode: ThemePreference) => {
      setLocalThemePref(mode)
      persistPreference({ theme: mode })
    },
    [persistPreference],
  )

  const toggleTheme = useCallback(() => {
    const next: ThemeMode = theme === 'dark' ? 'light' : 'dark'
    setTheme(next)
  }, [setTheme, theme])

  const setAccentColor = useCallback(
    (hex: string) => {
      if (!isValidHexColor(hex)) return
      setLocalAccent(hex)
      persistPreference({ accent_color: hex })
    },
    [persistPreference],
  )

  const setBackgroundStyle = useCallback(
    (style: string) => {
      setLocalBg(style)
      persistPreference({ background_style: style })
    },
    [persistPreference],
  )

  const setGradientDirection = useCallback(
    (dir: GradientDirection) => {
      setLocalDir(dir)
      persistPreference({ gradient_direction: dir })
    },
    [persistPreference],
  )

  const resetAppearance = useCallback(() => {
    setLocalAccent(DEFAULT_ACCENT_COLOR)
    setLocalBg('default')
    setLocalDir('45deg')
    persistPreference({
      accent_color: DEFAULT_ACCENT_COLOR,
      background_style: 'default',
      gradient_direction: '45deg',
    })
  }, [persistPreference])

  const contextValue = useMemo(
    () => ({
      theme,
      themePreference,
      accentColor,
      backgroundStyle,
      gradientDirection,
      resolvedBackground,
      setTheme,
      toggleTheme,
      setAccentColor,
      setBackgroundStyle,
      setGradientDirection,
      resetAppearance,
    }),
    [
      theme,
      themePreference,
      accentColor,
      backgroundStyle,
      gradientDirection,
      resolvedBackground,
      setTheme,
      toggleTheme,
      setAccentColor,
      setBackgroundStyle,
      setGradientDirection,
      resetAppearance,
    ],
  )

  return (
    <ThemeContext.Provider value={contextValue}>
      {children}
    </ThemeContext.Provider>
  )
}

// eslint-disable-next-line react-refresh/only-export-components
export function useTheme() {
  const ctx = useContext(ThemeContext)
  if (!ctx) throw new Error('useTheme must be used within a ThemeProvider')
  return ctx
}
