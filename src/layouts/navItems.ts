import {
  FileBarChart2,
  HardDrive,
  LayoutDashboard,
  Settings,
  ShieldCheck,
  StickyNote,
  Table2,
  type LucideIcon,
} from 'lucide-react'

export interface NavItem {
  to: string
  label: string
  mobileLabel: string
  icon: LucideIcon
}

const BASE_NAV_ITEMS: NavItem[] = [
  { to: '/dashboard', label: 'Dashboard', mobileLabel: 'Dashboard', icon: LayoutDashboard },
  { to: '/growth-sheet', label: 'Growth Sheet', mobileLabel: 'Sheet', icon: Table2 },
  { to: '/notes', label: 'Quick Notes', mobileLabel: 'Notes', icon: StickyNote },
  { to: '/reports', label: 'Reports', mobileLabel: 'Reports', icon: FileBarChart2 },
  { to: '/storage', label: 'Storage', mobileLabel: 'Storage', icon: HardDrive },
]

const DEFAULT_NAV_ITEMS: NavItem[] = [
  ...BASE_NAV_ITEMS,
  { to: '/settings', label: 'Settings', mobileLabel: 'Settings', icon: Settings },
]

const ADMIN_NAV_ITEMS: NavItem[] = [
  ...BASE_NAV_ITEMS,
  { to: '/admin', label: 'Admin', mobileLabel: 'Admin', icon: ShieldCheck },
  { to: '/settings', label: 'Settings', mobileLabel: 'Settings', icon: Settings },
]

export function getNavItems(isAdmin: boolean): NavItem[] {
  return isAdmin ? ADMIN_NAV_ITEMS : DEFAULT_NAV_ITEMS
}
