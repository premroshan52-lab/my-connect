import { apiClient, unwrapData, type ApiEnvelope } from './api'

export interface CustomerRecord {
  id: string
  branchId: string
  assignedUserId?: string | null
  name: string
  phone: string
  email?: string | null
  company?: string | null
  source: string
  status: string
  consentStatus: string
  doNotCall: boolean
  lastContactedAt?: string | null
}

export const customerService = {
  async list(search?: string): Promise<CustomerRecord[]> {
    const { data } = await apiClient.get<ApiEnvelope<{ items: CustomerRecord[] }>>('/customers', {
      params: search ? { search } : undefined,
    })
    return unwrapData(data).items
  },

  async timeline(customerId: string) {
    const { data } = await apiClient.get<ApiEnvelope<{ customer: CustomerRecord; timeline: unknown[] }>>(
      `/customers/${customerId}/timeline`,
    )
    return unwrapData(data)
  },

  async addNote(customerId: string, note: string) {
    const { data } = await apiClient.post<ApiEnvelope<unknown>>(`/customers/${customerId}/notes`, {
      note,
    })
    return unwrapData(data)
  },
}
