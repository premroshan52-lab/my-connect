import React, { createContext, useContext, useEffect, useState } from 'react'
import { MotionConfig } from 'motion/react'
import { useAuraTheme } from './ThemeProvider'

interface MotionContextValue {
  isReducedMotion: boolean
  isPageVisible: boolean
  shouldAnimateAmbient: boolean
  intensity: 'full' | 'subtle' | 'minimal'
}

const MotionContext = createContext<MotionContextValue>({
  isReducedMotion: false,
  isPageVisible: true,
  shouldAnimateAmbient: true,
  intensity: 'full',
})

export function MotionProvider({ children }: { children: React.ReactNode }) {
  const { reducedMotion, animationIntensity } = useAuraTheme()
  const [isPageVisible, setIsPageVisible] = useState<boolean>(() =>
    typeof document !== 'undefined' ? document.visibilityState === 'visible' : true,
  )

  useEffect(() => {
    const onVisibility = () => {
      setIsPageVisible(document.visibilityState === 'visible')
    }
    document.addEventListener('visibilitychange', onVisibility)
    return () => document.removeEventListener('visibilitychange', onVisibility)
  }, [])

  const isReducedMotion = reducedMotion || animationIntensity === 'minimal'
  const shouldAnimateAmbient = !isReducedMotion && isPageVisible && animationIntensity === 'full'

  return (
    <MotionContext.Provider
      value={{
        isReducedMotion,
        isPageVisible,
        shouldAnimateAmbient,
        intensity: animationIntensity,
      }}
    >
      <MotionConfig reducedMotion={isReducedMotion ? 'always' : 'never'}>
        {children}
      </MotionConfig>
    </MotionContext.Provider>
  )
}

export function useAuraMotion() {
  return useContext(MotionContext)
}
