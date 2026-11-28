import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'

import { adjacentMonth, monthPickerLabel, otherMonthNotice } from '../utils/monthNavigation.ts'

const now = new Date(2026, 10, 28)
const read = path => readFile(new URL(`../${path}`, import.meta.url), 'utf8')
// Out of order on purpose.
const available = [
  { year: 2026, month: 9 },
  { year: 2025, month: 12 },
  { year: 2027, month: 1 },
  { year: 2026, month: 10 },
]
const step = (year, month, direction, months = available) =>
  adjacentMonth(months, { year, month }, direction, now)

test('steps to the nearest month with data, across years and gaps', () => {
  assert.deepEqual(step(2026, 10, -1), { year: 2026, month: 9 })
  assert.deepEqual(step(2026, 9, -1), { year: 2025, month: 12 })
  assert.deepEqual(step(2025, 12, 1), { year: 2026, month: 9 })
})

test('the current month can be opened even without data', () => {
  assert.deepEqual(step(2026, 10, 1), { year: 2026, month: 11 })
  assert.deepEqual(step(2027, 1, -1), { year: 2026, month: 11 })
  assert.deepEqual(step(2026, 11, 1), { year: 2027, month: 1 })
  assert.deepEqual(step(2026, 8, 1, []), { year: 2026, month: 11 })
})

test('there is nowhere to go past either end', () => {
  assert.equal(step(2025, 12, -1), null)
  assert.equal(step(2027, 1, 1), null)
  assert.equal(step(2026, 11, -1, []), null)
  assert.equal(step(2026, 11, 1, []), null)
})

test('names the month, adding the year only for other years', () => {
  assert.equal(monthPickerLabel({ year: 2026, month: 9 }, now), 'September')
  assert.equal(monthPickerLabel({ year: 2025, month: 12 }, now), 'December 2025')
})

test('the month picker is a heading over labelled previous and next buttons', async () => {
  const picker = await read('app/components/MonthSelector.vue')

  assert.match(picker, /<h2[\s\S]*text-3xl[\s\S]*monthPickerLabel\(shown, now\)[\s\S]*<\/h2>/)
  assert.match(picker, /<\/h2>[\s\S]*aria-label="Previous month"[\s\S]*Previous\s+<\/UButton>[\s\S]*aria-label="Next month"[\s\S]*Next\s+<UIcon/)
  assert.doesNotMatch(picker, /UPopover|MONTHS_ABBR/)
})

test('the header holds the greeting on every page, without the picker or logo', async () => {
  const header = await read('app/components/AppHeader.vue')

  assert.match(header, /<template #left>\s*<HomeGreeting :first-name="profile\?\.first_name" \/>\s*<\/template>/)
  assert.doesNotMatch(header, /MonthSelector|Budgify.*\.png/)
})

test('pages that depend on the month have the picker in their body', async () => {
  for (const page of ['home', 'budgets/index', 'budgets/[id]', 'budgets/create', 'cashflow/index', 'savings/index']) {
    const source = await read(`app/pages/${page}.vue`)
    assert.match(source, /<UContainer[^>]*>[\s\S]*<MonthSelector \/>/, page)
  }
})

test('the home page keeps the picker even without data', async () => {
  const homePage = await read('app/pages/home.vue')

  assert.match(homePage, /<MonthSelector \/>\s*<\/div>\s*<template v-if="store\.loading \|\| hasData">/)
  // The two desktop classes once ran together, so neither applied.
  assert.match(homePage, /lg:grid-rows-\[auto_1fr\] lg:pb-6/)
})

test('a slow month load cannot overwrite a later month change', async () => {
  const appData = await read('app/composables/useAppData.ts')

  assert.match(appData, /^let latestMonthRequest = 0$/m)
  assert.match(appData, /const monthRequest = \+\+latestMonthRequest/)
  assert.match(appData, /await getBootstrap\(year, month\)\s+if \(isSuperseded\(\)\) return\s+applyPayload/)
  assert.match(appData, /if \(monthRequest !== latestMonthRequest\) return\s+applyPayload/)
})

test('warns on any month but the current one', () => {
  assert.equal(otherMonthNotice({ year: 2026, month: 11 }, now), null)
  assert.deepEqual(otherMonthNotice({ year: 2026, month: 10 }, now), {
    message: 'Previous month',
    action: 'Back to November',
    current: { year: 2026, month: 11 },
  })
  assert.equal(otherMonthNotice({ year: 2025, month: 12 }, now).message, 'Previous month')
  assert.equal(otherMonthNotice({ year: 2027, month: 1 }, now).message, 'Future month')
  // The same month of another year is not the current month.
  assert.equal(otherMonthNotice({ year: 2025, month: 11 }, now).message, 'Previous month')
})

test('the way back to the current month is a bubble in the heading row', async () => {
  const picker = await read('app/components/MonthSelector.vue')

  assert.match(picker, /<\/h2>\s*<button\s+v-if="notice"[\s\S]*?rounded-full bg-yellow-300[\s\S]*?@click="select\(notice\.current\)"/)
  for (const page of ['home', 'budgets/index', 'budgets/[id]', 'budgets/create', 'cashflow/index', 'savings/index']) {
    assert.doesNotMatch(await read(`app/pages/${page}.vue`), /OtherMonthBanner/, page)
  }
})

test('the month picker moves down while the sync notice shows', async () => {
  const app = await read('app/app.vue')
  const css = await read('app/assets/css/main.css')

  assert.match(app, /data-sync-notice/)
  assert.match(css, /html:has\(\[data-sync-notice\]\) \[data-month-picker\]/)
})
