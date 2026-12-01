import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'
import { dayNearLine } from '../utils/chartLineHit.ts'
import { spendingComparisonLabel } from '../utils/spendingComparison.ts'

// Three days, 100px apart: one flat line low down and one rising line
const flat = [{ x: 0, y: 200 }, { x: 100, y: 200 }, { x: 200, y: 200 }]
const rising = [{ x: 0, y: 150 }, { x: 100, y: 100 }, { x: 200, y: 50 }]

test('a tap away from every line picks no day', () => {
  assert.equal(dayNearLine([flat, rising], { x: 50, y: 40 }), null)
  assert.equal(dayNearLine([flat, rising], { x: 20, y: 170 }), null)
  assert.equal(dayNearLine([], { x: 0, y: 0 }), null)
})

test('a tap on a line between two days picks the closer day', () => {
  assert.equal(dayNearLine([flat, rising], { x: 30, y: 205 }), 0)
  assert.equal(dayNearLine([flat, rising], { x: 70, y: 195 }), 1)
  assert.equal(dayNearLine([flat, rising], { x: 160, y: 72 }), 2)
})

test('days without a value are not part of a line, and a lone point can be tapped', () => {
  const firstDayOnly = [{ x: 0, y: 100 }, { x: 100, y: 100, skip: true }, { x: 200, y: 100, skip: true }]

  assert.equal(dayNearLine([firstDayOnly], { x: 8, y: 106 }), 0)
  assert.equal(dayNearLine([firstDayOnly], { x: 60, y: 100 }), null)
})

test('the tooltip says how much higher or lower spending is', () => {
  assert.equal(spendingComparisonLabel(1120, 1000), '12% higher than previous months')
  assert.equal(spendingComparisonLabel(750, 1000), '25% lower than previous months')
  assert.equal(spendingComparisonLabel(0, 1000), '100% lower than previous months')
  assert.equal(spendingComparisonLabel(1004, 1000), 'Same as previous months')
})

test('there is no comparison for a future day or without an average', () => {
  assert.equal(spendingComparisonLabel(null, 1000), null)
  assert.equal(spendingComparisonLabel(500, null), null)
  assert.equal(spendingComparisonLabel(500, undefined), null)
  assert.equal(spendingComparisonLabel(500, 0), null)
})

test('the chart opens its tooltip only on a line, with a short date and the comparison', async () => {
  const chart = await readFile(new URL('../app/components/home/CumulativeSpendingChart.vue', import.meta.url), 'utf8')

  assert.match(chart, /\(Interaction\.modes as any\)\.nearLine = /)
  assert.match(chart, /mode: 'nearLine'/)
  assert.doesNotMatch(chart, /intersect: false/)
  assert.match(chart, /onHover: tooltipToggle\.onHover/)
  assert.match(chart, /displayColors: false/)
  assert.match(chart, /filter: \(_item: unknown, position: number\) => position === 0/)
  assert.match(chart, /spendingComparisonLabel\(/)
  assert.doesNotMatch(chart, /— Day|context\.dataset\.label/)
})
