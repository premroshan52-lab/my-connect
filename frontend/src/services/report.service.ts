import { apiClient, unwrapData, type ApiEnvelope } from './api'

export const reportService = {
  async exportReport(
    reportType: 'calls' | 'employees' | 'branches' | 'teams' | 'conversions' | 'follow_ups',
    format: 'xlsx' | 'csv' | 'pdf',
  ) {
    const { data } = await apiClient.post<
      ApiEnvelope<{ export: unknown; download_url: string | null }>
    >('/reports/export', {
      report_type: reportType,
      format,
      sync: true,
    })
    return unwrapData(data)
  },
}
