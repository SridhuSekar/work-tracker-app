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
      <DialogContent className="max-w-4xl p-4">
        <DialogHeader>
          <DialogTitle className="truncate pr-8 text-sm font-medium">{title}</DialogTitle>
          <DialogDescription className="sr-only">Full-size screenshot preview</DialogDescription>
        </DialogHeader>
        <div className="flex max-h-[75vh] items-center justify-center overflow-auto rounded-lg bg-muted/40 p-2">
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
