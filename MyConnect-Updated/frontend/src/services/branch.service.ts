import { apiClient, unwrapData, type ApiEnvelope } from './api'
import type { Branch } from '@/types/erp'

export const branchService = {
  async list(): Promise<Branch[]> {
    const { data } = await apiClient.get<ApiEnvelope<Branch[]>>('/branches')
    return unwrapData(data)
  },

  async create(payload: {
    name: string
    code: string
    location?: string
    address?: string
    email?: string
    phone?: string
  }): Promise<Branch> {
    const { data } = await apiClient.post<ApiEnvelope<Branch>>('/branches', payload)
    return unwrapData(data)
  },

  async toggleStatus(branchId: string): Promise<Branch> {
    const { data } = await apiClient.post<ApiEnvelope<Branch>>(`/branches/${branchId}/toggle-status`)
    return unwrapData(data)
  },
}
