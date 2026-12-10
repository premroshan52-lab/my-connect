import React from 'react'
import { motion, AnimatePresence } from 'motion/react'
import { Check, Monitor, Moon, Palette, Sliders, Sparkles, Sun, Trees, X } from 'lucide-react'
import { useAuraTheme } from './ThemeProvider'
import { AURA_EASE, springTransition } from '@/lib/motion'
import { cn } from '@/lib/utils'
import type { AccentId, AnimationIntensity, DensityMode, ThemeId } from '@/types/erp'

interface ThemeOption {
  id: ThemeId
  name: string
  subtitle: string
  bg: string
  surface: string
  accent: string
  text: string
  border: string
  icon: React.ComponentType<{ className?: string }>
}

const THEME_OPTIONS: ThemeOption[] = [
  {
    id: 'aura-light',
    name: 'Aura Light',
    subtitle: 'Crisp studio clarity',
    bg: '#F5F6FA',
    surface: '#FFFFFF',
    accent: '#6558E8',
    text: '#151922',
    border: '#E3E6EE',
    icon: Sun,
  },
  {
    id: 'aura-midnight',
    name: 'Aura Midnight',
    subtitle: 'Focused low-glare ops',
    bg: '#10131B',
    surface: '#191E29',
    accent: '#9A8DFF',
    text: '#F1F3F8',
    border: '#2C3443',
    icon: Moon,
  },
  {
    id: 'aura-zen',
    name: 'Aura Zen',
    subtitle: 'Calm organic workspace',
    bg: '#F2F5EF',
    surface: '#FDFCF8',
    accent: '#487B69',
    text: '#26372E',
    border: '#DCE4D8',
    icon: Trees,
  },
]

const ACCENT_OPTIONS: { id: AccentId; label: string; color: string }[] = [
  { id: 'iris', label: 'Electric Iris', color: '#6558E8' },
  { id: 'mint', label: 'Digital Mint', color: '#16B8A6' },
  { id: 'amber', label: 'Solar Amber', color: '#F5B85B' },
  { id: 'sage', label: 'Zen Sage', color: '#487B69' },
]

export function ThemeCustomizer() {
  const {
    customizerOpen,
    setCustomizerOpen,
    resolvedTheme,
    useSystemTheme,
    setTheme,
    setUseSystemTheme,
    accent,
    setAccent,
    density,
    setDensity,
    animationIntensity,
    setAnimationIntensity,
    reducedMotion,
    setReducedMotion,
  } = useAuraTheme()

  return (
    <AnimatePresence>
      {customizerOpen && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2, ease: AURA_EASE }}
            onClick={() => setCustomizerOpen(false)}
            className="fixed inset-0 bg-black/30 backdrop-blur-[2px]"
          />

          <motion.aside
            role="dialog"
            aria-label="Aura Theme Customizer"
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ duration: 0.3, ease: AURA_EASE }}
            className="relative z-10 flex h-full w-full max-w-[400px] flex-col border-l bg-surface shadow-2xl"
          >
            <div className="flex items-center justify-between border-b px-5 py-4">
              <div className="flex items-center gap-2.5">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-accent-surface text-accent-foreground">
                  <Palette className="h-4 w-4" />
                </div>
                <div>
                  <h2 className="font-display text-sm font-semibold text-foreground">
                    Aura Appearance
                  </h2>
                  <p className="text-xs text-muted-foreground">
                    Personalize themes, density &amp; motion
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setCustomizerOpen(false)}
                aria-label="Close appearance customizer"
                className="flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-surface-muted hover:text-foreground"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 space-y-6 overflow-y-auto p-5">
              {/* Theme Preview Cards */}
              <section className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    Workspace Theme
                  </span>
                  <button
                    type="button"
                    onClick={(e) => setUseSystemTheme(!useSystemTheme, e)}
                    className={cn(
                      'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium transition-colors',
                      useSystemTheme
                        ? 'border-primary bg-accent-surface text-accent-foreground'
                        : 'border-border bg-surface-muted text-muted-foreground hover:text-foreground',
                    )}
                  >
                    <Monitor className="h-3 w-3" />
                    Sync System
                  </button>
                </div>

                <div className="grid grid-cols-1 gap-2.5">
                  {THEME_OPTIONS.map((opt) => {
                    const active = !useSystemTheme && resolvedTheme === opt.id
                    const Icon = opt.icon
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={(e) => setTheme(opt.id, e)}
                        className={cn(
                          'group relative flex items-center gap-3.5 rounded-xl border p-3 text-left transition-all',
                          active
                            ? 'border-primary bg-accent-surface/50 ring-1 ring-primary'
                            : 'border-border bg-surface hover:border-primary/40 hover:bg-surface-muted/50',
                        )}
                      >
                        {/* Mini UI Preview Card */}
                        <div
                          className="relative h-14 w-20 shrink-0 overflow-hidden rounded-lg border p-1.5"
                          style={{
                            backgroundColor: opt.bg,
                            borderColor: opt.border,
                          }}
                        >
                          <div className="flex h-full gap-1">
                            <div
                              className="h-full w-3 rounded-sm"
                              style={{ backgroundColor: opt.surface, border: `1px solid ${opt.border}` }}
                            />
                            <div className="flex flex-1 flex-col gap-1">
                              <div
                                className="h-2.5 w-full rounded-sm"
                                style={{ backgroundColor: opt.surface }}
                              />
                              <div className="grid flex-1 grid-cols-2 gap-1">
                                <div
                                  className="rounded-sm"
                                  style={{ backgroundColor: opt.surface }}
                                />
                                <div
                                  className="rounded-sm"
                                  style={{ backgroundColor: opt.accent, opacity: 0.85 }}
                                />
                              </div>
                            </div>
                          </div>
                        </div>

                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5">
                            <Icon className="h-3.5 w-3.5 text-muted-foreground" />
                            <span className="text-sm font-semibold text-foreground">{opt.name}</span>
                          </div>
                          <p className="mt-0.5 text-xs text-muted-foreground">{opt.subtitle}</p>
                        </div>

                        {active && (
                          <motion.div
                            layoutId="active-theme-check"
                            transition={springTransition}
                            className="flex h-5 w-5 items-center justify-center rounded-full bg-primary text-primary-foreground"
                          >
                            <Check className="h-3 w-3" />
                          </motion.div>
                        )}
                      </button>
                    )
                  })}
                </div>
              </section>

              {/* Accent Color Selection */}
              <section className="space-y-2.5">
                <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Accent Signature
                </span>
                <div className="grid grid-cols-2 gap-2">
                  {ACCENT_OPTIONS.map((item) => {
                    const selected = accent === item.id
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setAccent(item.id)}
                        className={cn(
                          'flex items-center gap-2.5 rounded-xl border px-3 py-2.5 text-left text-xs font-medium transition-all',
                          selected
                            ? 'border-primary bg-accent-surface/60 text-foreground'
                            : 'border-border bg-surface text-muted-foreground hover:text-foreground',
                        )}
                      >
                        <span
                          className="h-4 w-4 shrink-0 rounded-full ring-2 ring-white/40"
                          style={{ backgroundColor: item.color }}
                        />
                        <span className="truncate">{item.label}</span>
                      </button>
                    )
                  })}
                </div>
              </section>

              {/* Density Selector */}
              <section className="space-y-2.5">
                <div className="flex items-center gap-1.5">
                  <Sliders className="h-3.5 w-3.5 text-muted-foreground" />
                  <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    Interface Density
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-2 rounded-xl border bg-surface-muted/70 p-1">
                  {(['comfortable', 'compact'] as DensityMode[]).map((mode) => (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => setDensity(mode)}
                      className={cn(
                        'relative rounded-lg px-3 py-2 text-xs font-medium capitalize transition-colors',
                        density === mode
                          ? 'text-foreground'
                          : 'text-muted-foreground hover:text-foreground',
                      )}
                    >
                      {density === mode && (
                        <motion.span
                          layoutId="density-pill"
                          transition={springTransition}
                          className="absolute inset-0 rounded-lg bg-surface shadow-xs"
                        />
                      )}
                      <span className="relative z-10">{mode}</span>
                    </button>
                  ))}
                </div>
              </section>

              {/* Animation Intensity */}
              <section className="space-y-2.5">
                <div className="flex items-center gap-1.5">
                  <Sparkles className="h-3.5 w-3.5 text-muted-foreground" />
                  <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    Animation Intensity
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-1.5 rounded-xl border bg-surface-muted/70 p-1">
                  {(['full', 'subtle', 'minimal'] as AnimationIntensity[]).map((level) => (
                    <button
                      key={level}
                      type="button"
                      onClick={() => setAnimationIntensity(level)}
                      className={cn(
                        'relative rounded-lg px-2.5 py-2 text-xs font-medium capitalize transition-colors',
                        animationIntensity === level
                          ? 'text-foreground'
                          : 'text-muted-foreground hover:text-foreground',
                      )}
                    >
                      {animationIntensity === level && (
                        <motion.span
                          layoutId="motion-intensity-pill"
                          transition={springTransition}
                          className="absolute inset-0 rounded-lg bg-surface shadow-xs"
                        />
                      )}
                      <span className="relative z-10">{level}</span>
                    </button>
                  ))}
                </div>
              </section>

              {/* Reduced Motion Preference */}
              <section className="flex items-center justify-between rounded-xl border bg-surface-muted/40 p-3.5">
                <div>
                  <p className="text-sm font-medium text-foreground">Reduce Motion</p>
                  <p className="text-xs text-muted-foreground">
                    Disables orbital paths &amp; decorative transitions
                  </p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={reducedMotion}
                  onClick={() => setReducedMotion(!reducedMotion)}
                  className={cn(
                    'relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full border-2 border-transparent transition-colors',
                    reducedMotion ? 'bg-primary' : 'bg-border',
                  )}
                >
                  <motion.span
                    layout
                    transition={springTransition}
                    className={cn(
                      'pointer-events-none block h-5 w-5 rounded-full bg-white shadow-sm',
                      reducedMotion ? 'translate-x-5' : 'translate-x-0',
                    )}
                  />
                </button>
              </section>
            </div>
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  )
}
