import { apiClient, unwrapData, type ApiEnvelope } from './api'
import type { Employee, UserRole } from '@/types/erp'

export const employeeService = {
  async list(branchId?: string): Promise<Employee[]> {
    const params = branchId && branchId !== 'all' ? { branch_id: branchId } : undefined
    const { data } = await apiClient.get<ApiEnvelope<{ items: Employee[] }>>('/employees', { params })
    return unwrapData(data).items
  },

  async create(payload: {
    name: string
    email: string
    phone?: string
    password: string
    role: UserRole
    branch_id: number
    team_id?: number
    extension_number?: string
  }): Promise<Employee> {
    const { data } = await apiClient.post<ApiEnvelope<Employee>>('/employees', payload)
    return unwrapData(data)
  },

  async toggleStatus(employeeId: string): Promise<Employee> {
    const { data } = await apiClient.post<ApiEnvelope<Employee>>(`/employees/${employeeId}/toggle-status`)
    return unwrapData(data)
  },
}
