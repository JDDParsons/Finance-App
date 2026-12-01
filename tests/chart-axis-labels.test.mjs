import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'
import { compactDollarLabel, dayAxisLabel, thousandTicks } from '../utils/chartAxisLabels.ts'

test('only the 7th, 14th, 21st and 28th days are labelled', () => {
  const labelled = Array.from({ length: 31 }, (_, index) => dayAxisLabel(index + 1)).filter(Boolean)

  assert.deepEqual(labelled, ['7', '14', '21', '28'])
})

test('axis dollar amounts are shortened to thousands', () => {
  assert.deepEqual(
    [0, 500, 1000, 1500, 2000, 12000].map(compactDollarLabel),
    ['$0', '$500', '$1K', '$1.5K', '$2K', '$12K']
  )
})

test('the dollar axis steps in whole thousands', () => {
  // Nothing spent, a low total and an exact thousand
  assert.deepEqual(thousandTicks(1), [0, 1000])
  assert.deepEqual(thousandTicks(450), [0, 1000])
  assert.deepEqual(thousandTicks(2000), [0, 1000, 2000])
  assert.deepEqual(thousandTicks(2500).map(compactDollarLabel), ['$0', '$1K', '$2K', '$3K'])
  assert.deepEqual(thousandTicks(6000), [0, 1000, 2000, 3000, 4000, 5000, 6000])
})

test('large totals use bigger steps that are still whole thousands', () => {
  assert.deepEqual(thousandTicks(6001), [0, 2000, 4000, 6000, 8000])
  assert.deepEqual(thousandTicks(28000), [0, 5000, 10000, 15000, 20000, 25000, 30000])

  for (const highest of [7500, 12000, 61000, 250000]) {
    const ticks = thousandTicks(highest)
    assert.ok(ticks.length <= 7, `${highest}`)
    assert.ok(ticks.at(-1) >= highest, `${highest}`)
    assert.ok(ticks.every(value => value % 1000 === 0), `${highest}`)
  }
})

test('the cumulative expenses chart uses the short axis labels and keeps full amounts in the tooltip', async () => {
  const chart = await readFile(new URL('../app/components/home/CumulativeSpendingChart.vue', import.meta.url), 'utf8')

  // Without autoSkip off, Chart.js could drop one of the four days on a narrow screen.
  assert.match(chart, /autoSkip: false,\s*maxRotation: 0,\s*callback: \(_value: string \| number, index: number\) => dayAxisLabel\(index \+ 1\)/)
  assert.match(chart, /afterBuildTicks:[\s\S]*?thousandTicks\(axis\.max\)/)
  assert.match(chart, /compactDollarLabel\(Number\(value\)\)/)
  assert.match(chart, /formatCurrency\(context\.parsed\.y\)/)
})
