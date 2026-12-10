import { apiClient, unwrapData, type ApiEnvelope } from './api'
import type { Team } from '@/types/erp'

export const teamService = {
  async list(branchId?: string): Promise<Team[]> {
    const params = branchId && branchId !== 'all' ? { branch_id: branchId } : undefined
    const { data } = await apiClient.get<ApiEnvelope<Team[]>>('/teams', { params })
    return unwrapData(data)
  },

  async create(payload: {
    branch_id: number
    leader_id?: number
    name: string
    description?: string
    target?: number
  }): Promise<Team> {
    const { data } = await apiClient.post<ApiEnvelope<Team>>('/teams', payload)
    return unwrapData(data)
  },
}
