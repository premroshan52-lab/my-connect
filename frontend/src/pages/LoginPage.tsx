import React, { useState } from 'react'
import { motion } from 'motion/react'
import { ArrowRight, CheckCircle2, Eye, EyeOff, Lock, Mail } from 'lucide-react'
import { toast } from 'sonner'
import { AuraLogo } from '@/components/aura/AuraLogo'
import { AuraBackground } from '@/components/aura/AuraBackground'
import { useAuraMotion } from '@/components/aura/MotionProvider'
import { PremiumButton } from '@/components/ui/PremiumButton'
import { AnimatedDialog } from '@/components/ui/AnimatedDialog'
import { useAppStore } from '@/contexts/AppStoreContext'
import { isBackendConfigured } from '@/services/api'
import { authService } from '@/services/auth.service'
import { DEMO_ACCOUNTS, ROLE_PERMISSIONS_DEFAULT } from '@/services/mockDataset'
import { AURA_EASE, springTransition } from '@/lib/motion'
import { cn } from '@/lib/utils'

const CURRENT_YEAR = new Date().getFullYear()
const SHOW_DEV_DEMO_LOGIN =
  import.meta.env.DEV && import.meta.env.VITE_ENABLE_DEMO_MODE === 'true'

export function LoginPage() {
  const { login, loginAsDemoRole } = useAppStore()
  const { isReducedMotion } = useAuraMotion()

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [rememberMe, setRememberMe] = useState(true)
  const [focusedField, setFocusedField] = useState<'email' | 'password' | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [submitState, setSubmitState] = useState<'idle' | 'loading' | 'success' | 'error'>('idle')
  const [forgotMode, setForgotMode] = useState(false)
  const [infoModal, setInfoModal] = useState<'privacy' | 'terms' | 'support' | null>(null)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!email.trim() || !password) {
      setError('Please enter both your work email and password.')
      return
    }
    setError(null)
    setSubmitState('loading')

    const result = await login(email, password, rememberMe)
    if (!result.ok) {
      setError(result.error ?? 'Invalid email or password.')
      setSubmitState('error')
      window.setTimeout(() => setSubmitState('idle'), 1200)
      return
    }

    setSubmitState('success')
  }

  return (
    <div className="relative flex min-h-dvh w-full flex-col bg-background lg:flex-row">
      {/* Left Side: Production Login Form */}
      <motion.div
        initial={{ opacity: 0, x: -12 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ duration: 0.4, ease: AURA_EASE }}
        className="relative z-10 flex w-full flex-col justify-between px-6 py-8 sm:px-12 lg:w-[48%] lg:px-16 lg:py-10"
      >
        <div className="mx-auto w-full max-w-[400px]">
          <AuraLogo variant="full" size="md" showTagline />
        </div>

        <div className="mx-auto my-10 w-full max-w-[400px] space-y-6">
          <div className="space-y-1.5 text-left">
            <h1 className="text-[30px] font-semibold leading-[1.25] tracking-tight text-foreground">
              {forgotMode ? 'Reset password' : 'Welcome back'}
            </h1>
            <p className="text-[14px] leading-[1.5] text-muted-foreground">
              {forgotMode
                ? 'Enter your work email to receive password reset instructions.'
                : 'Sign in to your workspace.'}
            </p>
          </div>

          {forgotMode ? (
            <form
              onSubmit={async (e) => {
                e.preventDefault()
                if (isBackendConfigured) {
                  const msg = await authService.forgotPassword(email).catch(() => null)
                  if (msg) toast.success(msg)
                } else {
                  toast.info('Password reset requires a connected backend server.')
                }
                setForgotMode(false)
              }}
              className="space-y-4"
            >
              <div className="space-y-1.5">
                <label
                  htmlFor="reset-email"
                  className="block text-[13px] font-medium text-foreground"
                >
                  Work email
                </label>
                <div className="relative flex items-center">
                  <Mail className="pointer-events-none absolute left-3.5 h-4 w-4 text-muted-foreground" />
                  <input
                    id="reset-email"
                    type="email"
                    required
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@company.com"
                    className="h-11 w-full rounded-xl border bg-surface pr-3.5 pl-10 text-[14px] text-foreground focus:border-primary focus:ring-2 focus:ring-ring/20 focus:outline-none"
                  />
                </div>
              </div>
              <div className="flex items-center gap-3">
                <PremiumButton type="submit" variant="primary" size="lg" className="flex-1">
                  Send reset link
                </PremiumButton>
                <PremiumButton
                  type="button"
                  variant="outline"
                  size="lg"
                  onClick={() => setForgotMode(false)}
                >
                  Back
                </PremiumButton>
              </div>
            </form>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4" noValidate>
              {/* Work email */}
              <div className="space-y-1.5">
                <label
                  htmlFor="login-email"
                  className="block text-[13px] font-medium text-foreground"
                >
                  Work email
                </label>
                <motion.div
                  animate={{ scale: focusedField === 'email' ? 1.004 : 1 }}
                  transition={springTransition}
                  className="relative flex items-center"
                >
                  <Mail
                    className={cn(
                      'pointer-events-none absolute left-3.5 h-4 w-4 transition-colors',
                      focusedField === 'email' ? 'text-primary' : 'text-muted-foreground',
                    )}
                  />
                  <input
                    id="login-email"
                    name="email"
                    type="email"
                    autoComplete="email"
                    value={email}
                    onFocus={() => setFocusedField('email')}
                    onBlur={() => setFocusedField(null)}
                    onChange={(e) => {
                      setEmail(e.target.value)
                      setError(null)
                    }}
                    placeholder="name@company.com"
                    className={cn(
                      'h-11 w-full rounded-xl border bg-surface pr-3.5 pl-10 text-[14px] text-foreground transition-all focus:outline-none',
                      error
                        ? 'border-danger ring-2 ring-danger/20'
                        : 'focus:border-primary focus:ring-2 focus:ring-ring/20',
                    )}
                  />
                </motion.div>
              </div>

              {/* Password */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label
                    htmlFor="login-password"
                    className="text-[13px] font-medium text-foreground"
                  >
                    Password
                  </label>
                  <button
                    type="button"
                    onClick={() => setForgotMode(true)}
                    className="text-[13px] font-medium text-primary hover:underline"
                  >
                    Forgot password?
                  </button>
                </div>
                <motion.div
                  animate={{ scale: focusedField === 'password' ? 1.004 : 1 }}
                  transition={springTransition}
                  className="relative flex items-center"
                >
                  <Lock
                    className={cn(
                      'pointer-events-none absolute left-3.5 h-4 w-4 transition-colors',
                      focusedField === 'password' ? 'text-primary' : 'text-muted-foreground',
                    )}
                  />
                  <input
                    id="login-password"
                    name="password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    value={password}
                    onFocus={() => setFocusedField('password')}
                    onBlur={() => setFocusedField(null)}
                    onChange={(e) => {
                      setPassword(e.target.value)
                      setError(null)
                    }}
                    placeholder="Enter your password"
                    className={cn(
                      'h-11 w-full rounded-xl border bg-surface pr-10 pl-10 text-[14px] text-foreground transition-all focus:outline-none',
                      error
                        ? 'border-danger ring-2 ring-danger/20'
                        : 'focus:border-primary focus:ring-2 focus:ring-ring/20',
                    )}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-3 flex h-7 w-7 items-center justify-center rounded-md text-muted-foreground hover:text-foreground"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </motion.div>
              </div>

              {/* Remember me */}
              <div className="flex items-center pt-0.5">
                <label className="inline-flex cursor-pointer items-center gap-2 text-[13px] text-muted-foreground select-none">
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                    className="h-4 w-4 rounded border-border accent-[var(--primary)]"
                  />
                  <span>Remember me</span>
                </label>
              </div>

              {error && (
                <motion.div
                  initial={{ opacity: 0, y: -4 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="rounded-xl border border-danger/30 bg-danger-surface px-3.5 py-2.5 text-[13px] font-medium text-danger-foreground"
                >
                  {error}
                </motion.div>
              )}

              <PremiumButton
                type="submit"
                variant="primary"
                size="lg"
                status={submitState}
                rightIcon={<ArrowRight className="h-4 w-4" />}
                className="w-full justify-center text-[14px] font-medium"
              >
                {submitState === 'loading'
                  ? 'Signing in...'
                  : submitState === 'success'
                    ? 'Signed in'
                    : 'Sign in'}
              </PremiumButton>
            </form>
          )}

          <p className="text-center text-[13px] text-muted-foreground">
            Need access? Contact your administrator.
          </p>

          {/* Explicit Development-Only Quick Role Access (disabled in production) */}
          {SHOW_DEV_DEMO_LOGIN && (
            <div className="rounded-2xl border bg-surface p-4 shadow-[var(--shadow-subtle)]">
              <p className="mb-2 text-[12px] font-medium text-muted-foreground">
                Development mode role preview
              </p>
              <div className="grid grid-cols-2 gap-2">
                {DEMO_ACCOUNTS.map((acc) => (
                  <button
                    key={acc.id}
                    type="button"
                    onClick={() => loginAsDemoRole(acc.role)}
                    className="flex cursor-pointer items-center gap-2 rounded-xl border bg-surface-muted/40 px-3 py-2 text-left text-[12px] font-medium text-foreground hover:border-primary/40"
                  >
                    {ROLE_PERMISSIONS_DEFAULT[acc.role].label}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        <footer className="mx-auto flex w-full max-w-[400px] flex-wrap items-center justify-between gap-3 border-t pt-4 text-[12px] text-muted-foreground">
          <span>&copy; {CURRENT_YEAR} MY CONNECT</span>
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={() => setInfoModal('privacy')}
              className="hover:text-foreground hover:underline"
            >
              Privacy policy
            </button>
            <button
              type="button"
              onClick={() => setInfoModal('terms')}
              className="hover:text-foreground hover:underline"
            >
              Terms of service
            </button>
            <button
              type="button"
              onClick={() => setInfoModal('support')}
              className="hover:text-foreground hover:underline"
            >
              Help and support
            </button>
          </div>
        </footer>
      </motion.div>

      {/* Right Side: Clean Enterprise Branding & Animated Network */}
      <div className="relative hidden flex-1 flex-col justify-between overflow-hidden border-l bg-[#131722] p-12 text-[#F1F3F8] lg:flex">
        <AuraBackground variant="hero" className="opacity-50" />

        <div
          className="pointer-events-none absolute -top-24 -right-24 h-96 w-96 rounded-full opacity-25 blur-3xl"
          style={{ background: '#6558E8' }}
        />
        <div
          className="pointer-events-none absolute -bottom-24 left-12 h-80 w-80 rounded-full opacity-20 blur-3xl"
          style={{ background: '#16B8A6' }}
        />

        <div className="relative z-10 h-6" />

        {/* Center Orbital Network SVG */}
        <div className="relative z-10 my-auto flex flex-col items-center justify-center py-6">
          <svg
            viewBox="0 0 460 340"
            className="w-full max-w-[440px]"
            role="img"
            aria-label="MY CONNECT connected workspace network"
          >
            <ellipse
              cx="230"
              cy="170"
              rx="178"
              ry="96"
              transform="rotate(-14 230 170)"
              fill="none"
              stroke="#6558E8"
              strokeOpacity="0.35"
              strokeWidth="1.5"
            />
            <ellipse
              cx="230"
              cy="170"
              rx="178"
              ry="96"
              transform="rotate(14 230 170)"
              fill="none"
              stroke="#16B8A6"
              strokeOpacity="0.35"
              strokeWidth="1.5"
            />
            <circle
              cx="230"
              cy="170"
              r="72"
              fill="none"
              stroke="rgba(241,243,248,0.12)"
              strokeDasharray="4 6"
            />

            {[
              { x: 78, y: 120, color: '#6558E8' },
              { x: 382, y: 112, color: '#16B8A6' },
              { x: 374, y: 236, color: '#F5B85B' },
              { x: 86, y: 230, color: '#16B8A6' },
            ].map((node, idx) => (
              <g key={idx}>
                <path
                  d={`M 230 170 Q ${(230 + node.x) / 2} ${(170 + node.y) / 2 - 18} ${node.x} ${node.y}`}
                  fill="none"
                  stroke={node.color}
                  strokeOpacity="0.55"
                  strokeWidth="1.6"
                />
                {!isReducedMotion && (
                  <circle r="3.2" fill={node.color}>
                    <animateMotion
                      dur={`${2.6 + idx * 0.4}s`}
                      repeatCount="indefinite"
                      path={`M 230 170 Q ${(230 + node.x) / 2} ${(170 + node.y) / 2 - 18} ${node.x} ${node.y}`}
                    />
                  </circle>
                )}
                <circle
                  cx={node.x}
                  cy={node.y}
                  r="14"
                  fill="#191E29"
                  stroke={node.color}
                  strokeWidth="2"
                />
                <circle cx={node.x} cy={node.y} r="4.5" fill={node.color} />
              </g>
            ))}

            <circle cx="230" cy="170" r="36" fill="#202532" stroke="#9A8DFF" strokeWidth="2.2" />
            <path
              d="M216 181V161C216 159.4 218 158.6 219.2 159.7L230 170.2L240.8 159.7C242 158.6 244 159.4 244 161V181"
              fill="none"
              stroke="#F1F3F8"
              strokeWidth="3.4"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </div>

        <div className="relative z-10 max-w-lg space-y-3 text-left">
          <h2 className="text-[28px] font-semibold leading-[1.25] tracking-tight text-white">
            Every conversation.
            <br />
            One connected workspace.
          </h2>
          <p className="text-[14px] leading-[1.6] text-[#A8AFBF]">
            Bring your people, customers and business communications together.
          </p>
          <div className="flex flex-wrap gap-5 pt-2 text-[13px] text-[#C8CFDD]">
            <span className="inline-flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-[#16B8A6]" /> Centralized communication
            </span>
            <span className="inline-flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-[#16B8A6]" /> Secure customer management
            </span>
            <span className="inline-flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-[#16B8A6]" /> Connected teams
            </span>
          </div>
        </div>
      </div>

      {/* Resource Notice Dialog for Legal/Support Links */}
      <AnimatedDialog
        open={infoModal !== null}
        onOpenChange={(open) => !open && setInfoModal(null)}
        title={
          infoModal === 'privacy'
            ? 'Privacy policy'
            : infoModal === 'terms'
              ? 'Terms of service'
              : 'Help and support'
        }
      >
        <p className="text-[14px] leading-relaxed text-muted-foreground">
          {infoModal === 'support'
            ? 'For account access, password resets, or workspace assistance, please contact your organization administrator.'
            : 'Your organization administrator configures and publishes your company’s official legal and compliance documentation for this workspace.'}
        </p>
      </AnimatedDialog>
    </div>
  )
}
