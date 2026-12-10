import { apiClient, unwrapData, type ApiEnvelope } from './api'
import type { Lead, LeadStage } from '@/types/erp'

export interface ImportPreviewResult {
  storage_key: string
  filename: string
  branch_id: number
  headers: string[]
  total_rows: number
  sample_invalid_count: number
  sample_duplicate_count: number
  preview_rows: Array<{
    row_number: number
    raw: Record<string, unknown>
    normalized_phone: string
    valid: boolean
    duplicate: boolean
  }>
}

export const leadService = {
  async list(branchId?: string): Promise<Lead[]> {
    const params = branchId && branchId !== 'all' ? { branch_id: branchId } : undefined
    const { data } = await apiClient.get<ApiEnvelope<{ items: Lead[] }>>('/leads', { params })
    return unwrapData(data).items
  },

  async create(payload: {
    name: string
    phone: string
    email?: string
    company?: string
    priority?: string
    estimated_value?: number
    branch_id?: number
    assigned_user_id?: number
  }): Promise<Lead> {
    const { data } = await apiClient.post<ApiEnvelope<Lead>>('/leads', payload)
    return unwrapData(data)
  },

  async updateStatus(leadId: string, status: LeadStage): Promise<Lead> {
    const { data } = await apiClient.patch<ApiEnvelope<Lead>>(`/leads/${leadId}/status`, { status })
    return unwrapData(data)
  },

  async bulkAssign(leadIds: string[], employeeId: string): Promise<{ updated_count: number }> {
    const { data } = await apiClient.post<ApiEnvelope<{ updated_count: number }>>(
      '/leads/bulk-assign',
      {
        lead_ids: leadIds.map(Number),
        assigned_user_id: Number(employeeId),
      },
    )
    return unwrapData(data)
  },

  async previewImport(file: File, branchId?: string): Promise<ImportPreviewResult> {
    const form = new FormData()
    form.append('file', file)
    if (branchId) form.append('branch_id', branchId)
    const { data } = await apiClient.post<ApiEnvelope<ImportPreviewResult>>(
      '/leads/import/preview',
      form,
      { headers: { 'Content-Type': 'multipart/form-data' } },
    )
    return unwrapData(data)
  },

  async confirmImport(payload: {
    storage_key: string
    filename: string
    branch_id: number
    column_mapping?: Record<string, string>
  }) {
    const { data } = await apiClient.post<ApiEnvelope<{ id: number; status: string; created_rows: number }>>(
      '/leads/import/confirm',
      { ...payload, sync: true },
    )
    return unwrapData(data)
  },
}
