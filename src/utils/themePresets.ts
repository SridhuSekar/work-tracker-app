export type ThemeMode = 'light' | 'dark'

export const ACCENT_COLOR_PRESETS = [
  { name: 'Blue', value: '#2563eb' },
  { name: 'Indigo', value: '#4f46e5' },
  { name: 'Violet', value: '#7c3aed' },
  { name: 'Emerald', value: '#059669' },
  { name: 'Teal', value: '#0d9488' },
  { name: 'Rose', value: '#e11d48' },
  { name: 'Amber', value: '#d97706' },
] as const

export const DEFAULT_ACCENT_COLOR = ACCENT_COLOR_PRESETS[0].value

export const BACKGROUND_PRESETS = [
  {
    id: 'default',
    name: 'Default',
    light: '',
    dark: '',
  },
  {
    id: 'preset:ocean',
    name: 'Ocean Mist',
    light: 'linear-gradient(45deg, #dbeafe 0%, #eff6ff 50%, #f0fdfa 100%)',
    dark: 'linear-gradient(45deg, #0f172a 0%, #0b2533 50%, #042f2e 100%)',
  },
  {
    id: 'preset:twilight',
    name: 'Twilight',
    light: 'linear-gradient(45deg, #ede9fe 0%, #f5f3ff 50%, #eff6ff 100%)',
    dark: 'linear-gradient(45deg, #1e1b4b 0%, #172042 50%, #0f172a 100%)',
  },
  {
    id: 'preset:sunset',
    name: 'Sunset Glow',
    light: 'linear-gradient(45deg, #ffedd5 0%, #fff7ed 50%, #fdf2f8 100%)',
    dark: 'linear-gradient(45deg, #27150d 0%, #2a1418 50%, #2a1220 100%)',
  },
  {
    id: 'preset:forest',
    name: 'Forest',
    light: 'linear-gradient(45deg, #d1fae5 0%, #ecfdf5 50%, #f0f9ff 100%)',
    dark: 'linear-gradient(45deg, #052e16 0%, #082622 50%, #0c192c 100%)',
  },
  {
    id: 'preset:sand',
    name: 'Warm Sand',
    light: 'linear-gradient(45deg, #fef3c7 0%, #fefce8 50%, #fff7ed 100%)',
    dark: 'linear-gradient(45deg, #1c1917 0%, #221a14 50%, #261b12 100%)',
  },
] as const

export const GRADIENT_DIRECTIONS = [
  { value: '45deg', label: 'Bottom-Left → Top-Right' },
  { value: '135deg', label: 'Top-Left → Bottom-Right' },
  { value: '225deg', label: 'Top-Right → Bottom-Left' },
  { value: '315deg', label: 'Bottom-Right → Top-Left' },
] as const

export type GradientDirection = (typeof GRADIENT_DIRECTIONS)[number]['value']

export function resolveBackgroundCss(
  value: string,
  theme: ThemeMode,
  direction: GradientDirection = '45deg',
): string {
  if (!value || value === 'default') return ''
  const preset = BACKGROUND_PRESETS.find((p) => p.id === value)
  if (preset) {
    const raw = theme === 'dark' ? preset.dark : preset.light
    return raw.replace('45deg', direction)
  }
  if (value.startsWith('linear-gradient(')) {
    return value.replace(/linear-gradient\([^,]+,/, `linear-gradient(${direction},`)
  }
  return value
}
