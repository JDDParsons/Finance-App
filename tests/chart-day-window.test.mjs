import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'
import { dayAxisLabel } from '../utils/chartAxisLabels.ts'
import { chartDayCount } from '../utils/chartDayWindow.ts'

test('the current month widens a week at a time', () => {
  const expected = [[1, 7], [5, 7], [6, 14], [10, 14], [11, 21], [15, 21], [16, 31], [31, 31]]

  for (const [today, days] of expected) {
    assert.equal(chartDayCount(31, today), days, `day ${today}`)
  }
  assert.equal(chartDayCount(28, 16), 28)
})

test('any other month is shown in full', () => {
  assert.equal(chartDayCount(30, null), 30)
  assert.equal(chartDayCount(28, null), 28)
})

test('each window labels its own days', () => {
  const labels = days => Array.from({ length: days }, (_, index) => dayAxisLabel(index + 1, days)).filter(Boolean)

  assert.deepEqual(labels(7), ['1', '2', '3', '4', '5', '6', '7'])
  assert.deepEqual(labels(14), ['7', '14'])
  assert.deepEqual(labels(21), ['7', '14', '21'])
  assert.deepEqual(labels(31), ['7', '14', '21', '28'])
})

test('the cumulative expenses chart shows the window for today', async () => {
  const chart = await readFile(new URL('../app/components/home/CumulativeSpendingChart.vue', import.meta.url), 'utf8')

  assert.match(chart, /displayedDays = computed\(\(\) => chartDayCount\(daysInMonth\.value, today\.value\)\)/)
})
