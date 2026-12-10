import React, { useEffect } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { X } from 'lucide-react'
import { AURA_DURATIONS, AURA_EASE } from '@/lib/motion'
import { cn } from '@/lib/utils'

interface SlideDrawerProps {
  open: boolean
  onClose: () => void
  title: string
  subtitle?: string
  headerActions?: React.ReactNode
  children: React.ReactNode
  widthClass?: string
}

export function SlideDrawer({
  open,
  onClose,
  title,
  subtitle,
  headerActions,
  children,
  widthClass = 'max-w-[520px]',
}: SlideDrawerProps) {
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: AURA_DURATIONS.micro, ease: AURA_EASE }}
            onClick={onClose}
            className="fixed inset-0 bg-black/30 backdrop-blur-[2px]"
          />
          <motion.aside
            role="dialog"
            aria-label={title}
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ duration: AURA_DURATIONS.page, ease: AURA_EASE }}
            className={cn(
              'relative z-10 flex h-full w-full flex-col border-l bg-surface shadow-2xl',
              widthClass,
            )}
          >
            <div className="flex items-start justify-between gap-3 border-b px-5 py-4">
              <div className="min-w-0">
                <h2 className="truncate font-display text-base font-semibold text-foreground">
                  {title}
                </h2>
                {subtitle && (
                  <p className="mt-0.5 truncate text-xs text-muted-foreground">{subtitle}</p>
                )}
              </div>
              <div className="flex shrink-0 items-center gap-1.5">
                {headerActions}
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close drawer"
                  className="flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-surface-muted hover:text-foreground"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>
            <div className="flex-1 overflow-y-auto p-5">{children}</div>
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  )
}
