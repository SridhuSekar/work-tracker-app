import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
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

interface ThemeContextValue {
  theme: ThemeMode
  accentColor: string
  backgroundStyle: string
  gradientDirection: GradientDirection
  resolvedBackground: string
  setTheme: (mode: ThemeMode) => void
  toggleTheme: () => void
  setAccentColor: (hex: string) => void
  setBackgroundStyle: (style: string) => void
  setGradientDirection: (dir: GradientDirection) => void
}

const ThemeContext = createContext<ThemeContextValue | undefined>(undefined)

function getInitialTheme(): ThemeMode {
  const stored = localStorage.getItem(THEME_STORAGE_KEY)
  if (stored === 'light' || stored === 'dark') return stored
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
}

function getInitialAccent(): string {
  const stored = localStorage.getItem(ACCENT_STORAGE_KEY)
  if (stored && /^#[0-9A-Fa-f]{6}$/.test(stored)) return stored
  return DEFAULT_ACCENT_COLOR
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

export function ThemeProvider({ children }: { children: ReactNode }) {
  const { profile, updatePreferences } = useAuth()
  const { showToast } = useToast()

  const [localTheme, setLocalTheme] = useState<ThemeMode>(getInitialTheme)
  const [localAccent, setLocalAccent] = useState<string>(getInitialAccent)
  const [localBg, setLocalBg] = useState<string>(getInitialBackground)
  const [localDir, setLocalDir] = useState<GradientDirection>(getInitialGradientDirection)

  const dbAccent = profile?.preferences?.accent_color
  const accentColor =
    dbAccent && /^#[0-9A-Fa-f]{6}$/.test(dbAccent) ? dbAccent : localAccent
  const theme = profile?.preferences?.theme ?? localTheme
  const backgroundStyle = profile?.preferences?.background_style ?? localBg
  const dbDir = profile?.preferences?.gradient_direction
  const gradientDirection: GradientDirection = GRADIENT_DIRECTIONS.some((d) => d.value === dbDir)
    ? (dbDir as GradientDirection)
    : localDir
  const resolvedBackground = resolveBackgroundCss(backgroundStyle, theme, gradientDirection)

  useEffect(() => {
    const root = document.documentElement
    root.classList.toggle('dark', theme === 'dark')
    localStorage.setItem(THEME_STORAGE_KEY, theme)
  }, [theme])

  useEffect(() => {
    const root = document.documentElement
    root.style.setProperty('--primary', accentColor)
    root.style.setProperty('--primary-foreground', getContrastForeground(accentColor))
    root.style.setProperty('--ring', accentColor)
    localStorage.setItem(ACCENT_STORAGE_KEY, accentColor)
  }, [accentColor])

  useEffect(() => {
    localStorage.setItem(BG_STORAGE_KEY, backgroundStyle)
  }, [backgroundStyle])

  useEffect(() => {
    localStorage.setItem(GRADIENT_DIR_STORAGE_KEY, gradientDirection)
  }, [gradientDirection])

  const persistPreference = (partial: {
    accent_color?: string
    theme?: ThemeMode
    background_style?: string
    gradient_direction?: GradientDirection
  }) => {
    if (!profile) return
    void updatePreferences(partial).catch((err) => {
      const msg = err instanceof Error ? err.message : 'Failed to sync preference'
      showToast({ title: 'Could not sync preference', description: msg, variant: 'error' })
    })
  }

  const setTheme = (mode: ThemeMode) => {
    setLocalTheme(mode)
    persistPreference({ theme: mode })
  }

  const toggleTheme = () => {
    const next: ThemeMode = theme === 'dark' ? 'light' : 'dark'
    setTheme(next)
  }

  const setAccentColor = (hex: string) => {
    if (!/^#[0-9A-Fa-f]{6}$/.test(hex)) return
    setLocalAccent(hex)
    persistPreference({ accent_color: hex })
  }

  const setBackgroundStyle = (style: string) => {
    setLocalBg(style)
    persistPreference({ background_style: style })
  }

  const setGradientDirection = (dir: GradientDirection) => {
    setLocalDir(dir)
    persistPreference({ gradient_direction: dir })
  }

  return (
    <ThemeContext.Provider
      value={{
        theme,
        accentColor,
        backgroundStyle,
        gradientDirection,
        resolvedBackground,
        setTheme,
        toggleTheme,
        setAccentColor,
        setBackgroundStyle,
        setGradientDirection,
      }}
    >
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
