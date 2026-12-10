import React from 'react'
import * as Dialog from '@radix-ui/react-dialog'
import { AnimatePresence, motion } from 'motion/react'
import { X } from 'lucide-react'
import { AURA_DURATIONS, AURA_EASE, springTransition } from '@/lib/motion'
import { cn } from '@/lib/utils'

interface AnimatedDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  description?: string
  children: React.ReactNode
  maxWidthClass?: string
  mobileBottomSheet?: boolean
}

export function AnimatedDialog({
  open,
  onOpenChange,
  title,
  description,
  children,
  maxWidthClass = 'max-w-lg',
  mobileBottomSheet = true,
}: AnimatedDialogProps) {
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <AnimatePresence>
        {open && (
          <Dialog.Portal forceMount>
            <Dialog.Overlay asChild>
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: AURA_DURATIONS.micro, ease: AURA_EASE }}
                className="fixed inset-0 z-50 bg-black/40 backdrop-blur-[2px]"
              />
            </Dialog.Overlay>

            <Dialog.Content asChild>
              <div
                className={cn(
                  'fixed inset-0 z-50 flex justify-center p-0 sm:items-center sm:p-4',
                  mobileBottomSheet ? 'items-end' : 'items-center p-4',
                )}
              >
                <motion.div
                  initial={{ opacity: 0, scale: 0.96, y: 16 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.97, y: 12 }}
                  transition={mobileBottomSheet ? springTransition : { duration: AURA_DURATIONS.component, ease: AURA_EASE }}
                  className={cn(
                    'relative w-full border bg-surface shadow-2xl outline-none',
                    mobileBottomSheet
                      ? 'rounded-t-2xl sm:rounded-2xl pb-safe sm:pb-0'
                      : 'rounded-2xl',
                    maxWidthClass,
                  )}
                >
                  <div className="flex items-start justify-between gap-4 border-b px-5 py-4">
                    <div>
                      <Dialog.Title className="font-display text-base font-semibold text-foreground">
                        {title}
                      </Dialog.Title>
                      {description && (
                        <Dialog.Description className="mt-0.5 text-xs text-muted-foreground">
                          {description}
                        </Dialog.Description>
                      )}
                    </div>
                    <Dialog.Close asChild>
                      <button
                        type="button"
                        aria-label="Close dialog"
                        className="flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-surface-muted hover:text-foreground"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </Dialog.Close>
                  </div>
                  <div className="max-h-[80dvh] overflow-y-auto p-5">{children}</div>
                </motion.div>
              </div>
            </Dialog.Content>
          </Dialog.Portal>
        )}
      </AnimatePresence>
    </Dialog.Root>
  )
}
