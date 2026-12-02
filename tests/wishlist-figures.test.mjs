import test from 'node:test'
import assert from 'node:assert/strict'
import {
  buildItemFigures,
  buildWishlistFigures,
  itemFigureLines,
} from '../utils/wishlistFigures.ts'

// Today is 15 December 2026, so the completed months are Sep, Oct and Nov.
const today = new Date(2026, 11, 15)
const month = (year, m, income, expenses) => ({ year, month: m, income, expenses })

const totals = [
  month(2026, 12, 4000, 100), // the current month is not counted
  month(2026, 11, 4000, 3200), // saved 800
  month(2026, 10, 4000, 3000), // saved 1000
  month(2026, 9, 4000, 3400), // saved 600
  month(2026, 8, 4000, 1000), // too old
]

test('figures use the completed months only', () => {
  const figures = buildWishlistFigures(totals, today)
  assert.equal(figures.lastMonthSavings, 800)
  assert.equal(figures.lastMonthLabel, 'Nov')
  assert.equal(figures.last3Savings, 2400)
  assert.equal(figures.last3Months, 3)
  assert.equal(figures.last3Label, 'Sep to Nov')
  assert.equal(figures.averageSavings, 800)
})

test('an item is put as a share of last month and of the last 3 months', () => {
  const item = buildItemFigures(800, buildWishlistFigures(totals, today))
  assert.equal(item.pctOfLastMonth, 100)
  assert.equal(item.pctOfLast3, 33)
  assert.equal(item.monthsOfSavings, 1)
  assert.equal(item.paceNote, null)
  assert.equal(item.basis, 'Based on Sep to Nov')
  assert.deepEqual(itemFigureLines(item), [
    "100% of last month's savings",
    "33% of your last 3 months' savings",
    'About 1 month of savings',
  ])
})

test('a large item is also put as a pace', () => {
  const item = buildItemFigures(3200, buildWishlistFigures(totals, today))
  assert.equal(item.monthsOfSavings, 4)
  assert.equal(item.paceNote, 'About 4 months at your recent pace')
  assert.equal(itemFigureLines(item).at(-1), 'About 4 months at your recent pace')
})

test('savings of zero or less give wording, not a meaningless percentage', () => {
  const losing = [month(2026, 11, 1000, 1500), month(2026, 10, 1000, 1200), month(2026, 9, 1000, 1000)]
  const item = buildItemFigures(500, buildWishlistFigures(losing, today))
  assert.equal(item.pctOfLastMonth, null)
  assert.equal(item.lastMonthNote, 'More than you saved in Nov')
  assert.equal(item.pctOfLast3, null)
  assert.equal(item.last3Note, 'More than you saved in the last 3 months')
  assert.equal(item.monthsOfSavings, null)
  assert.deepEqual(itemFigureLines(item), [
    'More than you saved in Nov',
    'More than you saved in the last 3 months',
  ])
})

test('months with no data are left out and the basis says how many are used', () => {
  const recent = [month(2026, 11, 2000, 1500), month(2026, 10, 0, 0), month(2026, 9, 0, 0)]
  const figures = buildWishlistFigures(recent, today)
  assert.equal(figures.last3Months, 1)
  assert.equal(figures.last3Savings, 500)
  const item = buildItemFigures(250, figures)
  assert.equal(item.pctOfLast3, 50)
  assert.equal(item.basis, 'Based on 1 month of data (Nov)')
})

test('with no data at all, nothing is compared', () => {
  const figures = buildWishlistFigures([month(2026, 12, 100, 50)], today)
  assert.equal(figures.lastMonthSavings, null)
  assert.equal(figures.last3Savings, null)
  assert.equal(figures.averageSavings, null)
  const item = buildItemFigures(100, figures)
  assert.equal(item.pctOfLastMonth, null)
  assert.equal(item.lastMonthNote, 'No Nov data to compare with')
  assert.equal(item.last3Note, 'No recent months to compare with')
  assert.equal(item.basis, 'No months with data yet')
})

test('the year turns over in January', () => {
  const january = new Date(2027, 0, 10)
  const across = [month(2026, 12, 3000, 2000), month(2026, 11, 3000, 2500), month(2026, 10, 3000, 2800)]
  const figures = buildWishlistFigures(across, january)
  assert.equal(figures.lastMonthLabel, 'Dec')
  assert.equal(figures.last3Savings, 1700)
  assert.equal(figures.last3Label, 'Oct to Dec')
})
