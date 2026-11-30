export interface DayRow {
  date?: string | null
  amount?: number | string | null
}

export interface DayGroup<T> {
  rows: T[]
  total: number
}

/** One day's expenses, income and transfers. `dateKey` is YYYY-MM-DD. */
export function transactionsOnDate<E extends DayRow, I extends DayRow, T extends DayRow>(
  dateKey: string,
  rows: { expenses: E[], income: I[], transfers: T[] },
) {
  function onDate<R extends DayRow>(list: R[]): DayGroup<R> {
    const matches = list.filter(row => String(row.date ?? '').slice(0, 10) === dateKey)
    return { rows: matches, total: matches.reduce((sum, row) => sum + (Number(row.amount) || 0), 0) }
  }

  const expenses = onDate(rows.expenses)
  const income = onDate(rows.income)
  const transfers = onDate(rows.transfers)

  return {
    expenses,
    income,
    transfers,
    isEmpty: !expenses.rows.length && !income.rows.length && !transfers.rows.length,
  }
}
