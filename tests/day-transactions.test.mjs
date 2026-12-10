import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'

import { transactionsOnDate } from '../utils/dayTransactions.ts'

const read = path => readFile(new URL(`../${path}`, import.meta.url), 'utf8')

test('gathers one day of every transaction type, with totals', () => {
  const day = transactionsOnDate('2026-11-03', {
    expenses: [{ id: 'a', date: '2026-11-03T12:00:00Z', amount: '25.5' }, { id: 'b', date: '2026-11-04', amount: 9 }, { id: 'c', date: null, amount: 1 }],
    income: [{ id: 'd', date: '2026-11-03', amount: 1000 }],
    transfers: [{ id: 'e', date: '2026-11-03', amount: 40 }, { id: 'f', date: '2026-11-03', amount: '60' }],
  })

  assert.deepEqual(day.expenses.rows.map(row => row.id), ['a'])
  assert.equal(day.expenses.total, 25.5)
  assert.equal(day.income.total, 1000)
  assert.deepEqual(day.transfers.rows.map(row => row.id), ['e', 'f'])
  assert.equal(day.transfers.total, 100)
  assert.equal(day.isEmpty, false)
})

test('a day with nothing on it is empty', () => {
  const day = transactionsOnDate('2026-11-05', { expenses: [{ date: '2026-11-03', amount: 1 }], income: [], transfers: [] })

  assert.equal(day.isEmpty, true)
  assert.equal(day.expenses.total, 0)
})

test('the day view shows all three types, editable, and can add to that day', async () => {
  const sheet = await read('app/components/cashflow/DayTransactionsSheet.vue')

  assert.match(sheet, /<USlideover[\s\S]*?side="bottom"/)
  assert.match(sheet, /transactionsOnDate\(/)
  assert.match(sheet, /<ExpenseCard[\s\S]*?:expanded="expandedId === hit\.id"/)
  assert.match(sheet, /<IncomeCard[\s\S]*?:expanded="expandedId === row\.id"/)
  assert.match(sheet, /<CashflowTransferList :transfers="day\.transfers\.rows"/)
  assert.match(sheet, /transactionModal\.open\(props\.date\)/)
  assert.equal((sheet.match(/Waiting to sync/g) ?? []).length, 2)
  assert.match(await read('app/components/cashflow/TransferList.vue'), /Waiting to sync/)
})

test('cash flow has no tabs or month-long lists on mobile; days open from the calendar', async () => {
  const page = await read('app/pages/cashflow/index.vue')

  assert.doesNotMatch(page, /SegmentedControl|AllExpenses|AllIncome|AllTransfers|transactionView/)
  assert.match(page, /<CashflowDailySpendingCalendar[\s\S]*?@select="openDay"/)
  assert.match(page, /<CashflowDayTransactionsSheet v-model:open="isDayOpen" :date="selectedDate"/)
  // Closes on a real month change only: a refresh hydrates a new, equal selectedMonth object
  assert.match(page, /watch\(\(\) => `\$\{store\.selectedMonth\.year\}-\$\{store\.selectedMonth\.month\}`, \(\) => \{ isDayOpen\.value = false \}\)/)
  assert.doesNotMatch(page, /watch\(\(\) => store\.selectedMonth,/)
})

test('the day sheet lists expenses, then income, then transfers', async () => {
  const sheet = await read('app/components/cashflow/DayTransactionsSheet.vue')
  const positions = ['expenses', 'income', 'transfers'].map(kind => sheet.indexOf(`<section v-if="day.${kind}.rows.length"`))

  assert.ok(positions.every(position => position >= 0))
  assert.deepEqual(positions, [...positions].sort((a, b) => a - b))
})
