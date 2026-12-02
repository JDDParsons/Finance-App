// What a wishlist item costs next to the savings the household already has.
//
// Savings are income minus expenses of a month. Only completed months count: the
// current, unfinished month is left out. "Last month" is the calendar month before
// today's, and "the last 3 months" are the three before today's. A month with no
// income and no expenses recorded is left out of the 3-month figures, so it does not
// pull them down when tracking started recently.

import type { MonthlySavingsTotal } from './savingsTotals'

export const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

/** At or above this many months of savings, the cost is also put as a pace. */
export const LARGE_ITEM_MONTHS = 3

export interface WishlistFigures {
  /** Savings of the month before today's, or null when that month has no data. */
  lastMonthSavings: number | null
  lastMonthLabel: string
  /** Combined savings of the months with data among the 3 before today's. */
  last3Savings: number | null
  /** How many of those 3 months have data (0 to 3). */
  last3Months: number
  last3Label: string
  /** Typical savings per month over those months, or null with no data. */
  averageSavings: number | null
}

export interface ItemFigures {
  /** Percent of last month's savings, rounded, or null when it has no meaning. */
  pctOfLastMonth: number | null
  pctOfLast3: number | null
  /** How many months of typical savings the cost represents, to one decimal. */
  monthsOfSavings: number | null
  /** Plain wording for a figure that has no number: why not. */
  lastMonthNote: string | null
  last3Note: string | null
  paceNote: string | null
  /** What the figures are based on. */
  basis: string
}

function offsetMonth(year: number, month: number, offset: number) {
  const date = new Date(Date.UTC(year, month - 1 + offset, 1))
  return { year: date.getUTCFullYear(), month: date.getUTCMonth() + 1 }
}

function monthKey(year: number, month: number) {
  return year * 12 + (month - 1)
}

function savingsOf(total: MonthlySavingsTotal) {
  return (Number(total.income) || 0) - (Number(total.expenses) || 0)
}

function hasData(total: MonthlySavingsTotal) {
  return (Number(total.income) || 0) > 0 || (Number(total.expenses) || 0) > 0
}

/** The month names of a run of months, such as "Sep to Nov", or "Nov" for one. */
function rangeLabel(months: Array<{ year: number; month: number }>) {
  if (!months.length) return ''
  const sorted = [...months].sort((a, b) => monthKey(a.year, a.month) - monthKey(b.year, b.month))
  const first = MONTH_NAMES[sorted[0]!.month - 1]
  const last = MONTH_NAMES[sorted[sorted.length - 1]!.month - 1]
  return first === last ? first! : `${first} to ${last}`
}

/** Savings figures for the completed months, from the monthly totals the app holds. */
export function buildWishlistFigures(totals: MonthlySavingsTotal[], today: Date): WishlistFigures {
  const thisMonth = { year: today.getFullYear(), month: today.getMonth() + 1 }
  const wanted = [1, 2, 3].map(back => offsetMonth(thisMonth.year, thisMonth.month, -back))
  const byKey = new Map(totals.map(total => [monthKey(total.year, total.month), total]))
  const found = wanted
    .map(({ year, month }) => byKey.get(monthKey(year, month)))
    .filter((total): total is MonthlySavingsTotal => !!total && hasData(total))

  const lastTotal = byKey.get(monthKey(wanted[0]!.year, wanted[0]!.month))
  const last3Savings = found.length ? found.reduce((sum, total) => sum + savingsOf(total), 0) : null

  return {
    lastMonthSavings: lastTotal && hasData(lastTotal) ? savingsOf(lastTotal) : null,
    lastMonthLabel: MONTH_NAMES[wanted[0]!.month - 1]!,
    last3Savings,
    last3Months: found.length,
    last3Label: rangeLabel(found),
    averageSavings: last3Savings === null ? null : last3Savings / found.length,
  }
}

function round(value: number, places: number) {
  const factor = 10 ** places
  return Math.round(value * factor) / factor
}

/** What one item's cost means next to those savings. */
export function buildItemFigures(amount: number, figures: WishlistFigures): ItemFigures {
  const { lastMonthSavings, last3Savings, last3Months, averageSavings } = figures

  let lastMonthNote: string | null = null
  let pctOfLastMonth: number | null = null
  if (lastMonthSavings === null) lastMonthNote = `No ${figures.lastMonthLabel} data to compare with`
  else if (lastMonthSavings <= 0) lastMonthNote = `More than you saved in ${figures.lastMonthLabel}`
  else pctOfLastMonth = Math.round((amount / lastMonthSavings) * 100)

  let last3Note: string | null = null
  let pctOfLast3: number | null = null
  if (last3Savings === null) last3Note = 'No recent months to compare with'
  else if (last3Savings <= 0) last3Note = 'More than you saved in the last 3 months'
  else pctOfLast3 = Math.round((amount / last3Savings) * 100)

  let monthsOfSavings: number | null = null
  let paceNote: string | null = null
  if (averageSavings !== null && averageSavings > 0) {
    monthsOfSavings = round(amount / averageSavings, 1)
    if (monthsOfSavings >= LARGE_ITEM_MONTHS) {
      paceNote = `About ${Math.round(monthsOfSavings)} months at your recent pace`
    }
  }

  let basis: string
  if (last3Months === 0) basis = 'No months with data yet'
  else if (last3Months === 3) basis = `Based on ${figures.last3Label}`
  else basis = `Based on ${last3Months} ${last3Months === 1 ? 'month' : 'months'} of data (${figures.last3Label})`

  return { pctOfLastMonth, pctOfLast3, monthsOfSavings, lastMonthNote, last3Note, paceNote, basis }
}

/** The lines an item card shows, in order. */
export function itemFigureLines(figures: ItemFigures): string[] {
  const lines: string[] = []
  lines.push(
    figures.pctOfLastMonth !== null
      ? `${figures.pctOfLastMonth}% of last month's savings`
      : figures.lastMonthNote!
  )
  lines.push(
    figures.pctOfLast3 !== null
      ? `${figures.pctOfLast3}% of your last 3 months' savings`
      : figures.last3Note!
  )
  if (figures.monthsOfSavings !== null) {
    lines.push(
      figures.monthsOfSavings === 1
        ? 'About 1 month of savings'
        : `About ${figures.monthsOfSavings} months of savings`
    )
  }
  if (figures.paceNote) lines.push(figures.paceNote)
  return lines
}
