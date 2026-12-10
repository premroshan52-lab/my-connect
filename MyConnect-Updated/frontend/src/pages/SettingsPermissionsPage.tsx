import React, { useState } from 'react'
import { Lock, Palette, RotateCcw, Server, ShieldCheck } from 'lucide-react'
import { useAppStore } from '@/contexts/AppStoreContext'
import { useAuraTheme } from '@/components/aura/ThemeProvider'
import { AnimatedPage } from '@/components/aura/AnimatedPage'
import { PremiumButton } from '@/components/ui/PremiumButton'
import { LiveStatus } from '@/components/ui/LiveStatus'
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

  if (!currentUser) return null

  const canConfigureTelephony = permissions.canConfigureTelephony

  const handleSaveTelephony = (e: React.FormEvent) => {
    e.preventDefault()
    updateTelephonyConfig(draftTelephony)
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
          <h1 className="font-display text-2xl font-bold tracking-tight text-foreground">
            Telephony, RBAC &amp; Preferences
          </h1>
          <p className="text-xs text-muted-foreground">
            Central telephony provider configuration (2 virtual DID slots) and enterprise role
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
                <h2 className="font-display text-base font-bold text-foreground">
                  Central Telephony Provider
                </h2>
                <LiveStatus label="2 Virtual Slots Fixed" tone="primary" pulse={false} />
              </div>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Only Super Admin can modify SIP gateway settings and the two central virtual number
                slots.
              </p>
            </div>
          </div>

          {!canConfigureTelephony && (
            <span className="inline-flex items-center gap-1.5 rounded-xl border border-warning/35 bg-warning-surface px-3 py-1.5 text-xs font-medium text-warning-foreground">
              <Lock className="h-3.5 w-3.5" /> Read-Only (Super Admin Only)
            </span>
          )}
        </div>

        <form onSubmit={handleSaveTelephony} className="mt-4 space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-foreground">
                Provider Name
              </label>
              <input
                disabled={!canConfigureTelephony}
                value={draftTelephony.providerName}
                onChange={(e) =>
                  setDraftTelephony((p) => ({ ...p, providerName: e.target.value }))
                }
                className="h-9 w-full rounded-xl border bg-surface px-3 text-xs disabled:opacity-65"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-foreground">SIP Domain</label>
              <input
                disabled={!canConfigureTelephony}
                value={draftTelephony.sipDomain}
                onChange={(e) => setDraftTelephony((p) => ({ ...p, sipDomain: e.target.value }))}
                className="h-9 w-full rounded-xl border bg-surface px-3 font-mono text-xs disabled:opacity-65"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-foreground">Audio Codec</label>
              <select
                disabled={!canConfigureTelephony}
                value={draftTelephony.codec}
                onChange={(e) =>
                  setDraftTelephony((p) => ({
                    ...p,
                    codec: e.target.value as TelephonyProviderConfig['codec'],
                  }))
                }
                className="h-9 w-full rounded-xl border bg-surface px-3 text-xs disabled:opacity-65"
              >
                <option value="Opus 48kHz">Opus 48kHz</option>
                <option value="G.722 HD">G.722 HD</option>
                <option value="G.711 u-law">G.711 u-law</option>
              </select>
            </div>
          </div>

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
            <div className="flex justify-end">
              <PremiumButton type="submit" variant="primary">
                Save Central Telephony Settings
              </PremiumButton>
            </div>
          )}
        </form>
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
