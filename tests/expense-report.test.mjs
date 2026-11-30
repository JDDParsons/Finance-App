import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'

import {
  NO_BUDGET,
  dateRangeError,
  filterReportExpenses,
  groupByDate,
  monthDateRange,
  totalAmount,
} from '../utils/expenseReport.ts'
import { fetchAllRows } from '../utils/fetchAllRows.ts'

const read = path => readFile(new URL(`../${path}`, import.meta.url), 'utf8')

const range = { from: '2026-11-01', to: '2026-11-30' }
const none = { budgets: [], payees: [], tags: [], tagMatch: 'any' }
const rows = [
  { id: 'a', date: '2026-11-01', amount: '10.10', budget_id: 'gas', entity: 'Shell', tags: ['#trip'] },
  { id: 'b', date: '2026-11-15', amount: 20.2, budget_id: 'food', entity: ' shell ', tags: ['#trip', '#work'] },
  { id: 'c', date: '2026-11-30', amount: 0.3, budget_id: null, entity: 'Costco', tags: [] },
  { id: 'd', date: '2026-12-01', amount: 99, budget_id: 'food', entity: 'Costco', tags: ['#trip'] },
  { id: 'e', date: '2026-11-15', amount: 5, budget_id: 'food', entity: null },
]
const matching = filters => filterReportExpenses(rows, range, { ...none, ...filters }).map(row => row.id)

test('a month runs from its first day to its last', () => {
  assert.deepEqual(monthDateRange(2026, 11), range)
  assert.deepEqual(monthDateRange(2028, 2), { from: '2028-02-01', to: '2028-02-29' })
  assert.deepEqual(monthDateRange(2026, 12), { from: '2026-12-01', to: '2026-12-31' })
})

test('a date range needs two real dates in order', () => {
  assert.equal(dateRangeError(range), null)
  assert.equal(dateRangeError({ from: '2026-11-05', to: '2026-11-05' }), null)
  assert.match(dateRangeError({ from: '2026-11-06', to: '2026-11-05' }), /on or before/)
  for (const from of ['', '2026-02-30', '2026-13-01', 'yesterday', '2026-11-1']) {
    assert.match(dateRangeError({ from, to: range.to }), /Choose/, from)
  }
})

test('without filters every expense in the dates matches, both ends included', () => {
  assert.deepEqual(matching({}), ['a', 'b', 'c', 'e'])
})

test('choices within a filter widen it, and filters narrow each other', () => {
  assert.deepEqual(matching({ budgets: ['gas', 'food'] }), ['a', 'b', 'e'])
  assert.deepEqual(matching({ budgets: [NO_BUDGET] }), ['c'])
  // Spellings that differ in case or spacing are one payee.
  assert.deepEqual(matching({ payees: ['shell'] }), ['a', 'b'])
  assert.deepEqual(matching({ payees: ['shell', 'costco'] }), ['a', 'b', 'c'])
  assert.deepEqual(matching({ budgets: ['food'], payees: ['shell'], tags: ['#trip'] }), ['b'])
  assert.deepEqual(matching({ budgets: ['gas'], payees: ['costco'] }), [])
})

test('tags match any of those chosen, or all of them', () => {
  assert.deepEqual(matching({ tags: ['#work', '#trip'] }), ['a', 'b'])
  assert.deepEqual(matching({ tags: ['#work', '#trip'], tagMatch: 'all' }), ['b'])
})

test('the total is added in cents, and days are listed newest first', () => {
  assert.equal(totalAmount([{ amount: 0.1 }, { amount: '0.2' }]), 0.3)
  assert.equal(totalAmount([]), 0)

  const days = groupByDate(filterReportExpenses(rows, range, none))
  assert.deepEqual(days.map(day => [day.date, day.total, day.rows.map(row => row.id)]), [
    ['2026-11-30', 0.3, ['c']],
    ['2026-11-15', 25.2, ['b', 'e']],
    ['2026-11-01', 10.1, ['a']],
  ])
})

test('every page of rows is read, even when the server gives fewer than asked', async () => {
  const all = Array.from({ length: 25 }, (_, index) => index)
  for (const serverLimit of [10, 4]) {
    const result = await fetchAllRows(async (from, to) => ({
      data: all.slice(from, Math.min(to + 1, from + serverLimit)), error: null, count: all.length,
    }), 10)
    assert.deepEqual(result, all, String(serverLimit))
  }
  assert.deepEqual(await fetchAllRows(async () => ({ data: [], error: null, count: 0 })), [])
  await assert.rejects(fetchAllRows(async () => ({ data: null, error: new Error('no'), count: null })), /no/)
})

test('the report route checks the dates and reads only the household\'s expenses', async () => {
  const route = await read('server/api/reports/expenses.get.ts')
  const helper = await read('server/utils/supabase/reports.ts')

  assert.match(route, /requireAuth\(event\)[\s\S]*dateRangeError\(range\)[\s\S]*resolveHouseholdId/)
  assert.match(helper, /\.eq\('type', 'Expense'\)\s+\.gte\('date', from\)\s+\.lte\('date', to\)/)
  // All three queries are read to the end.
  assert.equal((helper.match(/fetchAllRows</g) ?? []).length, 3)
  assert.equal((helper.match(/\.eq\('household_id', householdId\)/g) ?? []).length, 3)
})

test('cash flow links to the report from a card below the calendar', async () => {
  const page = await read('app/pages/cashflow/index.vue')
  const link = await read('app/components/cashflow/ReportsLink.vue')

  assert.match(page, /<CashflowDailySpendingCalendar[\s\S]*<CashflowReportsLink \/>/)
  assert.match(link, /to="\/cashflow\/reports"/)
  // A green outline around the theme's background, which follows light or dark mode.
  assert.match(link, /shimmer-card [^"]*\bbg-default\b/)
  assert.match(link, />Cash-flow summary</)
  assert.match(link, /View your cash-flow for any date range and choose how to filter your report\./)
  // The sack is the card's icon, and shows again, large and faint, behind the text.
  assert.equal((link.match(/name="fa7-solid:sack-dollar"/g) ?? []).length, 2)
})

test('the link card shimmers in a green outline, and stops for reduced motion', async () => {
  const css = await read('app/assets/css/main.css')

  assert.match(css, /@utility shimmer-card \{[\s\S]*border: 2px solid var\(--color-green-500\)[\s\S]*animation: card-shimmer[\s\S]*prefers-reduced-motion: reduce[\s\S]*animation: none/)
  assert.doesNotMatch(css, /shimmer-(gold|orange)/)
})

test('the total is boxed like the filters, without a shimmer', async () => {
  const page = await read('app/pages/cashflow/reports.vue')
  const card = page.match(/class="([^"]*)" aria-live="polite">\s*<p[^>]*>Total expenses/)?.[1] ?? ''

  const filters = page.match(/<!-- Dates and filters -->\s*<div class="([^"]*)"/)?.[1] ?? ''

  // The same background, thin blue outline and blue shadow, with neutral text.
  for (const name of ['bg-default', 'ring-1', 'ring-blue-500/20', 'shadow-lg', 'shadow-blue-600/10']) {
    assert.ok(card.split(' ').includes(name), name)
    assert.ok(filters.split(' ').includes(name), name)
  }
  assert.ok(card.split(' ').includes('text-highlighted'))
  assert.doesNotMatch(page, /shimmer/)
})

test('a report runs only when Go is tapped, and then the filters fold away', async () => {
  const page = await read('app/pages/cashflow/reports.vue')

  // Only Go sets what is loaded, and nothing loads without it.
  assert.equal((page.match(/applied\.value = /g) ?? []).length, 1)
  assert.match(page, /async function load\(\) \{\s+if \(!applied\.value/)
  assert.match(page, /function run\(\) \{[\s\S]*applied\.value = \{[\s\S]*isFiltersOpen\.value = false[\s\S]*load\(\)\n\}/)
  assert.match(page, /@submit\.prevent="run"[\s\S]*type="submit"[\s\S]*>\s+Go\s+<\/UButton>/)
  // The folded filters open again from their heading.
  assert.match(page, /:aria-expanded="isFiltersOpen"[\s\S]*@click="isFiltersOpen = !isFiltersOpen"/)
  // Results follow what Go was tapped with, not what is being edited.
  assert.match(page, /filterReportExpenses\(reportStore\.expenses, applied\.value\.range, applied\.value\.filters\)/)
})

test('the report starts on the selected month and shows a total above expense cards', async () => {
  const page = await read('app/pages/cashflow/reports.vue')

  assert.match(page, /monthDateRange\(store\.selectedMonth\.year, store\.selectedMonth\.month\)/)
  assert.match(page, /Total expenses[\s\S]*<ExpenseCard/)
  for (const label of ['Budgets', 'Payees', 'Tags']) assert.match(page, new RegExp(`label="${label}"`))
})

test('an expense from another month can still be shown, changed and deleted', async () => {
  const store = await read('app/stores/finance.ts')
  const card = await read('app/components/ExpenseCard.vue')

  assert.match(card, /store\.findExpense\(props\.expenseId\)/)
  assert.match(store, /async function updateExpense[\s\S]*?findExpense\(id\)[\s\S]*?reportStore\.replaceExpense\(id, hit\)/)
  assert.match(store, /async function removeExpense[\s\S]*?reportStore\.removeExpense\(id\)/)
  assert.match(store, /function clear\(\)[\s\S]*?reportStore\.clear\(\)/)
})
