export const LANDING_PAGE_OPTIONS = [
  { value: '/dashboard', label: 'Dashboard' },
  { value: '/growth-sheet', label: 'Growth Sheet' },
  { value: '/notes', label: 'Quick Notes' },
  { value: '/reports', label: 'Reports' },
  { value: '/settings', label: 'Settings' },
  { value: '/admin', label: 'Admin', adminOnly: true },
] as const

export type LandingPageRoute = (typeof LANDING_PAGE_OPTIONS)[number]['value']

const LANDING_PAGE_STORAGE_KEY = 'growth-sheet-landing-page'

export function getLandingPageOptions(isAdmin = false) {
  return LANDING_PAGE_OPTIONS.filter((o) => isAdmin || !('adminOnly' in o && o.adminOnly))
}

export function getLandingPage(preferred?: string | null, isAdmin = false): LandingPageRoute {
  const allowed = getLandingPageOptions(isAdmin)
  if (preferred && allowed.some((o) => o.value === preferred)) {
    return preferred as LandingPageRoute
  }
  const stored = localStorage.getItem(LANDING_PAGE_STORAGE_KEY)
  if (allowed.some((o) => o.value === stored)) {
    return stored as LandingPageRoute
  }
  return '/dashboard'
}

export function setLandingPage(route: LandingPageRoute): void {
  localStorage.setItem(LANDING_PAGE_STORAGE_KEY, route)
}
