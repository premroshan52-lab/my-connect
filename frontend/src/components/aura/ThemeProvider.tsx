import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { isBackendConfigured } from '@/services/api'
import { preferencesService } from '@/services/preferences.service'
import type { AccentId, AnimationIntensity, DensityMode, ThemeId } from '@/types/erp'

interface ThemePreferences {
  theme: ThemeId
  useSystemTheme: boolean
  accent: AccentId
  density: DensityMode
  animationIntensity: AnimationIntensity
  reducedMotion: boolean
}

interface ThemeContextValue extends ThemePreferences {
  resolvedTheme: ThemeId
  setTheme: (theme: ThemeId, origin?: { x: number; y: number } | React.MouseEvent) => void
  cycleTheme: (origin?: React.MouseEvent) => void
  setUseSystemTheme: (value: boolean, origin?: { x: number; y: number } | React.MouseEvent) => void
  setAccent: (accent: AccentId) => void
  setDensity: (density: DensityMode) => void
  setAnimationIntensity: (intensity: AnimationIntensity) => void
  setReducedMotion: (reduced: boolean) => void
  customizerOpen: boolean
  setCustomizerOpen: (open: boolean) => void
  hydratePreferences: (serverPrefs: Partial<ThemePreferences>) => void
  setBackendSyncActive: (active: boolean) => void
}

const STORAGE_KEY = 'myconnect_aura_preferences_v1'

const DEFAULT_PREFERENCES: ThemePreferences = {
  theme: 'aura-light',
  useSystemTheme: false,
  accent: 'iris',
  density: 'comfortable',
  animationIntensity: 'full',
  reducedMotion: false,
}

const ThemeContext = createContext<ThemeContextValue | null>(null)

function readStoredPreferences(): ThemePreferences {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return DEFAULT_PREFERENCES
    const parsed = JSON.parse(raw) as Partial<ThemePreferences>
    return {
      theme: parsed.theme ?? DEFAULT_PREFERENCES.theme,
      useSystemTheme: parsed.useSystemTheme ?? DEFAULT_PREFERENCES.useSystemTheme,
      accent: parsed.accent ?? DEFAULT_PREFERENCES.accent,
      density: parsed.density ?? DEFAULT_PREFERENCES.density,
      animationIntensity: parsed.animationIntensity ?? DEFAULT_PREFERENCES.animationIntensity,
      reducedMotion: parsed.reducedMotion ?? DEFAULT_PREFERENCES.reducedMotion,
    }
  } catch {
    return DEFAULT_PREFERENCES
  }
}

function getSystemTheme(): ThemeId {
  if (typeof window === 'undefined') return 'aura-light'
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'aura-midnight' : 'aura-light'
}

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [prefs, setPrefs] = useState<ThemePreferences>(readStoredPreferences)
  const [systemTheme, setSystemTheme] = useState<ThemeId>(getSystemTheme)
  const [osReducedMotion, setOsReducedMotion] = useState<boolean>(() =>
    typeof window !== 'undefined'
      ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
      : false,
  )
  const [customizerOpen, setCustomizerOpen] = useState(false)
  const backendSyncRef = useRef(false)
  const hydratingRef = useRef(false)

  const setBackendSyncActive = useCallback((active: boolean) => {
    backendSyncRef.current = active
  }, [])

  const hydratePreferences = useCallback((serverPrefs: Partial<ThemePreferences>) => {
    hydratingRef.current = true
    setPrefs((prev) => ({
      ...prev,
      ...serverPrefs,
    }))
    window.setTimeout(() => {
      hydratingRef.current = false
    }, 50)
  }, [])

  useEffect(() => {
    const colorQuery = window.matchMedia('(prefers-color-scheme: dark)')
    const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)')

    const onColorChange = (e: MediaQueryListEvent) => {
      setSystemTheme(e.matches ? 'aura-midnight' : 'aura-light')
    }
    const onMotionChange = (e: MediaQueryListEvent) => {
      setOsReducedMotion(e.matches)
    }

    colorQuery.addEventListener('change', onColorChange)
    motionQuery.addEventListener('change', onMotionChange)
    return () => {
      colorQuery.removeEventListener('change', onColorChange)
      motionQuery.removeEventListener('change', onMotionChange)
    }
  }, [])

  const resolvedTheme: ThemeId = prefs.useSystemTheme ? systemTheme : prefs.theme
  const effectiveReducedMotion = prefs.reducedMotion || osReducedMotion

  const applyDomAttributes = useCallback(
    (nextTheme: ThemeId, nextAccent: AccentId, nextDensity: DensityMode) => {
      const root = document.documentElement
      root.setAttribute('data-theme', nextTheme)
      root.setAttribute('data-accent', nextAccent)
      root.setAttribute('data-density', nextDensity)
    },
    [],
  )

  useEffect(() => {
    applyDomAttributes(resolvedTheme, prefs.accent, prefs.density)
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs))
    } catch {
      // Ignore storage quota errors
    }
    if (isBackendConfigured && backendSyncRef.current && !hydratingRef.current) {
      preferencesService.save(prefs).catch(() => {
        // Silent background preference sync retry on next change
      })
    }
  }, [prefs, resolvedTheme, applyDomAttributes])

  const runWithTransition = useCallback(
    (
      updateFn: () => void,
      origin?: { x: number; y: number } | React.MouseEvent,
    ) => {
      let x = window.innerWidth / 2
      let y = 32
      if (origin) {
        if ('clientX' in origin) {
          x = origin.clientX
          y = origin.clientY
        } else {
          x = origin.x
          y = origin.y
        }
      }

      const docWithTransition = document as Document & {
        startViewTransition?: (cb: () => void) => { ready: Promise<void>; finished: Promise<void> }
      }

      if (
        !effectiveReducedMotion &&
        typeof docWithTransition.startViewTransition === 'function'
      ) {
        const endRadius = Math.hypot(
          Math.max(x, window.innerWidth - x),
          Math.max(y, window.innerHeight - y),
        )
        const transition = docWithTransition.startViewTransition(() => {
          updateFn()
        })
        transition.ready
          .then(() => {
            document.documentElement.animate(
              {
                clipPath: [
                  `circle(0px at ${x}px ${y}px)`,
                  `circle(${endRadius}px at ${x}px ${y}px)`,
                ],
              },
              {
                duration: 460,
                easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
                pseudoElement: '::view-transition-new(root)',
              },
            )
          })
          .catch(() => {
            // Fallback already handled visually
          })
      } else {
        document.documentElement.classList.add('theme-transitioning')
        updateFn()
        window.setTimeout(() => {
          document.documentElement.classList.remove('theme-transitioning')
        }, 320)
      }
    },
    [effectiveReducedMotion],
  )

  const setTheme = useCallback(
    (theme: ThemeId, origin?: { x: number; y: number } | React.MouseEvent) => {
      runWithTransition(() => {
        const defaultAccent: AccentId =
          theme === 'aura-zen' ? 'sage' : prefs.accent === 'sage' ? 'iris' : prefs.accent
        applyDomAttributes(theme, defaultAccent, prefs.density)
        setPrefs((prev) => ({
          ...prev,
          theme,
          useSystemTheme: false,
          accent: defaultAccent,
        }))
      }, origin)
    },
    [runWithTransition, applyDomAttributes, prefs.accent, prefs.density],
  )

  const cycleTheme = useCallback(
    (origin?: React.MouseEvent) => {
      const order: ThemeId[] = ['aura-light', 'aura-midnight', 'aura-zen']
      const idx = order.indexOf(resolvedTheme)
      const next = order[(idx + 1) % order.length]
      setTheme(next, origin)
    },
    [resolvedTheme, setTheme],
  )

  const setUseSystemTheme = useCallback(
    (value: boolean, origin?: { x: number; y: number } | React.MouseEvent) => {
      runWithTransition(() => {
        const nextTheme = value ? systemTheme : prefs.theme
        applyDomAttributes(nextTheme, prefs.accent, prefs.density)
        setPrefs((prev) => ({ ...prev, useSystemTheme: value }))
      }, origin)
    },
    [runWithTransition, systemTheme, prefs.theme, prefs.accent, prefs.density, applyDomAttributes],
  )

  const setAccent = useCallback((accent: AccentId) => {
    setPrefs((prev) => ({ ...prev, accent }))
  }, [])

  const setDensity = useCallback((density: DensityMode) => {
    setPrefs((prev) => ({ ...prev, density }))
  }, [])

  const setAnimationIntensity = useCallback((animationIntensity: AnimationIntensity) => {
    setPrefs((prev) => ({ ...prev, animationIntensity }))
  }, [])

  const setReducedMotion = useCallback((reducedMotion: boolean) => {
    setPrefs((prev) => ({ ...prev, reducedMotion }))
  }, [])

  const value = useMemo<ThemeContextValue>(
    () => ({
      ...prefs,
      reducedMotion: effectiveReducedMotion,
      resolvedTheme,
      setTheme,
      cycleTheme,
      setUseSystemTheme,
      setAccent,
      setDensity,
      setAnimationIntensity,
      setReducedMotion,
      customizerOpen,
      setCustomizerOpen,
      hydratePreferences,
      setBackendSyncActive,
    }),
    [
      prefs,
      effectiveReducedMotion,
      resolvedTheme,
      setTheme,
      cycleTheme,
      setUseSystemTheme,
      setAccent,
      setDensity,
      setAnimationIntensity,
      setReducedMotion,
      customizerOpen,
      hydratePreferences,
      setBackendSyncActive,
    ],
  )

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
}

export function useAuraTheme() {
  const ctx = useContext(ThemeContext)
  if (!ctx) throw new Error('useAuraTheme must be used inside ThemeProvider')
  return ctx
}
