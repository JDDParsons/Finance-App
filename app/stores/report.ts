import { defineStore } from 'pinia'

export interface ReportBudget {
  id: string
  name: string
  color: string | null
  icon: string | null
}

export interface ExpenseReport {
  expenses: any[]
  budgets: ReportBudget[]
  /** The months of the range each budget exists in. */
  periods: Array<{ budget_id: string; date: string }>
  profiles: Array<{ id: string; first_name: string | null; avatar_link: string | null }>
}

/**
 * What the custom report has loaded. Its expenses can come from any month, so the
 * finance store looks here too when an expense is not in the selected month, and
 * keeps these rows in step with edits and deletes.
 */
export const useReportStore = defineStore('report', () => {
  const expenses = ref<any[]>([])
  const budgets = ref<ReportBudget[]>([])
  const periods = ref<ExpenseReport['periods']>([])
  const profiles = ref(new Map<string, { firstName: string | null; avatarLink: string | null }>())

  function hydrate(report: ExpenseReport) {
    expenses.value = report.expenses
    budgets.value = report.budgets
    periods.value = report.periods
    profiles.value = new Map(report.profiles.map(profile => [
      profile.id,
      { firstName: profile.first_name, avatarLink: profile.avatar_link },
    ]))
  }

  function replaceExpense(id: string, row: any) {
    expenses.value = expenses.value.map(expense => expense.id === id ? row : expense)
  }

  function removeExpense(id: string) {
    expenses.value = expenses.value.filter(expense => expense.id !== id)
  }

  /** The budgets of a date's month, or null when the report did not load that month. */
  function budgetsForMonth(date: string) {
    const month = date.slice(0, 7)
    const ids = new Set(periods.value.filter(period => period.date.slice(0, 7) === month).map(period => period.budget_id))
    return ids.size ? budgets.value.filter(budget => ids.has(budget.id)) : null
  }

  function clear() {
    expenses.value = []
    budgets.value = []
    periods.value = []
    profiles.value = new Map()
  }

  return { expenses, budgets, periods, profiles, hydrate, replaceExpense, removeExpense, budgetsForMonth, clear }
})
