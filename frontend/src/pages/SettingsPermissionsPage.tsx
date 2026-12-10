import React, { useState } from 'react'
import { Activity, CheckCircle2, Lock, Palette, RotateCcw, Server, ShieldCheck } from 'lucide-react'
import { toast } from 'sonner'
import { useAppStore } from '@/contexts/AppStoreContext'
import { useAuraTheme } from '@/components/aura/ThemeProvider'
import { AnimatedPage } from '@/components/aura/AnimatedPage'
import { PremiumButton } from '@/components/ui/PremiumButton'
import { LiveStatus } from '@/components/ui/LiveStatus'
import { callService } from '@/services/call.service'
import { cn } from '@/lib/utils'
import type { RolePermissionSet, TelephonyProviderConfig, UserRole } from '@/types/erp'

export function SettingsPermissionsPage() {
  const {
    currentUser,
    permissions,
    telephony,
    rolePermissions,
    updateTelephonyConfig,
    updateRolePermission,
    resetDemoData,
    isDemoMode,
  } = useAppStore()
  const { setCustomizerOpen } = useAuraTheme()

  const [draftTelephony, setDraftTelephony] = useState<TelephonyProviderConfig>(telephony)
  const [syncedAt, setSyncedAt] = useState<string>(telephony.lastSyncedAt)
  const [providerKey, setProviderKey] = useState<'mock' | 'exotel' | 'plivo'>(
    telephony.provider ?? (import.meta.env.DEV ? 'mock' : 'exotel'),
  )
  const [accountReference, setAccountReference] = useState('')
  const [recordingRetentionDays, setRecordingRetentionDays] = useState<number>(
    telephony.recordingRetentionDays ?? 90,
  )
  const [credApiKey, setCredApiKey] = useState('')
  const [credApiToken, setCredApiToken] = useState('')
  const [credSid, setCredSid] = useState('')
  const [credSubdomain, setCredSubdomain] = useState('')
  const [verifying, setVerifying] = useState(false)
  const [diagnosticResult, setDiagnosticResult] = useState<{
    reachable: boolean
    isSimulated: boolean
    provider: string
    latencyMs: number | null
    message: string
  } | null>(null)

  if (telephony.lastSyncedAt !== syncedAt) {
    setSyncedAt(telephony.lastSyncedAt)
    setDraftTelephony(telephony)
    if (telephony.provider) setProviderKey(telephony.provider)
    if (telephony.recordingRetentionDays) setRecordingRetentionDays(telephony.recordingRetentionDays)
  }

  if (!currentUser) return null

  const canConfigureTelephony = permissions.canConfigureTelephony

  const handleSaveTelephony = async (e: React.FormEvent) => {
    e.preventDefault()
    const credentials: Record<string, string> = {}
    if (providerKey === 'exotel') {
      if (credApiKey.trim()) credentials.api_key = credApiKey.trim()
      if (credApiToken.trim()) credentials.api_token = credApiToken.trim()
      if (credSid.trim()) credentials.account_sid = credSid.trim()
      if (credSubdomain.trim()) credentials.subdomain = credSubdomain.trim()
    } else if (providerKey === 'plivo') {
      if (credApiKey.trim()) credentials.auth_id = credApiKey.trim()
      if (credApiToken.trim()) credentials.auth_token = credApiToken.trim()
    }

    const ok = await updateTelephonyConfig(draftTelephony, {
      provider: providerKey,
      accountReference: accountReference.trim() || undefined,
      recordingRetentionDays,
      credentials: Object.keys(credentials).length > 0 ? credentials : undefined,
    })
    if (ok) {
      setCredApiKey('')
      setCredApiToken('')
      setCredSid('')
      setCredSubdomain('')
    }
  }

  const handleVerifyConnection = async () => {
    setVerifying(true)
    try {
      const res = await callService.verifyTelephony()
      setDiagnosticResult({
        reachable: res.reachable,
        isSimulated: res.is_simulated,
        provider: res.provider,
        latencyMs: res.latency_ms,
        message: res.message,
      })
      if (res.reachable) {
        toast.success(res.message)
      } else {
        toast.warning(res.message)
      }
    } catch {
      toast.error('Unable to run telephony diagnostics.')
    } finally {
      setVerifying(false)
    }
  }

  const permissionRows: {
    key: keyof Omit<RolePermissionSet, 'role' | 'label' | 'description'>
    label: string
  }[] = [
    { key: 'canManageBranches', label: 'Manage Branches' },
    { key: 'canManageTeams', label: 'Manage Teams' },
    { key: 'canManageEmployees', label: 'Manage Employees' },
    { key: 'canImportLeads', label: 'Excel / CSV Import' },
    { key: 'canAssignLeads', label: 'Assign Leads' },
    { key: 'canViewAllBranches', label: 'Cross-Branch Visibility' },
    { key: 'canAccessRecordings', label: 'Call Recordings Vault' },
    { key: 'canViewLiveOperations', label: 'Live Operations Center' },
    { key: 'canConfigureTelephony', label: 'Central Telephony Provider' },
  ]

  const roles: UserRole[] = ['super_admin', 'branch_admin', 'team_leader', 'employee']

  return (
    <AnimatedPage className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-foreground">
            Settings &amp; permissions
          </h1>
          <p className="text-sm text-muted-foreground">
            Central telephony provider configuration (2 virtual number slots) and role access
            policies
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <PremiumButton
            variant="outline"
            leftIcon={<Palette className="h-4 w-4 text-primary" />}
            onClick={() => setCustomizerOpen(true)}
          >
            Aura Appearance
          </PremiumButton>
          {isDemoMode && (
            <PremiumButton
              variant="ghost"
              leftIcon={<RotateCcw className="h-4 w-4" />}
              onClick={resetDemoData}
            >
              Reset Demo Data
            </PremiumButton>
          )}
        </div>
      </div>

      {/* Central Telephony Provider (Strictly Super Admin + Strictly 2 Virtual Number Slots) */}
      <section className="rounded-2xl border bg-surface p-5 shadow-[var(--shadow-subtle)]">
        <div className="flex flex-wrap items-start justify-between gap-3 border-b pb-4">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-accent-surface text-accent-foreground">
              <Server className="h-5 w-5" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-display text-base font-semibold text-foreground">
                  Central telephony provider
                </h2>
                <LiveStatus
                  label={telephony.statusLabel ?? '2 virtual slots'}
                  tone={
                    telephony.serviceStatus === 'calling_available'
                      ? 'success'
                      : telephony.serviceStatus === 'simulation_mode'
                        ? 'warning'
                        : 'primary'
                  }
                  pulse={false}
                />
              </div>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Only Super Admin can configure the central provider account and the two virtual
                number slots (1 incoming, 1 outgoing).
              </p>
            </div>
          </div>

          {!canConfigureTelephony && (
            <span className="inline-flex items-center gap-1.5 rounded-xl border border-warning/35 bg-warning-surface px-3 py-1.5 text-xs font-medium text-warning-foreground">
              <Lock className="h-3.5 w-3.5" /> Read-only (Super Admin only)
            </span>
          )}
        </div>

        {!canConfigureTelephony &&
        (telephony.serviceStatus === 'configuration_required' ||
          telephony.serviceStatus === 'calling_unavailable') ? (
          <div className="mt-4 rounded-xl border border-warning/35 bg-warning-surface/50 p-4 text-sm text-foreground">
            <p className="font-semibold">Calling service is not configured.</p>
            <p className="mt-1 text-xs text-muted-foreground">
              Calling is currently unavailable. Contact your administrator to configure the central
              telephony provider.
            </p>
          </div>
        ) : (
        <form onSubmit={handleSaveTelephony} className="mt-4 space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-foreground">
                Telephony provider
              </label>
              <select
                disabled={!canConfigureTelephony}
                value={providerKey}
                onChange={(e) => setProviderKey(e.target.value as 'mock' | 'exotel' | 'plivo')}
                className="h-9 w-full rounded-xl border bg-surface px-3 text-xs disabled:opacity-65"
              >
                <option value="exotel">Exotel Cloud Telephony</option>
                <option value="plivo">Plivo Voice</option>
                {import.meta.env.DEV && <option value="mock">Mock Telephony (Development)</option>}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-foreground">
                Account reference
              </label>
              <input
                disabled={!canConfigureTelephony}
                value={accountReference}
                onChange={(e) => setAccountReference(e.target.value)}
                placeholder="e.g. okboz-prod-01"
                className="h-9 w-full rounded-xl border bg-surface px-3 font-mono text-xs disabled:opacity-65"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-foreground">
                Recording retention (days)
              </label>
              <input
                type="number"
                min={7}
                max={3650}
                disabled={!canConfigureTelephony}
                value={recordingRetentionDays}
                onChange={(e) => setRecordingRetentionDays(Number(e.target.value) || 90)}
                className="h-9 w-full rounded-xl border bg-surface px-3 font-mono text-xs tabular-nums disabled:opacity-65"
              />
            </div>
          </div>

          {canConfigureTelephony && providerKey !== 'mock' && (
            <div className="space-y-3 rounded-2xl border bg-surface-muted/35 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-semibold text-foreground">
                  Encrypted provider credentials
                </p>
                {telephony.hasCredentials && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-success-surface px-2.5 py-0.5 text-[11px] font-medium text-success-foreground">
                    <CheckCircle2 className="h-3 w-3" /> Credentials stored (write-only)
                  </span>
                )}
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-[11px] font-medium text-muted-foreground">
                    {providerKey === 'exotel' ? 'Exotel API Key' : 'Plivo Auth ID'}
                  </label>
                  <input
                    type="password"
                    autoComplete="off"
                    value={credApiKey}
                    onChange={(e) => setCredApiKey(e.target.value)}
                    placeholder={telephony.hasCredentials ? 'Leave blank to keep existing' : 'Enter key'}
                    className="h-9 w-full rounded-xl border bg-surface px-3 font-mono text-xs"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-medium text-muted-foreground">
                    {providerKey === 'exotel' ? 'Exotel API Token' : 'Plivo Auth Token'}
                  </label>
                  <input
                    type="password"
                    autoComplete="off"
                    value={credApiToken}
                    onChange={(e) => setCredApiToken(e.target.value)}
                    placeholder={telephony.hasCredentials ? 'Leave blank to keep existing' : 'Enter token'}
                    className="h-9 w-full rounded-xl border bg-surface px-3 font-mono text-xs"
                  />
                </div>
                {providerKey === 'exotel' && (
                  <>
                    <div>
                      <label className="mb-1 block text-[11px] font-medium text-muted-foreground">
                        Exotel Account SID
                      </label>
                      <input
                        type="text"
                        autoComplete="off"
                        value={credSid}
                        onChange={(e) => setCredSid(e.target.value)}
                        placeholder="Account SID"
                        className="h-9 w-full rounded-xl border bg-surface px-3 font-mono text-xs"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-[11px] font-medium text-muted-foreground">
                        Exotel Subdomain
                      </label>
                      <input
                        type="text"
                        autoComplete="off"
                        value={credSubdomain}
                        onChange={(e) => setCredSubdomain(e.target.value)}
                        placeholder="api.exotel.com"
                        className="h-9 w-full rounded-xl border bg-surface px-3 font-mono text-xs"
                      />
                    </div>
                  </>
                )}
              </div>
            </div>
          )}

          {/* Strictly 2 Central Virtual Number Slots */}
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {draftTelephony.virtualSlots.map((slot, index) => (
              <div
                key={slot.slot}
                className="space-y-2.5 rounded-2xl border bg-surface-muted/40 p-4"
              >
                <div className="flex items-center justify-between">
                  <span className="font-display text-xs font-bold text-foreground">
                    Central Virtual Number Slot #{slot.slot}
                  </span>
                  <span className="rounded-full bg-success-surface px-2 py-0.5 font-mono text-[10px] font-semibold text-success-foreground">
                    {slot.status}
                  </span>
                </div>
                <div>
                  <label className="mb-1 block text-[11px] text-muted-foreground">Slot Label</label>
                  <input
                    disabled={!canConfigureTelephony}
                    value={slot.label}
                    onChange={(e) => {
                      const nextSlots = [...draftTelephony.virtualSlots] as TelephonyProviderConfig['virtualSlots']
                      nextSlots[index] = { ...slot, label: e.target.value }
                      setDraftTelephony((p) => ({ ...p, virtualSlots: nextSlots }))
                    }}
                    className="h-8.5 w-full rounded-lg border bg-surface px-2.5 text-xs disabled:opacity-65"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="mb-1 block text-[11px] text-muted-foreground">
                      DID Number
                    </label>
                    <input
                      disabled={!canConfigureTelephony}
                      value={slot.didNumber}
                      onChange={(e) => {
                        const nextSlots = [...draftTelephony.virtualSlots] as TelephonyProviderConfig['virtualSlots']
                        nextSlots[index] = { ...slot, didNumber: e.target.value }
                        setDraftTelephony((p) => ({ ...p, virtualSlots: nextSlots }))
                      }}
                      className="h-8.5 w-full rounded-lg border bg-surface px-2.5 font-mono text-xs disabled:opacity-65"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] text-muted-foreground">
                      SIP Trunk Route
                    </label>
                    <input
                      disabled={!canConfigureTelephony}
                      value={slot.providerRoute}
                      onChange={(e) => {
                        const nextSlots = [...draftTelephony.virtualSlots] as TelephonyProviderConfig['virtualSlots']
                        nextSlots[index] = { ...slot, providerRoute: e.target.value }
                        setDraftTelephony((p) => ({ ...p, virtualSlots: nextSlots }))
                      }}
                      className="h-8.5 w-full rounded-lg border bg-surface px-2.5 font-mono text-xs disabled:opacity-65"
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>

          {canConfigureTelephony && (
            <div className="flex flex-wrap items-center justify-between gap-3 border-t pt-4">
              <div className="text-xs text-muted-foreground">
                {telephony.webhookUrls && (
                  <span>
                    Webhook endpoints:{' '}
                    <code className="font-mono text-[11px]">{telephony.webhookUrls.exotel}</code>{' '}
                    &middot;{' '}
                    <code className="font-mono text-[11px]">{telephony.webhookUrls.plivo}</code>
                  </span>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <PremiumButton
                  type="button"
                  variant="outline"
                  status={verifying ? 'loading' : 'idle'}
                  leftIcon={<Activity className="h-4 w-4 text-primary" />}
                  onClick={() => void handleVerifyConnection()}
                >
                  Connection diagnostics
                </PremiumButton>
                <PremiumButton type="submit" variant="primary">
                  Save telephony settings
                </PremiumButton>
              </div>
            </div>
          )}

          {diagnosticResult && (
            <div
              className={cn(
                'rounded-xl border px-3.5 py-2.5 text-xs',
                diagnosticResult.reachable
                  ? 'border-success/35 bg-success-surface/60 text-foreground'
                  : 'border-warning/35 bg-warning-surface/60 text-foreground',
              )}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold">
                  {diagnosticResult.isSimulated
                    ? 'Simulation mode active'
                    : diagnosticResult.reachable
                      ? `${diagnosticResult.provider} reachable`
                      : `${diagnosticResult.provider} unreachable`}
                </span>
                {diagnosticResult.latencyMs !== null && (
                  <span className="font-mono text-[11px] tabular-nums">
                    {diagnosticResult.latencyMs} ms
                  </span>
                )}
              </div>
              <p className="mt-0.5 text-muted-foreground">{diagnosticResult.message}</p>
            </div>
          )}
        </form>
        )}
      </section>

      {/* Role Permissions Matrix */}
      <section className="rounded-2xl border bg-surface p-5 shadow-[var(--shadow-subtle)]">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <ShieldCheck className="h-5 w-5 text-primary" />
            <div>
              <h2 className="font-display text-base font-bold text-foreground">
                Role Authorization Matrix
              </h2>
              <p className="text-xs text-muted-foreground">
                Enforced in UI guards and mirrored on Laravel API Sanctum policy gates.
              </p>
            </div>
          </div>
          <span className="font-mono text-[11px] text-muted-foreground">
            Active role: {rolePermissions[currentUser.role].label}
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b bg-surface-muted/60">
                <th className="px-3 py-2.5 font-semibold text-muted-foreground">Capability</th>
                {roles.map((r) => (
                  <th key={r} className="px-3 py-2.5 text-center font-semibold text-foreground">
                    {rolePermissions[r].label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y">
              {permissionRows.map((row) => (
                <tr key={row.key} className="hover:bg-surface-muted/35">
                  <td className="px-3 py-2.5 font-medium text-foreground">{row.label}</td>
                  {roles.map((r) => {
                    const enabled = rolePermissions[r][row.key]
                    const hardLocked =
                      (r === 'employee' && row.key === 'canAccessRecordings') ||
                      (row.key === 'canConfigureTelephony' && r !== 'super_admin') ||
                      !permissions.canManagePermissions ||
                      r === 'super_admin'

                    return (
                      <td key={r} className="px-3 py-2.5 text-center">
                        <button
                          type="button"
                          disabled={hardLocked}
                          onClick={() => updateRolePermission(r, row.key, !enabled)}
                          aria-label={`${rolePermissions[r].label} ${row.label}`}
                          className={cn(
                            'inline-flex h-6 min-w-[48px] items-center justify-center rounded-full px-2 font-mono text-[10px] font-semibold transition-colors',
                            enabled
                              ? 'bg-success-surface text-success-foreground'
                              : 'bg-surface-muted text-muted-foreground',
                            hardLocked && 'cursor-not-allowed opacity-75',
                          )}
                        >
                          {enabled ? 'ALLOW' : 'DENY'}
                        </button>
                      </td>
                    )
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </AnimatedPage>
  )
}
