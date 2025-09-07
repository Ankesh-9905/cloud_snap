

import type React from "react"
import * as Dialog from "@radix-ui/react-dialog"

export function Modal({
  open,
  onOpenChange,
  children,
}: {
  open: boolean
  onOpenChange: (v: boolean) => void
  children: React.ReactNode
}) {
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 bg-black/80 data-[state=open]:animate-in data-[state=closed]:animate-out" />
        <Dialog.Content
          className="fixed left-1/2 top-1/2 w-[95vw] max-w-3xl -translate-x-1/2 -translate-y-1/2 rounded-lg bg-background p-2 shadow-xl outline-none"
        >
          {/* Accessible title (screen readers) */}
          <Dialog.Title className="sr-only">Image Modal</Dialog.Title>

          {/* Accessible description (screen readers) */}
          <Dialog.Description className="sr-only">
            This modal displays an image in detail.
          </Dialog.Description>

          {children}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
