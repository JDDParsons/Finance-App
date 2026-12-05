import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'

import { adjacentMonth, monthPickerLabel, currentMonthTarget } from '../utils/monthNavigation.ts'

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
  assert.match(picker, /<\/h2>[\s\S]*Previous<span[^>]*> month<\/span>\s+<\/UButton>[\s\S]*Go to current month\s+<\/UButton>[\s\S]*Next<span[^>]*> month<\/span>\s+<UIcon/)
  assert.doesNotMatch(picker, /UPopover|MONTHS_ABBR/)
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

test('there is a way back from any month but the current one', () => {
  const current = { year: 2026, month: 11 }

  assert.equal(currentMonthTarget(current, now), null)
  assert.deepEqual(currentMonthTarget({ year: 2026, month: 10 }, now), current)
  assert.deepEqual(currentMonthTarget({ year: 2027, month: 1 }, now), current)
  // The same month of another year is not the current month.
  assert.deepEqual(currentMonthTarget({ year: 2025, month: 11 }, now), current)
})

test('the way back is a white button between previous and next, with no warning', async () => {
  const picker = await read('app/components/MonthSelector.vue')

  assert.match(picker, /v-if="current"[\s\S]*?bg-white[\s\S]*?@click="select\(current\)"\s*>\s*Go to current month/)
  // Both are left out, not greyed, when there is nowhere to go
  assert.match(picker, /v-if="next"[\s\S]*?first:ml-auto[\s\S]*?@click="select\(next\)"/)
  assert.doesNotMatch(picker, /:disabled="!(current|next)"/)
  assert.doesNotMatch(picker, /yellow|exclamation-triangle/)
  for (const page of ['home', 'budgets/index', 'budgets/[id]', 'budgets/create', 'cashflow/index', 'breakdown/index']) {
    assert.doesNotMatch(await read(`app/pages/${page}.vue`), /OtherMonthBanner/, page)
  }
})

test('the month buttons appear on a tap and fade out when left unused', async () => {
  const picker = await read('app/components/MonthSelector.vue')

  assert.match(picker, /buttonsShown = ref\(false\)/)
  assert.match(picker, /clearTimeout\(hideTimer\)\s+hideTimer = setTimeout\(\(\) => \{ buttonsShown\.value = false \}, BUTTONS_SHOWN_MS\)/)
  assert.match(picker, /@click="showButtons"/)
  assert.match(picker, /buttonsShown \? 'visible opacity-100 duration-200' : 'invisible opacity-0 duration-700'/)
})

test('the previous and next buttons are fairly opaque, but not solid', async () => {
  const picker = await read('app/components/MonthSelector.vue')

  assert.match(picker, /const pillClass = 'bg-white\/35 text-white hover:bg-white\/45 disabled:opacity-40'/)
})
