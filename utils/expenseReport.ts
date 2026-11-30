import { normalizeEntityKey, cleanEntityName } from './entities.ts'
import { monthStart } from './monthRange.ts'

/** The budget filter's value for expenses that have no budget. */
export const NO_BUDGET = 'none'

export type TagMatch = 'any' | 'all'

export interface ReportFilters {
  /** Budget ids, and `NO_BUDGET`. */
  budgets: string[]
  /** Payee keys, from `normalizeEntityKey`. */
  payees: string[]
  /** Tag names. */
  tags: string[]
  tagMatch: TagMatch
}

export interface ReportExpense {
  id: string
  date?: string | null
  amount?: number | string | null
  budget_id?: string | null
  entity?: string | null
  tags?: string[] | null
}

export interface DateRange {
  from: string
  to: string
}

/** The first and last day of a month, as YYYY-MM-DD. */
export function monthDateRange(year: number, month: number): DateRange {
  const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate()
  const start = monthStart(year, month)
  return { from: start, to: `${start.slice(0, 8)}${String(lastDay).padStart(2, '0')}` }
}

/** True for a real calendar date written as YYYY-MM-DD. */
export function isDateKey(value: unknown): value is string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const date = new Date(`${value}T00:00:00Z`)
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value
}

/** What is wrong with a date range, or null when it can be used. */
export function dateRangeError({ from, to }: DateRange): string | null {
  if (!isDateKey(from) || !isDateKey(to)) return 'Choose a start date and an end date.'
  if (from > to) return 'The start date must be on or before the end date.'
  return null
}

const dateKey = (row: ReportExpense) => String(row.date ?? '').slice(0, 10)

/**
 * The expenses that match. Several choices in one filter widen it (either budget),
 * and each filter narrows the others (those budgets and those payees). A filter
 * with nothing chosen lets everything through. The date range is checked too, so
 * an expense moved out of it by an edit leaves the report at once.
 */
export function filterReportExpenses<T extends ReportExpense>(rows: T[], range: DateRange, filters: ReportFilters): T[] {
  const budgets = new Set(filters.budgets)
  const payees = new Set(filters.payees)

  return rows.filter((row) => {
    const date = dateKey(row)
    if (date < range.from || date > range.to) return false
    if (budgets.size && !budgets.has(row.budget_id ?? NO_BUDGET)) return false
    if (payees.size && !payees.has(normalizeEntityKey(row.entity))) return false
    if (!filters.tags.length) return true

    const tags = new Set(row.tags ?? [])
    return filters.tagMatch === 'all'
      ? filters.tags.every(tag => tags.has(tag))
      : filters.tags.some(tag => tags.has(tag))
  })
}

/** Added in cents, so that many amounts do not drift. */
export function totalAmount(rows: ReportExpense[]) {
  return rows.reduce((sum, row) => sum + Math.round((Number(row.amount) || 0) * 100), 0) / 100
}

/** The rows by day, newest day first. */
export function groupByDate<T extends ReportExpense>(rows: T[]) {
  const days = new Map<string, T[]>()
  for (const row of [...rows].sort((a, b) => dateKey(b).localeCompare(dateKey(a)))) {
    const key = dateKey(row)
    const day = days.get(key)
    if (day) day.push(row)
    else days.set(key, [row])
  }
  return [...days].map(([date, dayRows]) => ({ date, rows: dayRows, total: totalAmount(dayRows) }))
}

/**
 * What the filters offer: the budgets, payees and tags of the loaded expenses.
 * What is already chosen stays listed, even when the new dates have none of it,
 * so that it can be taken off. Payees spelled alike are one choice, shown with
 * its most used spelling.
 */
export function reportChoices(
  rows: ReportExpense[],
  chosen: Pick<ReportFilters, 'budgets' | 'payees' | 'tags'>,
) {
  const budgets = new Set<string>(chosen.budgets)
  const tags = new Set<string>(chosen.tags)
  const spellings = new Map<string, Map<string, number>>(chosen.payees.map(key => [key, new Map()]))

  for (const row of rows) {
    budgets.add(row.budget_id ?? NO_BUDGET)
    for (const tag of row.tags ?? []) tags.add(tag)

    const key = normalizeEntityKey(row.entity)
    if (!key) continue
    const uses = spellings.get(key) ?? new Map<string, number>()
    const name = cleanEntityName(row.entity)
    uses.set(name, (uses.get(name) ?? 0) + 1)
    spellings.set(key, uses)
  }

  const payees = [...spellings].map(([key, uses]) => ({
    key,
    name: [...uses].sort(([nameA, a], [nameB, b]) => b - a || nameA.localeCompare(nameB))[0]?.[0] ?? key,
  }))

  return {
    budgets: [...budgets],
    payees: payees.sort((a, b) => a.name.localeCompare(b.name)),
    tags: [...tags].sort(),
  }
}
