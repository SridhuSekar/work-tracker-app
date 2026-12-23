import { useCallback, useSyncExternalStore } from 'react'

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

interface PwaSnapshot {
  canInstallPrompt: boolean
  isInstalled: boolean
}

let deferredPrompt: BeforeInstallPromptEvent | null = null
let installed = checkStandalone()
let snapshot: PwaSnapshot = { canInstallPrompt: false, isInstalled: installed }
const listeners = new Set<() => void>()

function checkStandalone(): boolean {
  if (typeof window === 'undefined') return false
  const nav = navigator as Navigator & { standalone?: boolean }
  return window.matchMedia('(display-mode: standalone)').matches || nav.standalone === true
}

function updateSnapshot() {
  snapshot = {
    canInstallPrompt: Boolean(deferredPrompt) && !installed,
    isInstalled: installed,
  }
  listeners.forEach((fn) => fn())
}

if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault()
    deferredPrompt = e as BeforeInstallPromptEvent
    updateSnapshot()
  })

  window.addEventListener('appinstalled', () => {
    deferredPrompt = null
    installed = true
    updateSnapshot()
  })
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

function getSnapshot(): PwaSnapshot {
  return snapshot
}

export function usePwaInstall() {
  const { canInstallPrompt, isInstalled } = useSyncExternalStore(subscribe, getSnapshot, getSnapshot)

  const promptInstall = useCallback(async (): Promise<boolean> => {
    if (!deferredPrompt) return false
    await deferredPrompt.prompt()
    const { outcome } = await deferredPrompt.userChoice
    if (outcome === 'accepted') {
      deferredPrompt = null
      installed = true
      updateSnapshot()
      return true
    }
    return false
  }, [])

  return { canInstallPrompt, isInstalled, promptInstall }
}
