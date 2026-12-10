import { Suspense, lazy, useState } from 'react'
import { AnimatePresence } from 'motion/react'
import { Toaster } from 'sonner'
import { ThemeProvider } from '@/components/aura/ThemeProvider'
import { MotionProvider } from '@/components/aura/MotionProvider'
import { AuraBackground } from '@/components/aura/AuraBackground'
import { AnimatedLogo } from '@/components/aura/AnimatedLogo'
import { ThemeCustomizer } from '@/components/aura/ThemeCustomizer'
import { SkeletonLoader } from '@/components/aura/SkeletonLoader'
import { FloatingNavigation } from '@/components/navigation/FloatingNavigation'
import { WorkspaceHeader } from '@/components/navigation/WorkspaceHeader'
import { CommandPalette } from '@/components/navigation/CommandPalette'
import { MobileNavigation } from '@/components/navigation/MobileNavigation'
import { FloatingSoftphone } from '@/components/telephony/FloatingSoftphone'
import { IncomingCallCard } from '@/components/telephony/IncomingCallCard'
import { DispositionPanel } from '@/components/telephony/DispositionPanel'
import { AppStoreProvider, useAppStore } from '@/contexts/AppStoreContext'
import { LoginPage } from '@/pages/LoginPage'
import { DashboardPage } from '@/pages/DashboardPage'

const OperationsCenterPage = lazy(() =>
  import('@/pages/OperationsCenterPage').then((m) => ({ default: m.OperationsCenterPage })),
)
const CrmWorkspacePage = lazy(() =>
  import('@/pages/CrmWorkspacePage').then((m) => ({ default: m.CrmWorkspacePage })),
)
const CallsAndRecordingsPage = lazy(() =>
  import('@/pages/CallsAndRecordingsPage').then((m) => ({ default: m.CallsAndRecordingsPage })),
)
const FollowUpsPage = lazy(() =>
  import('@/pages/FollowUpsPage').then((m) => ({ default: m.FollowUpsPage })),
)
const OrganizationPage = lazy(() =>
  import('@/pages/OrganizationPage').then((m) => ({ default: m.OrganizationPage })),
)
const AnalyticsReportsPage = lazy(() =>
  import('@/pages/AnalyticsReportsPage').then((m) => ({ default: m.AnalyticsReportsPage })),
)
const SettingsPermissionsPage = lazy(() =>
  import('@/pages/SettingsPermissionsPage').then((m) => ({ default: m.SettingsPermissionsPage })),
)

function WorkspaceShell() {
  const { currentUser, authRestoring, activeRoute, activeCall } = useAppStore()
  const [commandOpen, setCommandOpen] = useState(false)
  const [softphoneExpanded, setSoftphoneExpanded] = useState(false)
  const [lastCallId, setLastCallId] = useState<string | null>(null)

  if (activeCall && activeCall.callId !== lastCallId) {
    setLastCallId(activeCall.callId)
    setSoftphoneExpanded(true)
  }

  if (authRestoring) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-background">
        <AnimatedLogo compact skippable={false} />
      </div>
    )
  }

  if (!currentUser) {
    return <LoginPage />
  }

  return (
    <div className="relative min-h-dvh bg-background text-foreground">
      <AuraBackground variant="workspace" />

      <FloatingNavigation />

      {/* Main Content Shell */}
      <div className="relative z-10 flex min-h-dvh flex-col px-3 pb-28 md:pr-5 md:pb-24 md:pl-[96px]">
        <WorkspaceHeader onOpenCommandPalette={() => setCommandOpen(true)} />

        <main className="mx-auto mt-4 w-full max-w-[1440px] flex-1">
          <Suspense fallback={<SkeletonLoader variant="dashboard" />}>
            <AnimatePresence mode="wait">
              {activeRoute === 'dashboard' && <DashboardPage key="dashboard" />}
              {activeRoute === 'operations' && <OperationsCenterPage key="operations" />}
              {activeRoute === 'crm' && <CrmWorkspacePage key="crm" />}
              {activeRoute === 'calls' && <CallsAndRecordingsPage key="calls" />}
              {activeRoute === 'followups' && <FollowUpsPage key="followups" />}
              {activeRoute === 'organization' && <OrganizationPage key="organization" />}
              {activeRoute === 'analytics' && <AnalyticsReportsPage key="analytics" />}
              {activeRoute === 'settings' && <SettingsPermissionsPage key="settings" />}
            </AnimatePresence>
          </Suspense>
        </main>
      </div>

      {/* Responsive Mobile Bottom Navigation */}
      <MobileNavigation onOpenDialer={() => setSoftphoneExpanded(true)} />

      {/* Signature Telephony & Spotlight Surfaces */}
      <FloatingSoftphone
        expanded={softphoneExpanded}
        onExpandedChange={setSoftphoneExpanded}
      />
      <IncomingCallCard />
      <DispositionPanel />
      <CommandPalette open={commandOpen} onOpenChange={setCommandOpen} />
      <ThemeCustomizer />
    </div>
  )
}

export function App() {
  const [introDone, setIntroDone] = useState<boolean>(() => {
    try {
      return sessionStorage.getItem('myconnect_intro_seen') === '1'
    } catch {
      return false
    }
  })

  const finishIntro = () => {
    setIntroDone(true)
    try {
      sessionStorage.setItem('myconnect_intro_seen', '1')
    } catch {
      // ignore
    }
  }

  return (
    <ThemeProvider>
      <MotionProvider>
        <AppStoreProvider>
          <AnimatePresence>
            {!introDone && <AnimatedLogo onComplete={finishIntro} skippable />}
          </AnimatePresence>
          <WorkspaceShell />
          <Toaster
            position="bottom-left"
            toastOptions={{
              style: {
                background: 'var(--surface-elevated)',
                color: 'var(--foreground)',
                border: '1px solid var(--border)',
                borderRadius: '0.875rem',
                fontSize: '12px',
              },
            }}
          />
        </AppStoreProvider>
      </MotionProvider>
    </ThemeProvider>
  )
}

export default App
