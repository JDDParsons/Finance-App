// The months the Savings page shows: completed ones only, whichever month is open
// elsewhere. The current month is still in progress, so its savings are not final.

import type { MonthlySavingsTotal } from './savingsTotals'
import { MONTH_NAMES } from './wishlistFigures.ts'

export interface CompletedMonth extends MonthlySavingsTotal {
  label: string
  savings: number
  hasData: boolean
}

/** The `count` months before today's, oldest first. */
export function buildCompletedMonths(totals: MonthlySavingsTotal[], today: Date, count: number): CompletedMonth[] {
  const byKey = new Map(totals.map(total => [`${total.year}-${total.month}`, total]))

  return Array.from({ length: count }, (_, index) => {
    const date = new Date(Date.UTC(today.getFullYear(), today.getMonth() - (count - index), 1))
    const year = date.getUTCFullYear()
    const month = date.getUTCMonth() + 1
    const total = byKey.get(`${year}-${month}`)
    const income = Number(total?.income) || 0
    const expenses = Number(total?.expenses) || 0
    return {
      year,
      month,
      label: `${MONTH_NAMES[month - 1]} ${year}`,
      income,
      expenses,
      savings: income - expenses,
      hasData: income > 0 || expenses > 0,
    }
  })
}
