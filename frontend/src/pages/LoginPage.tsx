import React, { useState } from 'react'
import { motion } from 'motion/react'
import {
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  Lock,
  Mail,
  Shield,
  Sparkles,
} from 'lucide-react'
import { toast } from 'sonner'
import { AuraLogo } from '@/components/aura/AuraLogo'
import { AuraBackground } from '@/components/aura/AuraBackground'
import { useAuraMotion } from '@/components/aura/MotionProvider'
import { PremiumButton } from '@/components/ui/PremiumButton'
import { useAppStore } from '@/contexts/AppStoreContext'
import { isBackendConfigured } from '@/services/api'
import { authService } from '@/services/auth.service'
import { DEMO_ACCOUNTS, ROLE_PERMISSIONS_DEFAULT } from '@/services/mockDataset'
import { AURA_EASE, springTransition } from '@/lib/motion'
import { cn } from '@/lib/utils'

const CURRENT_YEAR = new Date().getFullYear()

export function LoginPage() {
  const { login, loginAsDemoRole } = useAppStore()
  const { isReducedMotion } = useAuraMotion()

  const [email, setEmail] = useState('superadmin@myconnect.example')
  const [password, setPassword] = useState('Demo@123')
  const [showPassword, setShowPassword] = useState(false)
  const [rememberMe, setRememberMe] = useState(true)
  const [focusedField, setFocusedField] = useState<'email' | 'password' | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [submitState, setSubmitState] = useState<'idle' | 'loading' | 'success' | 'error'>('idle')
  const [forgotMode, setForgotMode] = useState(false)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    setSubmitState('loading')

    const result = await login(email, password, rememberMe)
    if (!result.ok) {
      setError(result.error ?? 'Authentication failed.')
      setSubmitState('error')
      window.setTimeout(() => setSubmitState('idle'), 1400)
      return
    }

    setSubmitState('success')
    toast.success('Welcome to MY CONNECT')
  }

  return (
    <div className="relative flex min-h-dvh w-full flex-col bg-background lg:flex-row">
      {/* Left Side: Authentication Form */}
      <motion.div
        initial={{ opacity: 0, x: -12 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ duration: 0.42, ease: AURA_EASE }}
        className="relative z-10 flex w-full flex-col justify-between px-6 py-8 sm:px-12 lg:w-[48%] lg:px-16 lg:py-12"
      >
        <div className="flex items-center justify-between">
          <AuraLogo variant="full" size="md" showTagline />
          <span className="inline-flex items-center gap-1.5 rounded-full border bg-surface px-2.5 py-1 text-[11px] font-medium text-muted-foreground">
            <Shield className="h-3 w-3 text-primary" />
            Aura Enterprise v2.4
          </span>
        </div>

        <div className="mx-auto my-8 w-full max-w-md space-y-6">
          <div>
            <h1 className="font-display text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
              {forgotMode ? 'Reset workspace access' : 'Sign in to MY CONNECT'}
            </h1>
            <p className="mt-1.5 text-sm text-muted-foreground">
              {forgotMode
                ? 'Enter your corporate email to receive a secure recovery link.'
                : 'Access your branch telephony hub, CRM pipeline, and live operations.'}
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
                  toast.success(`Password recovery instructions sent to ${email}`)
                }
                setForgotMode(false)
              }}
              className="space-y-4"
            >
              <div>
                <label className="mb-1.5 block text-xs font-medium text-foreground">
                  Corporate Email
                </label>
                <div className="relative">
                  <Mail className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="h-11 w-full rounded-xl border bg-surface pr-3.5 pl-10 text-sm text-foreground focus:border-primary focus:ring-2 focus:ring-ring/20 focus:outline-none"
                  />
                </div>
              </div>
              <div className="flex items-center gap-3">
                <PremiumButton type="submit" variant="primary" size="lg" className="flex-1">
                  Send Reset Link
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
              {/* Email Input */}
              <div>
                <label htmlFor="login-email" className="mb-1.5 block text-xs font-medium text-foreground">
                  Work Email
                </label>
                <motion.div
                  animate={{ scale: focusedField === 'email' ? 1.006 : 1 }}
                  transition={springTransition}
                  className="relative"
                >
                  <Mail
                    className={cn(
                      'pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 transition-colors',
                      focusedField === 'email' ? 'text-primary' : 'text-muted-foreground',
                    )}
                  />
                  <input
                    id="login-email"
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
                      'h-11 w-full rounded-xl border bg-surface pr-3.5 pl-10 text-sm text-foreground transition-all focus:outline-none',
                      error
                        ? 'border-danger ring-2 ring-danger/20'
                        : 'focus:border-primary focus:ring-2 focus:ring-ring/20',
                    )}
                  />
                </motion.div>
              </div>

              {/* Password Input */}
              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <label htmlFor="login-password" className="text-xs font-medium text-foreground">
                    Password
                  </label>
                  <button
                    type="button"
                    onClick={() => setForgotMode(true)}
                    className="text-xs font-medium text-primary hover:underline"
                  >
                    Forgot password?
                  </button>
                </div>
                <motion.div
                  animate={{ scale: focusedField === 'password' ? 1.006 : 1 }}
                  transition={springTransition}
                  className="relative"
                >
                  <Lock
                    className={cn(
                      'pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 transition-colors',
                      focusedField === 'password' ? 'text-primary' : 'text-muted-foreground',
                    )}
                  />
                  <input
                    id="login-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    value={password}
                    onFocus={() => setFocusedField('password')}
                    onBlur={() => setFocusedField(null)}
                    onChange={(e) => {
                      setPassword(e.target.value)
                      setError(null)
                    }}
                    className={cn(
                      'h-11 w-full rounded-xl border bg-surface pr-10 pl-10 text-sm text-foreground transition-all focus:outline-none',
                      error
                        ? 'border-danger ring-2 ring-danger/20'
                        : 'focus:border-primary focus:ring-2 focus:ring-ring/20',
                    )}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute top-1/2 right-3 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </motion.div>
              </div>

              {/* Remember me & Inline Validation Error */}
              <div className="flex items-center justify-between">
                <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-muted-foreground select-none">
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                    className="h-4 w-4 rounded border-border accent-[var(--primary)]"
                  />
                  Remember this device
                </label>
              </div>

              {error && (
                <motion.div
                  initial={{ opacity: 0, y: -4 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="rounded-xl border border-danger/30 bg-danger-surface px-3.5 py-2.5 text-xs font-medium text-danger-foreground"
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
                className="w-full"
              >
                {submitState === 'loading'
                  ? 'Authenticating...'
                  : submitState === 'success'
                    ? 'Authenticated'
                    : submitState === 'error'
                      ? 'Check Credentials'
                      : 'Sign in to Workspace'}
              </PremiumButton>
            </form>
          )}

          {/* Demo Account Quick Access */}
          <div className="rounded-2xl border bg-surface p-4 shadow-[var(--shadow-subtle)]">
            <div className="mb-2.5 flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                <Sparkles className="h-3.5 w-3.5 text-primary" />
                Instant Role Preview
              </span>
              <span className="text-[10px] text-muted-foreground">One-click demo access</span>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {DEMO_ACCOUNTS.map((acc) => (
                <button
                  key={acc.id}
                  type="button"
                  onClick={() => loginAsDemoRole(acc.role)}
                  className="flex cursor-pointer items-center gap-2.5 rounded-xl border bg-surface-muted/40 px-3 py-2 text-left transition-all hover:border-primary/40 hover:bg-accent-surface/50"
                >
                  <span
                    className="h-2.5 w-2.5 shrink-0 rounded-full"
                    style={{ backgroundColor: acc.avatarColor }}
                  />
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold text-foreground">
                      {ROLE_PERMISSIONS_DEFAULT[acc.role].label}
                    </p>
                    <p className="truncate text-[10px] text-muted-foreground">
                      {acc.name} &middot; #{acc.extension}
                    </p>
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>

        <p className="text-xs text-muted-foreground">
          &copy; {CURRENT_YEAR} MY CONNECT Enterprise Systems &middot; Aura Design System
        </p>
      </motion.div>

      {/* Right Side: Animated Connectivity Visualization & Brand Statement */}
      <div className="relative hidden flex-1 flex-col justify-between overflow-hidden border-l bg-[#131722] p-12 text-[#F1F3F8] lg:flex">
        <AuraBackground variant="hero" className="opacity-55" />

        {/* Soft ambient mesh */}
        <div
          className="pointer-events-none absolute -top-24 -right-24 h-96 w-96 rounded-full opacity-25 blur-3xl"
          style={{ background: '#6558E8' }}
        />
        <div
          className="pointer-events-none absolute -bottom-24 left-12 h-80 w-80 rounded-full opacity-20 blur-3xl"
          style={{ background: '#16B8A6' }}
        />

        <div className="relative z-10 flex items-center justify-between">
          <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3 py-1 text-xs font-medium text-[#C4BCFF]">
            <span className="h-2 w-2 rounded-full bg-[#16B8A6]" />
            Central SIP Fabric &middot; 2 Virtual DID Slots Active
          </span>
          <span className="font-mono text-xs text-[#9AA3B5]">99.98% Uptime SLA</span>
        </div>

        {/* Center Orbital Network SVG */}
        <div className="relative z-10 my-auto flex flex-col items-center justify-center py-6">
          <svg
            viewBox="0 0 460 340"
            className="w-full max-w-[460px]"
            role="img"
            aria-label="MY CONNECT Global Orbital Communication Network"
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
              { x: 78, y: 120, code: 'NYC', color: '#6558E8' },
              { x: 382, y: 112, code: 'SFO', color: '#16B8A6' },
              { x: 374, y: 236, code: 'LDN', color: '#F5B85B' },
              { x: 86, y: 230, code: 'BLR', color: '#16B8A6' },
            ].map((node, idx) => (
              <g key={node.code}>
                <path
                  id={`login-edge-${idx}`}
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
                  r="20"
                  fill="#191E29"
                  stroke={node.color}
                  strokeWidth="2"
                />
                <text
                  x={node.x}
                  y={node.y + 4}
                  textAnchor="middle"
                  fontSize="10"
                  fontWeight="700"
                  fontFamily="var(--font-mono)"
                  fill="#F1F3F8"
                >
                  {node.code}
                </text>
              </g>
            ))}

            {/* Central M Core */}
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

        <div className="relative z-10 max-w-lg space-y-3">
          <h2 className="font-display text-3xl font-bold leading-tight tracking-tight text-white">
            Every conversation.
            <br />
            One connected workspace.
          </h2>
          <p className="text-sm leading-relaxed text-[#A8AFBF]">
            Manage people, customers and communication through a single intelligent enterprise
            platform.
          </p>
          <div className="flex flex-wrap gap-4 pt-2 text-xs text-[#C8CFDD]">
            <span className="inline-flex items-center gap-1.5">
              <CheckCircle2 className="h-3.5 w-3.5 text-[#16B8A6]" /> Branch-isolated RBAC
            </span>
            <span className="inline-flex items-center gap-1.5">
              <CheckCircle2 className="h-3.5 w-3.5 text-[#16B8A6]" /> Dual Virtual DID Routing
            </span>
            <span className="inline-flex items-center gap-1.5">
              <CheckCircle2 className="h-3.5 w-3.5 text-[#16B8A6]" /> Real-time CRM Sync
            </span>
          </div>
        </div>
      </div>
    </div>
  )
}
