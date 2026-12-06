import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'

import { latestMonth, monthAbbreviation, monthPickerLabel, monthStrip, oldestMonth, olderStripEnd, stripEndFor } from '../utils/monthNavigation.ts'

const now = new Date(2026, 10, 28)
const read = path => readFile(new URL(`../${path}`, import.meta.url), 'utf8')
// Out of order on purpose.
const available = [
  { year: 2026, month: 9 },
  { year: 2025, month: 12 },
  { year: 2027, month: 1 },
  { year: 2026, month: 10 },
]

test('the strip ends with the newest month that can be opened and starts with the oldest', () => {
  assert.deepEqual(latestMonth(available, now), { year: 2027, month: 1 })
  assert.deepEqual(latestMonth([], now), { year: 2026, month: 11 })
  assert.deepEqual(oldestMonth(available, now), { year: 2025, month: 12 })
  assert.deepEqual(oldestMonth([], now), { year: 2026, month: 11 })
})

test('the strip is 3 months across a year boundary, each with its first three letters, and only months with data or the current one open', () => {
  const strip = monthStrip(available, { year: 2026, month: 11 }, now)

  assert.deepEqual(strip.map(m => `${m.year}-${m.month}`), ['2026-9', '2026-10', '2026-11'])
  assert.deepEqual(strip.map(m => m.abbreviation), ['Sep', 'Oct', 'Nov'])
  assert.deepEqual(strip.map(m => m.enabled), [true, true, true])
  assert.deepEqual(monthStrip(available, { year: 2026, month: 12 }, now).map(m => m.enabled), [true, true, false])
  assert.deepEqual(monthStrip(available, { year: 2026, month: 8 }, now).map(m => m.enabled), [false, false, false])
  assert.deepEqual(monthStrip(available, { year: 2026, month: 2 }, now).map(m => m.abbreviation), ['Dec', 'Jan', 'Feb'])
})

test('scrolling back moves a page, stops at the oldest month, and then there is nothing older', () => {
  const old = [{ year: 2025, month: 1 }]

  assert.deepEqual(olderStripEnd(old, { year: 2026, month: 11 }, now), { year: 2026, month: 8 })
  assert.deepEqual(olderStripEnd(old, { year: 2026, month: 8 }, now), { year: 2026, month: 5 })
  assert.deepEqual(olderStripEnd(old, { year: 2025, month: 4 }, now), { year: 2025, month: 3 })
  assert.equal(olderStripEnd(old, { year: 2025, month: 3 }, now), null)
  assert.equal(olderStripEnd([], { year: 2026, month: 11 }, now), null)
  assert.equal(olderStripEnd(available, { year: 2026, month: 2 }, now), null)
})

test('a selected month outside the strip brings it along', () => {
  const end = { year: 2026, month: 11 }

  assert.deepEqual(stripEndFor({ year: 2026, month: 10 }, end, available, now), end)
  assert.deepEqual(stripEndFor({ year: 2026, month: 8 }, end, available, now), { year: 2026, month: 10 })
  assert.deepEqual(stripEndFor({ year: 2025, month: 12 }, end, available, now), { year: 2026, month: 2 })
  assert.deepEqual(stripEndFor({ year: 2026, month: 11 }, { year: 2026, month: 5 }, available, now), { year: 2027, month: 1 })
})

test('names the month, adding the year only for other years', () => {
  assert.equal(monthPickerLabel({ year: 2026, month: 9 }, now), 'September')
  assert.equal(monthPickerLabel({ year: 2025, month: 12 }, now), 'December 2025')
})

test('the month picker is a heading over a strip of month buttons, with an arrow to scroll back', async () => {
  const picker = await read('app/components/MonthSelector.vue')

  assert.match(picker, /<h2[\s\S]*text-3xl[\s\S]*monthPickerLabel\(shown, now\)[\s\S]*<\/h2>/)
  assert.match(picker, /<\/h2>[\s\S]*aria-label="Earlier months"[\s\S]*v-for="month in strip"[\s\S]*\{\{ month\.abbreviation \}\}[\s\S]*v-if="!currentInStrip"[\s\S]*Go to current month/)
  assert.doesNotMatch(picker, /UPopover|MONTHS_ABBR|Previous|Next/)
})

test('the avatar is in the navigation, not at the top of the page', async () => {
  const picker = await read('app/components/MonthSelector.vue')

  assert.doesNotMatch(picker, /ProfileAvatar/)
  for (const page of ['cashflow/reports', 'profile/index', 'settings/index', 'settings/accounts', 'settings/entities', 'settings/tags']) {
    assert.doesNotMatch(await read(`app/pages/${page}.vue`), /ProfileAvatar/, page)
  }
  // The deprecated upload page is left as it was.
  assert.match(await read('app/pages/upload/index.vue'), /ProfileAvatar/)
})

test('only the home page greets, inside the remaining card above the amount', async () => {
  const card = await read('app/components/home/RemainingCard.vue')
  const homePage = await read('app/pages/home.vue')

  assert.match(card, /<HomeGreeting [^>]*:first-name="firstName" \/>[\s\S]*remaining\.label[\s\S]*<HomeCountUpAmount/)
  assert.match(homePage, /:first-name="profileStore\.profile\?\.first_name"/)
  for (const path of ['components/MonthSelector.vue', 'components/ProfileAvatar.vue', 'app.vue']) {
    assert.doesNotMatch(await read(`app/${path}`), /HomeGreeting/, path)
  }
})

test('pages that depend on the month have the picker in their body', async () => {
  for (const page of ['home', 'budgets/index', 'budgets/[id]', 'budgets/create', 'cashflow/index', 'breakdown/index']) {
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

test('the way back to the current month is a white button that appears only when the strip does not show it', async () => {
  const picker = await read('app/components/MonthSelector.vue')

  assert.match(picker, /v-if="!currentInStrip"[\s\S]*?bg-white[\s\S]*?@click="goToCurrent"/)
  assert.match(picker, /function goToCurrent\(\) \{\s+scrolledEnd\.value = null\s+void select\(currentMonth\.value\)/)
  assert.doesNotMatch(picker, /yellow|exclamation-triangle/)
  for (const page of ['home', 'budgets/index', 'budgets/[id]', 'budgets/create', 'cashflow/index', 'breakdown/index']) {
    assert.doesNotMatch(await read(`app/pages/${page}.vue`), /OtherMonthBanner/, page)
  }
})

test('the chosen month is white, the others fairly opaque, and months without data are dimmed and cannot be tapped', async () => {
  const picker = await read('app/components/MonthSelector.vue')

  assert.match(picker, /const pillClass = 'bg-white\/35 text-white hover:bg-white\/45 disabled:opacity-40'/)
  assert.match(picker, /isShown\(month\) \? 'bg-white' : month\.enabled \? 'bg-white\/35 text-white hover:bg-white\/45' : 'bg-white\/15 text-white\/50'/)
  assert.match(picker, /:disabled="!month\.enabled"/)
})
