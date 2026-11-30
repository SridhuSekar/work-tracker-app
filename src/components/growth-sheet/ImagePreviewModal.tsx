import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'

interface ImagePreviewModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  src: string | null
  title: string
}

export function ImagePreviewModal({ open, onOpenChange, src, title }: ImagePreviewModalProps) {
  if (!src) return null

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[88vh] w-[min(92vw,72rem)] max-w-none flex-col gap-0 overflow-hidden p-0">
        <DialogHeader className="shrink-0 border-b px-6 py-4 pr-12">
          <DialogTitle className="truncate text-sm font-medium">{title}</DialogTitle>
          <DialogDescription className="sr-only">Full-size screenshot preview</DialogDescription>
        </DialogHeader>
        <div className="flex min-h-0 flex-1 items-center justify-center overflow-auto bg-muted/40 p-6">
          <img
            src={src}
            alt={title}
            className="max-h-[70vh] max-w-full rounded object-contain"
          />
        </div>
      </DialogContent>
    </Dialog>
  )
}
