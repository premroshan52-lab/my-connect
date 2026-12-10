import { cn } from '@/lib/utils'

interface SkeletonLoaderProps {
  variant?: 'dashboard' | 'table' | 'chart' | 'profile' | 'card'
  rows?: number
  className?: string
}

export function SkeletonBlock({ className }: { className?: string }) {
  return (
    <div
      className={cn(
        'aura-shimmer rounded-lg bg-surface-muted/80',
        className,
      )}
    />
  )
}

export function SkeletonLoader({
  variant = 'card',
  rows = 5,
  className,
}: SkeletonLoaderProps) {
  if (variant === 'table') {
    return (
      <div className={cn('space-y-3 rounded-2xl border bg-surface p-4', className)}>
        <div className="flex items-center justify-between gap-3">
          <SkeletonBlock className="h-9 w-64" />
          <SkeletonBlock className="h-9 w-28" />
        </div>
        <div className="space-y-2 pt-2">
          {Array.from({ length: rows }).map((_, i) => (
            <div key={i} className="flex items-center gap-3 rounded-xl border p-3">
              <SkeletonBlock className="h-4 w-4 rounded" />
              <SkeletonBlock className="h-8 w-8 rounded-full" />
              <SkeletonBlock className="h-4 w-40" />
              <SkeletonBlock className="ml-auto h-4 w-24" />
              <SkeletonBlock className="h-6 w-20 rounded-full" />
            </div>
          ))}
        </div>
      </div>
    )
  }

  if (variant === 'chart') {
    return (
      <div className={cn('space-y-4 rounded-2xl border bg-surface p-5', className)}>
        <div className="flex items-center justify-between">
          <div className="space-y-2">
            <SkeletonBlock className="h-4 w-36" />
            <SkeletonBlock className="h-3 w-52" />
          </div>
          <SkeletonBlock className="h-8 w-24 rounded-lg" />
        </div>
        <SkeletonBlock className="h-56 w-full rounded-xl" />
      </div>
    )
  }

  if (variant === 'profile') {
    return (
      <div className={cn('space-y-5 p-5', className)}>
        <div className="flex items-center gap-4">
          <SkeletonBlock className="h-14 w-14 rounded-2xl" />
          <div className="space-y-2">
            <SkeletonBlock className="h-5 w-44" />
            <SkeletonBlock className="h-3.5 w-32" />
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <SkeletonBlock className="h-16 rounded-xl" />
          <SkeletonBlock className="h-16 rounded-xl" />
        </div>
        <SkeletonBlock className="h-40 rounded-xl" />
      </div>
    )
  }

  if (variant === 'dashboard') {
    return (
      <div className={cn('grid grid-cols-1 gap-4 md:grid-cols-12', className)}>
        <SkeletonBlock className="h-36 rounded-2xl md:col-span-8" />
        <SkeletonBlock className="h-36 rounded-2xl md:col-span-4" />
        <SkeletonBlock className="h-28 rounded-2xl md:col-span-3" />
        <SkeletonBlock className="h-28 rounded-2xl md:col-span-3" />
        <SkeletonBlock className="h-28 rounded-2xl md:col-span-3" />
        <SkeletonBlock className="h-28 rounded-2xl md:col-span-3" />
        <SkeletonBlock className="h-72 rounded-2xl md:col-span-7" />
        <SkeletonBlock className="h-72 rounded-2xl md:col-span-5" />
      </div>
    )
  }

  return (
    <div className={cn('space-y-3 rounded-2xl border bg-surface p-5', className)}>
      <SkeletonBlock className="h-4 w-32" />
      <SkeletonBlock className="h-8 w-24" />
      <SkeletonBlock className="h-3 w-48" />
    </div>
  )
}
