import type { Transition, Variants } from 'motion/react'

export const AURA_EASE = [0.22, 1, 0.36, 1] as const

export const AURA_DURATIONS = {
  micro: 0.15,
  component: 0.24,
  page: 0.28,
  complex: 0.5,
} as const

export const springTransition: Transition = {
  type: 'spring',
  stiffness: 420,
  damping: 34,
  mass: 0.9,
}

export const gentleSpring: Transition = {
  type: 'spring',
  stiffness: 300,
  damping: 28,
}

export const pageTransition: Transition = {
  duration: AURA_DURATIONS.page,
  ease: AURA_EASE,
}

export const successTransition: Transition = {
  type: 'spring',
  stiffness: 500,
  damping: 26,
}

export const fadeIn: Variants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: { duration: AURA_DURATIONS.component, ease: AURA_EASE },
  },
  exit: {
    opacity: 0,
    transition: { duration: AURA_DURATIONS.micro, ease: AURA_EASE },
  },
}

export const fadeUp: Variants = {
  hidden: { opacity: 0, y: 10 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: AURA_DURATIONS.page, ease: AURA_EASE },
  },
  exit: {
    opacity: 0,
    y: -8,
    transition: { duration: 0.18, ease: AURA_EASE },
  },
}

export const staggerContainer: Variants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: 0.045,
      delayChildren: 0.03,
    },
  },
}

export const staggerItem: Variants = {
  hidden: { opacity: 0, y: 10 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: AURA_DURATIONS.component, ease: AURA_EASE },
  },
}

export const scaleIn: Variants = {
  hidden: { opacity: 0, scale: 0.96 },
  visible: {
    opacity: 1,
    scale: 1,
    transition: { duration: AURA_DURATIONS.component, ease: AURA_EASE },
  },
  exit: {
    opacity: 0,
    scale: 0.96,
    transition: { duration: AURA_DURATIONS.micro, ease: AURA_EASE },
  },
}

export const slidePanel: Variants = {
  hidden: { opacity: 0, x: 28 },
  visible: {
    opacity: 1,
    x: 0,
    transition: { duration: AURA_DURATIONS.page, ease: AURA_EASE },
  },
  exit: {
    opacity: 0,
    x: 24,
    transition: { duration: 0.2, ease: AURA_EASE },
  },
}

export const modalEnter: Variants = {
  hidden: { opacity: 0, scale: 0.96, y: 8 },
  visible: {
    opacity: 1,
    scale: 1,
    y: 0,
    transition: { duration: AURA_DURATIONS.component, ease: AURA_EASE },
  },
}

export const modalExit: Variants = {
  exit: {
    opacity: 0,
    scale: 0.97,
    y: 6,
    transition: { duration: AURA_DURATIONS.micro, ease: AURA_EASE },
  },
}
