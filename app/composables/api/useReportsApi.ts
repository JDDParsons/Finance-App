import { apiFetch } from '~/composables/useApiToken'
import type { ExpenseReport } from '~/stores/report'

export function useReportsApi() {
  function getExpenseReport(from: string, to: string) {
    return apiFetch<ExpenseReport>(`/api/reports/expenses?${new URLSearchParams({ from, to })}`)
  }

  return { getExpenseReport }
}
