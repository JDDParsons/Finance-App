import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'
import { dayNearLine, tooltipAtPoint } from '../utils/chartLineHit.ts'
import { spendingComparisonLabel } from '../utils/spendingComparison.ts'

// Three days, 100px apart, on a rising line
const rising = [{ x: 0, y: 150 }, { x: 100, y: 100 }, { x: 200, y: 50 }]

test('a tap away from the line picks no day', () => {
  assert.equal(dayNearLine(rising, { x: 50, y: 40 }), null)
  assert.equal(dayNearLine(rising, { x: 20, y: 170 }), null)
  assert.equal(dayNearLine([], { x: 0, y: 0 }), null)
})

test('a tap on the line between two days picks the closer day', () => {
  assert.equal(dayNearLine(rising, { x: 30, y: 140 }), 0)
  assert.equal(dayNearLine(rising, { x: 70, y: 110 }), 1)
  assert.equal(dayNearLine(rising, { x: 160, y: 72 }), 2)
})

test('days without a value are not part of the line, and a lone point can be tapped', () => {
  const firstDayOnly = [{ x: 0, y: 100 }, { x: 100, y: 100, skip: true }, { x: 200, y: 100, skip: true }]

  assert.equal(dayNearLine(firstDayOnly, { x: 8, y: 106 }), 0)
  assert.equal(dayNearLine(firstDayOnly, { x: 60, y: 100 }), null)
})

test('a tap on a line running alongside does not count', () => {
  // 11px below the first line, as close as this month and the average can run
  const alongside = rising.map(point => ({ x: point.x, y: point.y + 12 }))

  // On the other line, or nearer to it
  assert.equal(dayNearLine(rising, { x: 0, y: 162 }, [alongside]), null)
  assert.equal(dayNearLine(rising, { x: 0, y: 159 }, [alongside]), null)
  // On the line itself, nearer to it, or on its far side
  assert.equal(dayNearLine(rising, { x: 0, y: 150 }, [alongside]), 0)
  assert.equal(dayNearLine(rising, { x: 0, y: 153 }, [alongside]), 0)
  assert.equal(dayNearLine(rising, { x: 0, y: 140 }, [alongside]), 0)
  // Where the lines lie on top of each other, the tap counts.
  assert.equal(dayNearLine(rising, { x: 0, y: 150 }, [rising]), 0)
})

test('the tooltip sits above its point, or below one near the top of the chart', () => {
  assert.deepEqual(tooltipAtPoint({ x: 150, y: 120 }), { x: 150, y: 120, yAlign: 'bottom' })
  assert.deepEqual(tooltipAtPoint({ x: 150, y: 30 }), { x: 150, y: 30, yAlign: 'top' })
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

test('the chart opens its tooltip only on the line for the month shown, with a short date and the comparison', async () => {
  const chart = await readFile(new URL('../app/components/home/CumulativeSpendingChart.vue', import.meta.url), 'utf8')

  // Only the spending line is measured, and only its point is picked, so the
  // tooltip's arrow cannot land between two lines.
  assert.match(chart, /nearSpendingLine = [\s\S]*?dataset\.label === 'Spending'/)
  assert.match(chart, /dayNearLine\(points, getRelativePosition\(event, chart\), otherLines\)/)
  assert.match(chart, /\[\{ element: points\[index\], datasetIndex, index \}\]/)
  assert.match(chart, /mode: 'nearSpendingLine'/)
  assert.match(chart, /atSpendingPoint = [\s\S]*?tooltipAtPoint\(items\[0\]\.element\)/)
  assert.match(chart, /position: 'atSpendingPoint'/)
  assert.doesNotMatch(chart, /intersect: false/)
  assert.match(chart, /onHover: tooltipToggle\.onHover/)
  assert.match(chart, /displayColors: false/)
  assert.match(chart, /spendingComparisonLabel\(/)
  assert.doesNotMatch(chart, /— Day|context\.dataset\.label/)
})
