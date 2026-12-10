import React, { useMemo, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import * as Checkbox from '@radix-ui/react-checkbox'
import * as DropdownMenu from '@radix-ui/react-dropdown-menu'
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Check,
  ChevronLeft,
  ChevronRight,
  Columns3,
  Download,
  MoreHorizontal,
  Search,
} from 'lucide-react'
import { cn, downloadCsv } from '@/lib/utils'
import { springTransition } from '@/lib/motion'
import { EmptyState } from '@/components/aura/EmptyState'
import { SkeletonLoader } from '@/components/aura/SkeletonLoader'

export interface DataTableColumn<T> {
  id: string
  header: string
  accessor: (row: T) => string | number
  cell: (row: T) => React.ReactNode
  sortable?: boolean
  defaultVisible?: boolean
  align?: 'left' | 'right'
  exportValue?: (row: T) => string | number
}

export interface RowContextAction<T> {
  label: string
  icon?: React.ReactNode
  onClick: (row: T) => void
  tone?: 'default' | 'danger'
}

interface PremiumDataTableProps<T extends { id: string }> {
  data: T[]
  columns: DataTableColumn<T>[]
  searchPlaceholder?: string
  searchFilter?: (row: T, query: string) => boolean
  filterSlot?: React.ReactNode
  bulkActions?: (selectedIds: string[], clearSelection: () => void) => React.ReactNode
  rowActions?: (row: T) => RowContextAction<T>[]
  onRowClick?: (row: T) => void
  exportFilename?: string
  pageSize?: number
  loading?: boolean
  emptyTitle?: string
  emptyDescription?: string
  emptyAction?: React.ReactNode
  mobileCardRender?: (row: T) => React.ReactNode
}

export function PremiumDataTable<T extends { id: string }>({
  data,
  columns,
  searchPlaceholder = 'Search records...',
  searchFilter,
  filterSlot,
  bulkActions,
  rowActions,
  onRowClick,
  exportFilename = 'myconnect-export.csv',
  pageSize = 8,
  loading = false,
  emptyTitle = 'No matching records',
  emptyDescription = 'Adjust your filters or add a new record to populate this view.',
  emptyAction,
  mobileCardRender,
}: PremiumDataTableProps<T>) {
  const [search, setSearch] = useState('')
  const [sortCol, setSortCol] = useState<string | null>(null)
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc')
  const [page, setPage] = useState(1)
  const [selectedIds, setSelectedIds] = useState<string[]>([])
  const [visibleCols, setVisibleCols] = useState<Record<string, boolean>>(() =>
    Object.fromEntries(columns.map((c) => [c.id, c.defaultVisible !== false])),
  )

  const activeColumns = useMemo(
    () => columns.filter((c) => visibleCols[c.id] !== false),
    [columns, visibleCols],
  )

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    if (!q) return data
    return data.filter((row) => {
      if (searchFilter) return searchFilter(row, q)
      return columns.some((c) => String(c.accessor(row)).toLowerCase().includes(q))
    })
  }, [data, search, searchFilter, columns])

  const sorted = useMemo(() => {
    if (!sortCol) return filtered
    const col = columns.find((c) => c.id === sortCol)
    if (!col) return filtered
    return [...filtered].sort((a, b) => {
      const av = col.accessor(a)
      const bv = col.accessor(b)
      if (typeof av === 'number' && typeof bv === 'number') {
        return sortDir === 'asc' ? av - bv : bv - av
      }
      return sortDir === 'asc'
        ? String(av).localeCompare(String(bv))
        : String(bv).localeCompare(String(av))
    })
  }, [filtered, sortCol, sortDir, columns])

  const totalPages = Math.max(1, Math.ceil(sorted.length / pageSize))
  const safePage = Math.min(page, totalPages)
  const paged = useMemo(() => {
    const start = (safePage - 1) * pageSize
    return sorted.slice(start, start + pageSize)
  }, [sorted, safePage, pageSize])

  const allOnPageSelected =
    paged.length > 0 && paged.every((row) => selectedIds.includes(row.id))

  const toggleAllOnPage = () => {
    if (allOnPageSelected) {
      setSelectedIds((prev) => prev.filter((id) => !paged.some((r) => r.id === id)))
    } else {
      const pageIds = paged.map((r) => r.id)
      setSelectedIds((prev) => Array.from(new Set([...prev, ...pageIds])))
    }
  }

  const toggleRow = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    )
  }

  const toggleSort = (colId: string) => {
    if (sortCol === colId) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'))
    } else {
      setSortCol(colId)
      setSortDir('asc')
    }
  }

  const handleExport = () => {
    const rows = sorted.map((row) =>
      Object.fromEntries(
        activeColumns.map((c) => [c.header, c.exportValue ? c.exportValue(row) : c.accessor(row)]),
      ),
    )
    downloadCsv(exportFilename, rows)
  }

  if (loading) {
    return <SkeletonLoader variant="table" rows={6} />
  }

  return (
    <div className="space-y-3">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-2xl border bg-surface p-3 shadow-[var(--shadow-subtle)]">
        <div className="flex min-w-[220px] flex-1 flex-wrap items-center gap-2">
          <div className="relative flex-1 sm:max-w-xs">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value)
                setPage(1)
              }}
              placeholder={searchPlaceholder}
              className="h-9 w-full rounded-xl border bg-surface-muted/50 pr-3 pl-8.5 text-xs text-foreground placeholder:text-muted-foreground focus:border-primary focus:bg-surface focus:ring-2 focus:ring-ring/20 focus:outline-none"
            />
          </div>
          {filterSlot}
        </div>

        <div className="flex items-center gap-2">
          {/* Column visibility menu */}
          <DropdownMenu.Root>
            <DropdownMenu.Trigger asChild>
              <button
                type="button"
                className="inline-flex h-9 items-center gap-1.5 rounded-xl border bg-surface px-3 text-xs font-medium text-muted-foreground transition-colors hover:bg-surface-muted hover:text-foreground"
              >
                <Columns3 className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Columns</span>
              </button>
            </DropdownMenu.Trigger>
            <DropdownMenu.Portal>
              <DropdownMenu.Content
                align="end"
                sideOffset={6}
                className="z-50 min-w-[180px] rounded-xl border bg-surface-elevated p-1.5 shadow-xl"
              >
                {columns.map((col) => (
                  <DropdownMenu.CheckboxItem
                    key={col.id}
                    checked={visibleCols[col.id] !== false}
                    onCheckedChange={(checked) =>
                      setVisibleCols((prev) => ({ ...prev, [col.id]: Boolean(checked) }))
                    }
                    className="flex cursor-pointer items-center justify-between rounded-lg px-2.5 py-1.5 text-xs text-foreground outline-none hover:bg-surface-muted"
                  >
                    <span>{col.header}</span>
                    {visibleCols[col.id] !== false && <Check className="h-3.5 w-3.5 text-primary" />}
                  </DropdownMenu.CheckboxItem>
                ))}
              </DropdownMenu.Content>
            </DropdownMenu.Portal>
          </DropdownMenu.Root>

          <button
            type="button"
            onClick={handleExport}
            className="inline-flex h-9 items-center gap-1.5 rounded-xl border bg-surface px-3 text-xs font-medium text-muted-foreground transition-colors hover:bg-surface-muted hover:text-foreground"
          >
            <Download className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Export CSV</span>
          </button>
        </div>
      </div>

      {/* Animated Bulk Selection Bar */}
      <AnimatePresence>
        {selectedIds.length > 0 && bulkActions && (
          <motion.div
            initial={{ opacity: 0, y: -8, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -6, scale: 0.98 }}
            transition={springTransition}
            className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-primary/35 bg-accent-surface px-4 py-2.5 text-xs"
          >
            <span className="font-semibold text-accent-foreground tabular-nums">
              {selectedIds.length} record{selectedIds.length > 1 ? 's' : ''} selected
            </span>
            <div className="flex flex-wrap items-center gap-2">
              {bulkActions(selectedIds, () => setSelectedIds([]))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {paged.length === 0 ? (
        <EmptyState
          variant="leads"
          title={emptyTitle}
          description={emptyDescription}
          action={emptyAction}
        />
      ) : (
        <>
          {/* Mobile Card View */}
          {mobileCardRender && (
            <div className="space-y-2.5 md:hidden">
              {paged.map((row) => (
                <div
                  key={row.id}
                  onClick={() => onRowClick?.(row)}
                  className="rounded-2xl border bg-surface p-3.5 shadow-[var(--shadow-subtle)]"
                >
                  {mobileCardRender(row)}
                </div>
              ))}
            </div>
          )}

          {/* Desktop / Tablet Sticky-Header Table */}
          <div
            className={cn(
              'overflow-hidden rounded-2xl border bg-surface shadow-[var(--shadow-subtle)]',
              mobileCardRender && 'hidden md:block',
            )}
          >
            <div className="max-h-[540px] overflow-x-auto overflow-y-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead className="sticky top-0 z-10 border-b bg-surface-muted/90 backdrop-blur-sm">
                  <tr>
                    {bulkActions && (
                      <th className="w-10 px-3.5 py-2.5">
                        <Checkbox.Root
                          checked={allOnPageSelected}
                          onCheckedChange={toggleAllOnPage}
                          aria-label="Select all rows on page"
                          className="flex h-4 w-4 items-center justify-center rounded border border-border bg-surface data-[state=checked]:border-primary data-[state=checked]:bg-primary data-[state=checked]:text-primary-foreground"
                        >
                          <Checkbox.Indicator>
                            <Check className="h-3 w-3" />
                          </Checkbox.Indicator>
                        </Checkbox.Root>
                      </th>
                    )}
                    {activeColumns.map((col) => (
                      <th
                        key={col.id}
                        className={cn(
                          'px-3.5 py-2.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground select-none',
                          col.align === 'right' && 'text-right',
                        )}
                      >
                        {col.sortable ? (
                          <button
                            type="button"
                            onClick={() => toggleSort(col.id)}
                            className="inline-flex items-center gap-1 hover:text-foreground"
                          >
                            <span>{col.header}</span>
                            {sortCol === col.id ? (
                              sortDir === 'asc' ? (
                                <ArrowUp className="h-3 w-3 text-primary" />
                              ) : (
                                <ArrowDown className="h-3 w-3 text-primary" />
                              )
                            ) : (
                              <ArrowUpDown className="h-3 w-3 opacity-45" />
                            )}
                          </button>
                        ) : (
                          col.header
                        )}
                      </th>
                    ))}
                    {rowActions && <th className="w-12 px-3 py-2.5 text-right">Actions</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/70">
                  {paged.map((row) => {
                    const isSelected = selectedIds.includes(row.id)
                    const actions = rowActions?.(row) ?? []
                    return (
                      <tr
                        key={row.id}
                        onClick={() => onRowClick?.(row)}
                        className={cn(
                          'transition-colors duration-150',
                          onRowClick && 'cursor-pointer',
                          isSelected
                            ? 'bg-accent-surface/35'
                            : 'hover:bg-surface-muted/45',
                        )}
                      >
                        {bulkActions && (
                          <td
                            className="px-3.5 py-[var(--density-pad-row)]"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <Checkbox.Root
                              checked={isSelected}
                              onCheckedChange={() => toggleRow(row.id)}
                              aria-label="Select row"
                              className="flex h-4 w-4 items-center justify-center rounded border border-border bg-surface data-[state=checked]:border-primary data-[state=checked]:bg-primary data-[state=checked]:text-primary-foreground"
                            >
                              <Checkbox.Indicator>
                                <Check className="h-3 w-3" />
                              </Checkbox.Indicator>
                            </Checkbox.Root>
                          </td>
                        )}
                        {activeColumns.map((col) => (
                          <td
                            key={col.id}
                            className={cn(
                              'px-3.5 py-[var(--density-pad-row)] text-foreground',
                              col.align === 'right' && 'text-right',
                            )}
                          >
                            {col.cell(row)}
                          </td>
                        ))}
                        {rowActions && (
                          <td
                            className="px-3 py-[var(--density-pad-row)] text-right"
                            onClick={(e) => e.stopPropagation()}
                          >
                            {actions.length > 0 && (
                              <DropdownMenu.Root>
                                <DropdownMenu.Trigger asChild>
                                  <button
                                    type="button"
                                    aria-label="Row actions"
                                    className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-surface-muted hover:text-foreground"
                                  >
                                    <MoreHorizontal className="h-4 w-4" />
                                  </button>
                                </DropdownMenu.Trigger>
                                <DropdownMenu.Portal>
                                  <DropdownMenu.Content
                                    align="end"
                                    sideOffset={4}
                                    className="z-50 min-w-[168px] rounded-xl border bg-surface-elevated p-1.5 shadow-xl"
                                  >
                                    {actions.map((act, idx) => (
                                      <DropdownMenu.Item
                                        key={idx}
                                        onClick={() => act.onClick(row)}
                                        className={cn(
                                          'flex cursor-pointer items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs outline-none transition-colors',
                                          act.tone === 'danger'
                                            ? 'text-danger hover:bg-danger-surface'
                                            : 'text-foreground hover:bg-surface-muted',
                                        )}
                                      >
                                        {act.icon}
                                        <span>{act.label}</span>
                                      </DropdownMenu.Item>
                                    ))}
                                  </DropdownMenu.Content>
                                </DropdownMenu.Portal>
                              </DropdownMenu.Root>
                            )}
                          </td>
                        )}
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>

            {/* Pagination Footer */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-t bg-surface-muted/35 px-4 py-2.5 text-xs text-muted-foreground">
              <span className="tabular-nums">
                Showing {(safePage - 1) * pageSize + 1}–{Math.min(safePage * pageSize, sorted.length)} of{' '}
                {sorted.length} records
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={safePage <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="inline-flex h-7 w-7 items-center justify-center rounded-lg border bg-surface text-foreground disabled:opacity-40"
                  aria-label="Previous page"
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                </button>
                <span className="px-2 font-mono text-[11px] tabular-nums">
                  {safePage} / {totalPages}
                </span>
                <button
                  type="button"
                  disabled={safePage >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  className="inline-flex h-7 w-7 items-center justify-center rounded-lg border bg-surface text-foreground disabled:opacity-40"
                  aria-label="Next page"
                >
                  <ChevronRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  )
}
