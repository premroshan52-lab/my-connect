import React, { useMemo, useState } from 'react'
import {
  DndContext,
  DragOverlay,
  PointerSensor,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragStartEvent,
} from '@dnd-kit/core'
import { CSS } from '@dnd-kit/utilities'
import * as XLSX from 'xlsx'
import {
  Building2,
  CalendarClock,
  FileSpreadsheet,
  Kanban,
  Mail,
  Phone,
  Plus,
  Table2,
  UserPlus,
} from 'lucide-react'
import { toast } from 'sonner'
import { isBackendConfigured } from '@/services/api'
import { leadService, type ImportPreviewResult } from '@/services/lead.service'
import { useAppStore } from '@/contexts/AppStoreContext'
import { AnimatedPage } from '@/components/aura/AnimatedPage'
import { AnimatedTabs } from '@/components/ui/AnimatedTabs'
import { AnimatedDialog } from '@/components/ui/AnimatedDialog'
import { SlideDrawer } from '@/components/ui/SlideDrawer'
import { PremiumButton } from '@/components/ui/PremiumButton'
import { PremiumDataTable, type DataTableColumn } from '@/components/ui/PremiumDataTable'
import { cn, formatCurrency, formatDateTime, formatRelativeTime, getInitials } from '@/lib/utils'
import type { Lead, LeadStage } from '@/types/erp'

const STAGES: { id: LeadStage; label: string; badgeClass: string }[] = [
  { id: 'new', label: 'New', badgeClass: 'bg-accent-surface text-accent-foreground' },
  { id: 'assigned', label: 'Assigned', badgeClass: 'bg-accent-surface/70 text-accent-foreground' },
  { id: 'contacted', label: 'Contacted', badgeClass: 'bg-surface-muted text-foreground' },
  { id: 'interested', label: 'Interested', badgeClass: 'bg-success-surface text-success-foreground' },
  { id: 'follow_up', label: 'Follow-up', badgeClass: 'bg-warning-surface text-warning-foreground' },
  { id: 'negotiation', label: 'Negotiation', badgeClass: 'bg-warning-surface text-warning-foreground' },
  { id: 'converted', label: 'Converted', badgeClass: 'bg-success text-white' },
  { id: 'lost', label: 'Lost', badgeClass: 'bg-danger-surface text-danger-foreground' },
]

function KanbanLeadCard({
  lead,
  onOpen,
  onCall,
}: {
  lead: Lead
  onOpen: () => void
  onCall: () => void
}) {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({
    id: lead.id,
  })

  const style = transform
    ? { transform: CSS.Translate.toString(transform) }
    : undefined

  return (
    <div
      ref={setNodeRef}
      style={style}
      {...listeners}
      {...attributes}
      onClick={onOpen}
      className={cn(
        'group cursor-grab rounded-xl border bg-surface p-3 shadow-[var(--shadow-subtle)] transition-all hover:border-primary/40 active:cursor-grabbing',
        isDragging && 'opacity-40',
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="truncate text-xs font-semibold text-foreground">{lead.name}</p>
          <p className="truncate text-[11px] text-muted-foreground">{lead.company}</p>
        </div>
        <span
          className={cn(
            'shrink-0 rounded-full px-1.5 py-0.5 text-[10px] font-medium capitalize',
            lead.priority === 'high'
              ? 'bg-danger-surface text-danger-foreground'
              : lead.priority === 'medium'
                ? 'bg-warning-surface text-warning-foreground'
                : 'bg-surface-muted text-muted-foreground',
          )}
        >
          {lead.priority}
        </span>
      </div>

      <div className="mt-2.5 flex items-center justify-between text-[11px]">
        <span className="font-mono font-semibold text-foreground tabular-nums">
          {formatCurrency(lead.value)}
        </span>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation()
            onCall()
          }}
          aria-label={`Call ${lead.name}`}
          className="inline-flex h-6 items-center gap-1 rounded-md bg-success-surface px-2 text-[10px] font-semibold text-success-foreground opacity-90 transition-opacity hover:opacity-100"
        >
          <Phone className="h-3 w-3" /> Dial
        </button>
      </div>
    </div>
  )
}

function KanbanColumn({
  stage,
  leads,
  onOpenLead,
  onCallLead,
}: {
  stage: (typeof STAGES)[number]
  leads: Lead[]
  onOpenLead: (lead: Lead) => void
  onCallLead: (lead: Lead) => void
}) {
  const { setNodeRef, isOver } = useDroppable({ id: stage.id })
  const stageValue = leads.reduce((sum, l) => sum + l.value, 0)

  return (
    <div
      ref={setNodeRef}
      className={cn(
        'flex min-h-[420px] w-[265px] shrink-0 flex-col rounded-2xl border bg-surface-muted/45 p-3 transition-colors',
        isOver && 'border-primary bg-accent-surface/35',
      )}
    >
      <div className="mb-3 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className={cn('rounded-full px-2 py-0.5 text-[11px] font-semibold', stage.badgeClass)}>
            {stage.label}
          </span>
          <span className="font-mono text-xs text-muted-foreground">{leads.length}</span>
        </div>
        <span className="font-mono text-[11px] text-muted-foreground tabular-nums">
          {formatCurrency(stageValue)}
        </span>
      </div>

      <div className="flex-1 space-y-2.5">
        {leads.map((lead) => (
          <KanbanLeadCard
            key={lead.id}
            lead={lead}
            onOpen={() => onOpenLead(lead)}
            onCall={() => onCallLead(lead)}
          />
        ))}
      </div>
    </div>
  )
}

export function CrmWorkspacePage() {
  const {
    currentUser,
    permissions,
    visibleLeads,
    visibleEmployees,
    visibleBranches,
    selectedLeadForDrawer,
    setSelectedLeadForDrawer,
    addLead,
    importLeadsBulk,
    updateLeadStage,
    assignLeadsBulk,
    addLeadNote,
    startOutboundCall,
  } = useAppStore()

  const [viewMode, setViewMode] = useState<'table' | 'kanban'>('table')
  const [stageFilter, setStageFilter] = useState<LeadStage | 'all'>('all')
  const [priorityFilter, setPriorityFilter] = useState<'all' | 'high' | 'medium' | 'low'>('all')
  const [addModalOpen, setAddModalOpen] = useState(false)
  const [importModalOpen, setImportModalOpen] = useState(false)
  const [bulkAssignTarget, setBulkAssignTarget] = useState<string>(visibleEmployees[0]?.id ?? '')
  const [drawerNote, setDrawerNote] = useState('')
  const [draggingLeadId, setDraggingLeadId] = useState<string | null>(null)

  // New Lead Form State
  const [newName, setNewName] = useState('')
  const [newCompany, setNewCompany] = useState('')
  const [newPhone, setNewPhone] = useState('')
  const [newEmail, setNewEmail] = useState('')
  const [newValue, setNewValue] = useState('35000')
  const [newPriority, setNewPriority] = useState<'high' | 'medium' | 'low'>('medium')

  // Import Preview State
  const [parsedImportRows, setParsedImportRows] = useState<
    Omit<Lead, 'id' | 'lastContactedAt' | 'timeline'>[]
  >([])
  const [backendImportPreview, setBackendImportPreview] = useState<ImportPreviewResult | null>(null)
  const [importFileName, setImportFileName] = useState<string | null>(null)
  const { refreshWorkspaceData } = useAppStore()
  const orgCurrency = currentUser?.organization?.currency ?? 'INR'

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
  )

  const filteredLeads = useMemo(() => {
    return visibleLeads.filter((lead) => {
      if (stageFilter !== 'all' && lead.stage !== stageFilter) return false
      if (priorityFilter !== 'all' && lead.priority !== priorityFilter) return false
      return true
    })
  }, [visibleLeads, stageFilter, priorityFilter])

  const draggingLead = useMemo(
    () => visibleLeads.find((l) => l.id === draggingLeadId) ?? null,
    [visibleLeads, draggingLeadId],
  )

  const handleDragStart = (e: DragStartEvent) => {
    setDraggingLeadId(String(e.active.id))
  }

  const handleDragEnd = (e: DragEndEvent) => {
    setDraggingLeadId(null)
    if (!e.over) return
    const leadId = String(e.active.id)
    const nextStage = String(e.over.id) as LeadStage
    const lead = visibleLeads.find((l) => l.id === leadId)
    if (lead && lead.stage !== nextStage) {
      updateLeadStage(leadId, nextStage)
      toast.success(`${lead.name} moved to ${nextStage.replace('_', ' ')}`)
    }
  }

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file || !currentUser) return
    setImportFileName(file.name)

    if (isBackendConfigured) {
      try {
        const preview = await leadService.previewImport(file, currentUser.branchId)
        setBackendImportPreview(preview)
        const mapped: Omit<Lead, 'id' | 'lastContactedAt' | 'timeline'>[] = preview.preview_rows.map(
          (row, idx) => ({
            name: String(row.raw.name ?? row.raw.Name ?? `Row ${idx + 1}`),
            company: String(row.raw.company ?? row.raw.Company ?? 'Enterprise Prospect'),
            phone: row.normalized_phone || String(row.raw.phone ?? row.raw.Phone ?? ''),
            email: String(row.raw.email ?? row.raw.Email ?? ''),
            branchId: currentUser.branchId,
            assignedToId: currentUser.id,
            stage: 'new',
            source: 'CSV Import',
            value: Number(row.raw.estimated_value ?? row.raw.Value ?? 25000) || 25000,
            priority: 'medium',
            notes: '',
            tags: [row.duplicate ? 'Duplicate' : row.valid ? 'Valid' : 'Invalid'],
          }),
        )
        setParsedImportRows(mapped)
        toast.success(`Server preview ready: ${preview.total_rows} row(s) detected`)
      } catch {
        toast.error('Server import preview failed.')
      }
      return
    }

    try {
      const buffer = await file.arrayBuffer()
      const workbook = XLSX.read(buffer, { type: 'array' })
      const sheet = workbook.Sheets[workbook.SheetNames[0]]
      const json = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet)

      const mapped: Omit<Lead, 'id' | 'lastContactedAt' | 'timeline'>[] = json
        .slice(0, 100)
        .map((row, idx) => ({
          name: String(row.Name ?? row.name ?? row.Contact ?? `Imported Lead ${idx + 1}`),
          company: String(row.Company ?? row.company ?? row.Account ?? 'Enterprise Prospect'),
          phone: String(row.Phone ?? row.phone ?? row.Mobile ?? '+1 (212) 555-0190'),
          email: String(row.Email ?? row.email ?? `lead${idx + 1}@company.com`),
          branchId: currentUser.branchId,
          assignedToId: visibleEmployees[0]?.id ?? currentUser.id,
          stage: 'new',
          source: 'CSV Import',
          value: Number(row.Value ?? row.value ?? 25000) || 25000,
          priority: 'medium',
          notes: String(row.Notes ?? row.notes ?? 'Imported via Excel/CSV tool'),
          tags: ['Imported'],
        }))

      setParsedImportRows(mapped)
      toast.success(`Parsed ${mapped.length} valid lead row(s) from ${file.name}`)
    } catch {
      toast.error('Could not parse spreadsheet. Please upload a valid .xlsx or .csv file.')
    }
  }

  const columns: DataTableColumn<Lead>[] = [
    {
      id: 'name',
      header: 'Lead / Account',
      sortable: true,
      accessor: (row) => row.name,
      cell: (row) => (
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-accent-surface text-[11px] font-bold text-accent-foreground">
            {getInitials(row.name)}
          </div>
          <div className="min-w-0">
            <p className="truncate font-semibold text-foreground">{row.name}</p>
            <p className="truncate text-[11px] text-muted-foreground">{row.company}</p>
          </div>
        </div>
      ),
    },
    {
      id: 'phone',
      header: 'Contact',
      sortable: false,
      accessor: (row) => row.phone,
      cell: (row) => (
        <div>
          <p className="font-mono text-[11px] text-foreground">{row.phone}</p>
          <p className="truncate text-[11px] text-muted-foreground">{row.email}</p>
        </div>
      ),
    },
    {
      id: 'stage',
      header: 'Pipeline Stage',
      sortable: true,
      accessor: (row) => row.stage,
      cell: (row) => {
        const meta = STAGES.find((s) => s.id === row.stage) ?? STAGES[0]
        return (
          <span className={cn('rounded-full px-2.5 py-0.5 text-[11px] font-semibold', meta.badgeClass)}>
            {meta.label}
          </span>
        )
      },
    },
    {
      id: 'owner',
      header: 'Owner',
      sortable: true,
      accessor: (row) =>
        visibleEmployees.find((e) => e.id === row.assignedToId)?.name ?? 'Unassigned',
      cell: (row) => {
        const owner = visibleEmployees.find((e) => e.id === row.assignedToId)
        return (
          <span className="text-xs text-foreground">
            {owner ? `${owner.name} (#${owner.extension})` : 'Unassigned'}
          </span>
        )
      },
    },
    {
      id: 'value',
      header: 'Deal Value',
      sortable: true,
      align: 'right',
      accessor: (row) => row.value,
      cell: (row) => (
        <span className="font-mono font-semibold text-foreground tabular-nums">
          {formatCurrency(row.value, orgCurrency)}
        </span>
      ),
    },
    {
      id: 'activity',
      header: 'Last Activity',
      sortable: true,
      accessor: (row) => row.lastContactedAt,
      cell: (row) => (
        <span className="font-mono text-[11px] text-muted-foreground">
          {formatRelativeTime(row.lastContactedAt)}
        </span>
      ),
    },
  ]

  return (
    <AnimatedPage className="space-y-4">
      {/* Header Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-foreground">
            CRM &amp; Lead Pipeline
          </h1>
          <p className="text-xs text-muted-foreground">
            {filteredLeads.length} leads &middot;{' '}
            {formatCurrency(filteredLeads.reduce((s, l) => s + l.value, 0), orgCurrency)} total pipeline
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <AnimatedTabs
            layoutId="crm-view-mode"
            value={viewMode}
            onChange={setViewMode}
            items={[
              { id: 'table', label: 'Lead Table', icon: <Table2 className="h-3.5 w-3.5" /> },
              { id: 'kanban', label: 'Kanban Board', icon: <Kanban className="h-3.5 w-3.5" /> },
            ]}
          />

          {permissions.canImportLeads && (
            <PremiumButton
              variant="outline"
              size="md"
              leftIcon={<FileSpreadsheet className="h-4 w-4 text-success" />}
              onClick={() => setImportModalOpen(true)}
            >
              Import Excel / CSV
            </PremiumButton>
          )}

          <PremiumButton
            variant="primary"
            size="md"
            leftIcon={<Plus className="h-4 w-4" />}
            onClick={() => setAddModalOpen(true)}
          >
            New Lead
          </PremiumButton>
        </div>
      </div>

      {/* Main Content Area */}
      {viewMode === 'table' ? (
        <PremiumDataTable
          data={filteredLeads}
          columns={columns}
          searchPlaceholder="Search lead name, company, phone, or email..."
          exportFilename="myconnect-crm-leads.csv"
          onRowClick={(lead) => setSelectedLeadForDrawer(lead)}
          filterSlot={
            <div className="flex flex-wrap items-center gap-2">
              <select
                aria-label="Filter by stage"
                value={stageFilter}
                onChange={(e) => setStageFilter(e.target.value as LeadStage | 'all')}
                className="h-9 rounded-xl border bg-surface px-2.5 text-xs text-foreground focus:border-primary focus:outline-none"
              >
                <option value="all">All Stages</option>
                {STAGES.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.label}
                  </option>
                ))}
              </select>

              <select
                aria-label="Filter by priority"
                value={priorityFilter}
                onChange={(e) =>
                  setPriorityFilter(e.target.value as 'all' | 'high' | 'medium' | 'low')
                }
                className="h-9 rounded-xl border bg-surface px-2.5 text-xs text-foreground focus:border-primary focus:outline-none"
              >
                <option value="all">All Priorities</option>
                <option value="high">High Priority</option>
                <option value="medium">Medium Priority</option>
                <option value="low">Low Priority</option>
              </select>
            </div>
          }
          bulkActions={
            permissions.canAssignLeads
              ? (selectedIds, clearSelection) => (
                  <>
                    <select
                      aria-label="Select assignee"
                      value={bulkAssignTarget}
                      onChange={(e) => setBulkAssignTarget(e.target.value)}
                      className="h-8 rounded-lg border bg-surface px-2 text-xs text-foreground"
                    >
                      {visibleEmployees.map((emp) => (
                        <option key={emp.id} value={emp.id}>
                          {emp.name} (Extension {emp.extension})
                        </option>
                      ))}
                    </select>
                    <PremiumButton
                      size="sm"
                      variant="primary"
                      leftIcon={<UserPlus className="h-3.5 w-3.5" />}
                      onClick={() => {
                        assignLeadsBulk(selectedIds, bulkAssignTarget)
                        clearSelection()
                      }}
                    >
                      Assign Selected
                    </PremiumButton>
                    <PremiumButton size="sm" variant="ghost" onClick={clearSelection}>
                      Clear
                    </PremiumButton>
                  </>
                )
              : undefined
          }
          rowActions={() => [
            {
              label: 'Call Now',
              icon: <Phone className="h-3.5 w-3.5 text-success" />,
              onClick: (r) =>
                startOutboundCall({
                  phone: r.phone,
                  customerName: r.name,
                  company: r.company,
                  leadId: r.id,
                }),
            },
            {
              label: 'Inspect Profile',
              icon: <Building2 className="h-3.5 w-3.5 text-primary" />,
              onClick: (r) => setSelectedLeadForDrawer(r),
            },
            {
              label: 'Mark Interested',
              onClick: (r) => updateLeadStage(r.id, 'interested'),
            },
          ]}
          mobileCardRender={(row) => (
            <div className="space-y-2">
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-sm font-semibold text-foreground">{row.name}</p>
                  <p className="text-xs text-muted-foreground">{row.company}</p>
                </div>
                <span className="font-mono text-xs font-bold text-foreground">
                  {formatCurrency(row.value, orgCurrency)}
                </span>
              </div>
              <div className="flex items-center justify-between pt-1">
                <span className="font-mono text-xs text-muted-foreground">{row.phone}</span>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation()
                    startOutboundCall({
                      phone: row.phone,
                      customerName: row.name,
                      company: row.company,
                      leadId: row.id,
                    })
                  }}
                  className="inline-flex h-8 items-center gap-1 rounded-lg bg-success px-3 text-xs font-semibold text-white"
                >
                  <Phone className="h-3.5 w-3.5" /> Call
                </button>
              </div>
            </div>
          )}
        />
      ) : (
        <DndContext sensors={sensors} onDragStart={handleDragStart} onDragEnd={handleDragEnd}>
          <div className="flex gap-3 overflow-x-auto pb-3">
            {STAGES.map((stage) => (
              <KanbanColumn
                key={stage.id}
                stage={stage}
                leads={filteredLeads.filter((l) => l.stage === stage.id)}
                onOpenLead={(l) => setSelectedLeadForDrawer(l)}
                onCallLead={(l) =>
                  startOutboundCall({
                    phone: l.phone,
                    customerName: l.name,
                    company: l.company,
                    leadId: l.id,
                  })
                }
              />
            ))}
          </div>
          <DragOverlay>
            {draggingLead ? (
              <div className="w-[245px] rounded-xl border border-primary bg-surface-elevated p-3 shadow-2xl">
                <p className="text-xs font-semibold text-foreground">{draggingLead.name}</p>
                <p className="text-[11px] text-muted-foreground">{draggingLead.company}</p>
              </div>
            ) : null}
          </DragOverlay>
        </DndContext>
      )}

      {/* Customer Profile Slide-Over Drawer */}
      <SlideDrawer
        open={Boolean(selectedLeadForDrawer)}
        onClose={() => setSelectedLeadForDrawer(null)}
        title={selectedLeadForDrawer?.name ?? ''}
        subtitle={
          selectedLeadForDrawer
            ? `${selectedLeadForDrawer.company} · ${formatCurrency(selectedLeadForDrawer.value, orgCurrency)}`
            : ''
        }
        headerActions={
          selectedLeadForDrawer && (
            <PremiumButton
              variant="success"
              size="sm"
              leftIcon={<Phone className="h-3.5 w-3.5" />}
              onClick={() =>
                startOutboundCall({
                  phone: selectedLeadForDrawer.phone,
                  customerName: selectedLeadForDrawer.name,
                  company: selectedLeadForDrawer.company,
                  leadId: selectedLeadForDrawer.id,
                })
              }
            >
              Call
            </PremiumButton>
          )
        }
      >
        {selectedLeadForDrawer && (
          <div className="space-y-5">
            {/* Stage Quick Switcher */}
            <div>
              <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                Pipeline Stage
              </p>
              <div className="flex flex-wrap gap-1.5">
                {STAGES.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => updateLeadStage(selectedLeadForDrawer.id, s.id)}
                    className={cn(
                      'rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors',
                      selectedLeadForDrawer.stage === s.id
                        ? 'border-primary bg-accent-surface text-accent-foreground'
                        : 'bg-surface text-muted-foreground hover:text-foreground',
                    )}
                  >
                    {s.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Contact Card */}
            <div className="grid grid-cols-1 gap-2.5 rounded-xl border bg-surface-muted/40 p-3.5 text-xs sm:grid-cols-2">
              <div className="flex items-center gap-2">
                <Phone className="h-3.5 w-3.5 text-muted-foreground" />
                <span className="font-mono">{selectedLeadForDrawer.phone}</span>
              </div>
              <div className="flex items-center gap-2">
                <Mail className="h-3.5 w-3.5 text-muted-foreground" />
                <span className="truncate">{selectedLeadForDrawer.email}</span>
              </div>
              <div className="flex items-center gap-2">
                <Building2 className="h-3.5 w-3.5 text-muted-foreground" />
                <span>
                  {visibleBranches.find((b) => b.id === selectedLeadForDrawer.branchId)?.name ??
                    'Branch'}
                </span>
              </div>
              {selectedLeadForDrawer.nextFollowUpAt && (
                <div className="flex items-center gap-2 text-warning-foreground">
                  <CalendarClock className="h-3.5 w-3.5" />
                  <span>{formatDateTime(selectedLeadForDrawer.nextFollowUpAt)}</span>
                </div>
              )}
            </div>

            {/* Add Note */}
            <form
              onSubmit={(e) => {
                e.preventDefault()
                if (!drawerNote.trim()) return
                addLeadNote(selectedLeadForDrawer.id, drawerNote)
                setDrawerNote('')
              }}
              className="space-y-2"
            >
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                Customer Notes
              </label>
              <p className="rounded-xl border bg-surface-muted/35 p-3 text-xs text-foreground">
                {selectedLeadForDrawer.notes || 'No notes recorded yet.'}
              </p>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={drawerNote}
                  onChange={(e) => setDrawerNote(e.target.value)}
                  placeholder="Append a new call or account note..."
                  className="h-9 flex-1 rounded-xl border bg-surface px-3 text-xs text-foreground focus:border-primary focus:outline-none"
                />
                <PremiumButton type="submit" size="sm" variant="secondary">
                  Save
                </PremiumButton>
              </div>
            </form>

            {/* Contact Timeline */}
            <div>
              <p className="mb-3 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                Contact Timeline
              </p>
              {selectedLeadForDrawer.timeline.length === 0 ? (
                <p className="text-xs text-muted-foreground">No interactions logged yet.</p>
              ) : (
                <div className="space-y-3 border-l-2 border-border pl-4">
                  {selectedLeadForDrawer.timeline.map((ev) => (
                    <div key={ev.id} className="relative">
                      <span className="absolute top-1.5 -left-[21px] h-2.5 w-2.5 rounded-full bg-primary ring-4 ring-surface" />
                      <div className="flex items-baseline justify-between gap-2">
                        <p className="text-xs font-semibold text-foreground">{ev.title}</p>
                        <span className="font-mono text-[10px] text-muted-foreground">
                          {formatRelativeTime(ev.timestamp)}
                        </span>
                      </div>
                      <p className="mt-0.5 text-[11px] text-muted-foreground">{ev.description}</p>
                      <p className="mt-0.5 text-[10px] text-muted-foreground/80">
                        by {ev.actorName}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </SlideDrawer>

      {/* Add Lead Dialog */}
      <AnimatedDialog
        open={addModalOpen}
        onOpenChange={setAddModalOpen}
        title="Add New CRM Lead"
        description="Create a qualified lead in your branch pipeline."
      >
        <form
          onSubmit={(e) => {
            e.preventDefault()
            if (!currentUser || !newName.trim() || !newPhone.trim()) return
            addLead({
              name: newName.trim(),
              company: newCompany.trim() || 'Enterprise Prospect',
              phone: newPhone.trim(),
              email: newEmail.trim() || 'contact@enterprise.com',
              branchId: currentUser.branchId,
              assignedToId: currentUser.id,
              stage: 'new',
              source: 'Inbound PBX',
              value: Number(newValue) || 25000,
              priority: newPriority,
              notes: '',
              tags: ['New'],
            })
            setNewName('')
            setNewCompany('')
            setNewPhone('')
            setNewEmail('')
            setAddModalOpen(false)
          }}
          className="space-y-3"
        >
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium">Contact Name *</label>
              <input
                required
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="Alex Morgan"
                className="h-9 w-full rounded-xl border bg-surface px-3 text-xs focus:border-primary focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Company</label>
              <input
                value={newCompany}
                onChange={(e) => setNewCompany(e.target.value)}
                placeholder="Acme Logistics"
                className="h-9 w-full rounded-xl border bg-surface px-3 text-xs focus:border-primary focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Phone *</label>
              <input
                required
                value={newPhone}
                onChange={(e) => setNewPhone(e.target.value)}
                placeholder="+1 (212) 555-0194"
                className="h-9 w-full rounded-xl border bg-surface px-3 font-mono text-xs focus:border-primary focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Email</label>
              <input
                type="email"
                value={newEmail}
                onChange={(e) => setNewEmail(e.target.value)}
                placeholder="alex@acmelogistics.com"
                className="h-9 w-full rounded-xl border bg-surface px-3 text-xs focus:border-primary focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Estimated Deal Value ($)</label>
              <input
                type="number"
                value={newValue}
                onChange={(e) => setNewValue(e.target.value)}
                className="h-9 w-full rounded-xl border bg-surface px-3 font-mono text-xs focus:border-primary focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Priority</label>
              <select
                value={newPriority}
                onChange={(e) => setNewPriority(e.target.value as 'high' | 'medium' | 'low')}
                className="h-9 w-full rounded-xl border bg-surface px-3 text-xs focus:border-primary focus:outline-none"
              >
                <option value="high">High</option>
                <option value="medium">Medium</option>
                <option value="low">Low</option>
              </select>
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <PremiumButton variant="outline" onClick={() => setAddModalOpen(false)}>
              Cancel
            </PremiumButton>
            <PremiumButton type="submit" variant="primary">
              Create Lead
            </PremiumButton>
          </div>
        </form>
      </AnimatedDialog>

      {/* Excel & CSV Import Dialog */}
      <AnimatedDialog
        open={importModalOpen}
        onOpenChange={setImportModalOpen}
        title="Excel & CSV Lead Import"
        description="Upload .xlsx, .xls, or .csv files with Name, Company, Phone, Email, and Value columns."
      >
        <div className="space-y-4">
          <label className="flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-border bg-surface-muted/40 p-6 text-center transition-colors hover:border-primary/50">
            <FileSpreadsheet className="h-8 w-8 text-success" />
            <span className="mt-2 text-xs font-semibold text-foreground">
              {importFileName ? importFileName : 'Select Excel or CSV spreadsheet'}
            </span>
            <span className="mt-1 text-[11px] text-muted-foreground">
              Supports .xlsx, .xls, .csv up to 100 rows per batch preview
            </span>
            <input
              type="file"
              accept=".xlsx,.xls,.csv"
              onChange={handleFileUpload}
              className="hidden"
            />
          </label>

          {parsedImportRows.length > 0 && (
            <div className="space-y-2">
              <p className="text-xs font-semibold text-foreground">
                Ready to import {parsedImportRows.length} lead(s)
              </p>
              <div className="max-h-40 divide-y overflow-y-auto rounded-xl border bg-surface">
                {parsedImportRows.slice(0, 6).map((r, idx) => (
                  <div key={idx} className="flex items-center justify-between px-3 py-2 text-xs">
                    <span>
                      {r.name} &middot;{' '}
                      <span className="text-muted-foreground">{r.company}</span>
                    </span>
                    <span className="font-mono text-[11px] text-muted-foreground">{r.phone}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <button
              type="button"
              onClick={() => {
                if (!currentUser) return
                setParsedImportRows([
                  {
                    name: 'Nora Sterling',
                    company: 'Aether Freight',
                    phone: '+1 (212) 555-0166',
                    email: 'nora@aetherfreight.com',
                    branchId: currentUser.branchId,
                    assignedToId: currentUser.id,
                    stage: 'new',
                    source: 'CSV Import',
                    value: 41000,
                    priority: 'high',
                    notes: 'Sample batch lead',
                    tags: ['Sample CSV'],
                  },
                  {
                    name: 'Ethan Brooks',
                    company: 'Vanguard MedTech',
                    phone: '+1 (212) 555-0177',
                    email: 'ethan@vanguardmed.io',
                    branchId: currentUser.branchId,
                    assignedToId: currentUser.id,
                    stage: 'new',
                    source: 'CSV Import',
                    value: 33500,
                    priority: 'medium',
                    notes: 'Sample batch lead',
                    tags: ['Sample CSV'],
                  },
                ])
                setImportFileName('sample-q4-leads.csv')
              }}
              className="text-xs font-medium text-primary hover:underline"
            >
              Load sample CSV preview
            </button>

            <div className="flex gap-2">
              <PremiumButton variant="outline" onClick={() => setImportModalOpen(false)}>
                Close
              </PremiumButton>
              <PremiumButton
                variant="primary"
                disabled={parsedImportRows.length === 0}
                onClick={async () => {
                  if (isBackendConfigured && backendImportPreview) {
                    const job = await leadService.confirmImport({
                      storage_key: backendImportPreview.storage_key,
                      filename: backendImportPreview.filename,
                      branch_id: backendImportPreview.branch_id,
                    })
                    await refreshWorkspaceData()
                    toast.success(`Imported ${job.created_rows} lead(s) into MySQL`)
                    setBackendImportPreview(null)
                  } else {
                    importLeadsBulk(parsedImportRows)
                  }
                  setParsedImportRows([])
                  setImportFileName(null)
                  setImportModalOpen(false)
                }}
              >
                Import {backendImportPreview?.total_rows ?? (parsedImportRows.length || '')} Leads
              </PremiumButton>
            </div>
          </div>
        </div>
      </AnimatedDialog>
    </AnimatedPage>
  )
}
