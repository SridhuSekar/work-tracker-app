import { memo, useCallback } from 'react'
import { Download, Laptop, Smartphone } from 'lucide-react'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { useToast } from '@/contexts/ToastContext'

interface AppInstallDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  canInstallPrompt: boolean
  onPromptInstall: () => Promise<boolean>
}

const PLATFORMS = [
  {
    id: 'mobile' as const,
    title: 'Mobile App',
    subtitle: 'Android & iOS',
    icon: Smartphone,
    toastTitle: 'Install on Mobile',
    toastDescription: 'Use Chrome menu → Add to Home screen, or Safari Share → Add to Home Screen.',
  },
  {
    id: 'desktop' as const,
    title: 'Desktop App',
    subtitle: 'Windows, Mac & Linux',
    icon: Laptop,
    toastTitle: 'Install on Desktop',
    toastDescription: 'Click the Install icon in your browser address bar or menu.',
  },
] as const

export const AppInstallDialog = memo(function AppInstallDialog({
  open,
  onOpenChange,
  canInstallPrompt,
  onPromptInstall,
}: AppInstallDialogProps) {
  const { showToast } = useToast()

  const handleInstall = useCallback(
    async (platform: (typeof PLATFORMS)[number]) => {
      if (canInstallPrompt) {
        if (await onPromptInstall()) {
          showToast({ title: 'App installed', variant: 'success' })
          onOpenChange(false)
        }
        return
      }

      showToast({
        title: platform.toastTitle,
        description: platform.toastDescription,
        variant: 'info',
      })
    },
    [canInstallPrompt, onOpenChange, onPromptInstall, showToast],
  )

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-base">
            <Download className="h-4 w-4 text-primary" />
            <span>Download &amp; Install App</span>
          </DialogTitle>
          <DialogDescription className="text-xs">
            Choose your device to install Work Tracker.
          </DialogDescription>
        </DialogHeader>

        <div className="grid grid-cols-2 gap-2.5">
          {PLATFORMS.map((platform) => {
            const Icon = platform.icon
            return (
              <button
                key={platform.id}
                type="button"
                onClick={() => void handleInstall(platform)}
                className="flex cursor-pointer flex-col items-center gap-1.5 rounded-xl border p-4 text-center transition-colors hover:border-primary hover:bg-primary/10"
              >
                <Icon className="h-5 w-5 text-primary" />
                <span className="text-xs font-semibold text-foreground">{platform.title}</span>
                <span className="text-[11px] text-muted-foreground">{platform.subtitle}</span>
              </button>
            )
          })}
        </div>
      </DialogContent>
    </Dialog>
  )
})
