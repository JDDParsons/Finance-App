import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { buildCompletedMonths } from '../utils/savingsChart.ts'
import { ART_HEIGHT, ART_WIDTH, COIN_BACKDROP_BOX, SAVINGS_THEME, coinArt } from '../utils/coinArt.ts'

const read = path => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8')

test('the chart months end with the month before today, across a year boundary', () => {
  const months = buildCompletedMonths([
    { year: 2027, month: 1, income: 900, expenses: 100 },
    { year: 2026, month: 12, income: 1000, expenses: 1200 },
  ], new Date(2027, 0, 15), 3)

  assert.deepEqual(months.map(month => month.label), ['Oct 2026', 'Nov 2026', 'Dec 2026'])
  assert.deepEqual(months.map(month => month.hasData), [false, false, true])
  assert.equal(months[2].expenses, 1200)
  assert.equal(months[2].savings, -200)
})

test('the savings page is not scoped to the selected month', () => {
  const page = read('app/pages/savings/index.vue')

  assert.match(page, /<SavingsHeader \/>[\s\S]*<SegmentedControl[\s\S]*title="Your savings"[\s\S]*Last \$\{chartSpan\} months[\s\S]*\$\{chartSpan\}-month average[\s\S]*title="Savings trend"/)
  assert.doesNotMatch(page, /MonthSelector|selectedMonth|useFinanceStore|Cumulative|Breakdown|USlideover/)
  assert.match(page, /stacked: true/)
})

test('the coins are gold, readable behind white text, and stay inside the art box', () => {
  const luminance = (hex) => {
    const [r, g, b] = [1, 3, 5].map(at => parseInt(hex.slice(at, at + 2), 16) / 255)
      .map(channel => channel <= 0.03928 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4)
    return 0.2126 * r + 0.7152 * g + 0.0722 * b
  }
  for (const colour of Object.values(SAVINGS_THEME)) {
    assert.ok(1.05 / (luminance(colour) + 0.05) >= 3, colour)
  }
  assert.doesNotMatch(coinArt(), /<script|onload|onerror|javascript:|NaN|undefined/i)
  const [x, y, width, height] = COIN_BACKDROP_BOX.split(' ').map(Number)
  assert.ok(x >= 0 && y >= 0 && x + width <= ART_WIDTH && y + height <= ART_HEIGHT)
})

test('the home card opens a breakdown that starts collapsed and talks of income and expenses', () => {
  assert.match(read('app/pages/home.vue'), /to="\/breakdown"[\s\S]*?<HomeRemainingCard/)
  const breakdown = read('app/components/home/MonthBreakdown.vue')
  assert.match(breakdown, /isBreakdownOpen = ref\(false\)/)
  assert.match(breakdown, /Income and expenses/)
  assert.doesNotMatch(breakdown, /Savings Breakdown|Total Saved|Budget Savings/)
})

test('a data refresh keeps the savings totals already held, so the chart does not reload', () => {
  const store = read('app/stores/savings.ts')

  // hydrate merges the bootstrap's 12 months into the cache instead of replacing it
  assert.match(store, /function hydrate\(totals: SavingsTotal\[\]\) \{\s*cache\.value = \{\s*\.\.\.cache\.value,/)
  // The month watch follows the month's value; a refresh hydrates a new, equal selectedMonth
  assert.match(store, /watch\(\(\) => cacheKey\(financeStore\.selectedMonth\.year, financeStore\.selectedMonth\.month\)/)
  assert.doesNotMatch(store, /watch\(\(\) => financeStore\.selectedMonth,|suppressNextMonthRefresh/)
})
